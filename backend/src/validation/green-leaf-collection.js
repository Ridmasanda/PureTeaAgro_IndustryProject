const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validQualities = new Set(['Good', 'Average', 'Poor']);

function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function isValidTime(value) {
  if (typeof value !== 'string') return false;
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)
    || /^(0?[1-9]|1[0-2]):[0-5]\d\s?(AM|PM)$/i.test(value);
}

function isValidPhotoUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseGreenLeafCollection(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;

  const {
    farmerId,
    teaLandId,
    pluckedDate,
    collectionDate,
    collectionTime,
    weight,
    vehicleNumber,
    factoryDestination,
    qualityDetails,
  } = body;

  if (
    typeof farmerId !== 'string' || farmerId.trim().length === 0
    || typeof teaLandId !== 'string' || !uuidPattern.test(teaLandId)
    || !isValidDateOnly(pluckedDate)
    || !isValidDateOnly(collectionDate)
    || pluckedDate > collectionDate
    || !isValidTime(collectionTime)
    || typeof vehicleNumber !== 'string' || vehicleNumber.trim().length === 0 || vehicleNumber.trim().length > 50
    || typeof factoryDestination !== 'string'
      || factoryDestination.trim().length === 0
      || factoryDestination.trim().length > 150
    || !qualityDetails || typeof qualityDetails !== 'object' || Array.isArray(qualityDetails)
  ) {
    return null;
  }

  const weightValue = typeof weight === 'number' ? weight : Number(weight);
  const moistureValue = typeof qualityDetails.moisture === 'number'
    ? qualityDetails.moisture
    : Number(qualityDetails.moisture);
  const remarks = qualityDetails.remarks === undefined || qualityDetails.remarks === null
    ? ''
    : qualityDetails.remarks;
  const photoUrl = qualityDetails.photoUrl === undefined ? null : qualityDetails.photoUrl;

  if (
    !Number.isFinite(weightValue) || weightValue <= 0 || weightValue > 999999999.999
    || Math.abs(weightValue * 1000 - Math.round(weightValue * 1000)) > 0.0000001
    || !validQualities.has(qualityDetails.leafQuality)
    || !Number.isFinite(moistureValue) || moistureValue < 0 || moistureValue > 100
    || Math.abs(moistureValue * 100 - Math.round(moistureValue * 100)) > 0.0000001
    || typeof remarks !== 'string' || remarks.length > 1000
    || (photoUrl !== null && !isValidPhotoUrl(photoUrl))
  ) {
    return null;
  }

  return {
    farmerId: farmerId.trim(),
    teaLandId,
    pluckedDate,
    collectionDate,
    collectionTime,
    weight: weightValue,
    vehicleNumber: vehicleNumber.trim(),
    factoryDestination: factoryDestination.trim(),
    qualityDetails: {
      leafQuality: qualityDetails.leafQuality,
      moisture: moistureValue,
      remarks: remarks.trim() || null,
      photoUrl,
    },
  };
}

module.exports = { parseGreenLeafCollection };
