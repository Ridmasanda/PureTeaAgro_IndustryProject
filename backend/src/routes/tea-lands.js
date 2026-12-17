const express = require('express');
const TeaLand = require('../models/TeaLand');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeDivision(value) {
  if (!isNonEmptyString(value)) return null;
  const match = /^division\s+([a-z]+)$/i.exec(value.trim());
  return match ? `Division ${match[1].toUpperCase()}` : null;
}

function parseSector(value) {
  if (!value || typeof value !== 'object'
    || !isNonEmptyString(value.name)
    || !isNonEmptyString(value.teaVariety)
    || !Number.isFinite(Number(value.area))
    || Number(value.area) <= 0
    || (value.plantAge !== undefined && value.plantAge !== '' && (!Number.isFinite(Number(value.plantAge)) || Number(value.plantAge) < 0))
    || (value.boundaryPoints !== undefined && (!Array.isArray(value.boundaryPoints) || !value.boundaryPoints.every((point) =>
      point && Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)))) {
    return null;
  }
  return {
    name: value.name.trim(),
    area: Number(value.area),
    teaVariety: value.teaVariety.trim(),
    plantAge: value.plantAge === undefined ? '' : String(value.plantAge).trim(),
    boundaryPoints: value.boundaryPoints ?? [],
  };
}

function parseLand(body) {
  const division = body && normalizeDivision(body.division);
  if (!body || !isNonEmptyString(body.landName)
    || !isNonEmptyString(body.address)
    || !isNonEmptyString(body.district)
    || !division
    || !isNonEmptyString(body.location)
    || !Number.isFinite(Number(body.area))
    || Number(body.area) <= 0
    || (body.teaBushes !== undefined && body.teaBushes !== '' && (!Number.isInteger(Number(body.teaBushes)) || Number(body.teaBushes) < 0))
    || !Array.isArray(body.sectors)) {
    return null;
  }

  const sectors = body.sectors.map(parseSector);
  if (sectors.some((sector) => sector === null) || sectors.length === 0) return null;
  if (sectors.reduce((sum, sector) => sum + sector.area, 0) > Number(body.area) + 0.000001) return null;

  return {
    land: {
      landName: body.landName.trim(),
      registrationNumber: typeof body.registrationNumber === 'string' ? body.registrationNumber.trim() : '',
      address: body.address.trim(),
      district: body.district.trim(),
      division,
      area: Number(body.area),
      ownership: typeof body.ownership === 'string' ? body.ownership.trim() : '',
      location: body.location.trim(),
      teaVariety: typeof body.teaVariety === 'string' ? body.teaVariety.trim() : '',
      teaBushes: body.teaBushes === undefined || body.teaBushes === '' ? null : Number(body.teaBushes),
      irrigation: typeof body.irrigation === 'string' ? body.irrigation.trim() : '',
    },
    sectors,
  };
}

router.use(authenticate, requireRole('farmer'));

router.get('/mine', async (req, res, next) => {
  try {
    const teaLands = await TeaLand.findByFarmer(req.auth.userId);
    return res.status(200).json({ success: true, teaLands });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  const parsed = parseLand(req.body);
  if (!parsed) {
    return res.status(400).json({ success: false, message: 'Provide valid land details and at least one sector within the total land area.' });
  }

  try {
    const teaLand = await TeaLand.create(req.auth.userId, parsed.land, parsed.sectors);
    return res.status(201).json({ success: true, teaLand });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ success: false, message: 'A tea land with these details already exists.' });
    }
    return next(error);
  }
});

router.get('/:landId', async (req, res, next) => {
  if (!uuidPattern.test(req.params.landId)) {
    return res.status(400).json({ success: false, message: 'Invalid tea land ID.' });
  }
  try {
    const teaLand = await TeaLand.findById(req.params.landId, req.auth.userId);
    if (!teaLand) return res.status(404).json({ success: false, message: 'Tea land not found.' });
    return res.status(200).json({ success: true, teaLand });
  } catch (error) {
    return next(error);
  }
});

router.post('/:landId/sectors', async (req, res, next) => {
  if (!uuidPattern.test(req.params.landId)) {
    return res.status(400).json({ success: false, message: 'Invalid tea land ID.' });
  }
  const sector = parseSector(req.body);
  if (!sector) {
    return res.status(400).json({ success: false, message: 'Provide a valid sector name, area, tea variety, age, and boundary.' });
  }

  try {
    const savedSector = await TeaLand.addSector(req.params.landId, req.auth.userId, sector);
    if (!savedSector) return res.status(404).json({ success: false, message: 'Tea land not found.' });
    return res.status(201).json({ success: true, sector: savedSector });
  } catch (error) {
    if (error.code === 'AREA_LIMIT') {
      return res.status(400).json({ success: false, message: error.message });
    }
    return next(error);
  }
});

module.exports = router;
