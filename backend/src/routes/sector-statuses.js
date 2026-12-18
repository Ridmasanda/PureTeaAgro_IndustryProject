const express = require('express');
const TeaLand = require('../models/TeaLand');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validStatuses = new Set(['Ready for Plucking', 'Fallow', 'Pruned']);

router.patch('/:sectorId/status', authenticate, requireRole('administrator', 'tea-inspector', 'field-officer'), async (req, res, next) => {
  if (!uuidPattern.test(req.params.sectorId)) {
    return res.status(400).json({ success: false, message: 'Invalid sector ID.' });
  }
  if (!req.body || !validStatuses.has(req.body.status)) {
    return res.status(400).json({
      success: false,
      message: 'Sector status must be Ready for Plucking, Fallow, or Pruned.',
    });
  }

  try {
    const sector = await TeaLand.updateSectorStatus(req.params.sectorId, req.body.status);
    if (!sector) return res.status(404).json({ success: false, message: 'Tea land sector not found.' });
    return res.status(200).json({ success: true, sector });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
