const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = 'test-jwt-secret';

const pool = require('../src/config/db');
const User = require('../src/models/User');
const {
  authenticate,
  requireApprovedFactoryOfficer,
  requireApprovedInspector,
  requireFactoryOfficer,
  requireTeaInspector,
} = require('../src/middleware/auth');
const {
  assertFarmerAssigned,
  assertLandBelongsToFarmer,
} = require('../src/domain/inspector-authorization');

test('authentication exposes the verified database user as req.user.id', async (t) => {
  const originalFindById = User.findById;
  t.after(() => {
    User.findById = originalFindById;
  });
  User.findById = async (id) => ({
    _id: id,
    role: 'tea-inspector',
    status: 'active',
  });

  const token = jwt.sign(
    { userId: 'inspector-1', role: 'tea-inspector' },
    process.env.JWT_SECRET,
  );
  const req = { get: () => `Bearer ${token}` };
  const res = {
    status() { return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;

  await authenticate(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(req.user.id, 'inspector-1');
  assert.equal(req.user._id, 'inspector-1');
  assert.equal(req.user.role, 'tea-inspector');
  requireTeaInspector(req, res, () => { nextCalled = 'role-passed'; });
  assert.equal(nextCalled, 'role-passed');
});

test('tea-inspector role middleware rejects other roles', () => {
  const req = { auth: { userId: 'farmer-1', role: 'farmer' } };
  const res = {
    statusCode: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;

  requireTeaInspector(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('factory-officer middleware requires the role and both approved statuses', async () => {
  const req = {
    user: {
      id: 'officer-1',
      role: 'factory-officer',
      status: 'approved',
      approvalStatus: 'approved',
    },
    auth: { role: 'factory-officer' },
  };
  const res = {
    statusCode: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;

  requireFactoryOfficer(req, res, () => { nextCalled = true; });
  await requireApprovedFactoryOfficer(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);

  for (const changedUser of [
    { ...req.user, role: 'farmer' },
    { ...req.user, status: 'pending' },
    { ...req.user, approvalStatus: 'pending' },
  ]) {
    const deniedResponse = {
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    };
    let deniedNext = false;

    await requireApprovedFactoryOfficer(
      { user: changedUser },
      deniedResponse,
      () => { deniedNext = true; },
    );

    assert.equal(deniedNext, false);
    assert.equal(deniedResponse.statusCode, 403);
  }
});

test('factory-officer role middleware rejects other roles', () => {
  const req = { auth: { userId: 'farmer-1', role: 'farmer' } };
  const res = {
    statusCode: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;

  requireFactoryOfficer(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('approval middleware checks the database using the verified user id', async (t) => {
  const originalFindApprovalStatusById = User.findApprovalStatusById;
  t.after(() => {
    User.findApprovalStatusById = originalFindApprovalStatusById;
  });

  let checkedId;
  User.findApprovalStatusById = async (id) => {
    checkedId = id;
    return 'approved';
  };
  const req = { user: { id: 'verified-inspector-id', role: 'tea-inspector' } };
  const res = {};
  let nextCalled = false;

  await requireApprovedInspector(req, res, () => { nextCalled = true; });
  assert.equal(checkedId, 'verified-inspector-id');
  assert.equal(nextCalled, true);
});

test('approval middleware denies pending inspectors with a clear message', async (t) => {
  const originalFindApprovalStatusById = User.findApprovalStatusById;
  t.after(() => {
    User.findApprovalStatusById = originalFindApprovalStatusById;
  });
  User.findApprovalStatusById = async () => 'pending';

  const res = {
    statusCode: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await requireApprovedInspector({ user: { id: 'inspector-1' } }, res, () => {});

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.message, 'Your account is pending approval.');
});

test('assignment and land assertions reject unassigned or unrelated records', async (t) => {
  const originalQuery = pool.query;
  t.after(() => {
    pool.query = originalQuery;
  });

  const queries = [];
  pool.query = async (text, values) => {
    queries.push({ text, values });
    return { rows: [] };
  };

  await assert.rejects(
    assertFarmerAssigned('verified-inspector-id', 'farmer-1'),
    (error) => error.statusCode === 403,
  );
  assert.deepEqual(queries[0].values, ['verified-inspector-id', 'farmer-1']);
  assert.match(queries[0].text, /is_active = TRUE/);

  await assert.rejects(
    assertLandBelongsToFarmer('land-1', 'farmer-1'),
    (error) => error.statusCode === 404,
  );
  assert.deepEqual(queries[1].values, ['land-1', 'farmer-1']);
  assert.match(queries[1].text, /id = \$1\s+AND farmer_id = \$2/);
});

test('login blocks pending tea inspectors and never returns their password hash', async (t) => {
  const authRoutes = require('../src/routes/auth');
  const originalFindByEmail = User.findByEmail;
  const passwordHash = await bcrypt.hash('password', 4);
  let approvalStatus = 'pending';
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  const server = http.createServer(app);

  t.after(async () => {
    User.findByEmail = originalFindByEmail;
    await new Promise((resolve) => server.close(resolve));
  });

  User.findByEmail = async () => ({
    _id: 'inspector-1',
    email: 'inspector@example.com',
    fullName: 'Inspector User',
    role: 'tea-inspector',
    status: 'pending',
    approvalStatus,
    passwordHash,
    password_hash: 'must-not-be-returned',
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'inspector@example.com', password: 'password' }),
  });
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.equal(body.message, 'Your account is pending approval.');
  assert.equal(JSON.stringify(body).includes('passwordHash'), false);
  assert.equal(JSON.stringify(body).includes('password_hash'), false);

  approvalStatus = 'approved';
  const approvedResponse = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'inspector@example.com', password: 'password' }),
  });
  const approvedBody = await approvedResponse.json();

  assert.equal(approvedResponse.status, 200);
  assert.equal('passwordHash' in approvedBody.user, false);
  assert.equal('password_hash' in approvedBody.user, false);

  let limitedResponse;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'inspector@example.com', password: 'password' }),
    });
    if (attempt < 3) {
      assert.equal(response.status, 200);
    } else {
      limitedResponse = response;
    }
  }
  const limitedBody = await limitedResponse.json();
  assert.equal(limitedResponse.status, 429);
  assert.equal(limitedBody.message, 'Too many login attempts. Please try again later.');
});

test('public registration cannot create administrator accounts', async (t) => {
  const authRoutes = require('../src/routes/auth');
  const originalFindByEmail = User.findByEmail;
  const originalCreate = User.create;
  let databaseCalls = 0;
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  const server = http.createServer(app);

  t.after(async () => {
    User.findByEmail = originalFindByEmail;
    User.create = originalCreate;
    await new Promise((resolve) => server.close(resolve));
  });

  User.findByEmail = async () => {
    databaseCalls += 1;
    return null;
  };
  User.create = async () => {
    databaseCalls += 1;
    throw new Error('Public registration must not create administrator users.');
  };

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Unauthorized Administrator',
      email: 'admin@example.com',
      password: 'valid-password',
      role: 'administrator',
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.equal(
    body.message,
    'Administrator accounts must be provisioned by an authorized administrator.',
  );
  assert.equal(databaseCalls, 0);
  assert.equal('token' in body, false);
});
