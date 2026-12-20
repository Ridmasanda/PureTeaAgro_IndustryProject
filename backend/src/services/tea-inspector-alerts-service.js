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

module.exports = {
  listAlerts,
  getUnreadAlertCount,
  markAlertRead,
  markAllAlertsRead,
  createUpcomingVisitAlerts,
  createAdvisoryAlertForAllInspectors,
};
