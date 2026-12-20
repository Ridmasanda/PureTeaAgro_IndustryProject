const editableProfileFields = new Set(['fullName', 'phone', 'email']);
const notificationSettingFields = [
  'push_enabled',
  'email_enabled',
  'visit_reminders',
  'advisory_alerts',
];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseProfileUpdate(body) {
  if (!isRecord(body)) return null;

  const keys = Object.keys(body);
  if (
    keys.length === 0
    || keys.some((key) => !editableProfileFields.has(key))
  ) {
    return null;
  }

  const update = {};
  if (Object.hasOwn(body, 'fullName')) {
    if (typeof body.fullName !== 'string') return null;
    const fullName = body.fullName.trim();
    if (!fullName || fullName.length > 150) return null;
    update.fullName = fullName;
  }

  if (Object.hasOwn(body, 'phone')) {
    if (typeof body.phone !== 'string') return null;
    const phone = body.phone.trim();
    if (!/^07\d{8}$/.test(phone)) return null;
    update.phone = phone;
  }

  if (Object.hasOwn(body, 'email')) {
    if (typeof body.email !== 'string') return null;
    const email = body.email.trim().toLowerCase();
    if (
      email.length > 254
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return null;
    }
    update.email = email;
  }

  return update;
}

function parsePasswordUpdate(body) {
  if (
    !isRecord(body)
    || Object.keys(body).length !== 2
    || !Object.hasOwn(body, 'currentPassword')
    || !Object.hasOwn(body, 'newPassword')
    || typeof body.currentPassword !== 'string'
    || !body.currentPassword
    || typeof body.newPassword !== 'string'
    || body.newPassword.length < 8
  ) {
    return null;
  }
  return {
    currentPassword: body.currentPassword,
    newPassword: body.newPassword,
  };
}

function parseNotificationSettings(body) {
  if (!isRecord(body)) return null;
  const keys = Object.keys(body);
  if (
    keys.length !== notificationSettingFields.length
    || notificationSettingFields.some((field) => !Object.hasOwn(body, field))
    || notificationSettingFields.some((field) => typeof body[field] !== 'boolean')
  ) {
    return null;
  }
  return Object.fromEntries(notificationSettingFields.map((field) => [field, body[field]]));
}

function parseSupportTicket(body) {
  if (!isRecord(body)) return null;
  const keys = Object.keys(body);
  if (
    keys.length !== 2
    || !Object.hasOwn(body, 'subject')
    || !Object.hasOwn(body, 'message')
    || typeof body.subject !== 'string'
    || typeof body.message !== 'string'
  ) {
    return null;
  }

  const subject = body.subject.trim();
  const message = body.message.trim();
  if (subject.length < 3 || subject.length > 120 || message.length < 10 || message.length > 2000) {
    return null;
  }
  return { subject, message };
}

module.exports = {
  parseProfileUpdate,
  parsePasswordUpdate,
  parseNotificationSettings,
  parseSupportTicket,
};
