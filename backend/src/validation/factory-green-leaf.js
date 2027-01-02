const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const reviewStatuses = new Set(['pending', 'confirmed', 'held', 'rejected']);
const phiStatuses = new Set(['VALID', 'FLAGGED', 'UNVERIFIED']);
const leafQualities = new Set(['Good', 'Average', 'Poor']);

function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function isValidTime(value) {
  return typeof value === 'string' && (
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)
    || /^(0?[1-9]|1[0-2]):[0-5]\d\s?(AM|PM)$/i.test(value)
  );
}

function parseFactoryCollectionFilters(query) {
  const { search, dateFrom, dateTo, farmerId, status, phiStatus } = query;
  if (
    (search !== undefined && (typeof search !== 'string' || search.trim().length > 100))
    || (dateFrom !== undefined && !isValidDateOnly(dateFrom))
    || (dateTo !== undefined && !isValidDateOnly(dateTo))
    || (dateFrom && dateTo && dateFrom > dateTo)
    || (farmerId !== undefined && (typeof farmerId !== 'string' || !uuidPattern.test(farmerId)))
    || (status !== undefined && !reviewStatuses.has(status))
    || (phiStatus !== undefined && !phiStatuses.has(phiStatus))
  ) {
    return null;
  }

  return {
    search: search?.trim() || null,
    dateFrom: dateFrom ?? null,
    dateTo: dateTo ?? null,
    farmerId: farmerId ?? null,
    status: status ?? null,
    phiStatus: phiStatus ?? null,
  };
}

function parseSelfDelivery(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const {
    farmerId,
    teaLandId,
    pluckedDate,
    collectionDate,
    collectionTime,
    weight,
    leafQuality,
    moisture,
    remarks,
  } = body;
  const weightValue = typeof weight === 'number' ? weight : Number(weight);
  const moistureValue = typeof moisture === 'number' ? moisture : Number(moisture);
  const normalizedRemarks = remarks === undefined || remarks === null ? '' : remarks;

  if (
    typeof farmerId !== 'string' || !uuidPattern.test(farmerId)
    || typeof teaLandId !== 'string' || !uuidPattern.test(teaLandId)
    || !isValidDateOnly(pluckedDate)
    || !isValidDateOnly(collectionDate)
    || pluckedDate > collectionDate
    || !isValidTime(collectionTime)
    || !Number.isFinite(weightValue) || weightValue <= 0 || weightValue > 999999999.999
    || Math.abs(weightValue * 1000 - Math.round(weightValue * 1000)) > 0.0000001
    || !leafQualities.has(leafQuality)
    || !Number.isFinite(moistureValue) || moistureValue < 0 || moistureValue > 100
    || Math.abs(moistureValue * 100 - Math.round(moistureValue * 100)) > 0.0000001
    || typeof normalizedRemarks !== 'string' || normalizedRemarks.length > 1000
  ) {
    return null;
  }

  return {
    farmerId,
    teaLandId,
    pluckedDate,
    collectionDate,
    collectionTime,
    weight: weightValue,
    leafQuality,
    moisture: moistureValue,
    remarks: normalizedRemarks.trim() || null,
  };
}

function parseReview(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const { decision, reason } = body;
  if (
    !['confirmed', 'held', 'rejected'].includes(decision)
    || typeof reason !== 'string'
    || reason.trim().length === 0
    || reason.trim().length > 1000
  ) {
    return null;
  }
  return { decision, reason: reason.trim() };
}

module.exports = {
  uuidPattern,
  parseFactoryCollectionFilters,
  parseSelfDelivery,
  parseReview,
};
