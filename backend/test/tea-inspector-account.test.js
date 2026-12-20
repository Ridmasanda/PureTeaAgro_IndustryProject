const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = 'test-jwt-secret';

const pool = require('../src/config/db');
const User = require('../src/models/User');
const router = require('../src/routes/tea-inspector');

const inspectorId = 'c6af2bb0-78ab-4c0a-a232-8f8b6311e001';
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
  app.use(express.json());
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

test('GET /me returns only the inspector profile fields and never the password hash', async (t) => {
  const request = await startApp(t, async (text, values) => {
    assert.match(text, /SELECT full_name, employee_id, mobile, email/);
    assert.doesNotMatch(text, /password_hash/);
    assert.deepEqual(values, [inspectorId]);
    return {
      rows: [{
        full_name: 'Tea Inspector',
        employee_id: 'TI-00001',
        mobile: '0712345678',
        email: 'inspector@example.com',
        organization: 'Tea Board',
        district: 'Kandy',
        designation: 'Field Inspector',
        approval_status: 'approved',
        password_hash: 'must-not-be-returned',
      }],
    };
  });

  const response = await request('/me');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.user, {
    fullName: 'Tea Inspector',
    employeeId: 'TI-00001',
    phone: '0712345678',
    email: 'inspector@example.com',
    organization: 'Tea Board',
    district: 'Kandy',
    designation: 'Field Inspector',
    approvalStatus: 'approved',
  });
  assert.equal(JSON.stringify(body).includes('password_hash'), false);
  assert.equal(JSON.stringify(body).includes('passwordHash'), false);
});

test('PUT /me rejects any forbidden profile fields before querying the database', async (t) => {
  const request = await startApp(t, async () => {
    throw new Error('Forbidden profile updates must not query the database.');
  });

  const response = await request('/me', {
    method: 'PUT',
    body: JSON.stringify({
      fullName: 'Updated Inspector',
      role: 'administrator',
    }),
  });

  assert.equal(response.status, 400);
});

test('PUT /me returns 409 when the requested email is already used', async (t) => {
  const request = await startApp(t, async (text, values) => {
    assert.match(text, /LOWER\(email\)/);
    assert.deepEqual(values, [inspectorId, 'duplicate@example.com']);
    return { rows: [{ id: 'another-user-id' }] };
  });

  const response = await request('/me', {
    method: 'PUT',
    body: JSON.stringify({ email: 'Duplicate@Example.com' }),
  });
  const body = await response.json();

  assert.equal(response.status, 409);
  assert.match(body.message, /already in use/);
});

test('PUT /me/password rejects an incorrect current password', async (t) => {
  const passwordHash = await bcrypt.hash('correct-password', 4);
  let updateAttempted = false;
  const request = await startApp(t, async (text, values) => {
    assert.deepEqual(values, [inspectorId]);
    if (text.includes('SELECT password_hash')) {
      return { rows: [{ password_hash: passwordHash }] };
    }
    updateAttempted = true;
    throw new Error('Password must not update when current password is incorrect.');
  });

  const response = await request('/me/password', {
    method: 'PUT',
    body: JSON.stringify({
      currentPassword: 'wrong-password',
      newPassword: 'new-password-123',
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.message, 'Current password is incorrect.');
  assert.equal(updateAttempted, false);
});

test('GET /me/notification-settings creates and returns default settings', async (t) => {
  const request = await startApp(t, async (text, values) => {
    assert.match(text, /INSERT INTO inspector_notification_settings/);
    assert.deepEqual(values, [inspectorId, true, true, true, true]);
    return {
      rows: [{
        push_enabled: true,
        email_enabled: true,
        visit_reminders: true,
        advisory_alerts: true,
      }],
    };
  });

  const response = await request('/me/notification-settings');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.settings, {
    push_enabled: true,
    email_enabled: true,
    visit_reminders: true,
    advisory_alerts: true,
  });
});

test('POST /support/tickets assigns the ticket to the authenticated inspector', async (t) => {
  const request = await startApp(t, async (text, values) => {
    assert.match(text, /INSERT INTO support_tickets \(user_id, subject, message\)/);
    assert.deepEqual(values, [
      inspectorId,
      'Visit help',
      'I need help editing a visit record.',
    ]);
    return {
      rows: [{
        id: 'ticket-1',
        subject: values[1],
        message: values[2],
        status: 'open',
        created_at: '2026-12-19T10:00:00.000Z',
      }],
    };
  });

  const response = await request('/support/tickets', {
    method: 'POST',
    body: JSON.stringify({
      subject: ' Visit help ',
      message: ' I need help editing a visit record. ',
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.ticket.id, 'ticket-1');
  assert.equal(body.ticket.status, 'open');
});

test('GET /support/faqs returns static visit, alerts, and PHI guidance', async (t) => {
  const request = await startApp(t, async () => {
    throw new Error('Static FAQs must not query the database.');
  });

  const response = await request('/support/faqs');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.faqs.length, 6);
  assert.ok(body.faqs.some(({ question }) => question.includes('PHI')));
  assert.ok(body.faqs.some(({ question }) => question.includes('record a farm visit')));
});
