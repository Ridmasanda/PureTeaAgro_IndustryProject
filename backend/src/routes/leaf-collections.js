const express = require('express');
const LeafCollection = require('../models/LeafCollection');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedQualities = new Set(['Good', 'Average', 'Poor']);

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function parseCollection(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;

  const { farmerId, landId, collectorId, vehicleNumber, collectionDate, collectionTime, weightKg, quality, remarks } = body;
  const numericWeight = Number(weightKg);
  if (
    typeof farmerId !== 'string' || !uuidPattern.test(farmerId)
    || typeof landId !== 'string' || !uuidPattern.test(landId)
    || typeof collectorId !== 'string' || !uuidPattern.test(collectorId)
    || typeof vehicleNumber !== 'string' || !vehicleNumber.trim() || vehicleNumber.trim().length > 32
    || typeof collectionDate !== 'string' || !isValidDate(collectionDate)
    || typeof collectionTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(collectionTime)
    || !Number.isFinite(numericWeight) || numericWeight <= 0
    || typeof quality !== 'string' || !allowedQualities.has(quality)
    || (remarks !== undefined && typeof remarks !== 'string')
  ) {
    return null;
  }

  return {
    farmerId,
    landId,
    collectorId,
    vehicleNumber: vehicleNumber.trim().toUpperCase(),
    collectionDate,
    collectionTime,
    weightKg: numericWeight,
    quality,
    remarks: typeof remarks === 'string' ? remarks.trim() : '',
  };
}

router.use(authenticate, requireRole('field-officer'));

router.get('/farmers', async (req, res, next) => {
  const search = req.query.search ?? '';
  if (typeof search !== 'string') {
    return res.status(400).json({ success: false, message: 'Search must be a single text value.' });
  }

  try {
    const farmers = await LeafCollection.findFarmers(search);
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
    const lands = await LeafCollection.findLandsByFarmer(req.params.farmerId);
    return res.status(200).json({ success: true, lands });
  } catch (error) {
    return next(error);
  }
});

router.get('/collectors', async (req, res, next) => {
  const vehicleNumber = req.query.vehicleNumber ?? '';
  if (typeof vehicleNumber !== 'string' || vehicleNumber.trim().length > 32) {
    return res.status(400).json({ success: false, message: 'Provide a valid vehicle number.' });
  }

  try {
    const collectors = await LeafCollection.findCollectors(vehicleNumber);
    return res.status(200).json({ success: true, collectors });
  } catch (error) {
    return next(error);
  }
});

router.get('/mine', async (req, res, next) => {
  try {
    const collections = await LeafCollection.findByFieldOfficer(req.auth.userId);
    return res.status(200).json({ success: true, collections });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  const collection = parseCollection(req.body);
  if (!collection) {
    return res.status(400).json({
      success: false,
      message: 'Provide a valid farmer, land, collector, vehicle, date, time, weight, and quality.',
    });
  }

  try {
    const savedCollection = await LeafCollection.create(req.auth.userId, collection);
    if (!savedCollection) {
      return res.status(400).json({
        success: false,
        message: 'The selected farmer, land, collector, or vehicle does not match registered records.',
      });
    }
    return res.status(201).json({ success: true, collection: savedCollection });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;