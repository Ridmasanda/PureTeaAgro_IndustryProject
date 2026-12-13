const assert = require('node:assert/strict');
const test = require('node:test');

const { calculateHarvestEligibility } = require('../src/domain/harvest-eligibility');

const activeSector = 'Ready for Plucking';

test('marks a sector ready when it has no recorded chemicals', () => {
  assert.equal(calculateHarvestEligibility([], activeSector, '2026-12-08').status, 'Ready');
});

test('uses each chemical PHI and the latest resulting pluck date', () => {
  const result = calculateHarvestEligibility([
    { applicationDate: '2026-11-21', phiDays: 15, minimumGapDays: 7 },
    { applicationDate: '2026-12-03', phiDays: 7, minimumGapDays: 5 },
  ], activeSector, '2026-12-07');

  assert.equal(result.status, 'Waiting');
  assert.equal(result.pluckDate, '2026-12-10');
  assert.equal(result.sprayAgainDate, '2026-12-08');
  assert.equal(result.daysRemaining, 3);
  assert.equal(result.waitingPeriodDays, 7);
});

test('marks a sector eligible on its final PHI day', () => {
  const result = calculateHarvestEligibility([
    { applicationDate: '2026-11-21', phiDays: 15, minimumGapDays: 7 },
  ], activeSector, '2026-12-06');

  assert.equal(result.status, 'Ready');
  assert.equal(result.pluckDate, '2026-12-06');
  assert.equal(result.daysRemaining, 0);
});

test('calculates harvest and spray dates from a timestamp in the local date zone', () => {
  const result = calculateHarvestEligibility([
    {
      applicationDate: '2026-12-12T18:30:00.000Z',
      phiDays: 7,
      minimumGapDays: 8,
      productName: 'Copper oxide',
    },
  ], activeSector, '2026-12-13');

  assert.equal(result.status, 'Waiting');
  assert.equal(result.pluckDate, '2026-12-20');
  assert.equal(result.sprayAgainDate, '2026-12-21');
  assert.equal(result.limitingApplication.applicationDate, '2026-12-13');
});

test('calculates chemical dates even when the sector is fallow', () => {
  const result = calculateHarvestEligibility([
    { applicationDate: '2026-12-13', phiDays: 7, minimumGapDays: 8 },
  ], 'Fallow', '2026-12-13');

  assert.equal(result.status, 'Fallow');
  assert.equal(result.pluckDate, '2026-12-20');
  assert.equal(result.sprayAgainDate, '2026-12-21');
});

test('missing minimum gap does not hide a configured pluck date', () => {
  const result = calculateHarvestEligibility([
    { applicationDate: '2026-12-01', phiDays: 7, minimumGapDays: null },
  ], activeSector, '2026-12-08');

  assert.equal(result.status, 'Ready');
  assert.equal(result.pluckDate, '2026-12-08');
  assert.equal(result.sprayAgainDate, null);
  assert.equal(result.reason, 'MINIMUM_GAP_NOT_CONFIGURED');
});

test('missing PHI does not hide a configured spray-again date', () => {
  const result = calculateHarvestEligibility([
    { applicationDate: '2026-12-01', phiDays: null, minimumGapDays: 5 },
  ], activeSector, '2026-12-08');

  assert.equal(result.status, 'Unknown');
  assert.equal(result.pluckDate, null);
  assert.equal(result.sprayAgainDate, '2026-12-06');
  assert.equal(result.reason, 'PHI_NOT_CONFIGURED');
});

test('does not mark fallow or pruned sectors eligible', () => {
  for (const status of ['Fallow', 'Pruned']) {
    assert.equal(calculateHarvestEligibility([], status, '2026-12-08').status, 'Fallow');
  }
});

test('returns unknown when PHI or minimum-gap data is missing', () => {
  assert.equal(calculateHarvestEligibility([
    { applicationDate: '2026-12-01', phiDays: null, minimumGapDays: 3 },
  ], activeSector, '2026-12-08').reason, 'PHI_NOT_CONFIGURED');

  const withoutGap = calculateHarvestEligibility([
    { applicationDate: '2026-12-01', phiDays: 0, minimumGapDays: null },
  ], activeSector, '2026-12-08');
  assert.equal(withoutGap.reason, 'MINIMUM_GAP_NOT_CONFIGURED');
  assert.equal(withoutGap.status, 'Ready');
});

test('returns unknown for an invalid application date', () => {
  assert.equal(calculateHarvestEligibility([
    { applicationDate: '2026-02-30', phiDays: 1, minimumGapDays: 1 },
  ], activeSector, '2026-03-01').status, 'Unknown');
});
