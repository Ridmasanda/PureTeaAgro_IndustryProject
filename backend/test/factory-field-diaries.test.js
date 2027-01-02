const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const jwtSecret = 'factory-field-diaries-test-secret';
process.env.JWT_SECRET = jwtSecret;
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const User = require('../src/models/User');
const FieldDiary = require('../src/models/FieldDiary');

const ids = {
  officer: '20000000-0000-4000-8000-000000000001',
  diary: '20000000-0000-4000-8000-000000000002',
  factory: '20000000-0000-4000-8000-000000000003',
  fieldOfficer: '20000000-0000-4000-8000-000000000004',
};
const record = {
  id: ids.diary,
  fieldOfficerId: ids.fieldOfficer,
  fieldOfficerName: 'Field Officer',
  fieldOfficerEmployeeId: 'EMP-1',
  farmerId: '20000000-0000-4000-8000-000000000005',
  farmerName: 'Nimal Perera',
  farmerDistrict: 'Nuwara Eliya',
  landId: '20000000-0000-4000-8000-000000000006',
  landName: 'North Tea Estate',
  date: '2026-10-02',
  activity: 'Plucking',
  workers: 12,
  workingHours: 6,
  remarks: 'Good condition',
  status: 'Completed',
  createdAt: '2026-10-02T10:00:00.000Z',
};
const originalUserFindById = User.findById;
const originalPoolQuery = pool.query;
const originalFindForFactory = FieldDiary.findForFactory;
const originalFindOfficersForFactory = FieldDiary.findOfficersForFactory;
const originalFindFarmersForFactory = FieldDiary.findFarmersForFactory;
const originalFindOneForFactory = FieldDiary.findOneForFactory;

let receivedListRequest;
let server;
let baseUrl;

User.findById = async (id) => ({
  _id: id,
  role: 'factory-officer',
  status: 'approved',
  approvalStatus: 'approved',
});
pool.query = async () => ({
  rows: [{ id: ids.factory, name: 'Hatton Factory' }],
});
FieldDiary.findForFactory = async (factory, filters) => {
  receivedListRequest = { factory, filters };
  return [record];
};
FieldDiary.findOfficersForFactory = async (factory) => {
  assert.deepEqual(factory, { id: ids.factory, name: 'Hatton Factory' });
  return [{ id: ids.fieldOfficer, fullName: 'Field Officer', employeeId: 'EMP-1' }];
};
FieldDiary.findFarmersForFactory = async (factory) => {
  assert.deepEqual(factory, { id: ids.factory, name: 'Hatton Factory' });
  return [{ id: record.farmerId, fullName: record.farmerName, farmerCode: 'FRM-1' }];
};
FieldDiary.findOneForFactory = async (factory, diaryId) => (
  factory.id === ids.factory && diaryId === ids.diary ? record : null
);

const router = require('../src/routes/factory-field-diaries');
const app = express();
app.use('/api/factory-officer/field-diaries', router);

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/factory-officer/field-diaries`;
});

test.after(async () => {
  User.findById = originalUserFindById;
  pool.query = originalPoolQuery;
  FieldDiary.findForFactory = originalFindForFactory;
  FieldDiary.findOfficersForFactory = originalFindOfficersForFactory;
  FieldDiary.findFarmersForFactory = originalFindFarmersForFactory;
  FieldDiary.findOneForFactory = originalFindOneForFactory;
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

function headers(role = 'factory-officer') {
  const token = jwt.sign({ userId: ids.officer, role }, jwtSecret);
  return { Authorization: `Bearer ${token}` };
}

test('read-only factory diary endpoints filter and return records and details', async () => {
  const listResponse = await fetch(
    `${baseUrl}?dateFrom=2026-10-01&dateTo=2026-10-31&officerId=${ids.fieldOfficer}&farmerId=${record.farmerId}&search=Plucking`,
    { headers: headers() },
  );
  const listBody = await listResponse.json();

  assert.equal(listResponse.status, 200);
  assert.deepEqual(receivedListRequest, {
    factory: { id: ids.factory, name: 'Hatton Factory' },
    filters: {
      dateFrom: '2026-10-01',
      dateTo: '2026-10-31',
      officerId: ids.fieldOfficer,
      farmerId: record.farmerId,
      search: 'Plucking',
    },
  });
  assert.equal(listBody.records[0].fieldOfficerName, 'Field Officer');

  const officersResponse = await fetch(`${baseUrl}/officers`, { headers: headers() });
  const officersBody = await officersResponse.json();
  assert.equal(officersResponse.status, 200);
  assert.equal(officersBody.officers[0].id, ids.fieldOfficer);

  const farmersResponse = await fetch(`${baseUrl}/farmers`, { headers: headers() });
  const farmersBody = await farmersResponse.json();
  assert.equal(farmersResponse.status, 200);
  assert.equal(farmersBody.farmers[0].id, record.farmerId);

  const detailResponse = await fetch(`${baseUrl}/${ids.diary}`, { headers: headers() });
  const detailBody = await detailResponse.json();
  assert.equal(detailResponse.status, 200);
  assert.equal(detailBody.record.id, ids.diary);
});

test('rejects invalid filters and non-Factory-Officer access', async () => {
  const invalidDate = await fetch(`${baseUrl}?dateFrom=2026-02-30`, { headers: headers() });
  const invalidFarmer = await fetch(`${baseUrl}?farmerId=not-a-uuid`, { headers: headers() });
  const forbidden = await fetch(`${baseUrl}`, { headers: headers('field-officer') });

  assert.equal(invalidDate.status, 400);
  assert.equal(invalidFarmer.status, 400);
  assert.equal(forbidden.status, 403);
});
