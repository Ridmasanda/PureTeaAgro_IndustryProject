const validTypes = new Set(['Fertilizer', 'Pesticide']);

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidDayCount(value) {
  return Number.isInteger(value) && value >= 0 && value <= 3650;
}

function isValidMinimumGapLabel(value) {
  return value === undefined || value === null
    || (isNonEmptyString(value) && value.trim().length <= 120);
}

function parseApprovedAgrochemical(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || !validTypes.has(body.chemicalType)
    || !isNonEmptyString(body.productName)
    || !isNonEmptyString(body.activeIngredient)
    || !isValidDayCount(body.phiDays)
    || !isValidDayCount(body.minimumGapDays)
    || !isValidMinimumGapLabel(body.minimumGapLabel)) {
    return null;
  }

  return {
    chemicalType: body.chemicalType,
    productName: body.productName.trim(),
    activeIngredient: body.activeIngredient.trim(),
    phiDays: body.phiDays,
    minimumGapDays: body.minimumGapDays,
    minimumGapLabel: typeof body.minimumGapLabel === 'string' ? body.minimumGapLabel.trim() : null,
  };
}

function parseApprovedAgrochemicalUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || !isNonEmptyString(body.activeIngredient)
    || !isValidDayCount(body.phiDays)
    || !isValidDayCount(body.minimumGapDays)
    || !isValidMinimumGapLabel(body.minimumGapLabel)
    || (body.isActive !== undefined && typeof body.isActive !== 'boolean')) {
    return null;
  }

  return {
    activeIngredient: body.activeIngredient.trim(),
    phiDays: body.phiDays,
    minimumGapDays: body.minimumGapDays,
    minimumGapLabel: typeof body.minimumGapLabel === 'string' ? body.minimumGapLabel.trim() : null,
    isActive: body.isActive ?? true,
  };
}

module.exports = { parseApprovedAgrochemical, parseApprovedAgrochemicalUpdate };
