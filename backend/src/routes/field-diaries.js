const express = require('express');
const FieldDiary = require('../models/FieldDiary');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedActivities = new Set([
  'Plucking',
  'Pruning',
  'Fertilizer Application',
  'Chemical Application',
  'Weed Control',
  'Soil / Water Management',
  'Other',
]);
const allowedVisitTypes = new Set([
  'Routine',
  'Plucking',
  'Crop Quality',
  'Agrochemical',
  'Land Maintenance',
  'Other',
]);

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseDiary(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;

  const workers = Number(body.workers);
  const workingHours = Number(body.workingHours);
  if (
    typeof body.farmerId !== 'string' || !uuidPattern.test(body.farmerId)
    || typeof body.landId !== 'string' || !uuidPattern.test(body.landId)
    || !isValidDate(body.date)
    || typeof body.activity !== 'string' || !allowedActivities.has(body.activity)
    || typeof body.visitType !== 'string' || !allowedVisitTypes.has(body.visitType)
    || !Number.isInteger(workers) || workers <= 0
    || !Number.isFinite(workingHours) || workingHours <= 0 || workingHours > 24
    || (body.remarks !== undefined && typeof body.remarks !== 'string')
    || (body.advice !== undefined && typeof body.advice !== 'string')
    || (body.followUpDate !== undefined && !isValidDate(body.followUpDate))
  ) {
    return null;
  }

  return {
    farmerId: body.farmerId,
    landId: body.landId,
    date: body.date,
    activity: body.activity,
    visitType: body.visitType,
    workers,
    workingHours,
    remarks: typeof body.remarks === 'string' ? body.remarks.trim() : '',
    advice: typeof body.advice === 'string' ? body.advice.trim() : '',
    followUpDate: body.followUpDate ?? null,
  };
}

router.use(authenticate, requireRole('field-officer'));

router.get('/mine', async (req, res, next) => {
  const { from, to } = req.query;
  if (
    (from !== undefined && (typeof from !== 'string' || !isValidDate(from)))
    || (to !== undefined && (typeof to !== 'string' || !isValidDate(to)))
    || (typeof from === 'string' && typeof to === 'string' && from > to)
  ) {
    return res.status(400).json({ success: false, message: 'Provide a valid diary date range.' });
  }

  try {
    const records = await FieldDiary.findByFieldOfficer(
      req.auth.userId,
      typeof from === 'string' ? from : null,
      typeof to === 'string' ? to : null,
    );
    return res.status(200).json({ success: true, records });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  const diary = parseDiary(req.body);
  if (!diary) {
    return res.status(400).json({
      success: false,
      message: 'Provide a valid farmer, tea land, date, activity, visit type, worker count, and working hours.',
    });
  }

  try {
    const record = await FieldDiary.create(req.auth.userId, diary);
    if (!record) {
      return res.status(400).json({
        success: false,
        message: 'The selected farmer or tea land does not match registered records.',
      });
    }
    return res.status(201).json({ success: true, record });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;