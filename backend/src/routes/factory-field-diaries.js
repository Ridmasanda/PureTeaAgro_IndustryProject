const express = require('express');
const FieldDiary = require('../models/FieldDiary');
const {
  authenticate,
  requireApprovedFactoryOfficer,
} = require('../middleware/auth');
const { findOfficerFactory } = require('../domain/factory-authorization');

const router = express.Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function parseFilters(query) {
  const { dateFrom, dateTo, officerId, farmerId, search } = query;
  if (
    (dateFrom !== undefined && !isValidDate(dateFrom))
    || (dateTo !== undefined && !isValidDate(dateTo))
    || (dateFrom && dateTo && dateFrom > dateTo)
    || (officerId !== undefined && (
      typeof officerId !== 'string' || !uuidPattern.test(officerId)
    ))
    || (farmerId !== undefined && (
      typeof farmerId !== 'string' || !uuidPattern.test(farmerId)
    ))
    || (search !== undefined && (
      typeof search !== 'string' || search.trim().length > 100
    ))
  ) {
    return null;
  }

  return {
    dateFrom: dateFrom ?? null,
    dateTo: dateTo ?? null,
    officerId: officerId ?? null,
    farmerId: farmerId ?? null,
    search: search?.trim() || null,
  };
}

router.use(authenticate, requireApprovedFactoryOfficer);

router.get('/officers', async (req, res, next) => {
  try {
    const factory = await findOfficerFactory(req.user.id);
    const officers = factory ? await FieldDiary.findOfficersForFactory(factory) : [];
    return res.status(200).json({ success: true, officers });
  } catch (error) {
    return next(error);
  }
});

router.get('/farmers', async (req, res, next) => {
  try {
    const factory = await findOfficerFactory(req.user.id);
    const farmers = factory ? await FieldDiary.findFarmersForFactory(factory) : [];
    return res.status(200).json({ success: true, farmers });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  const filters = parseFilters(req.query);
  if (!filters) {
    return res.status(400).json({ success: false, message: 'Invalid field diary filters.' });
  }

  try {
    const factory = await findOfficerFactory(req.user.id);
    const records = factory ? await FieldDiary.findForFactory(factory, filters) : [];
    return res.status(200).json({ success: true, records });
  } catch (error) {
    return next(error);
  }
});

router.get('/:diaryId', async (req, res, next) => {
  if (!uuidPattern.test(req.params.diaryId)) {
    return res.status(400).json({ success: false, message: 'Invalid diary ID.' });
  }

  try {
    const factory = await findOfficerFactory(req.user.id);
    const record = factory
      ? await FieldDiary.findOneForFactory(factory, req.params.diaryId)
      : null;
    if (!record) {
      return res.status(404).json({ success: false, message: 'Field diary not found.' });
    }
    return res.status(200).json({ success: true, record });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
