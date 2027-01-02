const express = require('express');
const FactoryProcessingBatch = require('../models/FactoryProcessingBatch');
const {
  authenticate,
  requireApprovedFactoryOfficer,
} = require('../middleware/auth');
const { findOfficerFactory } = require('../domain/factory-authorization');
const {
  uuidPattern,
  colomboDate,
  parseCreateBatch,
  parseStageUpdate,
} = require('../validation/factory-processing-batches');

const router = express.Router();

router.use(authenticate, requireApprovedFactoryOfficer);

async function getFactory(req) {
  return findOfficerFactory(req.user.id);
}

router.get('/options', async (req, res, next) => {
  try {
    const factory = await getFactory(req);
    return res.status(200).json({
      success: true,
      factoryName: factory?.name ?? null,
      responsibleOfficerName: req.user.fullName,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/collections/eligible', async (req, res, next) => {
  try {
    const factory = await getFactory(req);
    const collections = factory
      ? await FactoryProcessingBatch.findEligibleCollections(factory)
      : [];
    return res.status(200).json({ success: true, collections });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const factory = await getFactory(req);
    const batches = factory ? await FactoryProcessingBatch.findBatches(factory) : [];
    return res.status(200).json({ success: true, batches });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  const batch = parseCreateBatch(req.body, colomboDate());
  if (!batch) {
    return res.status(400).json({
      success: false,
      message: 'Provide a valid eligible collection, manufactured date, and quantity.',
    });
  }

  try {
    const factory = await getFactory(req);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const result = await FactoryProcessingBatch.createBatch(factory, req.user.id, batch);
    if (result.error === 'COLLECTION_NOT_ELIGIBLE') {
      return res.status(404).json({
        success: false,
        message: 'The collection is not confirmed, PHI-valid, or available to this factory.',
      });
    }
    if (result.error === 'INSUFFICIENT_REMAINING_WEIGHT') {
      return res.status(409).json({
        success: false,
        message: 'The collection has insufficient remaining weight.',
        remainingWeightKg: result.remainingWeightKg,
      });
    }
    return res.status(201).json({ success: true, batch: result.batch });
  } catch (error) {
    return next(error);
  }
});

router.get('/:batchId', async (req, res, next) => {
  if (!uuidPattern.test(req.params.batchId)) {
    return res.status(400).json({ success: false, message: 'Invalid processing batch ID.' });
  }

  try {
    const factory = await getFactory(req);
    const batch = factory
      ? await FactoryProcessingBatch.findBatch(factory, req.params.batchId)
      : null;
    if (!batch) {
      return res.status(404).json({ success: false, message: 'Processing batch not found.' });
    }
    return res.status(200).json({ success: true, batch });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:batchId/stages', async (req, res, next) => {
  if (!uuidPattern.test(req.params.batchId)) {
    return res.status(400).json({ success: false, message: 'Invalid processing batch ID.' });
  }
  const stage = parseStageUpdate(req.body);
  if (!stage) {
    return res.status(400).json({
      success: false,
      message: 'Provide a valid past-or-current Colombo date/time and positive stage quantity. Stage order is server-controlled.',
    });
  }

  try {
    const factory = await getFactory(req);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const result = await FactoryProcessingBatch.updateStage(
      factory,
      req.user.id,
      req.params.batchId,
      stage,
    );
    if (result.error === 'BATCH_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Processing batch not found.' });
    }
    if (result.error === 'BATCH_COMPLETED') {
      return res.status(409).json({ success: false, message: 'Completed batches are read-only.' });
    }
    if (result.error === 'STAGE_TIME_OUT_OF_ORDER') {
      return res.status(409).json({ success: false, message: 'Stage date/time cannot precede the previous stage.' });
    }
    if (result.error === 'STAGE_TIME_IN_FUTURE') {
      return res.status(400).json({ success: false, message: 'Stage date/time cannot be in the future.' });
    }
    if (result.error === 'STAGE_QUANTITY_EXCEEDS_PREVIOUS') {
      return res.status(409).json({
        success: false,
        message: 'Stage quantity cannot exceed the previous stage quantity.',
        previousQuantityKg: result.previousQuantityKg,
      });
    }
    return res.status(200).json({ success: true, batch: result.batch });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
