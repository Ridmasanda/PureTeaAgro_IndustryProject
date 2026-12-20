const TeaInspectorAlertsService = require('../services/tea-inspector-alerts-service');
const {
  parseAlertsQuery,
  parseAlertId,
} = require('../validation/tea-inspector-alerts');

function invalidRequest(res, message) {
  return res.status(400).json({ success: false, message });
}

async function listAlerts(req, res, next) {
  const query = parseAlertsQuery(req.query);
  if (!query) return invalidRequest(res, 'Provide valid page and pageSize values.');

  try {
    const result = await TeaInspectorAlertsService.listAlerts(req.user.id, query);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
}

async function getUnreadCount(req, res, next) {
  try {
    const unreadCount = await TeaInspectorAlertsService.getUnreadAlertCount(req.user.id);
    return res.status(200).json({ success: true, unreadCount });
  } catch (error) {
    return next(error);
  }
}

async function markRead(req, res, next) {
  const alertId = parseAlertId(req.params.id);
  if (!alertId) return invalidRequest(res, 'Invalid alert ID.');

  try {
    const alert = await TeaInspectorAlertsService.markAlertRead(req.user.id, alertId);
    return res.status(200).json({ success: true, alert });
  } catch (error) {
    return next(error);
  }
}

async function markAllRead(req, res, next) {
  try {
    const updatedCount = await TeaInspectorAlertsService.markAllAlertsRead(req.user.id);
    return res.status(200).json({ success: true, updatedCount });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listAlerts,
  getUnreadCount,
  markRead,
  markAllRead,
};
