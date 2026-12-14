const express = require('express');

const authenticate = require('../middleware/auth');
const CollectorFarmerAssignment = require('../models/CollectorFarmerAssignment');

const router = express.Router();

router.post('/collector-farmers', authenticate, async (req, res, next) => {
  if (req.user.role !== 'administrator') {
    return res.status(403).json({
      success: false,
      message: 'Only administrators can assign farmers to collectors.',
    });
  }

  const { collectorId, farmerId } = req.body;

  if (
    typeof collectorId !== 'string' ||
    !collectorId.trim() ||
    typeof farmerId !== 'string' ||
    !farmerId.trim()
  ) {
    return res.status(400).json({
      success: false,
      message: 'Collector ID and farmer ID are required.',
    });
  }

  try {
    const assignment = await CollectorFarmerAssignment.assignFarmer({
      collectorId: collectorId.trim(),
      farmerId: farmerId.trim(),
      assignedBy: req.user._id,
    });

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'A matching leaf collector and farmer were not found.',
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Farmer assigned to collector.',
      assignment,
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
