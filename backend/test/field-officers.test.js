const assert = require('node:assert/strict');
const Module = require('node:module');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const jwtSecret = 'field-officer-profile-test-secret';
process.env.JWT_SECRET = jwtSecret;

const profile = {
  _id: 'field-officer-id',
  fullName: 'Kamal Silva',
  nic: '123456789V',
  mobile: '0771234567',
  email: 'kamal@example.com',
  address: 'Thalawakelle',
  organization: 'Ceylon Tea Board',
  district: 'Nuwara Eliya',
  designation: 'Field Officer',
  employeeId: 'FO-00123',
  role: 'field-officer',
  passwordHash: 'must-not-be-returned',
};

let lastUpdate;
const users = {
  async findById(id) {
    return id === profile._id ? profile : null;
  },
  async findFieldOfficerById(id) {
    return id === profile._id ? profile : null;
  },
  async updateFieldOfficerProfile(id, updates) {
    lastUpdate = updates;
    return id === profile._id ? { ...profile, ...updates } : null;
  },
};

const userModelPath = require.resolve('../src/models/User');
const userModelModule = new Module(userModelPath, module);
userModelModule.filename = userModelPath;
userModelModule.loaded = true;
userModelModule.exports = users;
require.cache[userModelPath] = userModelModule;

const fieldOfficerRoutes = require('../src/routes/field-officers');
const app = express();
app.use(express.json());
app.use('/api/field-officers', fieldOfficerRoutes);

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/field-officers/me`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

function authorization(role = 'field-officer') {
  const token = jwt.sign({ userId: profile._id, role }, jwtSecret);
  return { Authorization: `Bearer ${token}` };
}

test('GET /me returns the authenticated officer profile without credentials', async () => {
  const response = await fetch(baseUrl, { headers: authorization() });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.profile.fullName, profile.fullName);
  assert.equal(body.profile.employeeId, profile.employeeId);
  assert.equal(body.profile.organization, profile.organization);
  assert.equal('passwordHash' in body.profile, false);
});

test('PATCH /me updates profile data and normalizes identifiers', async () => {
  const response = await fetch(baseUrl, {
    method: 'PATCH',
    headers: { ...authorization(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Kamal Silva',
      email: 'KAMAL@EXAMPLE.COM',
      nic: 'ab123',
      employeeId: 'fo-54321',
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(lastUpdate, {
    fullName: 'Kamal Silva',
    email: 'kamal@example.com',
    nic: 'AB123',
    employeeId: 'FO-54321',
  });
  assert.equal(body.profile.employeeId, 'FO-54321');
  assert.equal('passwordHash' in body.profile, false);
});

test('profile endpoints reject missing authentication and other roles', async () => {
  const missingToken = await fetch(baseUrl);
  const otherRole = await fetch(baseUrl, { headers: authorization('farmer') });

  assert.equal(missingToken.status, 401);
  assert.equal(otherRole.status, 403);
});

test('PATCH /me rejects invalid fields before persistence', async () => {
  lastUpdate = undefined;
  const response = await fetch(baseUrl, {
    method: 'PATCH',
    headers: { ...authorization(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'administrator' }),
  });

  assert.equal(response.status, 400);
  assert.equal(lastUpdate, undefined);
});