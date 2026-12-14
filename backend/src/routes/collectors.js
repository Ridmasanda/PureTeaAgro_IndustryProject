const express = require('express');

const authenticate = require('../middleware/auth');
const CollectorFarmerAssignment = require('../models/CollectorFarmerAssignment');

const router = express.Router();

function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({
        success: false,
        message: `Only ${role} accounts can access this resource.`,
      });
    }

    return next();
  };
}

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

module.exports = router;
