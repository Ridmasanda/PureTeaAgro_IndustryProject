const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const defaultNotificationSettings = {
  push_enabled: true,
  email_enabled: true,
  visit_reminders: true,
  advisory_alerts: true,
};

const supportFaqs = [
  {
    question: 'How do I record a farm visit?',
    answer: 'Open Visits, choose Record a Visit, select the assigned farmer and tea land, then save your advice and visit details.',
  },
  {
    question: 'How do I schedule a follow-up visit?',
    answer: 'When recording a visit, enable follow-up and enter a next visit date later than the visit date.',
  },
  {
    question: 'When will I receive an upcoming visit alert?',
    answer: 'An alert is created at 07:00 Sri Lanka time on the day before a visit with a next visit date.',
  },
  {
    question: 'How are alerts marked as read?',
    answer: 'Open an alert to mark it as read, or use Mark all as read on the alerts screen.',
  },
  {
    question: 'What does a PHI waiting period mean?',
    answer: 'The Pre-Harvest Interval (PHI) is the minimum time to wait after applying a chemical before harvesting tea.',
  },
  {
    question: 'Where can I check approved agrochemicals?',
    answer: 'Review the farmer’s agrochemical records and the approved agrochemical guidance before recommending a product.',
  },
];

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function toInspectorProfile(row) {
  return {
    fullName: row.full_name,
    employeeId: row.employee_id,
    phone: row.mobile,
    email: row.email,
    organization: row.organization,
    district: row.district,
    designation: row.designation,
    approvalStatus: row.approval_status,
  };
}

function toNotificationSettings(row) {
  return {
    push_enabled: row.push_enabled,
    email_enabled: row.email_enabled,
    visit_reminders: row.visit_reminders,
    advisory_alerts: row.advisory_alerts,
  };
}

async function getProfile(inspectorId) {
  const { rows } = await pool.query(
    `SELECT full_name, employee_id, mobile, email, organization,
            district, designation, approval_status
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [inspectorId],
  );
  if (!rows[0]) throw createHttpError(404, 'Inspector not found.');
  return toInspectorProfile(rows[0]);
}

async function updateProfile(inspectorId, updates) {
  const uniqueChecks = [];
  const checkValues = [inspectorId];
  if (updates.email !== undefined) {
    checkValues.push(updates.email);
    uniqueChecks.push(`LOWER(email) = $${checkValues.length}`);
  }
  if (updates.phone !== undefined) {
    checkValues.push(updates.phone);
    uniqueChecks.push(`mobile = $${checkValues.length}`);
  }

  if (uniqueChecks.length > 0) {
    const duplicate = await pool.query(
      `SELECT id
       FROM users
       WHERE id <> $1
         AND (${uniqueChecks.join(' OR ')})
       LIMIT 1`,
      checkValues,
    );
    if (duplicate.rows[0]) {
      throw createHttpError(409, 'Email or phone number is already in use.');
    }
  }

  const assignments = [];
  const values = [inspectorId];
  if (updates.fullName !== undefined) {
    values.push(updates.fullName);
    assignments.push(`full_name = $${values.length}`);
  }
  if (updates.phone !== undefined) {
    values.push(updates.phone);
    assignments.push(`mobile = $${values.length}`);
  }
  if (updates.email !== undefined) {
    values.push(updates.email);
    assignments.push(`email = $${values.length}`);
  }
  assignments.push('updated_at = NOW()');

  try {
    const { rows } = await pool.query(
      `UPDATE users
       SET ${assignments.join(', ')}
       WHERE id = $1
       RETURNING full_name, employee_id, mobile, email, organization,
                 district, designation, approval_status`,
      values,
    );
    if (!rows[0]) throw createHttpError(404, 'Inspector not found.');
    return toInspectorProfile(rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      throw createHttpError(409, 'Email or phone number is already in use.');
    }
    throw error;
  }
}

async function updatePassword(inspectorId, { currentPassword, newPassword }) {
  const { rows } = await pool.query(
    `SELECT password_hash
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [inspectorId],
  );
  if (!rows[0]) throw createHttpError(404, 'Inspector not found.');
  if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    throw createHttpError(400, 'Current password is incorrect.');
  }
  if (await bcrypt.compare(newPassword, rows[0].password_hash)) {
    throw createHttpError(400, 'New password must be different from the current password.');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const result = await pool.query(
    `UPDATE users
     SET password_hash = $2,
         updated_at = NOW()
     WHERE id = $1`,
    [inspectorId, passwordHash],
  );
  if (result.rowCount === 0) throw createHttpError(404, 'Inspector not found.');
}

async function getNotificationSettings(inspectorId) {
  const { rows } = await pool.query(
    `INSERT INTO inspector_notification_settings (
       inspector_id, push_enabled, email_enabled, visit_reminders, advisory_alerts
     )
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (inspector_id)
     DO UPDATE SET push_enabled = inspector_notification_settings.push_enabled
     RETURNING push_enabled, email_enabled, visit_reminders, advisory_alerts`,
    [
      inspectorId,
      defaultNotificationSettings.push_enabled,
      defaultNotificationSettings.email_enabled,
      defaultNotificationSettings.visit_reminders,
      defaultNotificationSettings.advisory_alerts,
    ],
  );
  return toNotificationSettings(rows[0]);
}

async function updateNotificationSettings(inspectorId, settings) {
  const { rows } = await pool.query(
    `INSERT INTO inspector_notification_settings (
       inspector_id, push_enabled, email_enabled, visit_reminders, advisory_alerts
     )
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (inspector_id)
     DO UPDATE SET push_enabled = EXCLUDED.push_enabled,
                   email_enabled = EXCLUDED.email_enabled,
                   visit_reminders = EXCLUDED.visit_reminders,
                   advisory_alerts = EXCLUDED.advisory_alerts
     RETURNING push_enabled, email_enabled, visit_reminders, advisory_alerts`,
    [
      inspectorId,
      settings.push_enabled,
      settings.email_enabled,
      settings.visit_reminders,
      settings.advisory_alerts,
    ],
  );
  return toNotificationSettings(rows[0]);
}

async function createSupportTicket(inspectorId, { subject, message }) {
  const { rows } = await pool.query(
    `INSERT INTO support_tickets (user_id, subject, message)
     VALUES ($1, $2, $3)
     RETURNING id, subject, message, status, created_at`,
    [inspectorId, subject, message],
  );
  const row = rows[0];
  return {
    id: row.id,
    subject: row.subject,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  };
}

function listSupportFaqs() {
  return supportFaqs;
}

module.exports = {
  getProfile,
  updateProfile,
  updatePassword,
  getNotificationSettings,
  updateNotificationSettings,
  createSupportTicket,
  listSupportFaqs,
};
