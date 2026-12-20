const assert = require('node:assert/strict');
const Module = require('node:module');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const jwtSecret = 'leaf-collections-test-secret';
process.env.JWT_SECRET = jwtSecret;
const User = require('../src/models/User');
const originalFindById = User.findById;
User.findById = async (id) => ({ _id: id, role: 'field-officer', status: 'active' });

const ids = {
  officer: '10000000-0000-4000-8000-000000000001',
  farmer: '10000000-0000-4000-8000-000000000002',
  land: '10000000-0000-4000-8000-000000000003',
  collector: '10000000-0000-4000-8000-000000000004',
};

const farmer = {
  id: ids.farmer,
  fullName: 'Nimal Perera',
  mobile: '0771234567',
  address: 'Tea Estate Road',
  district: 'Nuwara Eliya',
};
const collector = {
  id: ids.collector,
  fullName: 'Sampath Silva',
  mobile: '0711234567',
  district: 'Nuwara Eliya',
  employeeId: 'LC-001',
  factory: 'Central Factory',
  vehicleNumber: 'KA-1234',
};
let receivedSearch;
let receivedVehicle;
let savedPayload;
const leafCollectionModel = {
  async findFarmers(search) {
    receivedSearch = search;
    return [farmer];
  },
  async findLandsByFarmer(farmerId) {
    return farmerId === ids.farmer
      ? [{
        id: ids.land,
        farmerId,
        landName: 'North Tea Estate',
        address: farmer.address,
        district: farmer.district,
        area: 2.5,
        sectors: [],
      }]
      : [];
  },
  async findCollectors(vehicleNumber) {
    receivedVehicle = vehicleNumber;
    return [collector];
  },
  async create(fieldOfficerId, collection) {
    savedPayload = { fieldOfficerId, ...collection };
    return { id: 'collection-id', ...savedPayload };
  },
  async findByFieldOfficer() {
    return [];
  },
};

const modelPath = require.resolve('../src/models/LeafCollection');
const modelModule = new Module(modelPath, module);
modelModule.filename = modelPath;
modelModule.loaded = true;
modelModule.exports = leafCollectionModel;
require.cache[modelPath] = modelModule;

const router = require('../src/routes/leaf-collections');
const app = express();
app.use(express.json());
app.use('/api/leaf-collections', router);

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/leaf-collections`;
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

test('farmers and farmer-specific tea lands come from the API data source', async () => {
  const farmersResponse = await fetch(`${baseUrl}/farmers?search=Nimal`, { headers: headers() });
  const farmersBody = await farmersResponse.json();
  const landsResponse = await fetch(`${baseUrl}/farmers/${ids.farmer}/lands`, { headers: headers() });
  const landsBody = await landsResponse.json();

  assert.equal(farmersResponse.status, 200);
  assert.equal(receivedSearch, 'Nimal');
  assert.equal(farmersBody.farmers[0].fullName, 'Nimal Perera');
  assert.equal(landsResponse.status, 200);
  assert.equal(landsBody.lands[0].farmerId, ids.farmer);
  assert.equal(landsBody.lands[0].landName, 'North Tea Estate');
});

test('collector lookup returns registered collectors with assigned vehicles', async () => {
  const response = await fetch(`${baseUrl}/collectors`, { headers: headers() });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(receivedVehicle, '');
  assert.equal(body.collectors[0].fullName, 'Sampath Silva');
  assert.equal(body.collectors[0].mobile, collector.mobile);
  assert.equal(body.collectors[0].vehicleNumber, 'KA-1234');
});

test('collection creation validates and persists linked record IDs', async () => {
  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: ids.farmer,
      landId: ids.land,
      collectorId: ids.collector,
      vehicleNumber: ' ka-1234 ',
      collectionDate: '2026-10-02',
      collectionTime: '10:30',
      weightKg: '245',
      quality: 'Good',
      remarks: 'Morning collection',
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(savedPayload.fieldOfficerId, ids.officer);
  assert.equal(savedPayload.farmerId, ids.farmer);
  assert.equal(savedPayload.landId, ids.land);
  assert.equal(savedPayload.collectorId, ids.collector);
  assert.equal(savedPayload.vehicleNumber, 'KA-1234');
  assert.equal(body.collection.id, 'collection-id');
});

test('collection creation rejects invalid quality and non-field-officer access', async () => {
  const invalidResponse = await fetch(baseUrl, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: ids.farmer,
      landId: ids.land,
      collectorId: ids.collector,
      vehicleNumber: 'KA-1234',
      collectionDate: '2026-10-02',
      collectionTime: '10:30',
      weightKg: 245,
      quality: 'Unknown',
    }),
  });
  const missingVehicleResponse = await fetch(baseUrl, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      farmerId: ids.farmer,
      landId: ids.land,
      collectorId: ids.collector,
      collectionDate: '2026-10-02',
      collectionTime: '10:30',
      weightKg: 245,
      quality: 'Good',
    }),
  });
  const forbiddenResponse = await fetch(`${baseUrl}/farmers`, { headers: headers('farmer') });

  assert.equal(invalidResponse.status, 400);
  assert.equal(missingVehicleResponse.status, 400);
  assert.equal(forbiddenResponse.status, 403);
});