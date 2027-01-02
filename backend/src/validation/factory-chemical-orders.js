const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const units = new Set(['kg', 'L', 'g', 'ml', 'packs']);
const activities = new Set([
  'Plucking',
  'Pruning',
  'Fertilizer Application',
  'Chemical Application',
  'Weed Control',
  'Soil / Water Management',
  'Other',
]);

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function parseOrder(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const { items, remarks } = body;
  if (
    !Array.isArray(items)
    || items.length < 1
    || items.length > 100
    || (remarks !== undefined && remarks !== null && (
      typeof remarks !== 'string' || remarks.length > 1000
    ))
  ) {
    return null;
  }

  const parsedItems = [];
  for (const item of items) {
    const quantity = typeof item?.quantity === 'number' ? item.quantity : Number(item?.quantity);
    if (
      !item
      || typeof item.approvedAgrochemicalId !== 'string'
      || !uuidPattern.test(item.approvedAgrochemicalId)
      || !Number.isFinite(quantity)
      || quantity <= 0
      || quantity > 999999999.999
      || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 0.0000001
      || !units.has(item.unit)
      || typeof item.expectedUsagePeriod !== 'string'
      || item.expectedUsagePeriod.trim().length === 0
      || item.expectedUsagePeriod.trim().length > 100
      || (item.remarks !== undefined && item.remarks !== null && (
        typeof item.remarks !== 'string' || item.remarks.length > 1000
      ))
    ) {
      return null;
    }
    parsedItems.push({
      approvedAgrochemicalId: item.approvedAgrochemicalId,
      quantity,
      unit: item.unit,
      expectedUsagePeriod: item.expectedUsagePeriod.trim(),
      remarks: item.remarks?.trim() || '',
    });
  }

  return {
    remarks: remarks?.trim() || '',
    items: parsedItems,
  };
}

function parseDistribution(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const quantity = typeof body.quantity === 'number' ? body.quantity : Number(body.quantity);
  if (
    typeof body.stockId !== 'string'
    || !uuidPattern.test(body.stockId)
    || typeof body.fieldOfficerId !== 'string'
    || !uuidPattern.test(body.fieldOfficerId)
    || typeof body.teaLandId !== 'string'
    || !uuidPattern.test(body.teaLandId)
    || !Number.isFinite(quantity)
    || quantity <= 0
    || quantity > 999999999.999
    || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 0.0000001
    || !activities.has(body.activity)
    || !isDateOnly(body.date)
    || (body.remarks !== undefined && body.remarks !== null && (
      typeof body.remarks !== 'string' || body.remarks.length > 1000
    ))
  ) {
    return null;
  }

  return {
    stockId: body.stockId,
    fieldOfficerId: body.fieldOfficerId,
    teaLandId: body.teaLandId,
    quantity,
    activity: body.activity,
    date: body.date,
    remarks: body.remarks?.trim() || '',
  };
}

module.exports = { uuidPattern, parseOrder, parseDistribution };
