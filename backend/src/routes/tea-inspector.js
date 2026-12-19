const express = require('express');
const TeaInspectorController = require('../controllers/tea-inspector');
const TeaInspectorVisitsController = require('../controllers/tea-inspector-visits');
const TeaInspectorDashboardController = require('../controllers/tea-inspector-dashboard');
const TeaInspectorAlertsController = require('../controllers/tea-inspector-alerts');
const {
  authenticate,
  requireRole,
  requireApprovedInspector,
} = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('tea-inspector'), requireApprovedInspector);

router.get('/dashboard', TeaInspectorDashboardController.getDashboard);
router.get('/alerts', TeaInspectorAlertsController.listAlerts);
router.get('/alerts/unread-count', TeaInspectorAlertsController.getUnreadCount);
router.post('/alerts/mark-all-read', TeaInspectorAlertsController.markAllRead);
router.patch('/alerts/:id/read', TeaInspectorAlertsController.markRead);

router.get('/areas', TeaInspectorController.listAreas);
router.get('/farmers', TeaInspectorController.listFarmers);
router.get('/farmers/:id/lands', TeaInspectorController.listFarmerLands);
router.get('/farmers/:id/agrochemical-records', TeaInspectorController.listFarmerAgrochemicalRecords);
router.get('/farmers/:id', TeaInspectorController.getFarmer);

router.post('/visits', TeaInspectorVisitsController.createVisit);
router.get('/visits', TeaInspectorVisitsController.listVisits);
router.get('/visits/recent', TeaInspectorVisitsController.listRecentVisits);
router.get('/visits/today', TeaInspectorVisitsController.listTodayVisits);
router.get('/visits/upcoming', TeaInspectorVisitsController.listUpcomingVisits);
router.get('/visits/follow-ups-due', TeaInspectorVisitsController.listFollowUpsDue);
router.get('/visits/:id', TeaInspectorVisitsController.getVisit);
router.put('/visits/:id', TeaInspectorVisitsController.updateVisit);

module.exports = router;
