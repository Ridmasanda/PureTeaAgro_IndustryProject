const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const FactoryChemicalOrder = require('../src/models/FactoryChemicalOrder');

const factory = { id: '32000000-0000-4000-8000-000000000001', name: 'Hatton Factory' };
const userId = '32000000-0000-4000-8000-000000000002';
const orderId = '32000000-0000-4000-8000-000000000003';
const stockId = '32000000-0000-4000-8000-000000000004';
const chemicalId = '32000000-0000-4000-8000-000000000005';
const distributionId = '32000000-0000-4000-8000-000000000006';
const orderInput = {
  remarks: 'Monthly requirements',
  items: [{
    approvedAgrochemicalId: chemicalId,
    quantity: 3,
    unit: 'kg',
    expectedUsagePeriod: 'This month',
    remarks: '',
  }],
};

function orderRow(status = 'Submitted') {
  return {
    id: orderId,
    factory_id: factory.id,
    created_by: userId,
    status,
    remarks: orderInput.remarks,
    submitted_at: '2027-01-02T10:00:00.000Z',
    created_at: '2027-01-02T09:00:00.000Z',
    updated_at: '2027-01-02T10:00:00.000Z',
    created_by_name: 'Factory Officer',
  };
}

function itemRow() {
  return {
    id: '32000000-0000-4000-8000-000000000007',
    order_id: orderId,
    approved_agrochemical_id: chemicalId,
    chemical_type: 'Fertilizer',
    product_name: 'GreenGrow Fertilizer',
    quantity: '3',
    unit: 'kg',
    expected_usage_period: 'This month',
    remarks: null,
  };
}

test('submitting an owned factory order leaves it Submitted, with no approval transition', async (t) => {
  const originalQuery = pool.query;
  t.after(() => {
    pool.query = originalQuery;
  });
  const queries = [];
  pool.query = async (text, values) => {
    queries.push({ text, values });
    if (text.includes('UPDATE public.factory_chemical_orders')) return { rows: [{ id: orderId }] };
    if (text.includes('FROM public.factory_chemical_orders AS orders')) return { rows: [orderRow()] };
    return { rows: [itemRow()] };
  };

  const order = await FactoryChemicalOrder.submitOrder(factory, userId, orderId);

  assert.equal(order.status, 'Submitted');
  assert.match(queries[0].text, /status = 'Submitted'/);
  assert.match(queries[0].text, /status IN \('Draft', 'Submitted'\)/);
  assert.match(queries[0].text, /orders\.factory_id = \$2/);
  assert.match(queries[0].text, /orders\.created_by = \$3/);
  assert.match(queries[0].text, /EXISTS/);
  assert.deepEqual(queries[0].values, [orderId, factory.id, userId]);
});

test('editing replaces an owner’s lines and returns the order to Draft for explicit resubmission', async (t) => {
  const originalQuery = pool.query;
  const originalConnect = pool.connect;
  t.after(() => {
    pool.query = originalQuery;
    pool.connect = originalConnect;
  });

  const clientQueries = [];
  const client = {
    async query(text, values) {
      clientQueries.push({ text, values });
      if (text.includes('SELECT id, status')) return { rows: [{ id: orderId, status: 'Submitted' }] };
      if (text.includes('SELECT id') && text.includes('approved_agrochemicals')) return { rows: [{ id: chemicalId }] };
      if (text.includes('UPDATE public.factory_chemical_orders')) return { rows: [] };
      return { rows: [] };
    },
    release() {},
  };
  const readQueries = [];
  pool.connect = async () => client;
  pool.query = async (text) => {
    readQueries.push(text);
    if (text.includes('FROM public.factory_chemical_orders AS orders')) {
      return { rows: [orderRow('Draft')] };
    }
    return { rows: [itemRow()] };
  };

  const result = await FactoryChemicalOrder.updateOrder(factory, userId, orderId, orderInput);

  assert.equal(result.order.status, 'Draft');
  assert.ok(clientQueries.some(({ text }) => text.includes('DELETE FROM public.factory_chemical_order_items')));
  assert.ok(clientQueries.some(({ text }) => /status = 'Draft', submitted_at = NULL/.test(text)));
  assert.equal(readQueries.length, 2);
});

test('distributions lock and decrement only approved stock for the officer factory', async (t) => {
  const originalQuery = pool.query;
  const originalConnect = pool.connect;
  t.after(() => {
    pool.query = originalQuery;
    pool.connect = originalConnect;
  });

  const clientQueries = [];
  const client = {
    async query(text, values) {
      clientQueries.push({ text, values });
      if (text.includes('SELECT stock.id')) return { rows: [{ id: stockId, quantity: '8', unit: 'kg' }] };
      if (text.includes("role = 'field-officer'")) return { rows: [{ id: userId }] };
      if (text.includes("role = 'farmer'")) return { rows: [{ id: 'land-id' }] };
      if (text.includes('UPDATE public.factory_chemical_stock')) return { rows: [{ id: stockId }] };
      if (text.includes('INSERT INTO public.factory_chemical_distributions')) {
        return { rows: [{ id: distributionId }] };
      }
      return { rows: [] };
    },
    release() {},
  };
  pool.connect = async () => client;
  pool.query = async (_text, values) => {
    assert.deepEqual(values, [distributionId, factory.id]);
    return {
      rows: [{
        id: distributionId,
        factory_id: factory.id,
        stock_id: stockId,
        issued_to_user_id: userId,
        tea_land_id: 'land-id',
        created_by: userId,
        activity: 'Chemical Application',
        quantity: '2',
        unit: 'kg',
        distribution_date: '2027-01-02',
        product_name: 'GreenGrow Fertilizer',
        field_officer_name: 'Field Officer',
        land_name: 'North Tea Land',
      }],
    };
  };

  const result = await FactoryChemicalOrder.createDistribution(factory, userId, {
    stockId,
    fieldOfficerId: userId,
    teaLandId: 'land-id',
    quantity: 2,
    activity: 'Chemical Application',
    date: '2027-01-02',
    remarks: '',
  });

  assert.equal(result.distribution.quantity, 2);
  assert.match(clientQueries[1].text, /approval_status = 'approved'/);
  assert.match(clientQueries[1].text, /stock\.factory_id = \$2/);
  assert.match(clientQueries[1].text, /FOR UPDATE OF stock/);
  const decrement = clientQueries.find(({ text }) => text.includes('UPDATE public.factory_chemical_stock'));
  assert.deepEqual(decrement.values, [stockId, factory.id, 2]);
  assert.ok(clientQueries.some(({ text }) => text === 'COMMIT'));
});

test('distribution refuses to overdraw approved stock', async (t) => {
  const originalQuery = pool.query;
  const originalConnect = pool.connect;
  t.after(() => {
    pool.query = originalQuery;
    pool.connect = originalConnect;
  });

  const queries = [];
  const client = {
    async query(text) {
      queries.push(text);
      if (text.includes('SELECT stock.id')) return { rows: [{ id: stockId, quantity: '1', unit: 'kg' }] };
      return { rows: [] };
    },
    release() {},
  };
  pool.connect = async () => client;

  const result = await FactoryChemicalOrder.createDistribution(factory, userId, {
    stockId,
    fieldOfficerId: userId,
    teaLandId: 'land-id',
    quantity: 2,
    activity: 'Chemical Application',
    date: '2027-01-02',
    remarks: '',
  });

  assert.deepEqual(result, { error: 'INSUFFICIENT_STOCK' });
  assert.ok(queries.includes('ROLLBACK'));
  assert.equal(queries.some((query) => query.includes('INSERT INTO public.factory_chemical_distributions')), false);
});
