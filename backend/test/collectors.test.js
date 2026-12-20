const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const Collector = require('../src/models/Collector');
const CollectorFarmerAssignment = require('../src/models/CollectorFarmerAssignment');

test('returns every farmer assigned to the collector', async (t) => {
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
      rows: [
        {
          id: 'farmer-1',
          farmer_code: 'FRM-0001',
          full_name: 'Pending Farmer',
          district: 'Kandy',
        },
      ],
    };
  };

  const farmers = await CollectorFarmerAssignment.findAssignedFarmers('collector-1');

  assert.match(queryText, /assignment\.collector_id = \$1/);
  assert.doesNotMatch(queryText, /farmer\.status = 'approved'/);
  assert.deepEqual(queryValues, ['collector-1']);
  assert.deepEqual(farmers, [{
    id: 'farmer-1',
    farmerId: 'FRM-0001',
    name: 'Pending Farmer',
    district: 'Kandy',
  }]);
});

test('finds only collectors in the farmer-owned tea land district', async (t) => {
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
      rows: [
        {
          collector_id: 'collector-1',
          full_name: 'Local Collector',
          mobile: '0712345678',
          district: 'Kandy',
        },
        {
          collector_id: null,
          full_name: null,
          mobile: null,
          district: null,
        },
      ],
    };
  };

  const collectors = await Collector.findForTeaLand('land-1', 'farmer-1');

  assert.match(queryText, /collector\.role = 'leaf-collector'/);
  assert.match(queryText, /LOWER\(BTRIM\(collector\.district\)\) = LOWER\(BTRIM\(land\.district\)\)/);
  assert.match(queryText, /land\.id = \$1 AND land\.farmer_id = \$2/);
  assert.deepEqual(queryValues, ['land-1', 'farmer-1']);
  assert.deepEqual(collectors, [{
    id: 'collector-1',
    fullName: 'Local Collector',
    mobile: '0712345678',
    district: 'Kandy',
  }]);
});

test('returns no collectors when the farmer-owned tea land has no district match', async (t) => {
  const originalQuery = pool.query;
  t.after(() => {
    pool.query = originalQuery;
  });
  pool.query = async () => ({
    rows: [{ collector_id: null, full_name: null, mobile: null, district: null }],
  });

  assert.deepEqual(await Collector.findForTeaLand('land-1', 'farmer-1'), []);
});
