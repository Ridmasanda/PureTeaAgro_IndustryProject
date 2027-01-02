const express = require('express');
const FactoryReportSubmission = require('../models/FactoryReportSubmission');
const {
  authenticate,
  requireApprovedFactoryOfficer,
} = require('../middleware/auth');
const { findOfficerFactory } = require('../domain/factory-authorization');
const {
  parseReportFilters,
  parseReportRequest,
} = require('../validation/factory-reports');
const { uuidPattern } = require('../validation/factory-dispatches');

const router = express.Router();
router.use(authenticate, requireApprovedFactoryOfficer);

async function getFactory(req) {
  return findOfficerFactory(req.user.id);
}

router.get('/submissions', async (req, res, next) => {
  try {
    const factory = await getFactory(req);
    const submissions = factory
      ? await FactoryReportSubmission.findSubmissions(factory, req.user.id)
      : [];
    return res.status(200).json({ success: true, submissions });
  } catch (error) {
    return next(error);
  }
});

router.get('/submissions/:submissionId', async (req, res, next) => {
  if (!uuidPattern.test(req.params.submissionId)) {
    return res.status(400).json({ success: false, message: 'Invalid report submission ID.' });
  }
  try {
    const factory = await getFactory(req);
    const submission = factory
      ? await FactoryReportSubmission.findSubmission(factory, req.user.id, req.params.submissionId)
      : null;
    if (!submission) {
      return res.status(404).json({ success: false, message: 'Report submission not found.' });
    }
    return res.status(200).json({ success: true, submission });
  } catch (error) {
    return next(error);
  }
});

router.post('/submissions', async (req, res, next) => {
  const input = parseReportRequest(req.body);
  if (!input) {
    return res.status(400).json({
      success: false,
      message: 'Provide a supported report type and valid filters.',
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
    const submission = await FactoryReportSubmission.createDraft(
      factory,
      req.user.id,
      input.reportType,
      input.filters,
    );
    return res.status(201).json({ success: true, submission });
  } catch (error) {
    return next(error);
  }
});

router.post('/submissions/:submissionId/submit', async (req, res, next) => {
  if (!uuidPattern.test(req.params.submissionId)) {
    return res.status(400).json({ success: false, message: 'Invalid report submission ID.' });
  }
  try {
    const factory = await getFactory(req);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const result = await FactoryReportSubmission.submitDraft(
      factory,
      req.user.id,
      req.params.submissionId,
    );
    if (result.error === 'SUBMISSION_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Draft report not found.' });
    }
    if (result.error === 'NOT_DRAFT') {
      return res.status(409).json({ success: false, message: 'Only Draft reports can be submitted.' });
    }
    return res.status(200).json({ success: true, submission: result.submission });
  } catch (error) {
    return next(error);
  }
});

router.get('/:reportType', async (req, res, next) => {
  const filters = parseReportFilters(req.params.reportType, req.query);
  if (!filters) {
    return res.status(400).json({ success: false, message: 'Invalid report filters.' });
  }
  try {
    const factory = await getFactory(req);
    if (!factory) {
      return res.status(403).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }
    const report = await FactoryReportSubmission.buildReport(
      factory,
      req.params.reportType,
      filters,
    );
    return res.status(200).json({ success: true, report });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
