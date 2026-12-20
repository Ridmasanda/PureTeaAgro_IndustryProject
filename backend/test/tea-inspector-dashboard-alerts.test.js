const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = 'test-jwt-secret';

const pool = require('../src/config/db');
const User = require('../src/models/User');
const TeaInspectorAlertsService = require('../src/services/tea-inspector-alerts-service');
const { runUpcomingVisitAlertJob } = require('../src/services/tea-inspector-alert-scheduler');
const router = require('../src/routes/tea-inspector');

const inspectorId = 'c6af2bb0-78ab-4c0a-a232-8f8b6311e001';
const alertId = '4f000000-9a9c-4846-9fc9-1a2e8de45f84';
const otherAlertId = '5f000000-9a9c-4846-9fc9-1a2e8de45f84';
const token = jwt.sign(
  { userId: inspectorId, role: 'tea-inspector' },
  process.env.JWT_SECRET,
);

async function startApp(t, queryHandler) {
  const originalQuery = pool.query;
  const originalFindById = User.findById;
  const originalFindApprovalStatusById = User.findApprovalStatusById;
  pool.query = queryHandler;
  User.findById = async (id) => ({
    _id: id,
    role: 'tea-inspector',
    status: 'active',
  });
  User.findApprovalStatusById = async (id) => {
    assert.equal(id, inspectorId);
    return 'approved';
  };

  const app = express();
  app.use('/api/tea-inspector', router);
  app.use((error, _req, res, _next) => {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  t.after(async () => {
    pool.query = originalQuery;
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

test('GET /dashboard returns inspector-scoped counts and today visits in one query', async (t) => {
  let queryCount = 0;
  const request = await startApp(t, async (text, values) => {
    queryCount += 1;
    assert.deepEqual(values, [inspectorId]);
    assert.match(text, /assignment\.is_active = TRUE/);
    assert.match(text, /next_visit_date >= CURRENT_DATE/);
    assert.match(text, /status = 'follow_up_required'/);
    assert.match(text, /alert\.is_read = FALSE/);
    assert.match(text, /visit\.visit_date = CURRENT_DATE/);
    assert.match(text, /TO_CHAR\(today\.visit_time, 'HH12:MI AM'\)/);
    assert.match(text, /visit\.visit_time ASC NULLS LAST/);
    return {
      rows: [{
        inspector_name: 'Tea Inspector',
        assigned_farmers_count: '4',
        upcoming_visits_count: '3',
        pending_follow_ups_count: '2',
        unread_alerts_count: '5',
        todays_visits: [{
          visitId: 'visit-1',
          farmerName: 'Nimal Perera',
          landCode: 'LAND-01',
          location: 'Kandy',
          time: '09:30 AM',
        }],
      }],
    };
  });

  const response = await request('/dashboard');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(queryCount, 1);
  assert.deepEqual({
    inspectorName: body.inspectorName,
    assignedFarmersCount: body.assignedFarmersCount,
    upcomingVisitsCount: body.upcomingVisitsCount,
    pendingFollowUpsCount: body.pendingFollowUpsCount,
    unreadAlertsCount: body.unreadAlertsCount,
    todaysVisits: body.todaysVisits,
  }, {
    inspectorName: 'Tea Inspector',
    assignedFarmersCount: 4,
    upcomingVisitsCount: 3,
    pendingFollowUpsCount: 2,
    unreadAlertsCount: 5,
    todaysVisits: [{
      visitId: 'visit-1',
      farmerName: 'Nimal Perera',
      landCode: 'LAND-01',
      location: 'Kandy',
      time: '09:30 AM',
    }],
  });
});

test('GET /alerts supports pagination and returns newest alerts for the signed-in inspector', async (t) => {
  const queries = [];
  const request = await startApp(t, async (text, values) => {
    queries.push({ text, values });
    if (text.includes('COUNT(*)')) return { rows: [{ total: 22 }] };
    return {
      rows: [{
        id: alertId,
        type: 'upcoming_visit',
        title: 'Upcoming visit',
        message: 'A visit is scheduled.',
        is_read: false,
        related_visit_id: 'visit-1',
        created_at: '2026-12-19T07:00:00.000Z',
      }],
    };
  });

  const response = await request('/alerts?page=2&pageSize=5');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.total, 22);
  assert.equal(body.page, 2);
  assert.equal(body.pageSize, 5);
  assert.equal(body.alerts[0].isRead, false);
  assert.match(queries[1].text, /ORDER BY created_at DESC, id DESC/);
  assert.deepEqual(queries[0].values, [inspectorId]);
  assert.deepEqual(queries[1].values, [inspectorId, 5, 5]);
});

test('fixed unread-count path responds with count, and another inspector alert id returns 404', async (t) => {
  const queries = [];
  const request = await startApp(t, async (text, values) => {
    queries.push({ text, values });
    if (text.includes('COUNT(*)')) return { rows: [{ unread_count: 7 }] };
    return { rows: [] };
  });

  const unreadResponse = await request('/alerts/unread-count');
  const unreadBody = await unreadResponse.json();
  const otherInspectorResponse = await request(`/alerts/${otherAlertId}/read`, {
    method: 'PATCH',
  });
  const otherInspectorBody = await otherInspectorResponse.json();

  assert.equal(unreadResponse.status, 200);
  assert.equal(unreadBody.unreadCount, 7);
  assert.equal(otherInspectorResponse.status, 404);
  assert.equal(otherInspectorBody.message, 'Alert not found.');
  assert.deepEqual(queries[1].values, [inspectorId, otherAlertId]);
  assert.match(queries[1].text, /WHERE inspector_id = \$1\s+AND id = \$2/);
});

test('PATCH /alerts/:id/read marks only the signed-in inspector alert as read', async (t) => {
  const request = await startApp(t, async (text, values) => {
    assert.match(text, /UPDATE alerts/);
    assert.deepEqual(values, [inspectorId, alertId]);
    return {
      rows: [{
        id: alertId,
        type: 'agricultural_advisory',
        title: 'Advisory',
        message: 'Protect young plants.',
        is_read: true,
        related_visit_id: null,
        created_at: '2026-12-19T07:00:00.000Z',
      }],
    };
  });

  const response = await request(`/alerts/${alertId}/read`, { method: 'PATCH' });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.alert.id, alertId);
  assert.equal(body.alert.isRead, true);
});

test('POST /alerts/mark-all-read marks only unread alerts for the signed-in inspector', async (t) => {
  const request = await startApp(t, async (text, values) => {
    assert.match(text, /is_read = FALSE/);
    assert.deepEqual(values, [inspectorId]);
    return { rows: [{ id: alertId }, { id: otherAlertId }] };
  });

  const response = await request('/alerts/mark-all-read', { method: 'POST' });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.updatedCount, 2);
});

test('scheduler uses conflict-safe inserts to avoid duplicate upcoming-visit alerts', async (t) => {
  const originalQuery = pool.query;
  let inserted = false;
  let queryText;
  pool.query = async (text) => {
    queryText = text;
    if (inserted) return { rows: [] };
    inserted = true;
    return { rows: [{ id: alertId }] };
  };
  t.after(() => {
    pool.query = originalQuery;
  });

  assert.equal(await runUpcomingVisitAlertJob(), 1);
  assert.equal(await runUpcomingVisitAlertJob(), 0);
  assert.match(queryText, /ON CONFLICT \(inspector_id, related_visit_id, type\)/);
  assert.match(queryText, /type = 'upcoming_visit'/);
  assert.match(queryText, /Asia\/Colombo/);
});

test('advisory alert helper inserts only for approved tea inspectors', async (t) => {
  const originalQuery = pool.query;
  let queryText;
  let queryValues;
  pool.query = async (text, values) => {
    queryText = text;
    queryValues = values;
    return { rows: [{ id: alertId }, { id: otherAlertId }] };
  };
  t.after(() => {
    pool.query = originalQuery;
  });

  assert.equal(
    await TeaInspectorAlertsService.createAdvisoryAlertForAllInspectors(
      'Rain advisory',
      'Protect the young tea plants.',
    ),
    2,
  );
  assert.match(queryText, /role = 'tea-inspector'/);
  assert.match(queryText, /approval_status = 'approved'/);
  assert.deepEqual(queryValues, ['Rain advisory', 'Protect the young tea plants.']);
});
