const assert = require('node:assert/strict');
const test = require('node:test');
const {
  parseCreateDispatch,
  parseDispatchFilters,
} = require('../src/validation/factory-dispatches');

const validDispatch = {
  batchId: '52000000-0000-4000-8000-000000000001',
  grade: 'OP1',
  quantity: 12.5,
  unit: 'kg',
  destination: 'Colombo',
  vehicleNumber: 'WP-ABC-1234',
  packedDate: '2027-01-02',
  remarks: 'Packed securely',
};

test('dispatch input accepts valid kilograms and trims free-text fields', () => {
  assert.deepEqual(parseCreateDispatch({
    ...validDispatch,
    grade: ' OP1 ',
    destination: ' Colombo ',
    vehicleNumber: ' WP-ABC-1234 ',
    remarks: ' Notes ',
  }), {
    ...validDispatch,
    grade: 'OP1',
    destination: 'Colombo',
    vehicleNumber: 'WP-ABC-1234',
    remarks: 'Notes',
  });
});

test('dispatch input rejects unsupported units and incomplete or invalid details', () => {
  assert.equal(parseCreateDispatch({ ...validDispatch, unit: 'bags' }), null);
  assert.equal(parseCreateDispatch({ ...validDispatch, quantity: 0 }), null);
  assert.equal(parseCreateDispatch({ ...validDispatch, packedDate: '2027-02-30' }), null);
  assert.equal(parseCreateDispatch({ ...validDispatch, vehicleNumber: '   ' }), null);
  assert.equal(parseCreateDispatch({ ...validDispatch, destination: '' }), null);
});

test('dispatch filters validate dates, ranges, grade and search lengths', () => {
  assert.deepEqual(parseDispatchFilters({
    search: '  BATCH-00001 ',
    dateFrom: '2027-01-01',
    dateTo: '2027-01-31',
    grade: ' OP1 ',
  }), {
    search: 'BATCH-00001',
    dateFrom: '2027-01-01',
    dateTo: '2027-01-31',
    grade: 'OP1',
  });
  assert.equal(parseDispatchFilters({ dateFrom: '2027-02-30' }), null);
  assert.equal(parseDispatchFilters({ dateFrom: '2027-02-02', dateTo: '2027-02-01' }), null);
  assert.equal(parseDispatchFilters({ grade: ' '.repeat(2) }), null);
  assert.equal(parseDispatchFilters({ search: 'x'.repeat(101) }), null);
});
