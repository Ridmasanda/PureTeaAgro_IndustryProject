const pool = require('../config/db');

function mapDiary(row) {
  return {
    id: row.id,
    farmerId: row.farmer_id,
    farmerName: row.farmer_name,
    farmerDistrict: row.farmer_district,
    landId: row.tea_land_id,
    landName: row.land_name,
    date: row.diary_date,
    activity: row.activity,
    workers: Number(row.workers),
    workingHours: Number(row.working_hours),
    remarks: row.remarks || '',
    status: row.status,
    createdAt: row.created_at,
  };
}

async function create(fieldOfficerId, diary) {
  const { rows } = await pool.query(
    `INSERT INTO field_diaries (
       field_officer_id, farmer_id, tea_land_id, diary_date, activity,
       workers, working_hours, remarks, status
     )
     SELECT officer.id, farmer.id, land.id, $4::DATE, $5, $6, $7::NUMERIC, $8, 'Completed'
     FROM users officer
     JOIN users farmer ON farmer.id = $2 AND farmer.role = 'farmer'
     JOIN tea_lands land ON land.farmer_id = farmer.id AND land.id = $3
     WHERE officer.id = $1 AND officer.role = 'field-officer'
     RETURNING id`,
    [
      fieldOfficerId,
      diary.farmerId,
      diary.landId,
      diary.date,
      diary.activity,
      diary.workers,
      diary.workingHours,
      diary.remarks || null,
    ],
  );
  if (!rows[0]) return null;
  return findById(rows[0].id, fieldOfficerId);
}

async function findById(diaryId, fieldOfficerId) {
  const { rows } = await pool.query(
    `SELECT d.*, farmer.full_name AS farmer_name, farmer.district AS farmer_district,
            land.land_name
     FROM field_diaries d
     JOIN users farmer ON farmer.id = d.farmer_id AND farmer.role = 'farmer'
     JOIN tea_lands land ON land.id = d.tea_land_id
     WHERE d.id = $1 AND d.field_officer_id = $2
     LIMIT 1`,
    [diaryId, fieldOfficerId],
  );
  return rows[0] ? mapDiary(rows[0]) : null;
}

async function findByFieldOfficer(fieldOfficerId, fromDate = null, toDate = null) {
  const { rows } = await pool.query(
    `SELECT d.*, farmer.full_name AS farmer_name, farmer.district AS farmer_district,
            land.land_name
     FROM field_diaries d
     JOIN users farmer ON farmer.id = d.farmer_id AND farmer.role = 'farmer'
     JOIN tea_lands land ON land.id = d.tea_land_id
     WHERE d.field_officer_id = $1
       AND ($2::DATE IS NULL OR d.diary_date >= $2::DATE)
       AND ($3::DATE IS NULL OR d.diary_date <= $3::DATE)
     ORDER BY d.diary_date DESC, d.created_at DESC`,
    [fieldOfficerId, fromDate, toDate],
  );
  return rows.map(mapDiary);
}

module.exports = { create, findById, findByFieldOfficer };