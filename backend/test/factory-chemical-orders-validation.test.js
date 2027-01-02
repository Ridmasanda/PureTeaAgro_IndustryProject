const assert = require('node:assert/strict');
const test = require('node:test');
const {
  parseOrder,
  parseDistribution,
} = require('../src/validation/factory-chemical-orders');

const ids = {
  chemical: '31000000-0000-4000-8000-000000000001',
  stock: '31000000-0000-4000-8000-000000000002',
  officer: '31000000-0000-4000-8000-000000000003',
  land: '31000000-0000-4000-8000-000000000004',
};

test('parses order lines and rejects empty orders, invalid quantities, and unsupported units', () => {
  const order = parseOrder({
    remarks: ' For the next month ',
    items: [{
      approvedAgrochemicalId: ids.chemical,
      quantity: '12.125',
      unit: 'kg',
      expectedUsagePeriod: ' This month ',
      remarks: ' Field use ',
    }],
  });

  assert.deepEqual(order, {
    remarks: 'For the next month',
    items: [{
      approvedAgrochemicalId: ids.chemical,
      quantity: 12.125,
      unit: 'kg',
      expectedUsagePeriod: 'This month',
      remarks: 'Field use',
    }],
  });
  assert.equal(parseOrder({ items: [] }), null);
  assert.equal(parseOrder({
    items: [{
      approvedAgrochemicalId: ids.chemical,
      quantity: 0,
      unit: 'kg',
      expectedUsagePeriod: 'This month',
    }],
  }), null);
  assert.equal(parseOrder({
    items: [{
      approvedAgrochemicalId: ids.chemical,
      quantity: 1,
      unit: 'gallons',
      expectedUsagePeriod: 'This month',
    }],
  }), null);
});

test('distribution input requires valid IDs, a real Colombo date, and known activity values', () => {
  const distribution = parseDistribution({
    stockId: ids.stock,
    fieldOfficerId: ids.officer,
    teaLandId: ids.land,
    quantity: '2.5',
    activity: 'Chemical Application',
    date: '2027-01-02',
    remarks: 'For the north section',
  });

  assert.equal(distribution.quantity, 2.5);
  assert.equal(distribution.date, '2027-01-02');
  assert.equal(parseDistribution({
    stockId: ids.stock,
    fieldOfficerId: ids.officer,
    teaLandId: ids.land,
    quantity: 1,
    activity: 'Factory Maintenance',
    date: '2027-02-30',
  }), null);
});
