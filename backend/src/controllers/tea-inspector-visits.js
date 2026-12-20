const TeaInspectorVisitsService = require('../services/tea-inspector-visits-service');
const {
  parseVisitBody,
  parseVisitsQuery,
  parseVisitId,
} = require('../validation/tea-inspector-visits');

function invalidRequest(res, message) {
  return res.status(400).json({ success: false, message });
}

async function createVisit(req, res, next) {
  const visit = parseVisitBody(req.body);
  if (!visit) return invalidRequest(res, 'Provide valid visit details and follow-up dates.');

  try {
    const created = await TeaInspectorVisitsService.createVisit(req.user.id, visit);
    return res.status(201).json({ success: true, visit: created });
  } catch (error) {
    return next(error);
  }
}

async function listVisits(req, res, next) {
  const filters = parseVisitsQuery(req.query);
  if (!filters) return invalidRequest(res, 'Provide valid visit filters, dates, page, and pageSize values.');

  try {
    const result = await TeaInspectorVisitsService.listVisits(req.user.id, filters);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
}

function presetHandler(preset, key) {
  return async function listPresetVisits(req, res, next) {
    try {
      const visits = await TeaInspectorVisitsService.listPresetVisits(req.user.id, preset);
      return res.status(200).json({ success: true, [key]: visits });
    } catch (error) {
      return next(error);
    }
  };
}

function getVisitId(req, res) {
  const visitId = parseVisitId(req.params.id);
  if (!visitId) {
    invalidRequest(res, 'Invalid visit ID.');
    return null;
  }
  return visitId;
}

async function getVisit(req, res, next) {
  const visitId = getVisitId(req, res);
  if (!visitId) return;

  try {
    const visit = await TeaInspectorVisitsService.getVisit(req.user.id, visitId);
    return res.status(200).json({ success: true, visit });
  } catch (error) {
    return next(error);
  }
}

async function updateVisit(req, res, next) {
  const visitId = getVisitId(req, res);
  if (!visitId) return;
  const visit = parseVisitBody(req.body);
  if (!visit) return invalidRequest(res, 'Provide valid visit details and follow-up dates.');

  try {
    const updated = await TeaInspectorVisitsService.updateVisit(req.user.id, visitId, visit);
    return res.status(200).json({ success: true, visit: updated });
  } catch (error) {
    return next(error);
  }
}

async function completeFollowUp(req, res, next) {
  const visitId = getVisitId(req, res);
  if (!visitId) return;
  const adviceText = typeof req.body?.adviceText === 'string' ? req.body.adviceText.trim() : '';

  try {
    const visit = await TeaInspectorVisitsService.completeFollowUp(
      req.user.id,
      visitId,
      adviceText,
    );
    return res.status(200).json({ success: true, visit });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createVisit,
  listVisits,
  listRecentVisits: presetHandler('recent', 'visits'),
  listTodayVisits: presetHandler('today', 'visits'),
  listUpcomingVisits: presetHandler('upcoming', 'visits'),
  listFollowUpsDue: presetHandler('follow-ups-due', 'visits'),
  getVisit,
  updateVisit,
  completeFollowUp,
};
