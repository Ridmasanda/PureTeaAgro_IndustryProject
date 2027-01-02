const assert = require('node:assert/strict');
const test = require('node:test');

const {
  parseReview,
  parseSelfDelivery,
} = require('../src/validation/factory-green-leaf');

const selfDelivery = {
  farmerId: '123e4567-e89b-42d3-a456-426614174000',
  teaLandId: '123e4567-e89b-42d3-a456-426614174001',
  pluckedDate: '2026-12-16',
  collectionDate: '2026-12-17',
  collectionTime: '09:30',
  weight: 25.5,
  leafQuality: 'Good',
  moisture: 68.25,
  remarks: null,
};

test('accepts a valid factory self-delivery without collector or vehicle data', () => {
  assert.deepEqual(parseSelfDelivery(selfDelivery), selfDelivery);
});

test('requires a valid plucked date no later than the collection date', () => {
  assert.equal(parseSelfDelivery({
    ...selfDelivery,
    pluckedDate: undefined,
  }), null);
  assert.equal(parseSelfDelivery({
    ...selfDelivery,
    pluckedDate: '2026-12-18',
  }), null);
});

test('requires a non-empty review reason', () => {
  assert.equal(parseReview({ decision: 'confirmed', reason: ' ' }), null);
  assert.deepEqual(parseReview({ decision: 'held', reason: 'Check PHI' }), {
    decision: 'held',
    reason: 'Check PHI',
  });
});
