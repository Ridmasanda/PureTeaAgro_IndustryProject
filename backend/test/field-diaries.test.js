const assert = require('node:assert/strict');
const Module = require('node:module');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const jwtSecret = 'field-diaries-test-secret';
process.env.JWT_SECRET = jwtSecret;
const User = require('../src/models/User');
const originalFindById = User.findById;
User.findById = async (id) => ({ _id: id, role: 'field-officer', status: 'active' });

const ids = {
  officer: '20000000-0000-4000-8000-000000000001',
  farmer: '20000000-0000-4000-8000-000000000002',
  land: '20000000-0000-4000-8000-000000000003',
};
let receivedRange;
let createdDiary;
const record = {
  id: 'diary-id',
  farmerId: ids.farmer,
  farmerName: 'Nimal Perera',
  farmerDistrict: 'Nuwara Eliya',
  landId: ids.land,
  landName: 'North Tea Estate',
  date: '2026-10-02',
  activity: 'Plucking',
  workers: 12,
  workingHours: 6,
  remarks: 'Good plant condition.',
  status: 'Completed',
  createdAt: '2026-10-02T10:00:00.000Z',
};
const fieldDiaryModel = {
  async findByFieldOfficer(officerId, from, to) {
    receivedRange = { officerId, from, to };
    return [record];
  },
  async create(officerId, diary) {
    createdDiary = { officerId, ...diary };
    return { ...record, ...diary };
  },
};

const modelPath = require.resolve('../src/models/FieldDiary');
const modelModule = new Module(modelPath, module);
modelModule.filename = modelPath;
modelModule.loaded = true;
modelModule.exports = fieldDiaryModel;
require.cache[modelPath] = modelModule;

const router = require('../src/routes/field-diaries');
const app = express();
app.use(express.json());
app.use('/api/field-diaries', router);

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/field-diaries`;
});

test.after(async () => {
  User.findById = originalFindById;
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

function headers(role = 'field-officer') {
  const token = jwt.sign({ userId: ids.officer, role }, jwtSecret);
  return { Authorization: `Bearer ${token}` };
}

test('GET /mine returns only the authenticated officer diaries within the requested range', async () => {
  const response = await fetch(
    `${baseUrl}/mine?from=2026-10-01&to=2026-10-31`,
    { headers: headers() },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(receivedRange, {
    officerId: ids.officer,
    from: '2026-10-01',
    to: '2026-10-31',
  });
  assert.equal(body.records[0].farmerName, 'Nimal Perera');
  assert.equal(body.records[0].landName, 'North Tea Estate');
});

test('POST / saves a valid diary linked to its farmer and land', async () => {
  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: ids.farmer,
      landId: ids.land,
      date: '2026-10-02',
      activity: 'Plucking',
      visitType: 'Plucking',
      workers: '12',
      workingHours: '6',
      remarks: ' Good plant condition. ',
      advice: 'Check new growth.',
      followUpDate: '2026-10-16',
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.deepEqual(createdDiary, {
    officerId: ids.officer,
    farmerId: ids.farmer,
    landId: ids.land,
    date: '2026-10-02',
    activity: 'Plucking',
    visitType: 'Plucking',
    workers: 12,
    workingHours: 6,
    remarks: 'Good plant condition.',
    advice: 'Check new growth.',
    followUpDate: '2026-10-16',
  });
  assert.equal(body.record.status, 'Completed');
  assert.equal(body.record.visitType, 'Plucking');
  assert.equal(body.record.advice, 'Check new growth.');
  assert.equal(body.record.followUpDate, '2026-10-16');
});

test('GET /mine rejects invalid or reversed date ranges', async () => {
  const invalidDate = await fetch(`${baseUrl}/mine?from=2026-02-30`, { headers: headers() });
  const reversedRange = await fetch(`${baseUrl}/mine?from=2026-10-31&to=2026-10-01`, { headers: headers() });

  assert.equal(invalidDate.status, 400);
  assert.equal(reversedRange.status, 400);
});

test('diary API rejects invalid entries and non-field-officer requests', async () => {
  const invalidEntry = await fetch(baseUrl, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: ids.farmer,
      landId: ids.land,
      date: '2026-10-02',
      activity: 'Unknown activity',
      visitType: 'Unknown visit',
      workers: 12,
      workingHours: 6,
    }),
  });
  const invalidFollowUpDate = await fetch(baseUrl, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: ids.farmer,
      landId: ids.land,
      date: '2026-10-02',
      activity: 'Plucking',
      visitType: 'Plucking',
      workers: 12,
      workingHours: 6,
      followUpDate: '2026-02-30',
    }),
  });
  const forbidden = await fetch(`${baseUrl}/mine`, { headers: headers('farmer') });

  assert.equal(invalidEntry.status, 400);
  assert.equal(invalidFollowUpDate.status, 400);
  assert.equal(forbidden.status, 403);
});