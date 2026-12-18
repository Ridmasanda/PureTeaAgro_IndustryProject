const express = require('express');
const AgrochemicalApplication = require('../models/AgrochemicalApplication');
const { authenticate, requireRole } = require('../middleware/auth');
const { parseAgrochemicalApplication } = require('../validation/agrochemical-application');

const router = express.Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.use(authenticate, requireRole('farmer'));

router.get('/mine', async (req, res, next) => {
  const sectorId = req.query.sectorId;
  if (sectorId !== undefined && (typeof sectorId !== 'string' || !uuidPattern.test(sectorId))) {
    return res.status(400).json({ success: false, message: 'Invalid sector ID.' });
  }

  try {
    const applications = await AgrochemicalApplication.findByFarmer(req.auth.userId, sectorId);
    return res.status(200).json({ success: true, applications });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  const application = parseAgrochemicalApplication(req.body);
  if (!application) {
    return res.status(400).json({
      success: false,
      message: 'Provide a valid land, sector selection, approved chemical, amount, date, time, and reason.',
    });
  }

  try {
    const result = await AgrochemicalApplication.create(req.auth.userId, application);
    if (result.error === 'LAND_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Tea land not found.' });
    }
    if (result.error === 'INVALID_SECTORS') {
      return res.status(400).json({ success: false, message: 'One or more selected sectors do not belong to this tea land.' });
    }
    if (result.error === 'PRODUCT_NOT_APPROVED') {
      return res.status(400).json({ success: false, message: 'This chemical is not currently approved.' });
    }
    if (result.error === 'PRODUCT_NOT_CONFIGURED') {
      return res.status(409).json({ success: false, message: 'This chemical needs PHI and minimum-gap configuration before it can be recorded.' });
    }
    if (result.error === 'MINIMUM_GAP_NOT_CONFIGURED') {
      return res.status(409).json({ success: false, message: 'A previous chemical application has no minimum-gap configuration. Contact an administrator.' });
    }
    if (result.error === 'MINIMUM_GAP_NOT_MET') {
      return res.status(409).json({
        success: false,
        message: `This sector cannot receive another chemical before ${result.nextApplicationDate}.`,
      });
    }
    return res.status(201).json({ success: true, application: result.application });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
