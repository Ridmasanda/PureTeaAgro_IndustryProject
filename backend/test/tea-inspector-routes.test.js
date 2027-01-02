const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = 'test-jwt-secret';

const pool = require('../src/config/db');
const User = require('../src/models/User');
const TeaInspectorService = require('../src/services/tea-inspector-service');

function mockQueries(t, handler) {
  const originalQuery = pool.query;
  pool.query = handler;
  t.after(() => {
    pool.query = originalQuery;
  });
}

test('unassigned farmers are returned as not found', async (t) => {
  mockQueries(t, async () => ({ rows: [] }));

  await assert.rejects(
    TeaInspectorService.getFarmer('inspector-1', 'farmer-1'),
    (error) => error.statusCode === 404 && error.message === 'Farmer not found.',
  );
});

test('farmer search and area filters use parameterized SQL', async (t) => {
  const queries = [];
  mockQueries(t, async (text, values) => {
    queries.push({ text, values });
    if (text.includes('COUNT(*)')) return { rows: [{ total: 1 }] };
    return {
      rows: [{
        id: 'farmer-1',
        full_name: 'Nimal Perera',
        farmer_code: 'F-001',
        village: 'Nuwara Eliya',
        tea_lands_count: 2,
        last_visit_date: '2026-12-01',
      }],
    };
  });

  const result = await TeaInspectorService.listFarmers('verified-inspector-id', {
    search: 'Nimal',
    area: 'Nuwara',
    page: 1,
    pageSize: 20,
  });

  assert.match(queries[0].text, /farmer\.full_name ILIKE \$2/);
  assert.match(queries[0].text, /farmer\.farmer_code/);
  assert.match(queries[0].text, /area_land\.district ILIKE \$3/);
  assert.deepEqual(queries[0].values, [
    'verified-inspector-id',
    '%Nimal%',
    '%Nuwara%',
  ]);
  assert.deepEqual(queries[1].values, [
    'verified-inspector-id',
    '%Nimal%',
    '%Nuwara%',
    20,
    0,
  ]);
  assert.equal(result.items[0].farmerCode, 'F-001');
  assert.equal(result.total, 1);
});

test('farmer list pagination returns the selected page and bounded SQL offset', async (t) => {
  const queries = [];
  mockQueries(t, async (text, values) => {
    queries.push({ text, values });
    return text.includes('COUNT(*)')
      ? { rows: [{ total: 47 }] }
      : { rows: [] };
  });

  const result = await TeaInspectorService.listFarmers('inspector-1', {
    search: '',
    area: '',
    page: 4,
    pageSize: 5,
  });

  assert.equal(result.page, 4);
  assert.equal(result.total, 47);
  assert.deepEqual(queries[1].values, ['inspector-1', 5, 15]);
  assert.match(queries[1].text, /LIMIT \$2\s+OFFSET \$3/);
});

test('agrochemical records prefer saved PHI and fall back to approved-chemical PHI', async (t) => {
  mockQueries(t, async (text) => {
    if (text.trimStart().startsWith('SELECT 1')) return { rows: [{ '?column?': 1 }] };
    assert.match(text, /approved\.phi_days/);
    assert.match(text, /COALESCE\(application\.phi_days, approved\.phi_days\) AS phi_days/);
    assert.match(text, /Asia\/Colombo/);
    return {
      rows: [
        {
          id: 'application-1',
          chemical_name: 'LeafGuard',
          chemical_type: 'Pesticide',
          quantity: '2.500',
          unit: 'L',
          application_date: '2026-12-10',
          phi_days: 14,
          today: '2026-12-19',
        },
        {
          id: 'application-2',
          chemical_name: 'Old product',
          chemical_type: 'Fertilizer',
          quantity: '5.000',
          unit: 'kg',
          application_date: '2026-11-01',
          phi_days: 7,
          today: '2026-12-19',
        },
      ],
    };
  });

  const records = await TeaInspectorService.listFarmerAgrochemicalRecords(
    'inspector-1',
    'farmer-1',
    10,
  );

  assert.equal(records[0].waitingDaysRemaining, 5);
  assert.equal(records[0].waitingPeriodLabel, '5 days (PHI)');
  assert.equal(records[1].waitingDaysRemaining, 0);
  assert.equal(records[1].waitingPeriodLabel, 'No waiting period');
});

test('farmers route takes inspector identity only from the verified JWT', async (t) => {
  const router = require('../src/routes/tea-inspector');
  const originalFindById = User.findById;
  const originalFindApprovalStatusById = User.findApprovalStatusById;
  const originalQuery = pool.query;
  const inspectorId = 'c6af2bb0-78ab-4c0a-a232-8f8b6311e001';
  const inspectorToken = jwt.sign(
    { userId: inspectorId, role: 'tea-inspector' },
    process.env.JWT_SECRET,
  );
  const sqlValues = [];
  const app = express();
  app.use('/api/tea-inspector', router);
  app.use((error, _req, res, _next) => {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  });
  const server = http.createServer(app);

  t.after(async () => {
    User.findById = originalFindById;
    User.findApprovalStatusById = originalFindApprovalStatusById;
    pool.query = originalQuery;
    await new Promise((resolve) => server.close(resolve));
  });

  User.findById = async (id) => ({
    _id: id,
    role: 'tea-inspector',
    status: 'active',
  });
  User.findApprovalStatusById = async (id) => {
    assert.equal(id, inspectorId);
    return 'approved';
  };
  pool.query = async (_text, values) => {
    sqlValues.push(values);
    return { rows: [{ total: 0 }] };
  };

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/api/tea-inspector/farmers?inspectorId=attacker-id`,
    { headers: { Authorization: `Bearer ${inspectorToken}` } },
  );

  assert.equal(response.status, 200);
  assert.deepEqual(sqlValues[0], [inspectorId]);
  assert.equal(sqlValues[1][0], inspectorId);
});

test('GET farmer detail returns 404 when the inspector has no active assignment', async (t) => {
  const router = require('../src/routes/tea-inspector');
  const originalFindById = User.findById;
  const originalFindApprovalStatusById = User.findApprovalStatusById;
  const originalQuery = pool.query;
  const inspectorToken = jwt.sign(
    { userId: 'inspector-1', role: 'tea-inspector' },
    process.env.JWT_SECRET,
  );
  const app = express();
  app.use('/api/tea-inspector', router);
  app.use((error, _req, res, _next) => {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  });
  const server = http.createServer(app);

  t.after(async () => {
    User.findById = originalFindById;
    User.findApprovalStatusById = originalFindApprovalStatusById;
    pool.query = originalQuery;
    await new Promise((resolve) => server.close(resolve));
  });

  User.findById = async (id) => ({
    _id: id,
    role: 'tea-inspector',
    status: 'active',
  });
  User.findApprovalStatusById = async () => 'approved';
  pool.query = async () => ({ rows: [] });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/api/tea-inspector/farmers/3d120a0b-9a9c-4846-9fc9-1a2e8de45f84`,
    { headers: { Authorization: `Bearer ${inspectorToken}` } },
  );
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.message, 'Farmer not found.');
});
