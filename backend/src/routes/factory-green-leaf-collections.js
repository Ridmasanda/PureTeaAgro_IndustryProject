const express = require('express');
const GreenLeafCollection = require('../models/GreenLeafCollection');
const {
  authenticate,
  requireApprovedFactoryOfficer,
} = require('../middleware/auth');
const { findOfficerFactory } = require('../domain/factory-authorization');
const {
  uuidPattern,
  parseFactoryCollectionFilters,
  parseSelfDelivery,
  parseReview,
} = require('../validation/factory-green-leaf');

const router = express.Router();

router.use(authenticate, requireApprovedFactoryOfficer);

async function getFactory(req) {
  return findOfficerFactory(req.user.id);
}

router.get('/farmers', async (req, res, next) => {
  const search = req.query.search;
  if (search !== undefined && (typeof search !== 'string' || search.trim().length > 100)) {
    return res.status(400).json({ success: false, message: 'Invalid farmer search.' });
  }

  try {
    const factory = await getFactory(req);
    const farmers = factory
      ? await GreenLeafCollection.findFarmersForFactory(factory, search ?? '')
      : [];
    return res.status(200).json({ success: true, farmers });
  } catch (error) {
    return next(error);
  }
});

router.get('/farmers/:farmerId/lands', async (req, res, next) => {
  if (!uuidPattern.test(req.params.farmerId)) {
    return res.status(400).json({ success: false, message: 'Invalid farmer ID.' });
  }

  try {
    const factory = await getFactory(req);
    const lands = factory
      ? await GreenLeafCollection.findLandsForFactoryFarmer(factory, req.params.farmerId)
      : [];
    return res.status(200).json({ success: true, lands });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  const filters = parseFactoryCollectionFilters(req.query);
  if (!filters) {
    return res.status(400).json({ success: false, message: 'Invalid Green Leaf Book filters.' });
  }

  try {
    const factory = await getFactory(req);
    const collections = factory
      ? await GreenLeafCollection.findForFactory(factory, filters)
      : [];
    return res.status(200).json({ success: true, collections });
  } catch (error) {
    return next(error);
  }
});

router.post('/self-deliveries', async (req, res, next) => {
  const delivery = parseSelfDelivery(req.body);
  if (!delivery) {
    return res.status(400).json({
      success: false,
      message: 'Provide valid farmer, land, plucked date, collection date, weight, quality, and measured moisture.',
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
    const result = await GreenLeafCollection.createSelfDelivery(
      factory,
      req.user.id,
      delivery,
    );
    if (result.error === 'FARMER_OR_LAND_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: 'Farmer or tea land is not available to this factory.',
      });
    }
    return res.status(201).json({ success: true, collection: result.collection });
  } catch (error) {
    return next(error);
  }
});

router.get('/:collectionId', async (req, res, next) => {
  if (!uuidPattern.test(req.params.collectionId)) {
    return res.status(400).json({ success: false, message: 'Invalid collection ID.' });
  }

  try {
    const factory = await getFactory(req);
    const collection = factory
      ? await GreenLeafCollection.findOneForFactory(factory, req.params.collectionId)
      : null;
    if (!collection) {
      return res.status(404).json({ success: false, message: 'Green leaf collection not found.' });
    }
    return res.status(200).json({ success: true, collection });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:collectionId/review', async (req, res, next) => {
  if (!uuidPattern.test(req.params.collectionId)) {
    return res.status(400).json({ success: false, message: 'Invalid collection ID.' });
  }
  const review = parseReview(req.body);
  if (!review) {
    return res.status(400).json({
      success: false,
      message: 'Choose confirm, hold, or reject and provide a reason.',
    });
  }

  try {
    const factory = await getFactory(req);
    if (!factory) {
      return res.status(404).json({ success: false, message: 'Green leaf collection not found.' });
    }
    const result = await GreenLeafCollection.reviewForFactory(
      factory,
      req.params.collectionId,
      req.user.id,
      review.decision,
      review.reason,
    );
    if (!result) {
      return res.status(404).json({ success: false, message: 'Green leaf collection not found.' });
    }
    if (result.error === 'PHI_NOT_VALID') {
      return res.status(409).json({
        success: false,
        message: 'A delivery with FLAGGED or UNVERIFIED PHI cannot be confirmed.',
      });
    }
    return res.status(200).json({ success: true, collection: result.collection });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
