const express = require('express');
const HarvestEligibility = require('../models/HarvestEligibility');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('farmer'));

router.get('/mine', async (req, res, next) => {
  try {
    const eligibilities = await HarvestEligibility.findByFarmer(req.auth.userId);
    return res.status(200).json({ success: true, eligibilities });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
