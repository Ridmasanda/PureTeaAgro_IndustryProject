const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const GreenLeafCollection = require('../src/models/GreenLeafCollection');
const { parseGreenLeafCollection } = require('../src/validation/green-leaf-collection');

const validCollection = {
  farmerId: 'F-001',
  teaLandId: '123e4567-e89b-42d3-a456-426614174000',
  pluckedDate: '2026-12-16',
  collectionDate: '2026-12-17',
  collectionTime: '21:10',
  weight: '25.5',
  vehicleNumber: 'WP ABC 1234',
  factoryDestination: 'Hatton Factory',
  qualityDetails: {
    leafQuality: 'Good',
    moisture: '68',
    remarks: 'Fresh leaves',
    photoUrl: 'https://example.com/leaf-quality.jpg',
  },
};

test('parses collection and quality details', () => {
  const parsed = parseGreenLeafCollection(validCollection);

  assert.equal(parsed.weight, 25.5);
  assert.equal(parsed.qualityDetails.moisture, 68);
  assert.equal(parsed.qualityDetails.remarks, 'Fresh leaves');
  assert.equal(parsed.qualityDetails.photoUrl, 'https://example.com/leaf-quality.jpg');
});

test('allows optional remarks and photo URL', () => {
  const parsed = parseGreenLeafCollection({
    ...validCollection,
    qualityDetails: {
      leafQuality: 'Average',
      moisture: 70,
      remarks: ' ',
    },
  });

  test('accepts the mobile app time format', () => {
    const parsed = parseGreenLeafCollection({
      ...validCollection,
      collectionTime: '9:12 PM',
    });

    assert.equal(parsed.collectionTime, '9:12 PM');
  });

  assert.equal(parsed.qualityDetails.remarks, null);
  assert.equal(parsed.qualityDetails.photoUrl, null);

  const parsedWithNullRemarks = parseGreenLeafCollection({
    ...validCollection,
    qualityDetails: {
      leafQuality: 'Good',
      moisture: 68,
      remarks: null,
    },
  });
  assert.equal(parsedWithNullRemarks.qualityDetails.remarks, null);
});

test('rejects invalid quality details', () => {
  assert.equal(parseGreenLeafCollection({
    ...validCollection,
    qualityDetails: {
      ...validCollection.qualityDetails,
      leafQuality: 'Excellent',
    },
  }), null);
  assert.equal(parseGreenLeafCollection({
    ...validCollection,
    qualityDetails: {
      ...validCollection.qualityDetails,
      moisture: 101,
    },
  }), null);
  assert.equal(parseGreenLeafCollection({
    ...validCollection,
    qualityDetails: {
      ...validCollection.qualityDetails,
      photoUrl: 'file:///tmp/leaf.jpg',
    },
  }), null);
});

test('returns saved collections for the authenticated collector', async (t) => {
  const originalQuery = pool.query;
  t.after(() => {
    pool.query = originalQuery;
  });

  let queryText;
  let queryValues;
  pool.query = async (text, values) => {
    queryText = text;
    queryValues = values;
    return {
      rows: [{
        id: 'collection-1',
        collector_id: 'collector-1',
        farmer_id: 'farmer-1',
        farmer_code: 'FRM-0001',
        farmer_name: 'Test Farmer',
        tea_land_id: 'land-1',
        land_name: 'Test Land',
        collection_date: '2026-12-17',
        collection_time: '9:12 PM',
        weight_kg: '30.000',
        vehicle_number: 'WP ABC 1234',
        factory_destination: 'Hatton Factory',
        leaf_quality: 'Good',
        moisture_percentage: '68.00',
        remarks: 'Fresh leaves',
        photo_url: 'https://example.com/leaf.jpg',
        status: 'recorded',
        created_at: '2026-12-17T15:42:55.000Z',
      }],
    };
  };

  const collections = await GreenLeafCollection.findByCollector('collector-1');

  assert.match(queryText, /WHERE collection\.collector_id = \$1/);
  assert.match(queryText, /JOIN users AS farmer/);
  assert.deepEqual(queryValues, ['collector-1']);
  assert.equal(collections.length, 1);
  assert.equal(collections[0].farmerName, 'Test Farmer');
  assert.equal(collections[0].landName, 'Test Land');
  assert.equal(collections[0].weightKg, 30);
  assert.equal(collections[0].qualityDetails.moisture, 68);
});

test('returns dashboard totals and assigned farmer count for the collector', async (t) => {
  const originalQuery = pool.query;
  t.after(() => {
    pool.query = originalQuery;
  });

  let queryText;
  let queryValues;
  pool.query = async (text, values) => {
    queryText = text;
    queryValues = values;
    return {
      rows: [{
        today_weight_kg: '420.500',
        total_weight_kg: '12680.250',
        assigned_farmers: '18',
      }],
    };
  };

  const stats = await GreenLeafCollection.findDashboardStats('collector-1', '2026-12-20');

  assert.match(queryText, /collection\.collection_date = COALESCE\(\$2::date, CURRENT_DATE\)/);
  assert.match(queryText, /FROM collector_farmer_assignments AS assignment/);
  assert.match(queryText, /assignment\.collector_id = \$1/);
  assert.deepEqual(queryValues, ['collector-1', '2026-12-20']);
  assert.deepEqual(stats, {
    todayWeightKg: 420.5,
    totalWeightKg: 12680.25,
    assignedFarmers: 18,
  });
});

test('saves a collection using the database collection_code default', async (t) => {
  const originalConnect = pool.connect;
  t.after(() => {
    pool.connect = originalConnect;
  });

  const queries = [];
  const db = {
    async query(text, values) {
      queries.push({ text, values });
      if (/SELECT factory\.id AS factory_id/.test(text)) {
        return { rows: [{ factory_id: 'factory-1' }] };
      }
      if (/SELECT farmer\.id AS farmer_id/.test(text)) {
        return { rows: [{ farmer_id: 'farmer-1' }] };
      }
      if (/FROM tea_lands/.test(text)) {
        return { rows: [{ id: 'land-1' }] };
      }
      if (/INSERT INTO green_leaf_collections/.test(text)) {
        return {
          rows: [{
            id: 'collection-1',
            collector_id: 'collector-1',
            farmer_id: 'farmer-1',
            tea_land_id: 'land-1',
            factory_id: 'factory-1',
            plucked_date: validCollection.pluckedDate,
            collection_date: validCollection.collectionDate,
            collection_time: validCollection.collectionTime,
            weight_kg: validCollection.weight,
            vehicle_number: validCollection.vehicleNumber,
            factory_destination: validCollection.factoryDestination,
            leaf_quality: validCollection.qualityDetails.leafQuality,
            moisture_percentage: validCollection.qualityDetails.moisture,
            status: 'recorded',
            collection_code: 'COL-000123',
          }],
        };
      }
      if (text.includes('SELECT collection.id AS collection_id')) {
        return {
          rows: [{
            collection_id: 'collection-1',
            collection_code: 'COL-000123',
            farmer_id: 'farmer-1',
            collector_id: 'collector-1',
            plucked_date: validCollection.pluckedDate,
            application_id: null,
          }],
        };
      }
      return { rows: [] };
    },
    release() {},
  };
  pool.connect = async () => db;

  const result = await GreenLeafCollection.create('collector-1', {
    ...validCollection,
    weight: Number(validCollection.weight),
    qualityDetails: {
      ...validCollection.qualityDetails,
      moisture: Number(validCollection.qualityDetails.moisture),
    },
  });
  const insert = queries.find(({ text }) => /INSERT INTO green_leaf_collections/.test(text));

  assert.ok(result.collection);
  assert.match(insert.text, /RETURNING \*/);
  assert.doesNotMatch(insert.text, /collection_code/);
  assert.match(insert.text, /factory_id, plucked_date/);
  assert.equal(insert.values[3], 'factory-1');
  assert.equal(insert.values[4], validCollection.pluckedDate);
});
