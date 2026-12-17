const assert = require('node:assert/strict');
const Module = require('node:module');
const test = require('node:test');

const ids = {
  officer: '10000000-0000-4000-8000-000000000001',
  farmer: '10000000-0000-4000-8000-000000000002',
  land: '10000000-0000-4000-8000-000000000003',
  collector: '10000000-0000-4000-8000-000000000004',
};

let queryText;
let queryValues;
let queryRows;
const pool = {
  async query(sql, values) {
    queryText = sql;
    queryValues = values;
    return { rows: queryRows };
  },
};

const configPath = require.resolve('../src/config/db');
const configModule = new Module(configPath, module);
configModule.filename = configPath;
configModule.loaded = true;
configModule.exports = pool;
require.cache[configPath] = configModule;

const LeafCollection = require('../src/models/LeafCollection');

test('findCollectors excludes accounts without assigned vehicles', async () => {
  queryRows = [{
    id: ids.collector,
    full_name: 'Sampath Silva',
    mobile: '0711234567',
    district: 'Nuwara Eliya',
    employee_id: 'LC-001',
    factory: 'Central Factory',
    vehicle_number: 'KA-1234',
  }];

  const collectors = await LeafCollection.findCollectors();

  assert.match(queryText, /vehicle_number IS NOT NULL/);
  assert.match(queryText, /BTRIM\(vehicle_number\) <> ''/);
  assert.equal(collectors[0].vehicleNumber, 'KA-1234');
});

test('create inserts and returns the persisted collection with linked records', async () => {
  queryRows = [{
    id: 'collection-id',
    field_officer_id: ids.officer,
    farmer_id: ids.farmer,
    farmer_name: 'Nimal Perera',
    farmer_district: 'Nuwara Eliya',
    tea_land_id: ids.land,
    land_name: 'North Tea Estate',
    collector_id: ids.collector,
    collector_name: 'Sampath Silva',
    collector_employee_id: 'LC-001',
    vehicle_number: 'KA-1234',
    collection_date: '2026-12-17',
    collection_time: '10:30:00',
    green_leaf_weight_kg: '245.000',
    leaf_quality: 'Good',
    remarks: null,
    created_at: '2026-12-17T10:30:00.000Z',
  }];

  const collection = await LeafCollection.create(ids.officer, {
    farmerId: ids.farmer,
    landId: ids.land,
    collectorId: ids.collector,
    vehicleNumber: 'KA-1234',
    collectionDate: '2026-12-17',
    collectionTime: '10:30',
    weightKg: 245,
    quality: 'Good',
    remarks: '',
  });

  assert.match(queryText, /WITH inserted AS/);
  assert.match(queryText, /collected_at, weight_kg, quality/);
  assert.match(queryText, /AT TIME ZONE 'Asia\/Colombo'/);
  assert.match(queryText, /UPPER\(BTRIM\(c\.vehicle_number\)\) = \$10/);
  assert.equal(queryValues.length, 10);
  assert.deepEqual(queryValues, [
    ids.officer,
    ids.farmer,
    ids.land,
    ids.collector,
    '2026-12-17',
    '10:30',
    245,
    'Good',
    null,
    'KA-1234',
  ]);
  assert.equal(collection.id, 'collection-id');
  assert.equal(collection.farmerName, 'Nimal Perera');
  assert.equal(collection.landName, 'North Tea Estate');
  assert.equal(collection.collectorName, 'Sampath Silva');
  assert.equal(collection.vehicleNumber, 'KA-1234');
  assert.equal(collection.weightKg, 245);
});

test('create returns null when the linked farmer, land, or collector does not match', async () => {
  queryRows = [];

  const collection = await LeafCollection.create(ids.officer, {
    farmerId: ids.farmer,
    landId: ids.land,
    collectorId: ids.collector,
    vehicleNumber: 'KA-1234',
    collectionDate: '2026-12-17',
    collectionTime: '10:30',
    weightKg: 245,
    quality: 'Good',
    remarks: '',
  });

  assert.equal(collection, null);
});
