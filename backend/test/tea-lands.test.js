const assert = require('node:assert/strict');
const Module = require('node:module');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const jwtSecret = 'tea-lands-test-secret';
process.env.JWT_SECRET = jwtSecret;
const User = require('../src/models/User');
const originalFindById = User.findById;
User.findById = async (id) => ({ _id: id, role: 'farmer', status: 'active' });

const ids = {
  farmer: '20000000-0000-4000-8000-000000000001',
  land: '20000000-0000-4000-8000-000000000002',
};

let savedPayload;
const teaLandModel = {
  async create(farmerId, land, sectors) {
    savedPayload = { farmerId, land, sectors };
    return { id: ids.land, farmerId, ...land, sectors };
  },
  async findByFarmer() {
    return [];
  },
  async findById() {
    return null;
  },
  async addSector() {
    return null;
  },
};

const modelPath = require.resolve('../src/models/TeaLand');
const modelModule = new Module(modelPath, module);
modelModule.filename = modelPath;
modelModule.loaded = true;
modelModule.exports = teaLandModel;
require.cache[modelPath] = modelModule;

const router = require('../src/routes/tea-lands');
const app = express();
app.use(express.json());
app.use('/api/tea-lands', router);

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/tea-lands`;
});

test.after(async () => {
  User.findById = originalFindById;
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

function headers() {
  const token = jwt.sign({ userId: ids.farmer, role: 'farmer' }, jwtSecret);
  return { Authorization: `Bearer ${token}` };
}

function validLand(division) {
  return {
    landName: 'North Tea Estate',
    registrationNumber: 'TL-001',
    address: 'Tea Estate Road',
    district: 'Kandy',
    division,
    area: 3.5,
    location: 'Kandy',
    sectors: [{ name: 'Sector 1', area: 2, teaVariety: 'TRI 2025' }],
  };
}

test('tea-land creation stores and returns a normalized division', async () => {
  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify(validLand(' division b ')),
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(savedPayload.land.division, 'Division B');
  assert.equal(body.teaLand.division, 'Division B');
});

test('tea-land creation rejects a district value as a division', async () => {
  savedPayload = null;
  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify(validLand('Kandy')),
  });

  assert.equal(response.status, 400);
  assert.equal(savedPayload, null);
});
