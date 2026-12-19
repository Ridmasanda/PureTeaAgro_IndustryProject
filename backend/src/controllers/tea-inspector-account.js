const TeaInspectorAccountService = require('../services/tea-inspector-account-service');
const {
  parseProfileUpdate,
  parsePasswordUpdate,
  parseNotificationSettings,
  parseSupportTicket,
} = require('../validation/tea-inspector-account');

function invalidRequest(res, message) {
  return res.status(400).json({ success: false, message });
}

async function getMe(req, res, next) {
  try {
    const user = await TeaInspectorAccountService.getProfile(req.user.id);
    return res.status(200).json({ success: true, user });
  } catch (error) {
    return next(error);
  }
}

async function updateMe(req, res, next) {
  const updates = parseProfileUpdate(req.body);
  if (!updates) {
    return invalidRequest(res, 'Provide valid profile fields: fullName, phone, or email only.');
  }

  try {
    const user = await TeaInspectorAccountService.updateProfile(req.user.id, updates);
    return res.status(200).json({ success: true, user });
  } catch (error) {
    return next(error);
  }
}

async function updatePassword(req, res, next) {
  const passwords = parsePasswordUpdate(req.body);
  if (!passwords) {
    return invalidRequest(res, 'Provide a current password and a new password of at least 8 characters.');
  }

  try {
    await TeaInspectorAccountService.updatePassword(req.user.id, passwords);
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    return next(error);
  }
}

async function getNotificationSettings(req, res, next) {
  try {
    const settings = await TeaInspectorAccountService.getNotificationSettings(req.user.id);
    return res.status(200).json({ success: true, settings });
  } catch (error) {
    return next(error);
  }
}

async function updateNotificationSettings(req, res, next) {
  const settings = parseNotificationSettings(req.body);
  if (!settings) {
    return invalidRequest(res, 'Provide all notification settings as boolean values.');
  }

  try {
    const savedSettings = await TeaInspectorAccountService.updateNotificationSettings(
      req.user.id,
      settings,
    );
    return res.status(200).json({ success: true, settings: savedSettings });
  } catch (error) {
    return next(error);
  }
}

async function createSupportTicket(req, res, next) {
  const ticket = parseSupportTicket(req.body);
  if (!ticket) {
    return invalidRequest(res, 'Provide a subject (3-120 characters) and message (10-2000 characters).');
  }

  try {
    const created = await TeaInspectorAccountService.createSupportTicket(req.user.id, ticket);
    return res.status(201).json({ success: true, ticket: created });
  } catch (error) {
    return next(error);
  }
}

function getSupportFaqs(_req, res) {
  const faqs = TeaInspectorAccountService.listSupportFaqs();
  return res.status(200).json({ success: true, faqs });
}

module.exports = {
  getMe,
  updateMe,
  updatePassword,
  getNotificationSettings,
  updateNotificationSettings,
  createSupportTicket,
  getSupportFaqs,
};
