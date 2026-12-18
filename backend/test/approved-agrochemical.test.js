const assert = require('node:assert/strict');
const test = require('node:test');

const {
  parseApprovedAgrochemical,
  parseApprovedAgrochemicalUpdate,
} = require('../src/validation/approved-agrochemical');

const validChemical = {
  chemicalType: 'Pesticide',
  productName: 'LeafGuard',
  activeIngredient: 'LeafGuard ingredient',
  phiDays: 7,
  minimumGapDays: 5,
};

test('parses valid admin-supplied PHI and minimum gap', () => {
  assert.deepEqual(parseApprovedAgrochemical(validChemical), validChemical);
});

test('rejects missing or invalid chemical safety intervals', () => {
  assert.equal(parseApprovedAgrochemical({ ...validChemical, phiDays: -1 }), null);
  assert.equal(parseApprovedAgrochemical({ ...validChemical, minimumGapDays: 2.5 }), null);
  assert.equal(parseApprovedAgrochemical({ ...validChemical, chemicalType: 'Banned' }), null);
});

test('parses admin updates and defaults a configured product to active', () => {
  assert.deepEqual(parseApprovedAgrochemicalUpdate({
    activeIngredient: 'Updated ingredient',
    phiDays: 10,
    minimumGapDays: 4,
  }), {
    activeIngredient: 'Updated ingredient',
    phiDays: 10,
    minimumGapDays: 4,
    isActive: true,
  });
});
