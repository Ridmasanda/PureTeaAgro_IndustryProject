const assert = require('node:assert/strict');
const test = require('node:test');

const { calculateHarvestEligibility } = require('../src/domain/harvest-eligibility');

test('marks a sector ready when it has no recorded agrochemical application', () => {
  assert.deepEqual(calculateHarvestEligibility(null, '2026-12-08'), {
    status: 'Ready',
    pluckDate: null,
    sprayAgainDate: null,
    waitingPeriodDays: null,
  });
});

test('blocks plucking until the application waiting period has passed', () => {
  assert.deepEqual(calculateHarvestEligibility('2026-12-01', '2026-12-15'), {
    status: 'Waiting',
    pluckDate: '2026-12-16',
    sprayAgainDate: '2026-12-15',
    waitingPeriodDays: 15,
  });
});

test('marks a sector ready on the final day of its waiting period', () => {
  assert.equal(calculateHarvestEligibility('2026-11-23', '2026-12-08').status, 'Ready');
});

test('returns unknown for an invalid application date', () => {
  assert.equal(calculateHarvestEligibility('2026-02-30', '2026-03-01').status, 'Unknown');
});
