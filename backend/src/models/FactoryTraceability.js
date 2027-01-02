const pool = require('../config/db');

const collectionScope = `(
  collection.factory_id = $1
  OR (
    collection.factory_id IS NULL
    AND lower(regexp_replace(btrim(collection.factory_destination), '\\s+', ' ', 'g'))
      = lower(regexp_replace(btrim($2), '\\s+', ' ', 'g'))
  )
)`;

async function findTraceability(factory, inputCode) {
  const code = inputCode.trim().toUpperCase();
  let matchedType = null;
  let matchedCode = null;
  let matchedCollectionId = null;
  let initialBatchIds = [];

  const { rows: dispatchMatches } = await pool.query(
    `SELECT dispatch.dispatch_code, dispatch.batch_id
     FROM public.factory_dispatches AS dispatch
     WHERE dispatch.factory_id = $1
       AND upper(dispatch.dispatch_code) = $2
     LIMIT 1`,
    [factory.id, code],
  );
  if (dispatchMatches[0]) {
    matchedType = 'dispatch';
    matchedCode = dispatchMatches[0].dispatch_code;
    initialBatchIds = [dispatchMatches[0].batch_id];
  } else {
    const { rows: batchMatches } = await pool.query(
      `SELECT batch.id, batch.batch_code
       FROM public.processing_batches AS batch
       WHERE batch.factory_id = $1
         AND upper(batch.batch_code) = $2
       LIMIT 1`,
      [factory.id, code],
    );
    if (batchMatches[0]) {
      matchedType = 'batch';
      matchedCode = batchMatches[0].batch_code;
      initialBatchIds = [batchMatches[0].id];
    } else {
      const { rows: collectionMatches } = await pool.query(
        `SELECT collection.id, collection.collection_code
         FROM public.green_leaf_collections AS collection
         WHERE ${collectionScope}
           AND upper(collection.collection_code) = $3
         LIMIT 1`,
        [factory.id, factory.name, code],
      );
      if (collectionMatches[0]) {
        matchedType = 'collection';
        matchedCode = collectionMatches[0].collection_code;
        matchedCollectionId = collectionMatches[0].id;
        const { rows: linkedBatches } = await pool.query(
          `SELECT DISTINCT batch.id
           FROM public.batch_collections AS link
           JOIN public.processing_batches AS batch ON batch.id = link.batch_id
           WHERE link.green_leaf_collection_id = $1
             AND batch.factory_id = $2
           ORDER BY batch.id`,
          [matchedCollectionId, factory.id],
        );
        initialBatchIds = linkedBatches.map((row) => row.id);
      }
    }
  }

  if (!matchedType) return null;

  const { rows: batches } = await pool.query(
    `SELECT batch.id, batch.batch_code,
            batch.manufactured_date::TEXT AS manufactured_date,
            batch.current_stage, batch.status,
            batch.input_weight_kg, batch.output_weight_kg
     FROM public.processing_batches AS batch
     WHERE batch.factory_id = $1 AND batch.id = ANY($2::UUID[])
     ORDER BY batch.manufactured_date DESC, batch.batch_code`,
    [factory.id, initialBatchIds],
  );
  const batchIds = batches.map((row) => row.id);

  const { rows: collections } = await pool.query(
    `SELECT DISTINCT collection.id, collection.collection_code, collection.farmer_id,
            farmer.full_name AS farmer_name, farmer.farmer_code,
            collection.tea_land_id, land.land_name, land.registration_number,
            land.location AS land_location, land.address AS land_address,
            collection.sector_id, sector.name AS sector_name,
            collection.collection_date::TEXT AS collection_date,
            collection.plucked_date::TEXT AS plucked_date,
            collection.weight_kg, collection.phi_status,
            collection.phi_safe_date::TEXT AS phi_safe_date,
            collection.factory_review_status,
            collection.factory_review_reason
     FROM public.green_leaf_collections AS collection
     JOIN public.users AS farmer ON farmer.id = collection.farmer_id
     JOIN public.tea_lands AS land
       ON land.id = collection.tea_land_id
      AND land.farmer_id = farmer.id
     LEFT JOIN public.tea_land_sectors AS sector
       ON sector.id = collection.sector_id
      AND sector.tea_land_id = land.id
     LEFT JOIN public.batch_collections AS link
       ON link.green_leaf_collection_id = collection.id
     LEFT JOIN public.processing_batches AS batch
       ON batch.id = link.batch_id
     WHERE ${collectionScope}
       AND (
         collection.id = $3
         OR batch.id = ANY($4::UUID[])
       )
     ORDER BY collection.collection_date DESC, collection.collection_code`,
    [factory.id, factory.name, matchedCollectionId, batchIds],
  );
  const collectionIds = collections.map((row) => row.id);
  const landIds = [...new Set(collections.map((row) => row.tea_land_id))];

  const { rows: sprayRecords } = collectionIds.length === 0
    ? { rows: [] }
    : await pool.query(
      `SELECT DISTINCT application.id, application.farmer_id, application.tea_land_id,
              land.land_name, application.chemical_type, application.product_name,
              application.quantity, application.unit,
              application.application_date::TEXT AS application_date,
              application.phi_days,
              COALESCE(application.phi_days, approved.phi_days) AS effective_phi_days,
              CASE
                WHEN COALESCE(application.phi_days, approved.phi_days) IS NULL THEN NULL
                ELSE application.application_date
                     + COALESCE(application.phi_days, approved.phi_days)
              END::TEXT AS phi_safe_date,
              application.status,
              COALESCE((
                SELECT JSONB_AGG(JSONB_BUILD_OBJECT('id', sector.id, 'name', sector.name)
                                 ORDER BY sector.name)
                FROM public.agrochemical_application_sectors AS app_sector
                JOIN public.tea_land_sectors AS sector
                  ON sector.id = app_sector.sector_id
                WHERE app_sector.application_id = application.id
              ), '[]'::JSONB) AS sectors
       FROM public.agrochemical_applications AS application
       JOIN public.green_leaf_collections AS collection
         ON collection.id = ANY($1::UUID[])
        AND collection.farmer_id = application.farmer_id
        AND collection.tea_land_id = application.tea_land_id
       JOIN public.tea_lands AS land ON land.id = application.tea_land_id
       LEFT JOIN public.approved_agrochemicals AS approved
         ON approved.chemical_type = application.chemical_type
        AND approved.product_name = application.product_name
       WHERE (
         collection.sector_id IS NULL
         OR NOT EXISTS (
           SELECT 1
           FROM public.agrochemical_application_sectors AS any_sector
           WHERE any_sector.application_id = application.id
         )
         OR EXISTS (
           SELECT 1
           FROM public.agrochemical_application_sectors AS matching_sector
           WHERE matching_sector.application_id = application.id
             AND matching_sector.sector_id = collection.sector_id
         )
       )
       ORDER BY application.application_date DESC, application.created_at DESC`,
      [collectionIds],
    );

  const { rows: inspections } = landIds.length === 0
    ? { rows: [] }
    : await pool.query(
      `SELECT visit.id, visit.visit_code, visit.inspector_id,
              inspector.full_name AS inspector_name, visit.farmer_id,
              farmer.full_name AS farmer_name, visit.tea_land_id,
              land.land_name, visit.visit_date::TEXT AS visit_date,
              TO_CHAR(visit.visit_time, 'HH24:MI') AS visit_time,
              visit.advice_category, visit.advice_text,
              visit.follow_up_required, visit.next_visit_date::TEXT AS next_visit_date,
              visit.status, visit.record_status
       FROM public.visits AS visit
       JOIN public.users AS inspector ON inspector.id = visit.inspector_id
       JOIN public.users AS farmer ON farmer.id = visit.farmer_id
       JOIN public.tea_lands AS land
         ON land.id = visit.tea_land_id
        AND land.farmer_id = visit.farmer_id
       WHERE visit.tea_land_id = ANY($1::UUID[])
       ORDER BY visit.visit_date DESC, visit.created_at DESC, visit.id`,
      [landIds],
    );

  const { rows: dispatches } = batchIds.length === 0
    ? { rows: [] }
    : await pool.query(
      `SELECT dispatch.id, dispatch.dispatch_code, dispatch.batch_id,
              batch.batch_code, dispatch.grade, dispatch.quantity, dispatch.unit,
              dispatch.destination, dispatch.vehicle_number,
              dispatch.packed_date::TEXT AS packed_date, dispatch.status,
              dispatch.remarks, dispatch.created_at
       FROM public.factory_dispatches AS dispatch
       JOIN public.processing_batches AS batch ON batch.id = dispatch.batch_id
       WHERE dispatch.factory_id = $1
         AND batch.factory_id = $1
         AND dispatch.batch_id = ANY($2::UUID[])
       ORDER BY dispatch.packed_date DESC, dispatch.dispatch_code`,
      [factory.id, batchIds],
    );

  return {
    matchedType,
    matchedCode,
    batches: batches.map((row) => ({
      ...row,
      input_weight_kg: Number(row.input_weight_kg),
      output_weight_kg: row.output_weight_kg === null ? null : Number(row.output_weight_kg),
    })),
    dispatches: dispatches.map((row) => ({
      ...row,
      quantity: Number(row.quantity),
    })),
    collections: collections.map((row) => ({
      ...row,
      weight_kg: Number(row.weight_kg),
    })),
    sprayRecords: sprayRecords.map((row) => ({
      ...row,
      quantity: Number(row.quantity),
      effective_phi_days: row.effective_phi_days === null ? null : Number(row.effective_phi_days),
    })),
    inspections,
  };
}

module.exports = { findTraceability };
