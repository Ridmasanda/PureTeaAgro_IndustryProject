const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const stages = ['Withering', 'Rolling', 'Fermentation', 'Drying', 'Sorting', 'Completed'];

function colomboDate(value = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  const part = (type) => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day;
}

function parseWeight(value) {
  const quantity = typeof value === 'number' ? value : Number(value);
  if (
    !Number.isFinite(quantity)
    || quantity <= 0
    || quantity > 999999999.999
    || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 0.0000001
  ) {
    return null;
  }
  return quantity;
}

function parseCreateBatch(body, today = colomboDate()) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const quantityKg = parseWeight(body.quantityKg);
  if (
    typeof body.collectionId !== 'string'
    || !uuidPattern.test(body.collectionId)
    || !isDateOnly(body.manufacturedDate)
    || body.manufacturedDate > today
    || quantityKg === null
  ) {
    return null;
  }

  return {
    collectionId: body.collectionId,
    quantityKg,
    manufacturedDate: body.manufacturedDate,
  };
}

function parseStageUpdate(body, now = Date.now()) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (Object.hasOwn(body, 'stage') || Object.hasOwn(body, 'nextStage')) return null;
  const quantityKg = parseWeight(body.quantityKg);
  const dateTimePattern = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\+05:30$/;
  const datePart = typeof body.recordedAt === 'string' ? body.recordedAt.slice(0, 10) : '';
  const remarks = body.remarks === undefined || body.remarks === null ? '' : body.remarks;

  if (
    !dateTimePattern.test(body.recordedAt)
    || !isDateOnly(datePart)
    || !Number.isFinite(Date.parse(body.recordedAt))
    || Date.parse(body.recordedAt) > now
    || quantityKg === null
    || typeof remarks !== 'string'
    || remarks.length > 1000
  ) {
    return null;
  }

  return {
    recordedAt: new Date(body.recordedAt).toISOString(),
    quantityKg,
    remarks: remarks.trim() || null,
  };
}

module.exports = {
  uuidPattern,
  stages,
  colomboDate,
  isDateOnly,
  parseWeight,
  parseCreateBatch,
  parseStageUpdate,
};
