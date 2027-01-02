const assert = require('node:assert/strict');
const test = require('node:test');
const {
  colomboDate,
  parseCreateBatch,
  parseStageUpdate,
} = require('../src/validation/factory-processing-batches');

const collectionId = '41000000-0000-4000-8000-000000000001';

test('batch creation accepts only valid dates not later than Colombo today', () => {
  assert.deepEqual(
    parseCreateBatch({
      collectionId,
      manufacturedDate: '2027-01-02',
      quantityKg: '12.125',
      factoryId: 'untrusted-factory',
      createdBy: 'untrusted-user',
    }, '2027-01-02'),
    {
      collectionId,
      manufacturedDate: '2027-01-02',
      quantityKg: 12.125,
    },
  );
  assert.equal(parseCreateBatch({
    collectionId,
    manufacturedDate: '2027-01-03',
    quantityKg: 12,
  }, '2027-01-02'), null);
  assert.equal(parseCreateBatch({
    collectionId,
    manufacturedDate: '2027-02-30',
    quantityKg: 12,
  }, '2027-03-01'), null);
  assert.match(colomboDate(new Date('2027-01-01T20:00:00Z')), /^\d{4}-\d{2}-\d{2}$/);
});

test('stage updates require a valid Colombo timestamp and do not accept a client-selected stage', () => {
  const recordedAt = '2027-01-02T10:00:00+05:30';
  const now = Date.parse(recordedAt) + 60_000;
  assert.deepEqual(
    parseStageUpdate({ recordedAt, quantityKg: '8.25', remarks: 'next stage' }, now),
    {
      recordedAt: new Date(recordedAt).toISOString(),
      quantityKg: 8.25,
      remarks: 'next stage',
    },
  );
  assert.equal(parseStageUpdate({
    recordedAt: '2027-01-02T10:00:00+05:30',
    quantityKg: 8,
    nextStage: 'Sorting',
  }, now), null);
  assert.equal(parseStageUpdate({
    recordedAt: '2027-01-02T10:00:00+05:30',
    quantityKg: 8,
    stage: 'Withering',
  }, now), null);
  assert.equal(parseStageUpdate({
    recordedAt: '2027-01-02T10:00:00+05:30',
    quantityKg: 8,
  }, Date.parse(recordedAt) - 1), null);
  assert.equal(parseStageUpdate({
    recordedAt: '2027-02-30T10:00:00+05:30',
    quantityKg: 8,
  }, now), null);
});
