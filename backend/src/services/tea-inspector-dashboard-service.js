const pool = require('../config/db');

async function getDashboard(inspectorId) {
  const { rows } = await pool.query(
    `SELECT inspector.full_name AS inspector_name,
            (
              SELECT COUNT(*)::INTEGER
              FROM inspector_farmer_assignments AS assignment
              WHERE assignment.inspector_id = inspector.id
                AND assignment.is_active = TRUE
            ) AS assigned_farmers_count,
            (
              SELECT COUNT(*)::INTEGER
              FROM visits AS upcoming_visit
              WHERE upcoming_visit.inspector_id = inspector.id
                AND upcoming_visit.next_visit_date >= CURRENT_DATE
            ) AS upcoming_visits_count,
            (
              SELECT COUNT(*)::INTEGER
              FROM visits AS follow_up
              WHERE follow_up.inspector_id = inspector.id
                AND follow_up.status = 'follow_up_required'
            ) AS pending_follow_ups_count,
            (
              SELECT COUNT(*)::INTEGER
              FROM alerts AS alert
              WHERE alert.inspector_id = inspector.id
                AND alert.is_read = FALSE
            ) AS unread_alerts_count,
            COALESCE((
              SELECT json_agg(json_build_object(
                'visitId', today.visit_id,
                'farmerName', today.farmer_name,
                'landCode', today.land_code,
                'location', today.location,
                'time', TO_CHAR(today.visit_time, 'HH12:MI AM')
              ))
              FROM (
                SELECT visit.id AS visit_id,
                       farmer.full_name AS farmer_name,
                       COALESCE(NULLIF(BTRIM(land.registration_number), ''), land.land_name) AS land_code,
                       COALESCE(
                         NULLIF(BTRIM(land.location), ''),
                         NULLIF(BTRIM(land.address), ''),
                         NULLIF(BTRIM(farmer.district), ''),
                         NULLIF(BTRIM(farmer.address), '')
                       ) AS location,
                       visit.visit_time
                FROM visits AS visit
                JOIN users AS farmer ON farmer.id = visit.farmer_id
                JOIN tea_lands AS land ON land.id = visit.tea_land_id
                WHERE visit.inspector_id = inspector.id
                  AND visit.visit_date = CURRENT_DATE
                ORDER BY visit.visit_time ASC NULLS LAST, visit.created_at DESC, visit.id
              ) AS today
            ), '[]'::JSON) AS todays_visits
     FROM users AS inspector
     WHERE inspector.id = $1
     LIMIT 1`,
    [inspectorId],
  );

  if (!rows[0]) {
    const error = new Error('Inspector not found.');
    error.statusCode = 404;
    throw error;
  }

  const row = rows[0];
  return {
    inspectorName: row.inspector_name,
    assignedFarmersCount: Number(row.assigned_farmers_count),
    upcomingVisitsCount: Number(row.upcoming_visits_count),
    pendingFollowUpsCount: Number(row.pending_follow_ups_count),
    unreadAlertsCount: Number(row.unread_alerts_count),
    todaysVisits: row.todays_visits,
  };
}

module.exports = { getDashboard };
