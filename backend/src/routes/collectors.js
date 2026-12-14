const express = require('express');

const authenticate = require('../middleware/auth');
const CollectorFarmerAssignment = require('../models/CollectorFarmerAssignment');
const Collector = require('../models/Collector');
const { requireRole } = require('../middleware/auth');

const router = express.Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.get('/me/assigned-farmers', authenticate, requireRole('leaf-collector'), async (req, res, next) => {
  try {
    const farmers = await CollectorFarmerAssignment.findAssignedFarmers(req.user._id);

    return res.status(200).json({
      success: true,
      farmers,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/for-land/:landId', authenticate, requireRole('farmer'), async (req, res, next) => {
  if (!uuidPattern.test(req.params.landId)) {
    return res.status(400).json({ success: false, message: 'Invalid tea land ID.' });
  }

  try {
    const collectors = await Collector.findForTeaLand(req.params.landId, req.auth.userId);
    if (collectors === null) {
      return res.status(404).json({ success: false, message: 'Tea land not found.' });
    }

    return res.status(200).json({ success: true, collectors });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
