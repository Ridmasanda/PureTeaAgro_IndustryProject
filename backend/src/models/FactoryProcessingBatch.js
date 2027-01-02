const pool = require('../config/db');
const { stages } = require('../validation/factory-processing-batches');

function mapSource(row) {
  return {
    collectionId: row.green_leaf_collection_id ?? row.id,
    collectionCode: row.collection_code ?? null,
    farmerId: row.farmer_id,
    farmerName: row.farmer_name,
    landName: row.land_name,
    sourceName: row.source_name ?? null,
    collectionDate: row.collection_date,
    weightKg: Number(row.weight_kg ?? row.quantity_kg),
    quantityKg: Number(row.quantity_kg),
    phiStatus: row.phi_status ?? 'UNVERIFIED',
  };
}

function mapHistory(row) {
  return {
    id: row.id,
    stage: row.stage,
    recordedAt: row.recorded_at,
    quantityKg: Number(row.quantity_kg),
    remarks: row.remarks ?? '',
    recordedBy: row.recorded_by,
    recordedByName: row.recorded_by_name,
  };
}

function mapBatch(row, sourceCollections = [], stageHistory = []) {
  const phiIssue = Boolean(row.phi_issue);
  return {
    id: row.id,
    batchCode: row.batch_code,
    factoryId: row.factory_id,
    manufacturedDate: row.manufactured_date,
    responsibleOfficerId: row.responsible_officer_id,
    responsibleOfficerName: row.responsible_officer_name,
    currentStage: row.current_stage,
    status: row.status,
    inputWeightKg: Number(row.input_weight_kg),
    outputWeightKg: row.output_weight_kg === null ? null : Number(row.output_weight_kg),
    currentQuantityKg: Number(row.current_quantity_kg ?? row.input_weight_kg),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    phiIssue,
    dispatchBlocked: phiIssue,
    sourceCollections,
    stageHistory,
  };
}

const batchSelect = `SELECT batch.*,
                            officer.full_name AS responsible_officer_name,
                            current_history.quantity_kg AS current_quantity_kg,
                            EXISTS (
                              SELECT 1
                              FROM public.batch_collections AS link
                              JOIN public.green_leaf_collections AS collection
                                ON collection.id = link.green_leaf_collection_id
                              WHERE link.batch_id = batch.id
                                AND collection.phi_status IS DISTINCT FROM 'VALID'
                            ) AS phi_issue
                     FROM public.processing_batches AS batch
                     JOIN public.users AS officer
                       ON officer.id = batch.responsible_officer_id
                     LEFT JOIN LATERAL (
                       SELECT history.quantity_kg
                       FROM public.batch_stage_history AS history
                       WHERE history.batch_id = batch.id
                         AND history.stage = batch.current_stage
                       LIMIT 1
                     ) AS current_history ON TRUE`;

async function findBatchSources(db, batchIds) {
  if (batchIds.length === 0) return [];
  const { rows } = await db.query(
    `SELECT link.batch_id, link.green_leaf_collection_id, link.quantity_kg,
            collection.collection_code, collection.collection_date,
            collection.weight_kg, collection.phi_status,
            farmer.id AS farmer_id, farmer.full_name AS farmer_name,
            land.land_name, collector.full_name AS source_name
     FROM public.batch_collections AS link
     JOIN public.green_leaf_collections AS collection
       ON collection.id = link.green_leaf_collection_id
     JOIN public.users AS farmer ON farmer.id = collection.farmer_id
     JOIN public.tea_lands AS land ON land.id = collection.tea_land_id
     LEFT JOIN public.users AS collector ON collector.id = collection.collector_id
     WHERE link.batch_id = ANY($1::UUID[])
     ORDER BY collection.collection_date, collection.id`,
    [batchIds],
  );
  return rows;
}

async function isDispatchBlocked(db, batchId, { lockCollections = false } = {}) {
  const { rows } = await db.query(
    `SELECT collection.id, collection.phi_status
     FROM public.batch_collections AS link
     JOIN public.green_leaf_collections AS collection
       ON collection.id = link.green_leaf_collection_id
     WHERE link.batch_id = $1
     ORDER BY collection.id
     ${lockCollections ? 'FOR SHARE OF collection' : ''}`,
    [batchId],
  );
  return rows.some((row) => row.phi_status !== 'VALID');
}

async function findBatches(factory) {
  const { rows } = await pool.query(
    `${batchSelect}
     WHERE batch.factory_id = $1
     ORDER BY batch.created_at DESC, batch.id DESC`,
    [factory.id],
  );
  if (rows.length === 0) return [];
  const sourceRows = await findBatchSources(pool, rows.map((row) => row.id));
  const sourcesByBatch = new Map();
  for (const row of sourceRows) {
    const sources = sourcesByBatch.get(row.batch_id) ?? [];
    sources.push(mapSource(row));
    sourcesByBatch.set(row.batch_id, sources);
  }
  return rows.map((row) => mapBatch(row, sourcesByBatch.get(row.id) ?? []));
}

async function findBatch(factory, batchId) {
  const { rows } = await pool.query(
    `${batchSelect}
     WHERE batch.factory_id = $1 AND batch.id = $2
     LIMIT 1`,
    [factory.id, batchId],
  );
  if (!rows[0]) return null;

  const sourceRows = await findBatchSources(pool, [batchId]);
  const { rows: historyRows } = await pool.query(
    `SELECT history.id, history.stage, history.recorded_at,
            history.quantity_kg, history.remarks, history.recorded_by,
            officer.full_name AS recorded_by_name
     FROM public.batch_stage_history AS history
     JOIN public.users AS officer ON officer.id = history.recorded_by
     WHERE history.batch_id = $1
     ORDER BY array_position(
       ARRAY['Withering', 'Rolling', 'Fermentation', 'Drying', 'Sorting', 'Completed'],
       history.stage
     )`,
    [batchId],
  );
  return mapBatch(
    rows[0],
    sourceRows.map(mapSource),
    historyRows.map(mapHistory),
  );
}

async function findEligibleCollections(factory) {
  const { rows } = await pool.query(
    `SELECT collection.id, collection.collection_code, collection.collection_date,
            collection.weight_kg, farmer.id AS farmer_id,
            farmer.full_name AS farmer_name, land.land_name,
            collector.full_name AS source_name,
            COALESCE(used.quantity_kg, 0) AS used_weight_kg,
            collection.weight_kg - COALESCE(used.quantity_kg, 0) AS remaining_weight_kg
     FROM public.green_leaf_collections AS collection
     JOIN public.users AS farmer
       ON farmer.id = collection.farmer_id
      AND farmer.role = 'farmer'
     JOIN public.tea_lands AS land
       ON land.id = collection.tea_land_id
      AND land.farmer_id = farmer.id
     LEFT JOIN public.users AS collector ON collector.id = collection.collector_id
     LEFT JOIN LATERAL (
       SELECT SUM(link.quantity_kg) AS quantity_kg
       FROM public.batch_collections AS link
       WHERE link.green_leaf_collection_id = collection.id
     ) AS used ON TRUE
     WHERE collection.factory_review_status = 'confirmed'
       AND collection.phi_status = 'VALID'
       AND (
         collection.factory_id = $1
         OR (
           collection.factory_id IS NULL
           AND lower(regexp_replace(btrim(collection.factory_destination), '\\s+', ' ', 'g'))
             = lower(regexp_replace(btrim($2), '\\s+', ' ', 'g'))
         )
       )
       AND collection.weight_kg > COALESCE(used.quantity_kg, 0)
     ORDER BY collection.collection_date DESC, collection.created_at DESC, collection.id`,
    [factory.id, factory.name],
  );
  return rows.map((row) => ({
    id: row.id,
    collectionCode: row.collection_code ?? null,
    farmerId: row.farmer_id,
    farmerName: row.farmer_name,
    landName: row.land_name,
    sourceName: row.source_name ?? null,
    collectionDate: row.collection_date,
    weightKg: Number(row.weight_kg),
    usedWeightKg: Number(row.used_weight_kg),
    remainingWeightKg: Number(row.remaining_weight_kg),
    phiStatus: 'VALID',
    factoryReviewStatus: 'confirmed',
  }));
}

async function createBatch(factory, officerId, batch) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows: collectionRows } = await db.query(
      `      SELECT collection.id, collection.weight_kg
       FROM public.green_leaf_collections AS collection
      JOIN public.users AS farmer
        ON farmer.id = collection.farmer_id
       AND farmer.role = 'farmer'
      JOIN public.tea_lands AS land
        ON land.id = collection.tea_land_id
       AND land.farmer_id = farmer.id
       WHERE collection.id = $1
         AND collection.factory_review_status = 'confirmed'
         AND collection.phi_status = 'VALID'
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
      [batch.collectionId, factory.id, factory.name],
    );
    if (!collectionRows[0]) {
      await db.query('ROLLBACK');
      return { error: 'COLLECTION_NOT_ELIGIBLE' };
    }

    const { rows: usedRows } = await db.query(
      `SELECT COALESCE(SUM(quantity_kg), 0) AS used_weight_kg
       FROM public.batch_collections
       WHERE green_leaf_collection_id = $1`,
      [batch.collectionId],
    );
    const remaining = Number(collectionRows[0].weight_kg) - Number(usedRows[0].used_weight_kg);
    if (batch.quantityKg > remaining) {
      await db.query('ROLLBACK');
      return { error: 'INSUFFICIENT_REMAINING_WEIGHT', remainingWeightKg: Math.max(remaining, 0) };
    }

    const { rows: batchRows } = await db.query(
      `INSERT INTO public.processing_batches (
         factory_id, manufactured_date, responsible_officer_id,
         current_stage, status, input_weight_kg, created_by
       ) VALUES ($1, $2::DATE, $3, 'Withering', 'Processing', $4, $3)
       RETURNING id`,
      [factory.id, batch.manufacturedDate, officerId, batch.quantityKg],
    );
    const batchId = batchRows[0].id;

    await db.query(
      `INSERT INTO public.batch_collections (
         batch_id, green_leaf_collection_id, quantity_kg
       ) VALUES ($1, $2, $3)`,
      [batchId, batch.collectionId, batch.quantityKg],
    );
    await db.query(
      `INSERT INTO public.batch_stage_history (
         batch_id, stage, recorded_at, quantity_kg, recorded_by
       ) VALUES (
         $1, 'Withering',
         (($2::DATE)::TIMESTAMP AT TIME ZONE 'Asia/Colombo'),
         $3, $4
       )`,
      [batchId, batch.manufacturedDate, batch.quantityKg, officerId],
    );
    await db.query('COMMIT');
    return { batch: await findBatch(factory, batchId) };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function updateStage(factory, officerId, batchId, input) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows: batchRows } = await db.query(
      `SELECT id, current_stage, status
       FROM public.processing_batches
       WHERE id = $1 AND factory_id = $2
       LIMIT 1
       FOR UPDATE`,
      [batchId, factory.id],
    );
    const batch = batchRows[0];
    if (!batch) {
      await db.query('ROLLBACK');
      return { error: 'BATCH_NOT_FOUND' };
    }
    if (batch.status === 'Completed' || batch.current_stage === 'Completed') {
      await db.query('ROLLBACK');
      return { error: 'BATCH_COMPLETED' };
    }

    const currentIndex = stages.indexOf(batch.current_stage);
    const nextStage = stages[currentIndex + 1];
    if (currentIndex < 0 || !nextStage) {
      throw new Error(`Processing batch ${batchId} has an invalid current stage.`);
    }

    const { rows: historyRows } = await db.query(
      `SELECT recorded_at, quantity_kg
       FROM public.batch_stage_history
       WHERE batch_id = $1 AND stage = $2
       LIMIT 1
       FOR UPDATE`,
      [batchId, batch.current_stage],
    );
    const previousStage = historyRows[0];
    if (!previousStage) {
      throw new Error(`Processing batch ${batchId} has no history for its current stage.`);
    }
    if (new Date(input.recordedAt).getTime() < new Date(previousStage.recorded_at).getTime()) {
      await db.query('ROLLBACK');
      return { error: 'STAGE_TIME_OUT_OF_ORDER' };
    }
    if (new Date(input.recordedAt).getTime() > Date.now()) {
      await db.query('ROLLBACK');
      return { error: 'STAGE_TIME_IN_FUTURE' };
    }
    if (input.quantityKg > Number(previousStage.quantity_kg)) {
      await db.query('ROLLBACK');
      return {
        error: 'STAGE_QUANTITY_EXCEEDS_PREVIOUS',
        previousQuantityKg: Number(previousStage.quantity_kg),
      };
    }

    await db.query(
      `INSERT INTO public.batch_stage_history (
         batch_id, stage, recorded_at, quantity_kg, remarks, recorded_by
       ) VALUES ($1, $2, $3::TIMESTAMPTZ, $4, $5, $6)`,
      [batchId, nextStage, input.recordedAt, input.quantityKg, input.remarks, officerId],
    );
    const completed = nextStage === 'Completed';
    await db.query(
      `UPDATE public.processing_batches
       SET current_stage = $3,
           status = $4,
           output_weight_kg = $5,
           updated_at = NOW()
       WHERE id = $1 AND factory_id = $2`,
      [
        batchId,
        factory.id,
        nextStage,
        completed ? 'Completed' : 'Processing',
        completed ? input.quantityKg : null,
      ],
    );
    await db.query('COMMIT');
    return { batch: await findBatch(factory, batchId) };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

module.exports = {
  findBatches,
  findBatch,
  findEligibleCollections,
  createBatch,
  updateStage,
  isDispatchBlocked,
};
