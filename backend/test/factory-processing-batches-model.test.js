const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const FactoryProcessingBatch = require('../src/models/FactoryProcessingBatch');

const factory = { id: '42000000-0000-4000-8000-000000000001', name: 'Hatton Factory' };
const officerId = '42000000-0000-4000-8000-000000000002';
const batchId = '42000000-0000-4000-8000-000000000003';
const collectionId = '42000000-0000-4000-8000-000000000004';

function batchRow(overrides = {}) {
  return {
    id: batchId,
    batch_code: 'BATCH-00001',
    factory_id: factory.id,
    manufactured_date: '2027-01-02',
    responsible_officer_id: officerId,
    responsible_officer_name: 'Factory Officer',
    current_stage: 'Withering',
    status: 'Processing',
    input_weight_kg: '80',
    output_weight_kg: null,
    current_quantity_kg: '80',
    created_by: officerId,
    created_at: '2027-01-02T05:00:00.000Z',
    updated_at: '2027-01-02T05:00:00.000Z',
    phi_issue: false,
    ...overrides,
  };
}

function sourceRow(overrides = {}) {
  return {
    batch_id: batchId,
    green_leaf_collection_id: collectionId,
    collection_code: 'COL-00001',
    collection_date: '2027-01-02',
    weight_kg: '100',
    phi_status: 'VALID',
    quantity_kg: '80',
    farmer_id: 'farmer-id',
    farmer_name: 'Farmer Name',
    land_name: 'North Tea Land',
    source_name: 'Leaf Collector',
    ...overrides,
  };
}

function historyRow(stage = 'Withering', quantity = '80', recordedAt = '2027-01-02T00:00:00.000Z') {
  return {
    id: '42000000-0000-4000-8000-000000000005',
    stage,
    recorded_at: recordedAt,
    quantity_kg: quantity,
    remarks: null,
    recorded_by: officerId,
    recorded_by_name: 'Factory Officer',
  };
}

function setBatchReadback(
  poolQuery,
  row = batchRow(),
  sources = [sourceRow()],
  history = [historyRow()],
) {
  return async (text, values) => {
    if (text.includes('SELECT batch.*')) return { rows: [row] };
    if (text.includes('FROM public.batch_collections AS link')) {
      return { rows: sources };
    }
    if (text.includes('SELECT history.id')) return { rows: history };
    return poolQuery(text, values);
  };
}

test('batch creation locks the eligible source, reserves remaining weight, and starts Withering', async (t) => {
  const originalQuery = pool.query;
  const originalConnect = pool.connect;
  t.after(() => {
    pool.query = originalQuery;
    pool.connect = originalConnect;
  });

  const clientQueries = [];
  const client = {
    async query(text, values) {
      clientQueries.push({ text, values });
      if (text.includes('SELECT collection.id')) return { rows: [{ id: collectionId, weight_kg: '100' }] };
      if (text.includes('SUM(quantity_kg)')) return { rows: [{ used_weight_kg: '25' }] };
      if (text.includes('INSERT INTO public.processing_batches')) return { rows: [{ id: batchId }] };
      return { rows: [] };
    },
    release() {},
  };
  pool.connect = async () => client;
  pool.query = setBatchReadback(
    originalQuery,
    batchRow({ input_weight_kg: '75', current_quantity_kg: '75' }),
    [sourceRow({ quantity_kg: '75' })],
    [historyRow('Withering', '75')],
  );

  const result = await FactoryProcessingBatch.createBatch(factory, officerId, {
    collectionId,
    quantityKg: 75,
    manufacturedDate: '2027-01-02',
  });

  assert.equal(result.batch.batchCode, 'BATCH-00001');
  assert.equal(result.batch.currentStage, 'Withering');
  assert.equal(result.batch.sourceCollections[0].quantityKg, 75);
  const collectionLock = clientQueries.find(({ text }) => text.includes('SELECT collection.id'));
  assert.match(collectionLock.text, /factory_review_status = 'confirmed'/);
  assert.match(collectionLock.text, /phi_status = 'VALID'/);
  assert.match(collectionLock.text, /FOR UPDATE OF collection/);
  const insertBatch = clientQueries.find(({ text }) => text.includes('INSERT INTO public.processing_batches'));
  assert.deepEqual(insertBatch.values, [factory.id, '2027-01-02', officerId, 75]);
  const initialHistory = clientQueries.find(({ text }) => text.includes('INSERT INTO public.batch_stage_history'));
  assert.deepEqual(initialHistory.values, [batchId, '2027-01-02', 75, officerId]);
  assert.ok(clientQueries.some(({ text }) => text.includes('INSERT INTO public.batch_collections')));
});

test('batch creation rejects overuse after locking and recounting reservations', async (t) => {
  const originalConnect = pool.connect;
  t.after(() => {
    pool.connect = originalConnect;
  });
  const queries = [];
  pool.connect = async () => ({
    async query(text) {
      queries.push(text);
      if (text.includes('SELECT collection.id')) return { rows: [{ id: collectionId, weight_kg: '100' }] };
      if (text.includes('SUM(quantity_kg)')) return { rows: [{ used_weight_kg: '25' }] };
      return { rows: [] };
    },
    release() {},
  });

  const result = await FactoryProcessingBatch.createBatch(factory, officerId, {
    collectionId,
    quantityKg: 75.001,
    manufacturedDate: '2027-01-02',
  });

  assert.deepEqual(result, { error: 'INSUFFICIENT_REMAINING_WEIGHT', remainingWeightKg: 75 });
  assert.ok(queries.includes('ROLLBACK'));
  assert.equal(queries.some((query) => query.includes('INSERT INTO public.processing_batches')), false);
});

test('batch creation rejects unconfirmed, PHI-invalid, and foreign-factory collections', async (t) => {
  const originalConnect = pool.connect;
  t.after(() => {
    pool.connect = originalConnect;
  });
  let lockQuery;
  pool.connect = async () => ({
    async query(text) {
      if (text.includes('SELECT collection.id')) {
        lockQuery = text;
        return { rows: [] };
      }
      return { rows: [] };
    },
    release() {},
  });

  const result = await FactoryProcessingBatch.createBatch(factory, officerId, {
    collectionId,
    quantityKg: 5,
    manufacturedDate: '2027-01-02',
  });

  assert.deepEqual(result, { error: 'COLLECTION_NOT_ELIGIBLE' });
  assert.match(lockQuery, /factory_id = \$2/);
  assert.match(lockQuery, /factory_review_status = 'confirmed'/);
  assert.match(lockQuery, /phi_status = 'VALID'/);
});

test('stage updates derive exactly the next stage and preserve transaction history', async (t) => {
  const originalQuery = pool.query;
  const originalConnect = pool.connect;
  t.after(() => {
    pool.query = originalQuery;
    pool.connect = originalConnect;
  });
  const previousTime = new Date(Date.now() - 5 * 60_000);
  const eventTime = new Date(Date.now() - 60_000);
  const clientQueries = [];
  const client = {
    async query(text, values) {
      clientQueries.push({ text, values });
      if (text.includes('SELECT id, current_stage, status')) {
        return { rows: [{ id: batchId, current_stage: 'Withering', status: 'Processing' }] };
      }
      if (text.includes('SELECT recorded_at, quantity_kg')) {
        return { rows: [{ recorded_at: previousTime, quantity_kg: '80' }] };
      }
      return { rows: [] };
    },
    release() {},
  };
  pool.connect = async () => client;
  pool.query = setBatchReadback(originalQuery, batchRow({
    current_stage: 'Rolling',
    current_quantity_kg: '70',
  }));

  const updated = await FactoryProcessingBatch.updateStage(factory, officerId, batchId, {
    recordedAt: eventTime.toISOString(),
    quantityKg: 70,
    remarks: 'Rolled',
  });

  assert.equal(updated.batch.currentStage, 'Rolling');
  const historyInsert = clientQueries.find(({ text }) => text.includes('INSERT INTO public.batch_stage_history'));
  assert.equal(historyInsert.values[1], 'Rolling');
  const batchUpdate = clientQueries.find(({ text }) => text.includes('UPDATE public.processing_batches'));
  assert.deepEqual(batchUpdate.values, [batchId, factory.id, 'Rolling', 'Processing', null]);
});

test('stage updates reject backward time, over-quantity, completed batches, and foreign-factory batches', async (t) => {
  const originalConnect = pool.connect;
  t.after(() => {
    pool.connect = originalConnect;
  });

  async function run(batchRows, historyRows, input) {
    const queries = [];
    pool.connect = async () => ({
      async query(text) {
        queries.push(text);
        if (text.includes('SELECT id, current_stage, status')) return { rows: batchRows };
        if (text.includes('SELECT recorded_at, quantity_kg')) return { rows: historyRows };
        return { rows: [] };
      },
      release() {},
    });
    const result = await FactoryProcessingBatch.updateStage(factory, officerId, batchId, input);
    return { result, queries };
  }

  const oldTime = new Date(Date.now() - 3 * 60_000).toISOString();
  const laterTime = new Date(Date.now() - 60_000).toISOString();
  const previousTime = new Date(Date.now() - 2 * 60_000);

  const backward = await run(
    [{ id: batchId, current_stage: 'Withering', status: 'Processing' }],
    [{ recorded_at: previousTime, quantity_kg: '80' }],
    { recordedAt: oldTime, quantityKg: 70, remarks: null },
  );
  assert.deepEqual(backward.result, { error: 'STAGE_TIME_OUT_OF_ORDER' });
  assert.ok(backward.queries.includes('ROLLBACK'));

  const overQuantity = await run(
    [{ id: batchId, current_stage: 'Withering', status: 'Processing' }],
    [{ recorded_at: previousTime, quantity_kg: '80' }],
    { recordedAt: laterTime, quantityKg: 80.001, remarks: null },
  );
  assert.deepEqual(overQuantity.result, {
    error: 'STAGE_QUANTITY_EXCEEDS_PREVIOUS',
    previousQuantityKg: 80,
  });

  const completed = await run(
    [{ id: batchId, current_stage: 'Completed', status: 'Completed' }],
    [],
    { recordedAt: laterTime, quantityKg: 1, remarks: null },
  );
  assert.deepEqual(completed.result, { error: 'BATCH_COMPLETED' });

  const wrongFactory = await run(
    [],
    [],
    { recordedAt: laterTime, quantityKg: 1, remarks: null },
  );
  assert.deepEqual(wrongFactory.result, { error: 'BATCH_NOT_FOUND' });
  assert.equal(wrongFactory.queries.some((query) => query.includes('INSERT INTO public.batch_stage_history')), false);
});
