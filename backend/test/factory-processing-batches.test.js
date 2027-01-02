const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const jwtSecret = 'factory-processing-batches-test-secret';
process.env.JWT_SECRET = jwtSecret;
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const User = require('../src/models/User');
const FactoryProcessingBatch = require('../src/models/FactoryProcessingBatch');
const { colomboDate } = require('../src/validation/factory-processing-batches');

const ids = {
  officer: '43000000-0000-4000-8000-000000000001',
  factory: '43000000-0000-4000-8000-000000000002',
  batch: '43000000-0000-4000-8000-000000000003',
  collection: '43000000-0000-4000-8000-000000000004',
};
const batch = {
  id: ids.batch,
  batchCode: 'BATCH-00001',
  factoryId: ids.factory,
  manufacturedDate: colomboDate(),
  responsibleOfficerId: ids.officer,
  responsibleOfficerName: 'Factory Officer',
  currentStage: 'Withering',
  status: 'Processing',
  inputWeightKg: 25,
  outputWeightKg: null,
  currentQuantityKg: 25,
  createdBy: ids.officer,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  phiIssue: false,
  dispatchBlocked: false,
  sourceCollections: [],
  stageHistory: [],
};
const originalUserFindById = User.findById;
const originalPoolQuery = pool.query;
const originals = Object.fromEntries(
  Object.entries(FactoryProcessingBatch).map(([key, value]) => [key, value]),
);
const received = {};
let server;
let baseUrl;

User.findById = async (id) => ({
  _id: id,
  fullName: 'Factory Officer',
  role: 'factory-officer',
  status: 'approved',
  approvalStatus: 'approved',
});
pool.query = async () => ({ rows: [{ id: ids.factory, name: 'Hatton Factory' }] });
FactoryProcessingBatch.findBatches = async (factory) => {
  received.listFactory = factory;
  return [batch];
};
FactoryProcessingBatch.findEligibleCollections = async (factory) => {
  received.collectionsFactory = factory;
  return [];
};
FactoryProcessingBatch.findBatch = async (factory, batchId) => {
  received.detail = { factory, batchId };
  return batchId === ids.batch ? batch : null;
};
FactoryProcessingBatch.createBatch = async (factory, officerId, input) => {
  received.create = { factory, officerId, input };
  return { batch };
};
FactoryProcessingBatch.updateStage = async (factory, officerId, batchId, input) => {
  received.update = { factory, officerId, batchId, input };
  return batchId === ids.batch ? { batch } : { error: 'BATCH_NOT_FOUND' };
};

const router = require('../src/routes/factory-processing-batches');
const app = express();
app.use(express.json());
app.use('/api/factory-officer/processing-batches', router);

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/factory-officer/processing-batches`;
});

test.after(async () => {
  User.findById = originalUserFindById;
  pool.query = originalPoolQuery;
  for (const [key, value] of Object.entries(originals)) {
    FactoryProcessingBatch[key] = value;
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

test('Factory Officer endpoints list, inspect, create, and advance batches using server identity', async () => {
  const listResponse = await fetch(baseUrl, { headers: headers() });
  const listBody = await listResponse.json();
  assert.equal(listResponse.status, 200);
  assert.equal(listBody.batches[0].batchCode, 'BATCH-00001');
  assert.deepEqual(received.listFactory, { id: ids.factory, name: 'Hatton Factory' });

  const optionsResponse = await fetch(`${baseUrl}/options`, { headers: headers() });
  const optionsBody = await optionsResponse.json();
  assert.equal(optionsResponse.status, 200);
  assert.equal(optionsBody.factoryName, 'Hatton Factory');
  assert.equal(optionsBody.responsibleOfficerName, 'Factory Officer');

  const collectionsResponse = await fetch(`${baseUrl}/collections/eligible`, { headers: headers() });
  assert.equal(collectionsResponse.status, 200);
  assert.deepEqual(received.collectionsFactory, { id: ids.factory, name: 'Hatton Factory' });

  const detailResponse = await fetch(`${baseUrl}/${ids.batch}`, { headers: headers() });
  assert.equal(detailResponse.status, 200);
  assert.equal(received.detail.batchId, ids.batch);

  const createResponse = await fetch(baseUrl, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      collectionId: ids.collection,
      quantityKg: 25,
      manufacturedDate: colomboDate(),
      factoryId: 'untrusted-factory',
      responsibleOfficerId: 'untrusted-user',
    }),
  });
  assert.equal(createResponse.status, 201);
  assert.deepEqual(received.create.factory, { id: ids.factory, name: 'Hatton Factory' });
  assert.equal(received.create.officerId, ids.officer);
  assert.equal('factoryId' in received.create.input, false);

  const timestamp = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(Date.now() - 5 * 60_000));
  const part = (type) => timestamp.find((item) => item.type === type)?.value;
  const recordedAt = `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:00+05:30`;
  const stageResponse = await fetch(`${baseUrl}/${ids.batch}/stages`, {
    method: 'PATCH',
    headers: headers(),
    body: JSON.stringify({ recordedAt, quantityKg: 20, remarks: 'Rolled' }),
  });
  assert.equal(stageResponse.status, 200);
  assert.equal(received.update.officerId, ids.officer);
  assert.deepEqual(received.update.factory, { id: ids.factory, name: 'Hatton Factory' });
});

test('API rejects client-selected skipped/backward stages and hides another factory batch', async () => {
  const skipped = await fetch(`${baseUrl}/${ids.batch}/stages`, {
    method: 'PATCH',
    headers: headers(),
    body: JSON.stringify({
      recordedAt: `${colomboDate()}T10:00:00+05:30`,
      quantityKg: 20,
      nextStage: 'Sorting',
    }),
  });
  assert.equal(skipped.status, 400);

  const otherFactoryBatch = await fetch(`${baseUrl}/43000000-0000-4000-8000-000000000008/stages`, {
    method: 'PATCH',
    headers: headers(),
    body: JSON.stringify({
      recordedAt: '2027-01-02T10:00:00+05:30',
      quantityKg: 20,
    }),
  });
  assert.equal(otherFactoryBatch.status, 404);
  assert.equal(received.update.factory.id, ids.factory);
});
