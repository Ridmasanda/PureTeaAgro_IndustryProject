const assert = require('node:assert/strict');
const test = require('node:test');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const FactoryDispatch = require('../src/models/FactoryDispatch');
const FactoryProcessingBatch = require('../src/models/FactoryProcessingBatch');

const factory = { id: '53000000-0000-4000-8000-000000000001', name: 'Hatton Factory' };
const officerId = '53000000-0000-4000-8000-000000000002';
const batchId = '53000000-0000-4000-8000-000000000003';
const dispatchId = '53000000-0000-4000-8000-000000000004';
const originalConnect = pool.connect;
const originalPoolQuery = pool.query;
const originalIsDispatchBlocked = FactoryProcessingBatch.isDispatchBlocked;
const originalFindDispatch = FactoryDispatch.findDispatch;

function fakeConnection({
  batchRow = { id: batchId, output_weight_kg: '100' },
  reservedWeight = '0',
  dispatchStatus = 'Pending',
} = {}) {
  const calls = [];
  const client = {
    async query(text, params = []) {
      calls.push({ text, params });
      if (text.includes('SELECT id, output_weight_kg')) {
        return { rows: batchRow ? [batchRow] : [] };
      }
      if (text.includes('SELECT COALESCE(SUM(quantity), 0) AS reserved_weight_kg')) {
        return { rows: [{ reserved_weight_kg: reservedWeight }] };
      }
      if (text.includes('INSERT INTO public.factory_dispatches')) {
        return { rows: [{ id: dispatchId }] };
      }
      if (text.includes('SELECT batch_id')) {
        return { rows: [{ batch_id: batchId }] };
      }
      if (text.includes('SELECT id, status')) {
        return { rows: [{ id: dispatchId, status: dispatchStatus }] };
      }
      return { rows: [] };
    },
    release() {},
  };
  pool.connect = async () => client;
  pool.query = async (text, params) => {
    calls.push({ text, params });
    const dispatched = calls.some(({ text: query }) => query.includes("SET status = 'Dispatched'"));
    return {
      rows: [{
        id: dispatchId,
        dispatch_code: 'DISP-00001',
        factory_id: factory.id,
        batch_id: batchId,
        batch_code: 'BATCH-00001',
        grade: 'OP1',
        quantity: '12',
        unit: 'kg',
        destination: 'Colombo',
        vehicle_number: 'WP-ABC-1234',
        packed_date: '2027-01-02',
        status: dispatched ? 'Dispatched' : 'Pending',
        created_by: officerId,
        dispatch_blocked: false,
      }],
    };
  };
  FactoryProcessingBatch.isDispatchBlocked = async (_db, selectedBatchId, options) => {
    calls.push({ text: 'MOCK_PHI_LOCK', params: [selectedBatchId, options] });
    return false;
  };
  FactoryDispatch.findDispatch = async (_factory, id) => ({
    id,
    dispatchCode: 'DISP-00001',
    batchId,
    factoryId: factory.id,
    status: calls.some(({ text }) => text.includes("SET status = 'Dispatched'"))
      ? 'Dispatched'
      : 'Pending',
  });
  return calls;
}

test.after(() => {
  pool.connect = originalConnect;
  pool.query = originalPoolQuery;
  FactoryProcessingBatch.isDispatchBlocked = originalIsDispatchBlocked;
  FactoryDispatch.findDispatch = originalFindDispatch;
});

test('dispatch PHI helper treats non-VALID source collections as blocked and locks sources on request', async () => {
  let query;
  const db = {
    async query(text, params) {
      query = { text, params };
      return { rows: [{ phi_status: 'VALID' }, { phi_status: 'UNVERIFIED' }] };
    },
  };
  assert.equal(await originalIsDispatchBlocked(db, batchId, { lockCollections: true }), true);
  assert.match(query.text, /FOR SHARE OF collection/);
  assert.deepEqual(query.params, [batchId]);
});

test('dispatch creation locks a completed same-factory batch and reserves remaining output weight', async () => {
  const calls = fakeConnection({ reservedWeight: '90' });
  const result = await FactoryDispatch.createDispatch(factory, officerId, {
    batchId,
    grade: 'OP1',
    quantity: 10,
    destination: 'Colombo',
    vehicleNumber: 'WP-ABC-1234',
    packedDate: '2027-01-02',
    remarks: null,
  });
  assert.equal(result.dispatch.dispatchCode, 'DISP-00001');
  assert.match(calls.find(({ text }) => text.includes('SELECT id, output_weight_kg')).text, /factory_id = \$2/);
  assert.match(calls.find(({ text }) => text.includes('SELECT id, output_weight_kg')).text, /FOR UPDATE/);
  assert.ok(calls.some(({ text }) => text.includes('INSERT INTO public.factory_dispatches')));
  assert.deepEqual(calls.find(({ text }) => text === 'MOCK_PHI_LOCK').params, [
    batchId,
    { lockCollections: true },
  ]);
});

test('dispatch creation rejects over-allocation and PHI-blocked batches before insert', async () => {
  let calls = fakeConnection({ reservedWeight: '95' });
  const overuse = await FactoryDispatch.createDispatch(factory, officerId, {
    batchId,
    quantity: 6,
  });
  assert.equal(overuse.error, 'INSUFFICIENT_BATCH_WEIGHT');
  assert.equal(overuse.remainingWeightKg, 5);
  assert.equal(calls.some(({ text }) => text.includes('INSERT INTO public.factory_dispatches')), false);
  assert.ok(calls.some(({ text }) => text === 'ROLLBACK'));

  calls = fakeConnection();
  FactoryProcessingBatch.isDispatchBlocked = async () => true;
  const blocked = await FactoryDispatch.createDispatch(factory, officerId, {
    batchId,
    quantity: 1,
  });
  assert.equal(blocked.error, 'PHI_BLOCKED');
  assert.equal(calls.some(({ text }) => text.includes('INSERT INTO public.factory_dispatches')), false);
});

test('marking dispatched rechecks PHI while source rows are locked', async () => {
  const calls = fakeConnection();
  FactoryProcessingBatch.isDispatchBlocked = async (_db, _batchId, options) => {
    calls.push({ text: 'MOCK_PHI_LOCK', params: [options] });
    return true;
  };
  const result = await FactoryDispatch.markDispatched(factory, dispatchId);
  assert.equal(result.error, 'PHI_BLOCKED');
  assert.equal(calls.some(({ text }) => text.includes("SET status = 'Dispatched'")), false);
  assert.deepEqual(calls.find(({ text }) => text === 'MOCK_PHI_LOCK').params, [
    { lockCollections: true },
  ]);
});

test('marking dispatch updates only a pending record in the officer factory', async () => {
  const calls = fakeConnection();
  const result = await FactoryDispatch.markDispatched(factory, dispatchId);
  assert.equal(result.dispatch.status, 'Dispatched');
  const initialLookup = calls.find(({ text }) => text.includes('SELECT batch_id'));
  assert.match(initialLookup.text, /factory_id = \$2/);
  const update = calls.find(({ text }) => text.includes("SET status = 'Dispatched'"));
  assert.ok(update);
  assert.deepEqual(update.params, [dispatchId, factory.id]);
  assert.ok(calls.some(({ text }) => text === 'COMMIT'));
});

test('dispatch creation rejects batches that are not completed in this factory', async () => {
  const calls = fakeConnection({ batchRow: null });
  const result = await FactoryDispatch.createDispatch(factory, officerId, {
    batchId,
    quantity: 1,
  });
  assert.equal(result.error, 'BATCH_NOT_DISPATCHABLE');
  assert.ok(calls.some(({ text }) => text === 'ROLLBACK'));
  assert.equal(calls.some(({ text }) => text.includes('INSERT INTO public.factory_dispatches')), false);
});

test('dispatch listing applies scoped search, packed-date and grade filters', async () => {
  let query;
  pool.query = async (text, params) => {
    query = { text, params };
    return {
      rows: [{
        id: dispatchId,
        dispatch_code: 'DISP-00001',
        factory_id: factory.id,
        batch_id: batchId,
        batch_code: 'BATCH-00001',
        grade: 'OP1',
        quantity: '12.5',
        unit: 'kg',
        destination: 'Colombo',
        vehicle_number: 'WP-ABC-1234',
        packed_date: '2027-01-02',
        status: 'Pending',
        dispatch_blocked: true,
      }],
    };
  };
  try {
    const results = await FactoryDispatch.findDispatches(factory, {
      search: 'BATCH-00001',
      dateFrom: '2027-01-01',
      dateTo: '2027-01-31',
      grade: 'OP1',
    });
    assert.deepEqual(query.params, [
      factory.id,
      '%BATCH-00001%',
      '2027-01-01',
      '2027-01-31',
      'OP1',
    ]);
    assert.match(query.text, /dispatch\.factory_id = \$1/);
    assert.match(query.text, /dispatch\.dispatch_code ILIKE \$2/);
    assert.match(query.text, /batch\.batch_code ILIKE \$2/);
    assert.match(query.text, /dispatch\.destination ILIKE \$2/);
    assert.match(query.text, /dispatch\.packed_date >= \$3::DATE/);
    assert.match(query.text, /dispatch\.packed_date <= \$4::DATE/);
    assert.match(query.text, /lower\(dispatch\.grade\) = lower\(\$5\)/);
    assert.equal(results[0].quantity, 12.5);
    assert.equal(results[0].dispatchBlocked, true);
  } finally {
    pool.query = originalPoolQuery;
  }
});
