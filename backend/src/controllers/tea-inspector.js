const TeaInspectorService = require('../services/tea-inspector-service');
const {
  parseFarmersQuery,
  parseFarmerId,
  parseRecordsLimit,
} = require('../validation/tea-inspector');

async function listFarmers(req, res, next) {
  const filters = parseFarmersQuery(req.query);
  if (!filters) {
    return res.status(400).json({
      success: false,
      message: 'Provide valid search, area, page, and pageSize values (pageSize must not exceed 50).',
    });
  }

  try {
    const result = await TeaInspectorService.listFarmers(req.user.id, filters);
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
}

async function listAreas(req, res, next) {
  try {
    const areas = await TeaInspectorService.listAreas(req.user.id);
    return res.status(200).json({ success: true, areas });
  } catch (error) {
    return next(error);
  }
}

function getFarmerId(req, res) {
  const farmerId = parseFarmerId(req.params.id);
  if (!farmerId) {
    res.status(400).json({ success: false, message: 'Invalid farmer ID.' });
    return null;
  }
  return farmerId;
}

async function getFarmer(req, res, next) {
  const farmerId = getFarmerId(req, res);
  if (!farmerId) return;

  try {
    const farmer = await TeaInspectorService.getFarmer(req.user.id, farmerId);
    return res.status(200).json({ success: true, farmer });
  } catch (error) {
    return next(error);
  }
}

async function listFarmerLands(req, res, next) {
  const farmerId = getFarmerId(req, res);
  if (!farmerId) return;

  try {
    const items = await TeaInspectorService.listFarmerLands(req.user.id, farmerId);
    return res.status(200).json({ success: true, items });
  } catch (error) {
    return next(error);
  }
}

async function listFarmerAgrochemicalRecords(req, res, next) {
  const farmerId = getFarmerId(req, res);
  if (!farmerId) return;

  const limit = parseRecordsLimit(req.query.limit);
  if (!limit) {
    return res.status(400).json({
      success: false,
      message: 'Limit must be a positive integer no greater than 50.',
    });
  }

  try {
    const items = await TeaInspectorService.listFarmerAgrochemicalRecords(
      req.user.id,
      farmerId,
      limit,
    );
    return res.status(200).json({ success: true, items, limit });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listFarmers,
  listAreas,
  getFarmer,
  listFarmerLands,
  listFarmerAgrochemicalRecords,
};
