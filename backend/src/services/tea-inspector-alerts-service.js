const pool = require('../config/db');

function toAlert(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    isRead: row.is_read,
    relatedVisitId: row.related_visit_id,
    createdAt: row.created_at,
  };
}

function createNotFoundError() {
  const error = new Error('Alert not found.');
  error.statusCode = 404;
  return error;
}

async function listAlerts(inspectorId, { page, pageSize }) {
  const countResult = await pool.query(
    `SELECT COUNT(*)::INTEGER AS total
     FROM alerts
     WHERE inspector_id = $1`,
    [inspectorId],
  );
  const total = Number(countResult.rows[0].total);
  const offset = (page - 1) * pageSize;
  const { rows } = await pool.query(
    `SELECT id, type, title, message, is_read, related_visit_id, created_at
     FROM alerts
     WHERE inspector_id = $1
     ORDER BY created_at DESC, id DESC
     LIMIT $2
     OFFSET $3`,
    [inspectorId, pageSize, offset],
  );

  return { alerts: rows.map(toAlert), total, page, pageSize };
}

async function getUnreadAlertCount(inspectorId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::INTEGER AS unread_count
     FROM alerts
     WHERE inspector_id = $1
       AND is_read = FALSE`,
    [inspectorId],
  );
  return Number(rows[0].unread_count);
}

async function markAlertRead(inspectorId, alertId) {
  const { rows } = await pool.query(
    `UPDATE alerts
     SET is_read = TRUE
     WHERE inspector_id = $1
       AND id = $2
     RETURNING id, type, title, message, is_read, related_visit_id, created_at`,
    [inspectorId, alertId],
  );
  if (!rows[0]) throw createNotFoundError();
  return toAlert(rows[0]);
}

async function markAllAlertsRead(inspectorId) {
  const { rows } = await pool.query(
    `UPDATE alerts
     SET is_read = TRUE
     WHERE inspector_id = $1
       AND is_read = FALSE
     RETURNING id`,
    [inspectorId],
  );
  return rows.length;
}

async function createUpcomingVisitAlerts() {
  const { rows } = await pool.query(
    `INSERT INTO alerts (inspector_id, type, title, message, related_visit_id)
     SELECT visit.inspector_id,
            'upcoming_visit',
            'Upcoming visit tomorrow',
            'A visit is scheduled for tomorrow.',
            visit.id
     FROM visits AS visit
     WHERE visit.next_visit_date = (
       (NOW() AT TIME ZONE 'Asia/Colombo')::DATE + 1
     )
     ON CONFLICT (inspector_id, related_visit_id, type)
       WHERE type = 'upcoming_visit'
         AND related_visit_id IS NOT NULL
     DO NOTHING
     RETURNING id`,
  );
  return rows.length;
}

async function createAdvisoryAlertForAllInspectors(title, message) {
  const { rows } = await pool.query(
    `INSERT INTO alerts (inspector_id, type, title, message)
     SELECT id, 'agricultural_advisory', $1, $2
     FROM users
     WHERE role = 'tea-inspector'
       AND approval_status = 'approved'
     RETURNING id`,
    [title, message],
  );
  return rows.length;
}

function publicationRecipientQuery(recipientType, recipientValue) {
  if (recipientType === 'all_inspectors') {
    return {
      sql: `SELECT id, $3::inspector_alert_type, $1, $2
            FROM users
            WHERE role = 'tea-inspector'
              AND approval_status = 'approved'`,
      values: [],
    };
  }
  if (recipientType === 'all_farmers') {
    return {
      sql: `SELECT id, $3::inspector_alert_type, $1, $2
            FROM users WHERE role = 'farmer'`,
      values: [],
    };
  }
  if (recipientType === 'all_collectors') {
    return {
      sql: `SELECT id, $3::inspector_alert_type, $1, $2
            FROM users WHERE role = 'leaf-collector'`,
      values: [],
    };
  }
  if (recipientType === 'specific_user') {
    return {
      sql: `SELECT id, $3::inspector_alert_type, $1, $2
            FROM users WHERE id = $4`,
      values: [recipientValue],
    };
  }
  return {
    sql: `SELECT id, $3::inspector_alert_type, $1, $2
          FROM users WHERE district ILIKE $4`,
    values: [`%${recipientValue}%`],
  };
}

async function publishOrScheduleAlert(createdBy, input) {
  const recipientTypes = new Set([
    'all_inspectors',
    'all_farmers',
    'all_collectors',
    'specific_user',
    'specific_district',
  ]);
  const alertTypes = new Set([
    'agricultural_advisory',
    'approved_chemical_guidance',
    'system',
  ]);
  if (!recipientTypes.has(input.recipientType) || !alertTypes.has(input.alertType)) {
    const error = new Error('Invalid alert publication settings.');
    error.statusCode = 400;
    throw error;
  }
  if (
    (input.recipientType === 'specific_user' || input.recipientType === 'specific_district')
    && !input.recipientValue
  ) {
    const error = new Error('Recipient value is required.');
    error.statusCode = 400;
    throw error;
  }

  const scheduled = Boolean(input.scheduledAt);
  const publicationResult = await pool.query(
    `INSERT INTO inspector_alert_publications (
       title, message, alert_type, recipient_type, recipient_value,
       scheduled_at, status, created_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      input.title,
      input.message,
      input.alertType,
      input.recipientType,
      input.recipientValue || null,
      input.scheduledAt || null,
      scheduled ? 'scheduled' : 'sent',
      createdBy,
    ],
  );
  const publication = publicationResult.rows[0];
  if (scheduled) return publication;

  const recipient = publicationRecipientQuery(input.recipientType, input.recipientValue);
  const result = await pool.query(
    `INSERT INTO alerts (inspector_id, type, title, message)
     ${recipient.sql}
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [
      input.title,
      input.message,
      input.alertType,
      ...recipient.values,
    ],
  );
  await pool.query(
    `UPDATE inspector_alert_publications
     SET status = 'sent', sent_at = NOW()
     WHERE id = $1`,
    [publication.id],
  );
  return { ...publication, deliveredCount: result.rows.length, status: 'sent' };
}

async function sendScheduledAlerts() {
  const { rows: publications } = await pool.query(
    `SELECT *
     FROM inspector_alert_publications
     WHERE status = 'scheduled'
       AND scheduled_at <= NOW()
     ORDER BY scheduled_at, id
     LIMIT 100`,
  );
  let sentCount = 0;
  for (const publication of publications) {
    const input = {
      recipientType: publication.recipient_type,
      recipientValue: publication.recipient_value,
      alertType: publication.alert_type,
      title: publication.title,
      message: publication.message,
      scheduledAt: null,
    };
    const recipient = publicationRecipientQuery(input.recipientType, input.recipientValue);
    const insertResult = await pool.query(
      `INSERT INTO alerts (inspector_id, type, title, message)
       ${recipient.sql}
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [input.title, input.message, input.alertType, ...recipient.values],
    );
    await pool.query(
      `UPDATE inspector_alert_publications
       SET status = 'sent', sent_at = NOW()
       WHERE id = $1`,
      [publication.id],
    );
    sentCount += insertResult.rows.length;
  }
  return sentCount;
}

module.exports = {
  listAlerts,
  getUnreadAlertCount,
  markAlertRead,
  markAllAlertsRead,
  createUpcomingVisitAlerts,
  createAdvisoryAlertForAllInspectors,
  publishOrScheduleAlert,
  sendScheduledAlerts,
};
