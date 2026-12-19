const TeaInspectorDashboardService = require('../services/tea-inspector-dashboard-service');

async function getDashboard(req, res, next) {
  try {
    const dashboard = await TeaInspectorDashboardService.getDashboard(req.user.id);
    return res.status(200).json({ success: true, ...dashboard });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getDashboard };
