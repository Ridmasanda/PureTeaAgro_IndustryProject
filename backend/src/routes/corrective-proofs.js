const express = require('express');
const Controller = require('../controllers/corrective-proof-controller');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.post('/visits/:visitId/proofs',
  authenticate,
  requireRole('farmer'),
  Controller.submitProof,
);

module.exports = router;
