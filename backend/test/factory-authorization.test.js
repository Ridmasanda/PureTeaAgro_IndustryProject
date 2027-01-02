const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const { findOfficerFactory } = require('../src/domain/factory-authorization');

test('resolves a factory using the officer factory id or normalized name only when id is null', async (t) => {
  const originalQuery = pool.query;
  t.after(() => {
    pool.query = originalQuery;
  });

  let queryText;
  let queryValues;
  pool.query = async (text, values) => {
    queryText = text;
    queryValues = values;
    return { rows: [{ id: 'factory-1', name: 'Hatton Factory' }] };
  };

  assert.deepEqual(await findOfficerFactory('officer-1'), {
    id: 'factory-1',
    name: 'Hatton Factory',
  });
  assert.deepEqual(queryValues, ['officer-1']);
  assert.match(queryText, /officer\.factory_id IS NOT NULL/);
  assert.match(queryText, /officer\.factory_id IS NULL/);
  assert.match(queryText, /regexp_replace\(btrim\(officer\.factory\)/);
  assert.match(queryText, /officer\.role = 'factory-officer'/);
});

test('does not resolve a missing or ambiguous factory', async (t) => {
  const originalQuery = pool.query;
  t.after(() => {
    pool.query = originalQuery;
  });

  pool.query = async () => ({ rows: [] });
  assert.equal(await findOfficerFactory('unassigned-officer'), null);

  pool.query = async () => ({
    rows: [
      { id: 'factory-1', name: 'Hatton Factory' },
      { id: 'factory-2', name: 'Hatton Factory' },
    ],
  });
  assert.equal(await findOfficerFactory('ambiguous-officer'), null);
});
