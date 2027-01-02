const express = require('express');
const { authenticate, requireApprovedFactoryOfficer } = require('../middleware/auth');
const { findOfficerFactory } = require('../domain/factory-authorization');
const FactoryTraceability = require('../models/FactoryTraceability');

const router = express.Router();
router.use(authenticate, requireApprovedFactoryOfficer);

router.get('/', async (req, res, next) => {
  const code = req.query.code;
  if (typeof code !== 'string' || !code.trim() || code.trim().length > 100) {
    return res.status(400).json({
      success: false,
      message: 'Provide a collection, batch, or dispatch code.',
    });
  }

  try {
    const factory = await findOfficerFactory(req.user.id);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const trace = await FactoryTraceability.findTraceability(factory, code);
    if (!trace) {
      return res.status(404).json({
        success: false,
        message: 'No traceability record was found for this factory.',
      });
    }
    return res.status(200).json({ success: true, trace });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
