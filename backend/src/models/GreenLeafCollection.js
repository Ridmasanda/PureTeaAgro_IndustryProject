const { getPool } = require('../config/db');

function mapCollection(row) {
  return {
    id: row.id,
    collectorId: row.collector_id,
    farmerId: row.farmer_id,
    farmerCode: row.farmer_code ?? null,
    farmerName: row.farmer_name ?? null,
    teaLandId: row.tea_land_id,
    landName: row.land_name ?? null,
    collectionDate: row.collection_date,
    collectionTime: row.collection_time,
    weightKg: Number(row.weight_kg),
    vehicleNumber: row.vehicle_number,
    factoryDestination: row.factory_destination,
    qualityDetails: {
      leafQuality: row.leaf_quality,
      moisture: Number(row.moisture_percentage),
      remarks: row.remarks,
      photoUrl: row.photo_url,
    },
    status: row.status,
    createdAt: row.created_at,
  };
}

async function findByCollector(collectorId) {
  const { rows } = await getPool().query(
    `SELECT collection.*,
            farmer.farmer_code,
            farmer.full_name AS farmer_name,
            land.land_name
     FROM green_leaf_collections AS collection
     JOIN users AS farmer ON farmer.id = collection.farmer_id
     JOIN tea_lands AS land ON land.id = collection.tea_land_id
     WHERE collection.collector_id = $1
     ORDER BY collection.collection_date DESC,
              collection.created_at DESC,
              collection.id DESC`,
    [collectorId],
  );

  return rows.map(mapCollection);
}

async function findDashboardStats(collectorId, todayDate) {
  const { rows } = await getPool().query(
    `SELECT
       COALESCE(SUM(collection.weight_kg) FILTER (
         WHERE collection.collection_date = COALESCE($2::date, CURRENT_DATE)
       ), 0) AS today_weight_kg,
       COALESCE(SUM(collection.weight_kg), 0) AS total_weight_kg,
       (
         SELECT COUNT(*)
         FROM collector_farmer_assignments AS assignment
         JOIN users AS farmer ON farmer.id = assignment.farmer_id
         WHERE assignment.collector_id = $1
           AND farmer.role = 'farmer'
       ) AS assigned_farmers
     FROM green_leaf_collections AS collection
     WHERE collection.collector_id = $1`,
    [collectorId, todayDate ?? null],
  );

  return {
    todayWeightKg: Number(rows[0]?.today_weight_kg ?? 0),
    totalWeightKg: Number(rows[0]?.total_weight_kg ?? 0),
    assignedFarmers: Number(rows[0]?.assigned_farmers ?? 0),
  };
}

async function create(collectorId, collection) {
  const db = await getPool().connect();
  let transactionStarted = false;

  try {
    await db.query('BEGIN');
    transactionStarted = true;

    const { rows: assignments } = await db.query(
      `SELECT farmer.id AS farmer_id
       FROM collector_farmer_assignments AS assignment
       JOIN users AS farmer ON farmer.id = assignment.farmer_id
       WHERE assignment.collector_id = $1
         AND farmer.farmer_code = $2
         AND farmer.role = 'farmer'
       LIMIT 1
       FOR SHARE`,
      [collectorId, collection.farmerId],
    );
    if (!assignments[0]) {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return { error: 'FARMER_NOT_ASSIGNED' };
    }

    const { rows: lands } = await db.query(
      `SELECT id
       FROM tea_lands
       WHERE id = $1 AND farmer_id = $2
       LIMIT 1
       FOR SHARE`,
      [collection.teaLandId, assignments[0].farmer_id],
    );
    if (!lands[0]) {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return { error: 'LAND_NOT_FOUND' };
    }

    const { rows } = await db.query(
      `INSERT INTO green_leaf_collections (
        collector_id, farmer_id, tea_land_id, collection_date, collection_time,
        weight_kg, vehicle_number, factory_destination, leaf_quality,
        moisture_percentage, remarks, photo_url
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        collectorId,
        assignments[0].farmer_id,
        collection.teaLandId,
        collection.collectionDate,
        collection.collectionTime,
        collection.weight,
        collection.vehicleNumber,
        collection.factoryDestination,
        collection.qualityDetails.leafQuality,
        collection.qualityDetails.moisture,
        collection.qualityDetails.remarks,
        collection.qualityDetails.photoUrl,
      ],
    );

    await db.query('COMMIT');
    transactionStarted = false;
    return { collection: mapCollection(rows[0]) };
  } catch (error) {
    if (transactionStarted) await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

module.exports = { create, findByCollector, findDashboardStats };
