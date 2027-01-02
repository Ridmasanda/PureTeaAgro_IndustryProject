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
    visitType: row.visit_type ?? null,
    advice: row.advice ?? null,
    followUpDate: row.follow_up_date ?? null,
    workers: Number(row.workers),
    workingHours: Number(row.working_hours),
    remarks: row.remarks || '',
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapFactoryDiary(row) {
  return {
    ...mapDiary(row),
    fieldOfficerId: row.field_officer_id,
    fieldOfficerName: row.field_officer_name,
    fieldOfficerEmployeeId: row.field_officer_employee_id ?? null,
    visitType: row.visit_type ?? null,
    advice: row.advice ?? null,
    followUpDate: row.follow_up_date ?? null,
  };
}

function factoryDiaryJoinsAndScope() {
  return `FROM public.field_diaries AS diary
          JOIN public.users AS officer
            ON officer.id = diary.field_officer_id
           AND officer.role = 'field-officer'
          JOIN public.users AS farmer
            ON farmer.id = diary.farmer_id
           AND farmer.role = 'farmer'
          JOIN public.tea_lands AS land
            ON land.id = diary.tea_land_id
           AND land.farmer_id = farmer.id
          WHERE (
            officer.factory_id = $1
            OR (
              officer.factory_id IS NULL
              AND officer.factory IS NOT NULL
              AND lower(regexp_replace(btrim(officer.factory), '\\s+', ' ', 'g'))
                = lower(regexp_replace(btrim($2), '\\s+', ' ', 'g'))
            )
          )`;
}

async function findForFactory(factory, filters) {
  const search = filters.search ? `%${filters.search.trim()}%` : null;
  const { rows } = await pool.query(
    `SELECT diary.*, farmer.full_name AS farmer_name,
            farmer.district AS farmer_district, farmer.farmer_code,
            land.land_name, officer.full_name AS field_officer_name,
            officer.employee_id AS field_officer_employee_id
     ${factoryDiaryJoinsAndScope()}
       AND diary.status = 'Completed'
       AND ($3::DATE IS NULL OR diary.diary_date >= $3::DATE)
       AND ($4::DATE IS NULL OR diary.diary_date <= $4::DATE)
       AND ($5::UUID IS NULL OR diary.field_officer_id = $5::UUID)
       AND (
         $6::TEXT IS NULL
         OR farmer.full_name ILIKE $6
         OR COALESCE(farmer.farmer_code, '') ILIKE $6
         OR land.land_name ILIKE $6
         OR diary.activity ILIKE $6
       )
       AND ($7::UUID IS NULL OR diary.farmer_id = $7::UUID)
     ORDER BY diary.diary_date DESC, diary.created_at DESC, diary.id DESC`,
    [
      factory.id,
      factory.name,
      filters.dateFrom ?? null,
      filters.dateTo ?? null,
      filters.officerId ?? null,
      search,
      filters.farmerId ?? null,
    ],
  );
  return rows.map(mapFactoryDiary);
}

async function findOfficersForFactory(factory) {
  const { rows } = await pool.query(
    `SELECT DISTINCT officer.id, officer.full_name, officer.employee_id
     ${factoryDiaryJoinsAndScope()}
      AND diary.status = 'Completed'
     ORDER BY officer.full_name, officer.id`,
    [factory.id, factory.name],
  );
  return rows.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    employeeId: row.employee_id ?? null,
  }));
}

async function findFarmersForFactory(factory) {
  const { rows } = await pool.query(
    `SELECT DISTINCT farmer.id, farmer.full_name, farmer.farmer_code
     ${factoryDiaryJoinsAndScope()}
      AND diary.status = 'Completed'
     ORDER BY farmer.full_name, farmer.id`,
    [factory.id, factory.name],
  );
  return rows.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    farmerCode: row.farmer_code ?? null,
  }));
}

async function findOneForFactory(factory, diaryId) {
  const { rows } = await pool.query(
    `SELECT diary.*, farmer.full_name AS farmer_name,
            farmer.district AS farmer_district, farmer.farmer_code,
            land.land_name, officer.full_name AS field_officer_name,
            officer.employee_id AS field_officer_employee_id
     ${factoryDiaryJoinsAndScope()}
       AND diary.status = 'Completed'
       AND diary.id = $3
     LIMIT 1`,
    [factory.id, factory.name, diaryId],
  );
  return rows[0] ? mapFactoryDiary(rows[0]) : null;
}

async function create(fieldOfficerId, diary) {
  const { rows } = await pool.query(
    `INSERT INTO field_diaries (
       field_officer_id, farmer_id, tea_land_id, diary_date, activity, visit_type,
       workers, working_hours, remarks, advice, follow_up_date, status
     )
     SELECT officer.id, farmer.id, land.id, $4::DATE, $5, $6, $7, $8::NUMERIC,
            $9, $10, $11::DATE, 'Completed'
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
      diary.visitType,
      diary.workers,
      diary.workingHours,
      diary.remarks || null,
      diary.advice || null,
      diary.followUpDate || null,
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

module.exports = {
  create,
  findById,
  findByFieldOfficer,
  findForFactory,
  findOfficersForFactory,
  findFarmersForFactory,
  findOneForFactory,
};