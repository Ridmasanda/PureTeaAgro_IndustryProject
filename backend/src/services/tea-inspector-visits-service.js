const pool = require('../config/db');
const {
  assertFarmerAssigned,
  assertLandBelongsToFarmer,
} = require('../domain/inspector-authorization');

function createNotFoundError() {
  const error = new Error('Visit not found.');
  error.statusCode = 404;
  return error;
}

function toVisit(row) {
  if (!row) return null;
  return {
    id: row.id,
    visitCode: row.visit_code,
    farmerId: row.farmer_id,
    farmerName: row.farmer_name,
    farmerCode: row.farmer_code,
    teaLandId: row.tea_land_id,
    landCode: row.land_code,
    location: row.location,
    visitDate: row.visit_date,
    visitTime: row.visit_time || null,
    adviceCategory: row.advice_category,
    adviceText: row.advice_text,
    followUpRequired: row.follow_up_required,
    nextVisitDate: row.next_visit_date,
    status: row.status,
    recordStatus: row.record_status,
  };
}

const visitSelect = `
  SELECT visit.id,
         visit.visit_code,
         visit.farmer_id,
         farmer.full_name AS farmer_name,
         farmer.farmer_code,
         visit.tea_land_id,
         COALESCE(NULLIF(BTRIM(land.registration_number), ''), land.land_name) AS land_code,
         COALESCE(
           NULLIF(BTRIM(land.location), ''),
           NULLIF(BTRIM(land.address), ''),
           NULLIF(BTRIM(farmer.district), ''),
           NULLIF(BTRIM(farmer.address), '')
         ) AS location,
         visit.visit_date::TEXT AS visit_date,
         TO_CHAR(visit.visit_time, 'HH24:MI') AS visit_time,
         visit.advice_category,
         visit.advice_text,
         visit.follow_up_required,
         visit.next_visit_date::TEXT AS next_visit_date,
         visit.status,
         visit.record_status
  FROM visits AS visit
  JOIN users AS farmer ON farmer.id = visit.farmer_id
  JOIN tea_lands AS land ON land.id = visit.tea_land_id`;

function visitConditions(inspectorId, filters) {
  const values = [inspectorId];
  const conditions = ['visit.inspector_id = $1'];

  if (filters.status && filters.status !== 'all') {
    values.push(filters.status);
    conditions.push(`visit.status = $${values.length}`);
  }
  if (filters.from) {
    values.push(filters.from);
    conditions.push(`visit.visit_date >= $${values.length}`);
  }
  if (filters.to) {
    values.push(filters.to);
    conditions.push(`visit.visit_date <= $${values.length}`);
  }
  if (filters.search) {
    values.push(`%${filters.search}%`);
    conditions.push(`(
      farmer.full_name ILIKE $${values.length}
      OR COALESCE(farmer.farmer_code, '') ILIKE $${values.length}
    )`);
  }

  return { values, whereClause: conditions.join('\n AND ') };
}

async function listVisits(inspectorId, filters) {
  const { values, whereClause } = visitConditions(inspectorId, filters);
  const countResult = await pool.query(
    `SELECT COUNT(*)::INTEGER AS total
     FROM visits AS visit
     JOIN users AS farmer ON farmer.id = visit.farmer_id
     WHERE ${whereClause}`,
    values,
  );
  const total = Number(countResult.rows[0].total);
  const offset = (filters.page - 1) * filters.pageSize;
  const listValues = [...values, filters.pageSize, offset];
  const { rows } = await pool.query(
    `${visitSelect}
     WHERE ${whereClause}
     ORDER BY visit.visit_date DESC, visit.created_at DESC, visit.id
     LIMIT $${listValues.length - 1}
     OFFSET $${listValues.length}`,
    listValues,
  );

  return { items: rows.map(toVisit), total, page: filters.page, pageSize: filters.pageSize };
}

async function listPresetVisits(inspectorId, preset) {
  const clauses = ['visit.inspector_id = $1'];
  let orderBy = 'visit.visit_date DESC, visit.created_at DESC, visit.id';
  let limit = '';

  if (preset === 'recent') {
    limit = 'LIMIT 10';
  } else if (preset === 'today') {
    clauses.push('visit.visit_date = CURRENT_DATE');
    orderBy = 'visit.visit_time ASC NULLS LAST, visit.created_at DESC, visit.id';
  } else if (preset === 'upcoming') {
    clauses.push('visit.status = \'follow_up_required\'');
    clauses.push('visit.follow_up_required = TRUE');
    clauses.push('visit.next_visit_date >= CURRENT_DATE');
    orderBy = 'visit.next_visit_date ASC, visit.created_at DESC, visit.id';
  } else if (preset === 'follow-ups-due') {
    clauses.push("visit.status = 'follow_up_required'");
    clauses.push('visit.follow_up_required = TRUE');
    clauses.push('visit.next_visit_date IS NOT NULL');
    clauses.push('visit.next_visit_date <= CURRENT_DATE');
    orderBy = 'visit.next_visit_date ASC, visit.created_at DESC, visit.id';
  }

  const { rows } = await pool.query(
    `${visitSelect}
     WHERE ${clauses.join('\n AND ')}
     ORDER BY ${orderBy}
     ${limit}`,
    [inspectorId],
  );
  return rows.map(toVisit);
}

async function getVisit(inspectorId, visitId) {
  const { rows } = await pool.query(
    `${visitSelect}
     WHERE visit.inspector_id = $1
       AND visit.id = $2
     LIMIT 1`,
    [inspectorId, visitId],
  );
  if (!rows[0]) throw createNotFoundError();
  return toVisit(rows[0]);
}

function followUpAlertValues(inspectorId, visitId, visit) {
  return {
    title: 'Follow-up visit due',
    message: `Follow-up visit scheduled for ${visit.nextVisitDate}.`,
    inspectorId,
    visitId,
  };
}

async function synchronizeFollowUpAlert(client, inspectorId, visitId, visit) {
  if (!visit.followUpRequired) {
    await client.query(
      `DELETE FROM alerts
       WHERE inspector_id = $1
         AND related_visit_id = $2
         AND type = 'follow_up_due'`,
      [inspectorId, visitId],
    );
    return;
  }

  const alert = followUpAlertValues(inspectorId, visitId, visit);
  const updated = await client.query(
    `UPDATE alerts
     SET title = $3,
         message = $4,
         is_read = FALSE
     WHERE inspector_id = $1
       AND related_visit_id = $2
       AND type = 'follow_up_due'
     RETURNING id`,
    [inspectorId, visitId, alert.title, alert.message],
  );
  if (updated.rowCount === 0) {
    await client.query(
      `INSERT INTO alerts (inspector_id, type, title, message, related_visit_id)
       VALUES ($1, 'follow_up_due', $2, $3, $4)`,
      [alert.inspectorId, alert.title, alert.message, alert.visitId],
    );
  }
}

async function runVisitTransaction(operation) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function validateFarmerAndLand(inspectorId, visit) {
  await assertFarmerAssigned(inspectorId, visit.farmerId);
  await assertLandBelongsToFarmer(visit.teaLandId, visit.farmerId);
}

async function createVisit(inspectorId, visit) {
  await validateFarmerAndLand(inspectorId, visit);
  return runVisitTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO visits (
         inspector_id, farmer_id, tea_land_id, visit_date, advice_category,
         advice_text, follow_up_required, next_visit_date, visit_time, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, visit_code, farmer_id, tea_land_id, visit_date::TEXT AS visit_date,
                 advice_category, advice_text, follow_up_required,
                 next_visit_date::TEXT AS next_visit_date,
                 TO_CHAR(visit_time, 'HH24:MI') AS visit_time, status, record_status`,
      [
        inspectorId,
        visit.farmerId,
        visit.teaLandId,
        visit.visitDate,
        visit.adviceCategory,
        visit.adviceText,
        visit.followUpRequired,
        visit.nextVisitDate,
        visit.visitTime,
        visit.followUpRequired ? 'follow_up_required' : 'completed',
      ],
    );
    const savedVisit = rows[0];
    await synchronizeFollowUpAlert(client, inspectorId, savedVisit.id, visit);
    return toVisit(savedVisit);
  });
}

async function updateVisit(inspectorId, visitId, visit) {
  const existing = await pool.query(
    `SELECT farmer_id
     FROM visits
     WHERE id = $1
       AND inspector_id = $2
     LIMIT 1`,
    [visitId, inspectorId],
  );
  if (!existing.rows[0]) throw createNotFoundError();

  await validateFarmerAndLand(inspectorId, visit);
  return runVisitTransaction(async (client) => {
    const owned = await client.query(
      `SELECT id
       FROM visits
       WHERE id = $1
         AND inspector_id = $2
       FOR UPDATE`,
      [visitId, inspectorId],
    );
    if (!owned.rows[0]) throw createNotFoundError();

    const { rows } = await client.query(
      `UPDATE visits
       SET farmer_id = $3,
           tea_land_id = $4,
           visit_date = $5,
           advice_category = $6,
           advice_text = $7,
           follow_up_required = $8,
           next_visit_date = $9,
           visit_time = $10,
           status = $11,
           updated_at = NOW()
       WHERE id = $1
         AND inspector_id = $2
       RETURNING id, visit_code, farmer_id, tea_land_id, visit_date::TEXT AS visit_date,
                 advice_category, advice_text, follow_up_required,
                 next_visit_date::TEXT AS next_visit_date,
                 TO_CHAR(visit_time, 'HH24:MI') AS visit_time, status, record_status`,
      [
        visitId,
        inspectorId,
        visit.farmerId,
        visit.teaLandId,
        visit.visitDate,
        visit.adviceCategory,
        visit.adviceText,
        visit.followUpRequired,
        visit.nextVisitDate,
        visit.visitTime,
        visit.followUpRequired ? 'follow_up_required' : 'completed',
      ],
    );
    await synchronizeFollowUpAlert(client, inspectorId, visitId, visit);
    return toVisit(rows[0]);
  });
}

async function completeFollowUp(inspectorId, visitId, adviceText) {
  return runVisitTransaction(async (client) => {
    const owned = await client.query(
      `SELECT id
       FROM visits
       WHERE id = $1
         AND inspector_id = $2
         AND status = 'follow_up_required'
       FOR UPDATE`,
      [visitId, inspectorId],
    );
    if (!owned.rows[0]) throw createNotFoundError();

    const { rows } = await client.query(
      `UPDATE visits
       SET status = 'completed',
           follow_up_required = FALSE,
           next_visit_date = NULL,
           advice_text = CASE
             WHEN $3 = '' THEN advice_text
             ELSE $3
           END,
           record_status = 'submitted',
           updated_at = NOW()
       WHERE id = $1
         AND inspector_id = $2
       RETURNING id, visit_code, farmer_id, tea_land_id, visit_date::TEXT AS visit_date,
                 advice_category, advice_text, follow_up_required,
                 next_visit_date::TEXT AS next_visit_date,
                 TO_CHAR(visit_time, 'HH24:MI') AS visit_time, status, record_status`,
      [visitId, inspectorId, adviceText],
    );
    await client.query(
      `DELETE FROM alerts
       WHERE inspector_id = $1
         AND related_visit_id = $2
         AND type IN ('follow_up_due', 'upcoming_visit')`,
      [inspectorId, visitId],
    );
    return toVisit(rows[0]);
  });
}

module.exports = {
  listVisits,
  listPresetVisits,
  getVisit,
  createVisit,
  updateVisit,
  completeFollowUp,
};
