const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const FieldDiary = require('../src/models/FieldDiary');

test('factory diary search scopes by the officer when the farmer belongs to another factory', async (t) => {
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
        id: 'diary-1',
        field_officer_id: 'officer-1',
        field_officer_name: 'Field Officer',
        field_officer_employee_id: 'EMP-1',
        field_officer_factory_id: 'factory-1',
        farmer_id: 'farmer-1',
        farmer_name: 'Nimal Perera',
        farmer_district: 'Nuwara Eliya',
        farmer_code: 'FRM-1',
        farmer_factory_id: 'another-factory',
        tea_land_id: 'land-1',
        land_name: 'North Tea Estate',
        diary_date: '2026-10-02',
        activity: 'Plucking',
        workers: '12',
        working_hours: '6.5',
        remarks: 'Good condition',
        status: 'Completed',
        created_at: '2026-10-02T10:00:00.000Z',
      }],
    };
  };

  const records = await FieldDiary.findForFactory(
    { id: 'factory-1', name: 'Hatton Factory' },
    {
      dateFrom: '2026-10-01',
      dateTo: '2026-10-31',
      officerId: 'officer-1',
      search: 'Nimal',
    },
  );

  assert.match(queryText, /FROM public\.field_diaries AS diary/);
  assert.match(queryText, /officer\.role = 'field-officer'/);
  assert.match(queryText, /officer\.factory_id = \$1/);
  assert.match(queryText, /officer\.factory_id IS NULL/);
  assert.match(queryText, /officer\.factory IS NOT NULL/);
  assert.match(queryText, /lower\(regexp_replace\(btrim\(officer\.factory\)/);
  assert.doesNotMatch(queryText, /farmer\.factory_id/);
  assert.match(queryText, /diary\.status = 'Completed'/);
  assert.match(queryText, /farmer\.full_name ILIKE \$6/);
  assert.match(queryText, /land\.land_name ILIKE \$6/);
  assert.match(queryText, /diary\.activity ILIKE \$6/);
  assert.deepEqual(queryValues, [
    'factory-1',
    'Hatton Factory',
    '2026-10-01',
    '2026-10-31',
    'officer-1',
    '%Nimal%',
  ]);
  assert.equal(records[0].fieldOfficerName, 'Field Officer');
  assert.equal(records[0].workingHours, 6.5);
});

test('factory officer filters and diary details use the same officer scope and submitted status', async (t) => {
  const originalQuery = pool.query;
  t.after(() => {
    pool.query = originalQuery;
  });

  const queries = [];
  pool.query = async (text, values) => {
    queries.push({ text, values });
    if (text.includes('SELECT DISTINCT officer.id')) {
      return { rows: [{ id: 'officer-1', full_name: 'Field Officer', employee_id: 'EMP-1' }] };
    }
    return { rows: [] };
  };

  const factory = { id: 'factory-1', name: 'Hatton Factory' };
  const officers = await FieldDiary.findOfficersForFactory(factory);
  const detail = await FieldDiary.findOneForFactory(factory, 'diary-1');

  assert.equal(officers[0].id, 'officer-1');
  assert.equal(detail, null);
  assert.equal(queries.length, 2);
  for (const query of queries) {
    assert.match(query.text, /officer\.factory_id = \$1/);
    assert.match(query.text, /officer\.factory_id IS NULL/);
    assert.match(query.text, /officer\.factory IS NOT NULL/);
    assert.match(query.text, /lower\(regexp_replace\(btrim\(officer\.factory\)/);
    assert.match(query.text, /diary\.status = 'Completed'/);
    assert.doesNotMatch(query.text, /farmer\.factory_id/);
    assert.deepEqual(query.values.slice(0, 2), ['factory-1', 'Hatton Factory']);
  }
  assert.deepEqual(queries[1].values, ['factory-1', 'Hatton Factory', 'diary-1']);
});
