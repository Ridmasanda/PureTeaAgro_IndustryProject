const assert = require('node:assert/strict');
const test = require('node:test');

const { parseAgrochemicalApplication } = require('../src/validation/agrochemical-application');

const validApplication = {
  landId: '123e4567-e89b-42d3-a456-426614174000',
  sectorIds: ['123e4567-e89b-42d3-a456-426614174001'],
  chemicalType: 'Pesticide',
  productName: 'Copper sulphate',
  quantity: 2,
  unit: 'kg',
  applicationDate: '2026-11-30',
  timeOfDay: 'Morning',
  reason: 'Pest or Insects',
};

test('parses valid pesticide and multi-sector application input', () => {
  const parsed = parseAgrochemicalApplication({
    ...validApplication,
    sectorIds: [...validApplication.sectorIds, '123e4567-e89b-42d3-a456-426614174002'],
    productName: ' Copper sulphate ',
    quantity: '2.5',
  });

  assert.equal(parsed.productName, 'Copper sulphate');
  assert.equal(parsed.quantity, 2.5);
  assert.equal(parsed.sectorIds.length, 2);
});

test('accepts fertilizer products for fertilizer records', () => {
  const parsed = parseAgrochemicalApplication({
    ...validApplication,
    chemicalType: 'Fertilizer',
    productName: 'GreenGrow Fertilizer',
  });

  assert.equal(parsed.chemicalType, 'Fertilizer');
});

test('rejects unknown chemical types and empty product names', () => {
  assert.equal(parseAgrochemicalApplication({
    ...validApplication,
    chemicalType: 'Unknown',
  }), null);
  assert.equal(parseAgrochemicalApplication({
    ...validApplication,
    productName: ' ',
  }), null);
});

test('rejects invalid quantities, dates, and duplicate sector IDs', () => {
  assert.equal(parseAgrochemicalApplication({ ...validApplication, quantity: 0 }), null);
  assert.equal(parseAgrochemicalApplication({ ...validApplication, quantity: 1.2345 }), null);
  assert.equal(parseAgrochemicalApplication({ ...validApplication, quantity: 1000000000 }), null);
  assert.equal(parseAgrochemicalApplication({ ...validApplication, applicationDate: '2026-02-30' }), null);
  assert.equal(parseAgrochemicalApplication({
    ...validApplication,
    sectorIds: [validApplication.sectorIds[0], validApplication.sectorIds[0]],
  }), null);
});
