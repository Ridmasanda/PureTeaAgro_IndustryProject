const pool = require('../config/db');
const FactoryProcessingBatch = require('./FactoryProcessingBatch');

function mapDispatch(row) {
  const dispatchBlocked = Boolean(row.dispatch_blocked);
  return {
    id: row.id,
    dispatchCode: row.dispatch_code,
    factoryId: row.factory_id,
    batchId: row.batch_id,
    batchCode: row.batch_code,
    grade: row.grade,
    quantity: Number(row.quantity),
    unit: row.unit,
    destination: row.destination,
    vehicleNumber: row.vehicle_number,
    packedDate: row.packed_date,
    status: row.status,
    remarks: row.remarks ?? '',
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    dispatchBlocked,
  };
}

const dispatchSelect = `SELECT dispatch.*,
                               batch.batch_code,
                               EXISTS (
                                 SELECT 1
                                 FROM public.batch_collections AS link
                                 JOIN public.green_leaf_collections AS collection
                                   ON collection.id = link.green_leaf_collection_id
                                 WHERE link.batch_id = batch.id
                                   AND collection.phi_status IS DISTINCT FROM 'VALID'
                               ) AS dispatch_blocked
                        FROM public.factory_dispatches AS dispatch
                        JOIN public.processing_batches AS batch
                          ON batch.id = dispatch.batch_id`;

async function findDispatches(factory, filters) {
  const values = [factory.id];
  const conditions = ['dispatch.factory_id = $1'];
  if (filters.search) {
    values.push(`%${filters.search}%`);
    conditions.push(`(
      dispatch.dispatch_code ILIKE $${values.length}
      OR batch.batch_code ILIKE $${values.length}
      OR dispatch.destination ILIKE $${values.length}
    )`);
  }
  if (filters.dateFrom) {
    values.push(filters.dateFrom);
    conditions.push(`dispatch.packed_date >= $${values.length}::DATE`);
  }
  if (filters.dateTo) {
    values.push(filters.dateTo);
    conditions.push(`dispatch.packed_date <= $${values.length}::DATE`);
  }
  if (filters.grade) {
    values.push(filters.grade);
    conditions.push(`lower(dispatch.grade) = lower($${values.length})`);
  }

  const { rows } = await pool.query(
    `${dispatchSelect}
     WHERE ${conditions.join('\n AND ')}
     ORDER BY dispatch.packed_date DESC, dispatch.created_at DESC, dispatch.id`,
    values,
  );
  return rows.map(mapDispatch);
}

async function findDispatch(factory, dispatchId) {
  const { rows } = await pool.query(
    `${dispatchSelect}
     WHERE dispatch.factory_id = $1 AND dispatch.id = $2
     LIMIT 1`,
    [factory.id, dispatchId],
  );
  return rows[0] ? mapDispatch(rows[0]) : null;
}

async function findEligibleBatches(factory) {
  const { rows } = await pool.query(
    `SELECT batch.id, batch.batch_code, batch.manufactured_date,
            batch.output_weight_kg,
            COALESCE(SUM(dispatch.quantity), 0) AS reserved_weight_kg
     FROM public.processing_batches AS batch
     LEFT JOIN public.factory_dispatches AS dispatch
       ON dispatch.batch_id = batch.id
     WHERE batch.factory_id = $1
       AND batch.current_stage = 'Completed'
       AND batch.status = 'Completed'
       AND batch.output_weight_kg IS NOT NULL
       AND NOT EXISTS (
         SELECT 1
         FROM public.batch_collections AS link
         JOIN public.green_leaf_collections AS collection
           ON collection.id = link.green_leaf_collection_id
         WHERE link.batch_id = batch.id
           AND collection.phi_status IS DISTINCT FROM 'VALID'
       )
     GROUP BY batch.id
     HAVING batch.output_weight_kg > COALESCE(SUM(dispatch.quantity), 0)
     ORDER BY batch.manufactured_date DESC, batch.batch_code`,
    [factory.id],
  );
  return rows.map((row) => ({
    id: row.id,
    batchCode: row.batch_code,
    manufacturedDate: row.manufactured_date,
    outputWeightKg: Number(row.output_weight_kg),
    reservedWeightKg: Number(row.reserved_weight_kg),
    remainingWeightKg: Number(row.output_weight_kg) - Number(row.reserved_weight_kg),
  }));
}

async function lockEligibleBatch(db, factory, batchId) {
  const { rows } = await db.query(
    `SELECT id, output_weight_kg
     FROM public.processing_batches
     WHERE id = $1
       AND factory_id = $2
       AND current_stage = 'Completed'
       AND status = 'Completed'
       AND output_weight_kg IS NOT NULL
     LIMIT 1
     FOR UPDATE`,
    [batchId, factory.id],
  );
  if (!rows[0]) return { error: 'BATCH_NOT_DISPATCHABLE' };

  const dispatchBlocked = await FactoryProcessingBatch.isDispatchBlocked(
    db,
    batchId,
    { lockCollections: true },
  );
  if (dispatchBlocked) return { error: 'PHI_BLOCKED' };
  return { batch: rows[0] };
}

async function createDispatch(factory, officerId, input) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const eligible = await lockEligibleBatch(db, factory, input.batchId);
    if (eligible.error) {
      await db.query('ROLLBACK');
      return eligible;
    }

    const { rows: reservedRows } = await db.query(
      `SELECT COALESCE(SUM(quantity), 0) AS reserved_weight_kg
       FROM public.factory_dispatches
       WHERE batch_id = $1`,
      [input.batchId],
    );
    const remainingWeightKg = Number(eligible.batch.output_weight_kg)
      - Number(reservedRows[0].reserved_weight_kg);
    if (input.quantity > remainingWeightKg) {
      await db.query('ROLLBACK');
      return {
        error: 'INSUFFICIENT_BATCH_WEIGHT',
        remainingWeightKg: Math.max(remainingWeightKg, 0),
      };
    }

    const { rows } = await db.query(
      `INSERT INTO public.factory_dispatches (
         factory_id, batch_id, grade, quantity, unit, destination,
         vehicle_number, packed_date, status, remarks, created_by
       ) VALUES ($1, $2, $3, $4, 'kg', $5, $6, $7::DATE, 'Pending', $8, $9)
       RETURNING id`,
      [
        factory.id,
        input.batchId,
        input.grade,
        input.quantity,
        input.destination,
        input.vehicleNumber,
        input.packedDate,
        input.remarks,
        officerId,
      ],
    );
    await db.query('COMMIT');
    return { dispatch: await findDispatch(factory, rows[0].id) };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function markDispatched(factory, dispatchId) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows: initialRows } = await db.query(
      `SELECT batch_id
       FROM public.factory_dispatches
       WHERE id = $1 AND factory_id = $2
       LIMIT 1`,
      [dispatchId, factory.id],
    );
    if (!initialRows[0]) {
      await db.query('ROLLBACK');
      return { error: 'DISPATCH_NOT_FOUND' };
    }

    const eligible = await lockEligibleBatch(db, factory, initialRows[0].batch_id);
    if (eligible.error) {
      await db.query('ROLLBACK');
      return eligible;
    }

    const { rows: dispatchRows } = await db.query(
      `SELECT id, status
       FROM public.factory_dispatches
       WHERE id = $1 AND factory_id = $2
       LIMIT 1
       FOR UPDATE`,
      [dispatchId, factory.id],
    );
    if (!dispatchRows[0]) {
      await db.query('ROLLBACK');
      return { error: 'DISPATCH_NOT_FOUND' };
    }
    if (dispatchRows[0].status !== 'Pending') {
      await db.query('ROLLBACK');
      return { error: 'DISPATCH_NOT_PENDING' };
    }

    await db.query(
      `UPDATE public.factory_dispatches
       SET status = 'Dispatched', updated_at = NOW()
       WHERE id = $1 AND factory_id = $2`,
      [dispatchId, factory.id],
    );
    await db.query('COMMIT');
    return { dispatch: await findDispatch(factory, dispatchId) };
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

module.exports = {
  findDispatches,
  findDispatch,
  findEligibleBatches,
  createDispatch,
  markDispatched,
};
