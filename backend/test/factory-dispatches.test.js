const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const jwtSecret = 'factory-dispatches-test-secret';
process.env.JWT_SECRET = jwtSecret;
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const User = require('../src/models/User');
const FactoryDispatch = require('../src/models/FactoryDispatch');
const FactoryTraceability = require('../src/models/FactoryTraceability');

const ids = {
  officer: '54000000-0000-4000-8000-000000000001',
  factory: '54000000-0000-4000-8000-000000000002',
  dispatch: '54000000-0000-4000-8000-000000000003',
  batch: '54000000-0000-4000-8000-000000000004',
};
const factory = { id: ids.factory, name: 'Hatton Factory' };
const dispatch = {
  id: ids.dispatch,
  dispatchCode: 'DISP-00001',
  factoryId: ids.factory,
  batchId: ids.batch,
  batchCode: 'BATCH-00001',
  grade: 'OP1',
  quantity: 12,
  unit: 'kg',
  destination: 'Colombo',
  vehicleNumber: 'WP-ABC-1234',
  packedDate: '2027-01-02',
  status: 'Pending',
  dispatchBlocked: false,
};
const trace = {
  matchedType: 'collection',
  matchedCode: 'COL-000001',
  batches: [],
  dispatches: [],
  collections: [],
  sprayRecords: [],
  inspections: [],
};

const originalUserFindById = User.findById;
const originalPoolQuery = pool.query;
const originalMethods = {
  findDispatches: FactoryDispatch.findDispatches,
  findEligibleBatches: FactoryDispatch.findEligibleBatches,
  createDispatch: FactoryDispatch.createDispatch,
  markDispatched: FactoryDispatch.markDispatched,
  findTraceability: FactoryTraceability.findTraceability,
};
const received = {};
let factoryRows = [factory];
let server;
let dispatchUrl;
let traceUrl;

User.findById = async (id) => ({
  _id: id,
  fullName: 'Factory Officer',
  role: 'factory-officer',
  status: 'approved',
  approvalStatus: 'approved',
});
pool.query = async () => ({ rows: factoryRows });
FactoryDispatch.findDispatches = async (resolvedFactory, filters) => {
  received.list = { factory: resolvedFactory, filters };
  return [dispatch];
};
FactoryDispatch.findEligibleBatches = async (resolvedFactory) => {
  received.eligibleFactory = resolvedFactory;
  return [{ id: ids.batch, batchCode: 'BATCH-00001', remainingWeightKg: 50 }];
};
FactoryDispatch.createDispatch = async (resolvedFactory, officerId, input) => {
  received.create = { factory: resolvedFactory, officerId, input };
  return { dispatch };
};
FactoryDispatch.markDispatched = async (resolvedFactory, dispatchId) => {
  received.mark = { factory: resolvedFactory, dispatchId };
  return dispatchId === ids.dispatch
    ? { dispatch: { ...dispatch, status: 'Dispatched' } }
    : { error: 'DISPATCH_NOT_FOUND' };
};
FactoryTraceability.findTraceability = async (resolvedFactory, code) => {
  received.trace = { factory: resolvedFactory, code };
  return code.toUpperCase() === trace.matchedCode ? trace : null;
};

const dispatchRouter = require('../src/routes/factory-dispatches');
const traceabilityRouter = require('../src/routes/factory-traceability');
const app = express();
app.use(express.json());
app.use('/api/factory-officer/dispatches', dispatchRouter);
app.use('/api/factory-officer/traceability', traceabilityRouter);

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const origin = `http://127.0.0.1:${server.address().port}/api/factory-officer`;
  dispatchUrl = `${origin}/dispatches`;
  traceUrl = `${origin}/traceability`;
});

test.after(async () => {
  User.findById = originalUserFindById;
  pool.query = originalPoolQuery;
  for (const [name, method] of Object.entries(originalMethods)) {
    if (name === 'findTraceability') FactoryTraceability[name] = method;
    else FactoryDispatch[name] = method;
  }
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

function headers(role = 'factory-officer') {
  const token = jwt.sign({ userId: ids.officer, role }, jwtSecret);
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

test('dispatch routes list by filters, use server identity, and mark only authorized records', async () => {
  const listResponse = await fetch(
    `${dispatchUrl}?search=BATCH-00001&dateFrom=2027-01-01&dateTo=2027-01-31&grade=OP1`,
    { headers: headers() },
  );
  const listBody = await listResponse.json();
  assert.equal(listResponse.status, 200);
  assert.equal(listBody.dispatches[0].dispatchCode, 'DISP-00001');
  assert.deepEqual(received.list, {
    factory,
    filters: {
      search: 'BATCH-00001',
      dateFrom: '2027-01-01',
      dateTo: '2027-01-31',
      grade: 'OP1',
    },
  });

  const eligibleResponse = await fetch(`${dispatchUrl}/eligible-batches`, { headers: headers() });
  assert.equal(eligibleResponse.status, 200);
  assert.deepEqual(received.eligibleFactory, factory);

  const createResponse = await fetch(dispatchUrl, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      batchId: ids.batch,
      grade: 'OP1',
      quantity: 12,
      destination: 'Colombo',
      vehicleNumber: 'WP-ABC-1234',
      packedDate: '2027-01-02',
      factoryId: 'untrusted-factory',
      createdBy: 'untrusted-user',
      status: 'Dispatched',
    }),
  });
  assert.equal(createResponse.status, 201);
  assert.equal(received.create.officerId, ids.officer);
  assert.deepEqual(received.create.factory, factory);
  assert.equal('factoryId' in received.create.input, false);
  assert.equal('createdBy' in received.create.input, false);
  assert.equal(received.create.input.unit, 'kg');

  const markResponse = await fetch(`${dispatchUrl}/${ids.dispatch}/dispatched`, {
    method: 'PATCH',
    headers: headers(),
  });
  assert.equal(markResponse.status, 200);
  assert.deepEqual(received.mark, { factory, dispatchId: ids.dispatch });
});

test('traceability lookup is factory-scoped and rejects unknown codes', async () => {
  const found = await fetch(`${traceUrl}?code=col-000001`, { headers: headers() });
  assert.equal(found.status, 200);
  assert.equal((await found.json()).trace.matchedCode, 'COL-000001');
  assert.deepEqual(received.trace, { factory, code: 'col-000001' });

  const unknown = await fetch(`${traceUrl}?code=DISP-OTHER`, { headers: headers() });
  assert.equal(unknown.status, 404);

  const malformed = await fetch(`${traceUrl}?code=`, { headers: headers() });
  assert.equal(malformed.status, 400);

  const forbidden = await fetch(dispatchUrl, { headers: headers('farmer') });
  assert.equal(forbidden.status, 403);
});

test('missing officer factory scope returns no list data and forbids dispatch creation', async () => {
  factoryRows = [];
  const listResponse = await fetch(dispatchUrl, { headers: headers() });
  assert.equal(listResponse.status, 200);
  assert.deepEqual((await listResponse.json()).dispatches, []);

  const createResponse = await fetch(dispatchUrl, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      batchId: ids.batch,
      grade: 'OP1',
      quantity: 1,
      destination: 'Colombo',
      vehicleNumber: 'WP-ABC-1234',
      packedDate: '2027-01-02',
    }),
  });
  assert.equal(createResponse.status, 403);
  factoryRows = [factory];
});
