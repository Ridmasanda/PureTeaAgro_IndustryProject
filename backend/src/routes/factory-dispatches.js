const express = require('express');
const FactoryDispatch = require('../models/FactoryDispatch');
const {
  authenticate,
  requireApprovedFactoryOfficer,
} = require('../middleware/auth');
const { findOfficerFactory } = require('../domain/factory-authorization');
const {
  uuidPattern,
  parseDispatchFilters,
  parseCreateDispatch,
} = require('../validation/factory-dispatches');

const router = express.Router();
router.use(authenticate, requireApprovedFactoryOfficer);

router.get('/eligible-batches', async (req, res, next) => {
  try {
    const factory = await findOfficerFactory(req.user.id);
    const batches = factory ? await FactoryDispatch.findEligibleBatches(factory) : [];
    return res.status(200).json({ success: true, batches });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  const filters = parseDispatchFilters(req.query);
  if (!filters) {
    return res.status(400).json({ success: false, message: 'Invalid dispatch filters.' });
  }
  try {
    const factory = await findOfficerFactory(req.user.id);
    const dispatches = factory ? await FactoryDispatch.findDispatches(factory, filters) : [];
    return res.status(200).json({ success: true, dispatches });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  const input = parseCreateDispatch(req.body);
  if (!input) {
    return res.status(400).json({
      success: false,
      message: 'Provide a completed batch, grade, positive quantity in kg, destination, vehicle number, and packed date.',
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
    const result = await FactoryDispatch.createDispatch(factory, req.user.id, input);
    if (result.error === 'BATCH_NOT_DISPATCHABLE') {
      return res.status(404).json({
        success: false,
        message: 'The batch is not completed or is not available to this factory.',
      });
    }
    if (result.error === 'PHI_BLOCKED') {
      return res.status(409).json({
        success: false,
        message: 'Dispatch is blocked because a source collection has a PHI issue.',
        dispatchBlocked: true,
      });
    }
    if (result.error === 'INSUFFICIENT_BATCH_WEIGHT') {
      return res.status(409).json({
        success: false,
        message: 'The batch has insufficient undispatched weight.',
        remainingWeightKg: result.remainingWeightKg,
      });
    }
    return res.status(201).json({ success: true, dispatch: result.dispatch });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:dispatchId/dispatched', async (req, res, next) => {
  if (!uuidPattern.test(req.params.dispatchId)) {
    return res.status(400).json({ success: false, message: 'Invalid dispatch ID.' });
  }
  try {
    const factory = await findOfficerFactory(req.user.id);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const result = await FactoryDispatch.markDispatched(factory, req.params.dispatchId);
    if (result.error === 'DISPATCH_NOT_FOUND' || result.error === 'BATCH_NOT_DISPATCHABLE') {
      return res.status(404).json({ success: false, message: 'Dispatch record not found.' });
    }
    if (result.error === 'PHI_BLOCKED') {
      return res.status(409).json({
        success: false,
        message: 'Dispatch cannot be marked Dispatched because a source collection has a PHI issue.',
        dispatchBlocked: true,
      });
    }
    if (result.error === 'DISPATCH_NOT_PENDING') {
      return res.status(409).json({ success: false, message: 'This dispatch is already Dispatched.' });
    }
    return res.status(200).json({ success: true, dispatch: result.dispatch });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
