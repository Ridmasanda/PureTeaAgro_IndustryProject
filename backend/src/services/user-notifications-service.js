const pool = require('../config/db');

function mapNotification(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

async function findByUser(userId) {
  const { rows } = await pool.query(
    `SELECT id, type, title, message, is_read, created_at
     FROM public.alerts
     WHERE inspector_id = $1
     ORDER BY created_at DESC, id DESC`,
    [userId],
  );
  return rows.map(mapNotification);
}

async function markRead(userId, notificationId) {
  const { rows } = await pool.query(
    `UPDATE public.alerts
     SET is_read = TRUE
     WHERE inspector_id = $1 AND id = $2
     RETURNING id, type, title, message, is_read, created_at`,
    [userId, notificationId],
  );
  return rows[0] ? mapNotification(rows[0]) : null;
}

module.exports = { findByUser, markRead };
