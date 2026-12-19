const express = require('express');
const TeaInspectorController = require('../controllers/tea-inspector');
const {
  authenticate,
  requireRole,
  requireApprovedInspector,
} = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('tea-inspector'), requireApprovedInspector);

router.get('/areas', TeaInspectorController.listAreas);
router.get('/farmers', TeaInspectorController.listFarmers);
router.get('/farmers/:id/lands', TeaInspectorController.listFarmerLands);
router.get('/farmers/:id/agrochemical-records', TeaInspectorController.listFarmerAgrochemicalRecords);
router.get('/farmers/:id', TeaInspectorController.getFarmer);

module.exports = router;
