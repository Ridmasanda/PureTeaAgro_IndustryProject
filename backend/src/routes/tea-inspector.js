const express = require('express');
const TeaInspectorController = require('../controllers/tea-inspector');
const TeaInspectorVisitsController = require('../controllers/tea-inspector-visits');
const TeaInspectorDashboardController = require('../controllers/tea-inspector-dashboard');
const TeaInspectorAlertsController = require('../controllers/tea-inspector-alerts');
const TeaInspectorAccountController = require('../controllers/tea-inspector-account');
const CorrectiveProofController = require('../controllers/corrective-proof-controller');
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

router.get('/me/notification-settings', TeaInspectorAccountController.getNotificationSettings);
router.put('/me/notification-settings', TeaInspectorAccountController.updateNotificationSettings);
router.put('/me/password', TeaInspectorAccountController.updatePassword);
router.get('/me', TeaInspectorAccountController.getMe);
router.put('/me', TeaInspectorAccountController.updateMe);
router.post('/support/tickets', TeaInspectorAccountController.createSupportTicket);
router.get('/support/faqs', TeaInspectorAccountController.getSupportFaqs);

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
router.patch('/visits/:id/complete-follow-up', TeaInspectorVisitsController.completeFollowUp);
router.put('/visits/:id', TeaInspectorVisitsController.updateVisit);
router.get('/visits/:id/proofs', CorrectiveProofController.listProofs);
router.patch('/proofs/:proofId/review', CorrectiveProofController.reviewProof);

module.exports = router;
