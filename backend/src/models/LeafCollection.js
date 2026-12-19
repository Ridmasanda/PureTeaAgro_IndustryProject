const pool = require('../config/db');

function mapFarmer(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    mobile: row.mobile,
    address: row.address,
    district: row.district,
  };
}

function mapLand(row) {
  return {
    id: row.id,
    farmerId: row.farmer_id,
    landName: row.land_name,
    registrationNumber: row.registration_number,
    address: row.address,
    district: row.district,
    area: Number(row.area_hectares),
    ownership: row.ownership,
    location: row.location,
    teaVariety: row.tea_variety,
    teaBushes: row.tea_bushes,
    irrigation: row.irrigation,
    status: row.status,
    sectors: row.sectors || [],
  };
}

function mapCollector(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    mobile: row.mobile,
    district: row.district,
    employeeId: row.employee_id,
    factory: row.factory,
    vehicleNumber: row.vehicle_number,
  };
}

function mapCollection(row) {
  return {
    id: row.id,
    farmerId: row.farmer_id,
    farmerName: row.farmer_name,
    farmerDistrict: row.farmer_district,
    landId: row.tea_land_id,
    landName: row.land_name,
    collectorId: row.collector_id,
    collectorName: row.collector_name,
    collectorEmployeeId: row.collector_employee_id,
    vehicleNumber: row.vehicle_number,
    collectionDate: row.collection_date,
    collectionTime: row.collection_time,
    weightKg: Number(row.green_leaf_weight_kg),
    quality: row.leaf_quality,
    remarks: row.remarks,
    createdAt: row.created_at,
  };
}

async function findFarmers(search = '') {
  const { rows } = await pool.query(
    `SELECT id, full_name, mobile, address, district
     FROM users
     WHERE role = 'farmer'
       AND COALESCE(status, '') NOT IN ('suspended', 'rejected')
       AND ($1 = '' OR full_name ILIKE '%' || $1 || '%' OR email ILIKE '%' || $1 || '%')
     ORDER BY full_name, id`,
    [search.trim()],
  );
  return rows.map(mapFarmer);
}

async function findLandsByFarmer(farmerId) {
  const { rows } = await pool.query(
    `SELECT l.*,
       COALESCE((
         SELECT json_agg(json_build_object(
           'id', s.id,
           'name', s.name,
           'area', s.area_hectares,
           'teaVariety', s.tea_variety,
           'plantAge', s.plant_age_years
         ) ORDER BY s.created_at, s.id)
         FROM tea_land_sectors s
         WHERE s.tea_land_id = l.id
       ), '[]'::JSON) AS sectors
     FROM tea_lands l
     JOIN users f ON f.id = l.farmer_id AND f.role = 'farmer'
     WHERE l.farmer_id = $1
     ORDER BY l.created_at DESC, l.id`,
    [farmerId],
  );
  return rows.map(mapLand);
}

async function findCollectors(vehicleNumber = '') {
  const { rows } = await pool.query(
    `SELECT id, full_name, mobile, district, employee_id, factory, vehicle_number
     FROM users
     WHERE role = 'leaf-collector'
       AND COALESCE(status, '') NOT IN ('suspended', 'rejected')
       AND vehicle_number IS NOT NULL
       AND BTRIM(vehicle_number) <> ''
       AND ($1 = '' OR UPPER(BTRIM(COALESCE(vehicle_number, ''))) = UPPER(BTRIM($1)))
     ORDER BY full_name, id`,
    [vehicleNumber.trim()],
  );
  return rows.map(mapCollector);
}

async function create(fieldOfficerId, collection) {
  const { rows } = await pool.query(
    `WITH inserted AS (
       INSERT INTO leaf_collections (
         field_officer_id, farmer_id, tea_land_id, collector_id, vehicle_number,
         collection_date, collection_time, green_leaf_weight_kg, leaf_quality, remarks,
         collected_at, weight_kg, quality
       )
       SELECT $1, f.id, l.id, c.id, UPPER(BTRIM(c.vehicle_number)),
              $5::DATE, $6::TIME, $7::NUMERIC, $8, $9,
              ($5::DATE + $6::TIME) AT TIME ZONE 'Asia/Colombo', $7::NUMERIC, $8
       FROM users f
       JOIN tea_lands l ON l.farmer_id = f.id AND l.id = $3
       JOIN users c ON c.id = $4
       WHERE f.id = $2
         AND f.role = 'farmer'
         AND c.role = 'leaf-collector'
         AND COALESCE(c.status, '') NOT IN ('suspended', 'rejected')
         AND c.vehicle_number IS NOT NULL
         AND BTRIM(c.vehicle_number) <> ''
         AND UPPER(BTRIM(c.vehicle_number)) = $10
       RETURNING *
     )
     SELECT inserted.*, f.full_name AS farmer_name, f.district AS farmer_district,
            l.land_name, c.full_name AS collector_name,
            c.employee_id AS collector_employee_id
     FROM inserted
     JOIN users f ON f.id = inserted.farmer_id
     JOIN tea_lands l ON l.id = inserted.tea_land_id
     JOIN users c ON c.id = inserted.collector_id`,
    [
      fieldOfficerId,
      collection.farmerId,
      collection.landId,
      collection.collectorId,
      collection.collectionDate,
      collection.collectionTime,
      collection.weightKg,
      collection.quality,
      collection.remarks || null,
      collection.vehicleNumber,
    ],
  );
  return rows[0] ? mapCollection(rows[0]) : null;
}

async function findByFieldOfficer(fieldOfficerId) {
  const { rows } = await pool.query(
    `SELECT lc.*, f.full_name AS farmer_name, f.district AS farmer_district,
            l.land_name, c.full_name AS collector_name,
            c.employee_id AS collector_employee_id
     FROM leaf_collections lc
     JOIN users f ON f.id = lc.farmer_id
     JOIN tea_lands l ON l.id = lc.tea_land_id
     JOIN users c ON c.id = lc.collector_id
     WHERE lc.field_officer_id = $1
     ORDER BY lc.collection_date DESC, lc.collection_time DESC, lc.created_at DESC`,
    [fieldOfficerId],
  );
  return rows.map(mapCollection);
}

module.exports = {
  findFarmers,
  findLandsByFarmer,
  findCollectors,
  create,
  findByFieldOfficer,
};