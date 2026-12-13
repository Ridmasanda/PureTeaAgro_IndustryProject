const express = require('express');
const ApprovedAgrochemical = require('../models/ApprovedAgrochemical');
const { authenticate, requireRole } = require('../middleware/auth');
const {
  parseApprovedAgrochemical,
  parseApprovedAgrochemicalUpdate,
} = require('../validation/approved-agrochemical');

const router = express.Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.get('/', authenticate, async (req, res, next) => {
  try {
    const chemicals = await ApprovedAgrochemical.findAll({
      includeUnconfigured: req.auth.role === 'administrator',
    });
    return res.status(200).json({ success: true, chemicals });
  } catch (error) {
    return next(error);
  }
});

router.post('/', authenticate, requireRole('administrator'), async (req, res, next) => {
  const chemical = parseApprovedAgrochemical(req.body);
  if (!chemical) {
    return res.status(400).json({
      success: false,
      message: 'Provide a valid product, active ingredient, PHI, and minimum gap.',
    });
  }

  try {
    const saved = await ApprovedAgrochemical.create(chemical);
    return res.status(201).json({ success: true, chemical: saved });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ success: false, message: 'This approved chemical already exists.' });
    }
    return next(error);
  }
});

router.patch('/:chemicalId', authenticate, requireRole('administrator'), async (req, res, next) => {
  if (!uuidPattern.test(req.params.chemicalId)) {
    return res.status(400).json({ success: false, message: 'Invalid chemical ID.' });
  }
  const chemical = parseApprovedAgrochemicalUpdate(req.body);
  if (!chemical) {
    return res.status(400).json({
      success: false,
      message: 'Provide a valid active ingredient, PHI, minimum gap, and optional active status.',
    });
  }

  try {
    const saved = await ApprovedAgrochemical.update(req.params.chemicalId, chemical);
    if (!saved) return res.status(404).json({ success: false, message: 'Approved chemical not found.' });
    return res.status(200).json({ success: true, chemical: saved });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
