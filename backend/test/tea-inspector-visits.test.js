const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = 'test-jwt-secret';

const pool = require('../src/config/db');
const User = require('../src/models/User');
const router = require('../src/routes/tea-inspector');
const { parseVisitBody } = require('../src/validation/tea-inspector-visits');

const inspectorId = 'c6af2bb0-78ab-4c0a-a232-8f8b6311e001';
const farmerId = '3d120a0b-9a9c-4846-9fc9-1a2e8de45f84';
const landId = '3f000000-9a9c-4846-9fc9-1a2e8de45f84';
const visitId = '4f000000-9a9c-4846-9fc9-1a2e8de45f84';
const token = jwt.sign(
  { userId: inspectorId, role: 'tea-inspector' },
  process.env.JWT_SECRET,
);

async function startApp(t, queryHandler, connectHandler) {
  const originalQuery = pool.query;
  const originalConnect = pool.connect;
  const originalFindById = User.findById;
  const originalFindApprovalStatusById = User.findApprovalStatusById;
  pool.query = queryHandler;
  if (connectHandler) pool.connect = connectHandler;
  User.findById = async (id) => ({
    _id: id,
    role: 'tea-inspector',
    status: 'active',
  });
  User.findApprovalStatusById = async () => 'approved';

  const app = express();
  app.use(express.json());
  app.use('/api/tea-inspector', router);
  app.use((error, _req, res, _next) => {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  t.after(async () => {
    pool.query = originalQuery;
    pool.connect = originalConnect;
    User.findById = originalFindById;
    User.findApprovalStatusById = originalFindApprovalStatusById;
    await new Promise((resolve) => server.close(resolve));
  });

  return async function request(path, options = {}) {
    return fetch(`http://127.0.0.1:${server.address().port}/api/tea-inspector${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  };
}

function visitBody(overrides = {}) {
  return {
    farmerId,
    teaLandId: landId,
    visitDate: '2026-12-10',
    adviceCategory: 'other',
    adviceText: 'Prune the affected branches.',
    followUpRequired: false,
    ...overrides,
  };
}

test('POST /visits creates a visit and its follow-up alert in one transaction', async (t) => {
  const queries = [];
  const request = await startApp(
    t,
    async (text, values) => {
      queries.push({ text, values });
      if (text.includes('inspector_farmer_assignments')) return { rows: [{ '?column?': 1 }] };
      if (text.includes('FROM tea_lands')) return { rows: [{ '?column?': 1 }] };
      throw new Error(`Unexpected pool query: ${text}`);
    },
    async () => ({
      async query(text, values) {
        queries.push({ text, values });
        if (text.includes('INSERT INTO visits')) {
          return {
            rows: [{
              id: visitId,
              visit_code: 'VST-00001',
              farmer_id: farmerId,
              tea_land_id: landId,
              visit_date: '2026-12-10',
              visit_time: '09:30',
              advice_category: 'other',
              advice_text: 'Return for assessment.',
              follow_up_required: true,
              next_visit_date: '2026-12-20',
              status: 'follow_up_required',
              record_status: 'submitted',
            }],
          };
        }
        if (text.includes('UPDATE alerts')) return { rows: [], rowCount: 0 };
        return { rows: [], rowCount: 1 };
      },
      release() {},
    }),
  );

  const response = await request('/visits', {
    method: 'POST',
    body: JSON.stringify(visitBody({
      adviceText: ' Return for assessment. ',
      followUpRequired: true,
      nextVisitDate: '2026-12-20',
      visitTime: '09:30',
    })),
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.visit.visitCode, 'VST-00001');
  assert.equal(body.visit.status, 'follow_up_required');
  assert.equal(body.visit.visitTime, '09:30');
  assert.equal(queries[3].values[8], '09:30');
  assert.deepEqual(queries.slice(2).map(({ text }) => text), [
    'BEGIN',
    queries[3].text,
    queries[4].text,
    queries[5].text,
    'COMMIT',
  ]);
  assert.match(queries[3].text, /INSERT INTO visits/);
  assert.deepEqual(queries[3].values.slice(0, 3), [inspectorId, farmerId, landId]);
  assert.match(queries[5].text, /INSERT INTO alerts/);
});

test('POST /visits rejects an invalid visitTime', async (t) => {
  const request = await startApp(t, async () => {
    throw new Error('Invalid visit time must not query the database.');
  });
  const response = await request('/visits', {
    method: 'POST',
    body: JSON.stringify(visitBody({ visitTime: '25:99' })),
  });

  assert.equal(response.status, 400);
});

test('POST /visits accepts an empty visitTime as null', async (t) => {
  let insertedVisitTime;
  const request = await startApp(
    t,
    async (text) => {
      if (text.includes('inspector_farmer_assignments')) return { rows: [{ '?column?': 1 }] };
      if (text.includes('FROM tea_lands')) return { rows: [{ '?column?': 1 }] };
      throw new Error(`Unexpected pool query: ${text}`);
    },
    async () => ({
      async query(text, values) {
        if (text.includes('INSERT INTO visits')) {
          insertedVisitTime = values[8];
          return {
            rows: [{
              id: visitId,
              visit_code: 'VST-00002',
              farmer_id: farmerId,
              tea_land_id: landId,
              visit_date: '2026-12-10',
              visit_time: null,
              advice_category: 'other',
              advice_text: 'Advice',
              follow_up_required: false,
              next_visit_date: null,
              status: 'completed',
              record_status: 'submitted',
            }],
          };
        }
        return { rows: [], rowCount: 0 };
      },
      release() {},
    }),
  );
  const response = await request('/visits', {
    method: 'POST',
    body: JSON.stringify(visitBody({ visitTime: '' })),
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(insertedVisitTime, null);
  assert.equal(body.visit.visitTime, null);
});

test('POST /visits rejects blank advice text', async (t) => {
  const request = await startApp(t, async () => {
    throw new Error('Invalid request must not query the database.');
  });
  const response = await request('/visits', {
    method: 'POST',
    body: JSON.stringify(visitBody({ adviceText: ' \t ' })),
  });

  assert.equal(response.status, 400);
});

test('POST /visits requires nextVisitDate when follow-up is required', async (t) => {
  const request = await startApp(t, async () => {
    throw new Error('Invalid request must not query the database.');
  });
  const response = await request('/visits', {
    method: 'POST',
    body: JSON.stringify(visitBody({ followUpRequired: true })),
  });

  assert.equal(response.status, 400);
});

test('POST /visits rejects a nextVisitDate before or on visitDate', async (t) => {
  const request = await startApp(t, async () => {
    throw new Error('Invalid request must not query the database.');
  });
  const response = await request('/visits', {
    method: 'POST',
    body: JSON.stringify(visitBody({
      followUpRequired: true,
      nextVisitDate: '2026-12-10',
    })),
  });

  assert.equal(response.status, 400);
});

test('POST /visits rejects a farmer not assigned to the inspector', async (t) => {
  const request = await startApp(t, async (text) => {
    assert.match(text, /inspector_farmer_assignments/);
    return { rows: [] };
  });
  const response = await request('/visits', {
    method: 'POST',
    body: JSON.stringify(visitBody()),
  });

  assert.equal(response.status, 403);
});

test('GET /visits/:id returns 404 for another inspector’s visit', async (t) => {
  const request = await startApp(t, async (text, values) => {
    assert.match(text, /visit\.inspector_id = \$1/);
    assert.deepEqual(values, [inspectorId, visitId]);
    return { rows: [] };
  });
  const response = await request(`/visits/${visitId}`);

  assert.equal(response.status, 404);
});

test('GET /visits filters by status and searches farmer name or code', async (t) => {
  const queries = [];
  const request = await startApp(t, async (text, values) => {
    queries.push({ text, values });
    if (text.includes('COUNT(*)')) return { rows: [{ total: 1 }] };
    return {
      rows: [{
        id: visitId,
        visit_code: 'VST-00001',
        farmer_id: farmerId,
        farmer_name: 'Nimal Perera',
        farmer_code: 'F-001',
        tea_land_id: landId,
        land_code: 'LAND-01',
        location: 'Nuwara Eliya',
        visit_date: '2026-12-10',
        advice_category: 'other',
        advice_text: 'Advice',
        follow_up_required: false,
        next_visit_date: null,
        status: 'completed',
        record_status: 'submitted',
      }],
    };
  });

  const response = await request('/visits?status=completed&search=Nimal&page=1&pageSize=10');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.total, 1);
  assert.match(queries[0].text, /visit\.status = \$2/);
  assert.match(queries[0].text, /farmer\.full_name ILIKE \$3/);
  assert.match(queries[0].text, /farmer\.farmer_code/);
  assert.deepEqual(queries[0].values, [inspectorId, 'completed', '%Nimal%']);
});

test('GET /visits/today orders visits by time with null times last', async (t) => {
  let queryText;
  const request = await startApp(t, async (text) => {
    queryText = text;
    return {
      rows: [{
        id: visitId,
        visit_code: 'VST-00001',
        farmer_id: farmerId,
        farmer_name: 'Nimal Perera',
        farmer_code: 'F-001',
        tea_land_id: landId,
        land_code: 'LAND-01',
        location: 'Kandy',
        visit_date: '2026-12-19',
        visit_time: null,
        advice_category: 'other',
        advice_text: 'Advice',
        follow_up_required: false,
        next_visit_date: null,
        status: 'completed',
        record_status: 'submitted',
      }],
    };
  });

  const response = await request('/visits/today');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.match(queryText, /ORDER BY visit\.visit_time ASC NULLS LAST/);
  assert.equal(body.visits[0].visitTime, null);
});

test('GET /visits/follow-ups-due excludes future follow-ups', async (t) => {
  let queryText;
  const request = await startApp(t, async (text) => {
    queryText = text;
    return { rows: [] };
  });
  const response = await request('/visits/follow-ups-due');
  assert.equal(response.status, 200);
  assert.match(queryText, /visit\.status = 'follow_up_required'/);
  assert.match(queryText, /visit\.next_visit_date <= CURRENT_DATE/);
});

test('PATCH /visits/:id/complete-follow-up closes only the inspector-owned follow-up', async (t) => {
  const queries = [];
  const request = await startApp(
    t,
    async () => ({ rows: [] }),
    async () => ({
      async query(text, values) {
        queries.push({ text, values });
        if (text.includes('UPDATE visits')) {
          return {
            rows: [{
              id: visitId,
              visit_code: 'VST-00001',
              farmer_id: farmerId,
              tea_land_id: landId,
              visit_date: '2026-12-10',
              visit_time: null,
              advice_category: 'other',
              advice_text: 'Completed follow-up.',
              follow_up_required: false,
              next_visit_date: null,
              status: 'completed',
              record_status: 'submitted',
            }],
          };
        }
        return { rows: [{ id: visitId }], rowCount: 1 };
      },
      release() {},
    }),
  );
  const response = await request(`/visits/${visitId}/complete-follow-up`, {
    method: 'PATCH',
    body: JSON.stringify({ adviceText: 'Completed follow-up.' }),
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.visit.status, 'completed');
  assert.equal(body.visit.followUpRequired, false);
  assert.match(queries[2].text, /SET status = 'completed'/);
  assert.match(queries[3].text, /DELETE FROM alerts/);
});

test('Pest Management is an accepted visit advice category', () => {
  const visit = parseVisitBody(visitBody({
    adviceCategory: 'pest_management',
  }));
  assert.equal(visit.adviceCategory, 'pest_management');
});
