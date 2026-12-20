const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = 'test-jwt-secret';

const pool = require('../src/config/db');
const TeaInspectorAlertsService = require('../src/services/tea-inspector-alerts-service');
const {
  parseProofUpload,
  parseProofReview,
} = require('../src/validation/corrective-proof');

test('corrective proof upload requires a URL or file name and validates URL format', () => {
  assert.equal(parseProofUpload({ note: 'Done' }), null);
  assert.equal(parseProofUpload({ proofUrl: 'javascript:alert(1)' }), null);
  assert.deepEqual(
    parseProofUpload({
      proofUrl: 'https://example.com/proof.jpg',
      fileName: 'proof.jpg',
      note: 'Spray nozzles cleaned.',
    }),
    {
      proofUrl: 'https://example.com/proof.jpg',
      fileName: 'proof.jpg',
      note: 'Spray nozzles cleaned.',
    },
  );
});

test('corrective proof review accepts accepted or rejected status and requires rejection note', () => {
  assert.deepEqual(
    parseProofReview({ status: 'accepted', reviewerNote: 'Corrected.' }),
    { status: 'accepted', reviewerNote: 'Corrected.' },
  );
  assert.equal(parseProofReview({ status: 'rejected', reviewerNote: '' }), null);
  assert.deepEqual(
    parseProofReview({ status: 'rejected', reviewerNote: 'Please resubmit clear photos.' }),
    { status: 'rejected', reviewerNote: 'Please resubmit clear photos.' },
  );
});

test('administrator alert publication inserts approved-inspector alerts immediately', async (t) => {
  const originalQuery = pool.query;
  const queries = [];
  pool.query = async (text, values) => {
    queries.push({ text, values });
    if (text.includes('INSERT INTO inspector_alert_publications')) {
      return {
        rows: [{
          id: 'publication-1',
          title: 'Advisory',
          message: 'Use approved chemicals.',
          alert_type: 'agricultural_advisory',
          recipient_type: 'all_inspectors',
          recipient_value: null,
          status: 'sent',
          created_at: '2026-12-21T00:00:00.000Z',
        }],
      };
    }
    if (text.includes('INSERT INTO alerts')) return { rows: [{ id: 'alert-1' }] };
    return { rows: [] };
  };
  t.after(() => {
    pool.query = originalQuery;
  });

  const result = await TeaInspectorAlertsService.publishOrScheduleAlert('admin-1', {
    title: 'Advisory',
    message: 'Use approved chemicals.',
    alertType: 'agricultural_advisory',
    recipientType: 'all_inspectors',
    recipientValue: '',
    scheduledAt: null,
  });

  assert.equal(result.deliveredCount, 1);
  assert.equal(result.status, 'sent');
  assert.match(queries[1].text, /role = 'tea-inspector'/);
  assert.match(queries[1].text, /approval_status = 'approved'/);
});
