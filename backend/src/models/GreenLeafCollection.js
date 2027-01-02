const pool = require('../config/db');
const PhiService = require('../services/phi-service');
const { notifyUsers } = require('../services/green-leaf-notifications');

function mapCollection(row) {
  return {
    id: row.id,
    collectionCode: row.collection_code ?? null,
    collectorId: row.collector_id ?? null,
    farmerId: row.farmer_id,
    farmerCode: row.farmer_code ?? null,
    farmerName: row.farmer_name ?? null,
    teaLandId: row.tea_land_id,
    landName: row.land_name ?? null,
    factoryId: row.factory_id ?? null,
    collectionDate: row.collection_date,
    pluckedDate: row.plucked_date ?? null,
    collectionTime: row.collection_time,
    weightKg: Number(row.weight_kg),
    vehicleNumber: row.vehicle_number ?? null,
    factoryDestination: row.factory_destination,
    qualityDetails: {
      leafQuality: row.leaf_quality,
      moisture: Number(row.moisture_percentage),
      remarks: row.remarks,
      photoUrl: row.photo_url,
    },
    status: row.status,
    factoryReviewStatus: row.effective_review_status
      ?? row.factory_review_status
      ?? (row.phi_status === 'VALID' ? 'pending' : 'held'),
    factoryReviewReason: row.factory_review_reason ?? null,
    phiStatus: row.phi_status ?? 'UNVERIFIED',
    phiSafeDate: row.phi_safe_date ?? null,
    leafCollectionId: row.leaf_collection_id ?? null,
    createdAt: row.created_at,
  };
}

async function findByCollector(collectorId) {
  const { rows } = await pool.query(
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
  const { rows } = await pool.query(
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

async function findForFactory(factory, filters) {
  const search = filters.search ? `%${filters.search.trim()}%` : null;
  const { rows } = await pool.query(
    `WITH factory_collections AS (
       SELECT collection.*,
              farmer.full_name AS farmer_name,
              farmer.farmer_code,
              land.land_name,
              collector.full_name AS collector_name,
              COALESCE(collection.phi_status, 'UNVERIFIED') AS resolved_phi_status,
              CASE
                WHEN COALESCE(collection.phi_status, 'UNVERIFIED') <> 'VALID' THEN 'held'
                ELSE COALESCE(collection.factory_review_status, 'pending')
              END AS effective_review_status
       FROM public.green_leaf_collections AS collection
       JOIN public.users AS farmer ON farmer.id = collection.farmer_id
       JOIN public.tea_lands AS land ON land.id = collection.tea_land_id
       LEFT JOIN public.users AS collector ON collector.id = collection.collector_id
       WHERE collection.factory_id = $1
          OR (
            collection.factory_id IS NULL
            AND lower(regexp_replace(btrim(collection.factory_destination), '\\s+', ' ', 'g'))
              = lower(regexp_replace(btrim($2), '\\s+', ' ', 'g'))
          )
     )
     SELECT *
     FROM factory_collections
     WHERE ($3::TEXT IS NULL OR collection_code ILIKE $3 OR id::TEXT ILIKE $3
            OR farmer_name ILIKE $3 OR COALESCE(farmer_code, '') ILIKE $3)
       AND ($4::DATE IS NULL OR collection_date >= $4::DATE)
       AND ($5::DATE IS NULL OR collection_date <= $5::DATE)
       AND ($6::UUID IS NULL OR farmer_id = $6::UUID)
       AND ($7::TEXT IS NULL OR effective_review_status = $7)
       AND ($8::TEXT IS NULL OR resolved_phi_status = $8)
     ORDER BY collection_date DESC, collection_time DESC, created_at DESC, id DESC`,
    [
      factory.id,
      factory.name,
      search,
      filters.dateFrom ?? null,
      filters.dateTo ?? null,
      filters.farmerId ?? null,
      filters.status ?? null,
      filters.phiStatus ?? null,
    ],
  );
  return rows.map(mapCollection);
}

async function findOneForFactory(factory, collectionId) {
  const { rows } = await pool.query(
    `SELECT collection.*,
            farmer.full_name AS farmer_name,
            farmer.farmer_code,
            land.land_name,
            collector.full_name AS collector_name,
            COALESCE(collection.phi_status, 'UNVERIFIED') AS resolved_phi_status,
            CASE
              WHEN COALESCE(collection.phi_status, 'UNVERIFIED') <> 'VALID' THEN 'held'
              ELSE COALESCE(collection.factory_review_status, 'pending')
            END AS effective_review_status
     FROM public.green_leaf_collections AS collection
     JOIN public.users AS farmer ON farmer.id = collection.farmer_id
     JOIN public.tea_lands AS land ON land.id = collection.tea_land_id
     LEFT JOIN public.users AS collector ON collector.id = collection.collector_id
     WHERE collection.id = $1
       AND (
         collection.factory_id = $2
         OR (
           collection.factory_id IS NULL
           AND lower(regexp_replace(btrim(collection.factory_destination), '\\s+', ' ', 'g'))
             = lower(regexp_replace(btrim($3), '\\s+', ' ', 'g'))
         )
       )
     LIMIT 1`,
    [collectionId, factory.id, factory.name],
  );
  return rows[0] ? mapCollection(rows[0]) : null;
}

async function findFarmersForFactory(factory, search = '') {
  const { rows } = await pool.query(
    `SELECT id, full_name, farmer_code, district
     FROM public.users
     WHERE role = 'farmer'
       AND COALESCE(status, '') NOT IN ('suspended', 'rejected')
       AND (
         factory_id = $1
         OR (
           factory_id IS NULL
           AND lower(regexp_replace(btrim(factory), '\\s+', ' ', 'g'))
             = lower(regexp_replace(btrim($2), '\\s+', ' ', 'g'))
         )
       )
       AND ($3 = '' OR full_name ILIKE '%' || $3 || '%'
            OR COALESCE(farmer_code, '') ILIKE '%' || $3 || '%')
     ORDER BY full_name, id`,
    [factory.id, factory.name, search.trim()],
  );
  return rows.map((row) => ({
    id: row.id,
    farmerCode: row.farmer_code ?? null,
    fullName: row.full_name,
    district: row.district,
  }));
}

async function findLandsForFactoryFarmer(factory, farmerId) {
  const { rows } = await pool.query(
    `SELECT land.id, land.land_name
     FROM public.tea_lands AS land
     JOIN public.users AS farmer ON farmer.id = land.farmer_id
     WHERE farmer.id = $1
       AND farmer.role = 'farmer'
       AND (
         farmer.factory_id = $2
         OR (
           farmer.factory_id IS NULL
           AND lower(regexp_replace(btrim(farmer.factory), '\\s+', ' ', 'g'))
             = lower(regexp_replace(btrim($3), '\\s+', ' ', 'g'))
         )
       )
     ORDER BY land.created_at DESC, land.id`,
    [farmerId, factory.id, factory.name],
  );
  return rows.map((row) => ({ id: row.id, landName: row.land_name }));
}

async function createSelfDelivery(factory, officerId, collection) {
  const db = await pool.connect();
  let transactionStarted = false;

  try {
    await db.query('BEGIN');
    transactionStarted = true;
    const { rows: farmerLands } = await db.query(
      `SELECT farmer.id AS farmer_id, land.id AS tea_land_id
       FROM public.users AS farmer
       JOIN public.tea_lands AS land ON land.farmer_id = farmer.id
       WHERE farmer.id = $1
         AND land.id = $2
         AND farmer.role = 'farmer'
         AND (
           farmer.factory_id = $3
           OR (
             farmer.factory_id IS NULL
             AND lower(regexp_replace(btrim(farmer.factory), '\\s+', ' ', 'g'))
               = lower(regexp_replace(btrim($4), '\\s+', ' ', 'g'))
           )
         )
       LIMIT 1
       FOR SHARE OF farmer, land`,
      [collection.farmerId, collection.teaLandId, factory.id, factory.name],
    );
    if (!farmerLands[0]) {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return { error: 'FARMER_OR_LAND_NOT_FOUND' };
    }

    const { rows } = await db.query(
      `INSERT INTO public.green_leaf_collections (
         collector_id, farmer_id, tea_land_id, factory_id, created_by,
         plucked_date, collection_date, collection_time, weight_kg,
         vehicle_number, factory_destination, leaf_quality, moisture_percentage,
         remarks, factory_review_status
       ) VALUES (
         NULL, $1, $2, $3, $4, $5, $6, $7, $8, NULL, $9, $10, $11, $12, 'pending'
       )
       RETURNING *`,
      [
        farmerLands[0].farmer_id,
        farmerLands[0].tea_land_id,
        factory.id,
        officerId,
        collection.pluckedDate,
        collection.collectionDate,
        collection.collectionTime,
        collection.weight,
        factory.name,
        collection.leafQuality,
        collection.moisture,
        collection.remarks,
      ],
    );

    const assessments = await PhiService.recalculateForLand(
      db,
      farmerLands[0].farmer_id,
      farmerLands[0].tea_land_id,
    );
    const assessment = assessments.find((item) => item.collectionId === rows[0].id);
    if (!assessment) {
      throw new Error('PHI assessment was not produced for the saved self-delivery.');
    }

    await db.query('COMMIT');
    transactionStarted = false;
    return {
      collection: mapCollection({
        ...rows[0],
        factory_review_status: assessment.factoryReviewStatus,
        factory_review_reason: assessment.factoryReviewReason,
        phi_status: assessment.status,
        phi_safe_date: assessment.safeDate,
        phi_limiting_application_id: assessment.limitingApplicationId,
      }),
    };
  } catch (error) {
    if (transactionStarted) await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function reviewForFactory(factory, collectionId, officerId, decision, reason) {
  const db = await pool.connect();
  let transactionStarted = false;

  try {
    await db.query('BEGIN');
    transactionStarted = true;
    const { rows: found } = await db.query(
      `SELECT collection.id, collection.collection_code, collection.farmer_id,
              collection.collector_id, collection.phi_status,
              farmer.full_name AS farmer_name
       FROM public.green_leaf_collections AS collection
       JOIN public.users AS farmer ON farmer.id = collection.farmer_id
       WHERE collection.id = $1
         AND (
           collection.factory_id = $2
           OR (
             collection.factory_id IS NULL
             AND lower(regexp_replace(btrim(collection.factory_destination), '\\s+', ' ', 'g'))
               = lower(regexp_replace(btrim($3), '\\s+', ' ', 'g'))
           )
         )
       LIMIT 1
       FOR UPDATE OF collection`,
      [collectionId, factory.id, factory.name],
    );
    if (!found[0]) {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return null;
    }

    if (decision === 'confirmed' && found[0].phi_status !== 'VALID') {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return { error: 'PHI_NOT_VALID' };
    }

    const { rows } = await db.query(
      `UPDATE public.green_leaf_collections
       SET factory_review_status = $2,
           factory_review_reason = $3,
           factory_reviewed_by = $4,
           factory_reviewed_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [collectionId, decision, reason, officerId],
    );
    const collectionCode = found[0].collection_code ?? collectionId;
    await notifyUsers(
      db,
      [found[0].farmer_id, found[0].collector_id],
      `Green leaf delivery ${decision}: ${collectionCode}`,
      `${found[0].farmer_name}'s delivery ${collectionCode} was ${decision} by the factory. Reason: ${reason}`,
    );

    await db.query('COMMIT');
    transactionStarted = false;
    return {
      collection: mapCollection({
        ...rows[0],
        farmer_name: found[0].farmer_name,
        effective_review_status: decision,
      }),
    };
  } catch (error) {
    if (transactionStarted) await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function create(collectorId, collection) {
  const db = await pool.connect();
  let transactionStarted = false;

  try {
    await db.query('BEGIN');
    transactionStarted = true;

    const { rows: factories } = await db.query(
      `SELECT factory.id AS factory_id
       FROM public.users AS collector
       JOIN public.factories AS factory
         ON (
           collector.factory_id IS NOT NULL
           AND factory.id = collector.factory_id
         )
         OR (
           collector.factory_id IS NULL
           AND collector.factory IS NOT NULL
           AND lower(regexp_replace(btrim(collector.factory), '\\s+', ' ', 'g'))
             = lower(regexp_replace(btrim(factory.name), '\\s+', ' ', 'g'))
         )
       WHERE collector.id = $1
         AND collector.role = 'leaf-collector'`,
      [collectorId],
    );
    if (factories.length !== 1) {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return { error: 'FACTORY_NOT_FOUND' };
    }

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
        collector_id, farmer_id, tea_land_id, factory_id, plucked_date,
        collection_date, collection_time, weight_kg, vehicle_number,
        factory_destination, leaf_quality,
        moisture_percentage, remarks, photo_url
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING *`,
      [
        collectorId,
        assignments[0].farmer_id,
        collection.teaLandId,
        factories[0].factory_id,
        collection.pluckedDate,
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

    const assessments = await PhiService.recalculateForLand(
      db,
      assignments[0].farmer_id,
      collection.teaLandId,
    );
    const assessment = assessments.find(
      (item) => item.collectionId === rows[0].id,
    );
    if (!assessment) {
      throw new Error('PHI assessment was not produced for the saved collection.');
    }

    await db.query('COMMIT');
    transactionStarted = false;
    return {
      collection: mapCollection({
        ...rows[0],
        factory_id: factories[0].factory_id,
        factory_review_status: assessment.factoryReviewStatus,
        factory_review_reason: assessment.factoryReviewReason,
        phi_status: assessment.status,
        phi_safe_date: assessment.safeDate,
        phi_limiting_application_id: assessment.limitingApplicationId,
      }),
    };
  } catch (error) {
    if (transactionStarted) await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

module.exports = {
  create,
  createSelfDelivery,
  findByCollector,
  findDashboardStats,
  findForFactory,
  findOneForFactory,
  findFarmersForFactory,
  findLandsForFactoryFarmer,
  reviewForFactory,
};
