const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

const jwtSecret = 'factory-chemical-orders-test-secret';
process.env.JWT_SECRET = jwtSecret;
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const User = require('../src/models/User');
const FactoryChemicalOrder = require('../src/models/FactoryChemicalOrder');
const ids = {
  factoryOfficer: '33000000-0000-4000-8000-000000000001',
  factory: '33000000-0000-4000-8000-000000000002',
  order: '33000000-0000-4000-8000-000000000003',
  chemical: '33000000-0000-4000-8000-000000000004',
  stock: '33000000-0000-4000-8000-000000000005',
  fieldOfficer: '33000000-0000-4000-8000-000000000006',
  land: '33000000-0000-4000-8000-000000000007',
};
const order = {
  id: ids.order,
  status: 'Submitted',
  remarks: '',
  submittedAt: '2027-01-02T10:00:00.000Z',
  createdAt: '2027-01-02T09:00:00.000Z',
  updatedAt: '2027-01-02T10:00:00.000Z',
  createdByName: 'Factory Officer',
  canEdit: true,
  items: [],
};
const originalUserFindById = User.findById;
const originalPoolQuery = pool.query;
const originals = Object.fromEntries(
  Object.entries(FactoryChemicalOrder).map(([key, value]) => [key, value]),
);

let server;
let baseUrl;
const received = {};
User.findById = async (id) => ({
  _id: id,
  role: 'factory-officer',
  status: 'approved',
  approvalStatus: 'approved',
});
pool.query = async () => ({ rows: [{ id: ids.factory, name: 'Hatton Factory' }] });
FactoryChemicalOrder.findOptions = async (factory) => {
  received.optionsFactory = factory;
  return { chemicals: [], fieldOfficers: [], teaLands: [] };
};
FactoryChemicalOrder.findStock = async (factory) => {
  received.stockFactory = factory;
  return [];
};
FactoryChemicalOrder.findOrders = async (factory, userId) => {
  received.list = { factory, userId };
  return [order];
};
FactoryChemicalOrder.findOrder = async (factory, userId, orderId) => {
  received.detail = { factory, userId, orderId };
  return orderId === ids.order ? order : null;
};
FactoryChemicalOrder.createOrder = async (factory, userId, body) => {
  received.create = { factory, userId, body };
  return { order };
};
FactoryChemicalOrder.updateOrder = async (factory, userId, orderId, body) => {
  received.update = { factory, userId, orderId, body };
  return { order };
};
FactoryChemicalOrder.submitOrder = async (factory, userId, orderId) => {
  received.submit = { factory, userId, orderId };
  return orderId === ids.order ? order : null;
};
FactoryChemicalOrder.findDistributions = async (factory) => {
  received.distributionListFactory = factory;
  return [];
};
FactoryChemicalOrder.createDistribution = async (factory, userId, body) => {
  received.distribution = { factory, userId, body };
  return { distribution: { id: 'distribution-1' } };
};

const router = require('../src/routes/factory-chemical-orders');
const app = express();
app.use(express.json());
app.use('/api/factory-officer/chemical-orders', router);

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/factory-officer/chemical-orders`;
});

test.after(async () => {
  User.findById = originalUserFindById;
  pool.query = originalPoolQuery;
  for (const [key, value] of Object.entries(originals)) {
    FactoryChemicalOrder[key] = value;
  }
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

function headers(role = 'factory-officer') {
  const token = jwt.sign({ userId: ids.factoryOfficer, role }, jwtSecret);
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

function validOrderBody() {
  return {
    factoryId: 'untrusted-factory',
    remarks: 'Monthly order',
    items: [{
      approvedAgrochemicalId: ids.chemical,
      quantity: 3,
      unit: 'kg',
      expectedUsagePeriod: 'This month',
    }],
  };
}

test('Factory Officer can create, list, view, edit, submit and distribute within the resolved factory', async () => {
  const created = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(validOrderBody()),
  });
  assert.equal(created.status, 201);
  assert.deepEqual(received.create.factory, { id: ids.factory, name: 'Hatton Factory' });
  assert.equal(received.create.userId, ids.factoryOfficer);
  assert.equal('factoryId' in received.create.body, false);

  const listed = await fetch(`${baseUrl}/orders`, { headers: headers() });
  assert.equal(listed.status, 200);
  assert.equal(received.list.userId, ids.factoryOfficer);
  assert.equal(received.list.factory.id, ids.factory);

  const detail = await fetch(`${baseUrl}/orders/${ids.order}`, { headers: headers() });
  assert.equal(detail.status, 200);
  assert.equal(received.detail.orderId, ids.order);

  const edited = await fetch(`${baseUrl}/orders/${ids.order}`, {
    method: 'PATCH',
    headers: headers(),
    body: JSON.stringify(validOrderBody()),
  });
  assert.equal(edited.status, 200);
  assert.equal(received.update.userId, ids.factoryOfficer);

  const submitted = await fetch(`${baseUrl}/orders/${ids.order}/submit`, {
    method: 'POST',
    headers: headers(),
  });
  assert.equal(submitted.status, 200);
  assert.equal(received.submit.orderId, ids.order);

  const stock = await fetch(`${baseUrl}/stock`, { headers: headers() });
  const history = await fetch(`${baseUrl}/distributions`, { headers: headers() });
  assert.equal(stock.status, 200);
  assert.equal(history.status, 200);

  const distribution = await fetch(`${baseUrl}/distributions`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      stockId: ids.stock,
      fieldOfficerId: ids.fieldOfficer,
      teaLandId: ids.land,
      quantity: 2,
      activity: 'Chemical Application',
      date: '2027-01-02',
    }),
  });
  assert.equal(distribution.status, 201);
  assert.equal(received.distribution.userId, ids.factoryOfficer);
  assert.equal(received.distribution.factory.id, ids.factory);
});

test('invalid orders are rejected and Factory Officers have no approval endpoint', async () => {
  const invalid = await fetch(`${baseUrl}/orders`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ items: [] }),
  });
  const approval = await fetch(`${baseUrl}/orders/${ids.order}/approve`, {
    method: 'POST',
    headers: headers(),
  });

  assert.equal(invalid.status, 400);
  assert.equal(approval.status, 404);
});
