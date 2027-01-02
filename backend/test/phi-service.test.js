const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const HarvestEligibility = require('../src/models/HarvestEligibility');
const {
  assessPlucking,
  calculatePhiWindow,
  calculateWaitingDaysRemaining,
  recalculateForChemical,
  recalculateForLand,
} = require('../src/services/phi-service');

test('uses saved PHI before the approved value and chooses the latest safe date', () => {
  const window = calculatePhiWindow([
    {
      id: 'application-saved',
      applicationDate: '2026-12-01',
      phiDays: 2,
      approvedPhiDays: 10,
    },
    {
      id: 'application-fallback',
      applicationDate: '2026-12-03',
      phiDays: null,
      approvedPhiDays: 7,
    },
  ]);

  assert.equal(window.safeDate, '2026-12-10');
  assert.equal(window.waitingPeriodDays, 7);
  assert.equal(window.limitingApplication.id, 'application-fallback');
});

test('assesses plucking on the safe-date boundary and flags earlier plucking', () => {
  const applications = [{
    id: 'application-1',
    applicationDate: '2026-12-01',
    phiDays: 7,
  }];

  assert.deepEqual(assessPlucking(applications, '2026-12-08'), {
    status: 'VALID',
    safeDate: '2026-12-08',
    limitingApplicationId: 'application-1',
    reason: null,
  });
  assert.equal(
    assessPlucking(applications, '2026-12-07').status,
    'FLAGGED',
  );
});

test('missing plucking, application, date, or PHI data is never valid', () => {
  assert.equal(assessPlucking([], '2026-12-08').status, 'UNVERIFIED');
  assert.equal(assessPlucking([{
    applicationDate: '2026-12-01',
    phiDays: null,
  }], '2026-12-08').status, 'UNVERIFIED');
  assert.equal(assessPlucking([{
    applicationDate: 'invalid',
    phiDays: 7,
  }], '2026-12-08').status, 'UNVERIFIED');
  assert.equal(assessPlucking([{
    applicationDate: '2026-12-01',
    phiDays: 7,
  }], null).status, 'UNVERIFIED');
});

test('waiting days use the shared Colombo-date calculation', () => {
  assert.equal(
    calculateWaitingDaysRemaining('2026-12-01', 7, '2026-12-05'),
    3,
  );
  assert.equal(
    calculateWaitingDaysRemaining('2026-12-01', 7, '2026-12-08'),
    0,
  );
  assert.equal(calculateWaitingDaysRemaining('2026-12-01', null, '2026-12-05'), null);
});

test('recalculates each collection using sector and land-wide application scope', async () => {
  const queries = [];
  const db = {
    async query(text, values) {
      queries.push({ text, values });
      if (text.includes('SELECT collection.id AS collection_id')) {
        return {
          rows: [
            {
              collection_id: 'sector-collection',
              sector_id: 'sector-1',
              plucked_date: '2026-12-08',
              application_id: 'sector-app',
              application_date: '2026-12-01',
              product_name: 'LeafGuard',
              phi_days: 7,
            },
            {
              collection_id: 'land-collection',
              sector_id: null,
              plucked_date: '2026-12-08',
              application_id: 'land-app',
              application_date: '2026-12-02',
              product_name: 'LeafGuard',
              phi_days: 7,
            },
            {
              collection_id: 'unverified-collection',
              sector_id: 'sector-2',
              plucked_date: null,
              application_id: 'unknown-app',
              application_date: '2026-12-03',
              product_name: 'Unknown',
              phi_days: null,
            },
          ],
        };
      }
      return { rows: [] };
    },
  };

  await recalculateForLand(db, 'farmer-1', 'land-1');

  const select = queries[0];
  const updates = queries.filter(({ text }) => text.includes('UPDATE public.green_leaf_collections'));
  assert.deepEqual(select.values, ['farmer-1', 'land-1']);
  assert.match(select.text, /collection\.sector_id IS NULL/);
  assert.match(select.text, /NOT EXISTS/);
  assert.match(select.text, /matching_sector\.sector_id = collection\.sector_id/);
  assert.deepEqual(updates.map(({ values }) => values), [
    [
      'sector-collection',
      'VALID',
      '2026-12-08',
      'sector-app',
      'Automatically held: PHI status is UNVERIFIED because plucked date or application PHI data is missing.',
    ],
    [
      'land-collection',
      'FLAGGED',
      '2026-12-09',
      'land-app',
      'Automatically held: plucked date 2026-12-08 is before PHI safe date 2026-12-09.',
    ],
    [
      'unverified-collection',
      'UNVERIFIED',
      null,
      null,
      'Automatically held: PHI status is UNVERIFIED because plucked date or application PHI data is missing.',
    ],
  ]);
  const notifications = queries.filter(({ text }) => text.includes('INSERT INTO public.alerts'));
  assert.equal(notifications.length, 4);
  assert.deepEqual(notifications.map(({ values }) => values[1]), [
    'Delivery held: land-collection',
    'PHI review required: land-collection',
    'Delivery held: unverified-collection',
    'PHI review required: unverified-collection',
  ]);
});

test('recalculates all lands affected by a changed approved chemical', async () => {
  const queries = [];
  const db = {
    async query(text, values) {
      queries.push({ text, values });
      if (text.includes('SELECT DISTINCT farmer_id, tea_land_id')) {
        return {
          rows: [
            { farmer_id: 'farmer-1', tea_land_id: 'land-1' },
            { farmer_id: 'farmer-2', tea_land_id: 'land-2' },
          ],
        };
      }
      return { rows: [] };
    },
  };

  await recalculateForChemical(db, 'Pesticide', 'LeafGuard');

  assert.deepEqual(queries[0].values, ['Pesticide', 'LeafGuard']);
  assert.deepEqual(queries.slice(1).map(({ values }) => values), [
    ['farmer-1', 'land-1'],
    ['farmer-2', 'land-2'],
  ]);
});

test('Farmer eligibility includes sector and land-wide applications with approved PHI fallback', async (t) => {
  const originalQuery = pool.query;
  t.after(() => {
    pool.query = originalQuery;
  });

  let queryText;
  pool.query = async (text) => {
    queryText = text;
    return {
      rows: [{
        land_id: 'land-1',
        sector_id: 'sector-1',
        sector_status: 'Ready for Plucking',
        application_date: '2099-01-01',
        product_name: 'LeafGuard',
        phi_days: 7,
        minimum_gap_days: 5,
      }],
    };
  };

  const results = await HarvestEligibility.findByFarmer('farmer-1');

  assert.match(queryText, /COALESCE\(record\.phi_days, approved\.phi_days\)/);
  assert.match(queryText, /NOT EXISTS/);
  assert.match(queryText, /matching_sector\.sector_id = sector\.id/);
  assert.equal(results[0].status, 'Waiting');
  assert.equal(results[0].pluckDate, '2099-01-08');
});
