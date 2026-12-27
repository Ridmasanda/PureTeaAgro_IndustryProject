const {
  parseFarmerId,
} = require('./tea-inspector');

const adviceCategories = new Set([
  'approved_chemicals',
  'safe_chemical_application',
  'phi_waiting_period',
  'fertilizer_use',
  'pest_management',
  'other',
]);

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidVisitTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function parseVisitBody(body) {
  if (
    !body
    || !parseFarmerId(body.farmerId)
    || !parseFarmerId(body.teaLandId)
    || !isValidDate(body.visitDate)
    || !adviceCategories.has(body.adviceCategory)
    || typeof body.adviceText !== 'string'
    || !body.adviceText.trim()
    || typeof body.followUpRequired !== 'boolean'
    || (
      body.visitTime !== undefined
      && body.visitTime !== ''
      && !isValidVisitTime(body.visitTime)
    )
  ) {
    return null;
  }

  if (
    body.followUpRequired
    && (!isValidDate(body.nextVisitDate) || body.nextVisitDate <= body.visitDate)
  ) {
    return null;
  }

  return {
    farmerId: body.farmerId,
    teaLandId: body.teaLandId,
    visitDate: body.visitDate,
    adviceCategory: body.adviceCategory,
    adviceText: body.adviceText.trim(),
    followUpRequired: body.followUpRequired,
    nextVisitDate: body.followUpRequired ? body.nextVisitDate : null,
    visitTime: body.visitTime || null,
  };
}

function parseVisitsQuery(query) {
  const status = query.status === undefined || query.status === '' ? 'all' : query.status;
  const search = query.search === undefined ? '' : query.search;
  const from = query.from === undefined ? '' : query.from;
  const to = query.to === undefined ? '' : query.to;
  const pageValue = query.page;
  const pageSizeValue = query.pageSize;
  const page = pageValue === undefined || pageValue === ''
    ? 1
    : typeof pageValue === 'string' && /^\d+$/.test(pageValue)
      ? Number(pageValue)
      : null;
  const pageSize = pageSizeValue === undefined || pageSizeValue === ''
    ? 20
    : typeof pageSizeValue === 'string' && /^\d+$/.test(pageSizeValue)
      ? Number(pageSizeValue)
      : null;

  if (
    !['all', 'completed', 'follow_up_required'].includes(status)
    || typeof search !== 'string'
    || search.trim().length > 100
    || (from !== '' && !isValidDate(from))
    || (to !== '' && !isValidDate(to))
    || (from && to && from > to)
    || !Number.isSafeInteger(page)
    || page < 1
    || !Number.isSafeInteger(pageSize)
    || pageSize < 1
    || pageSize > 50
    || !Number.isSafeInteger((page - 1) * pageSize)
  ) {
    return null;
  }

  return { status, from, to, search: search.trim(), page, pageSize };
}

function parseVisitId(value) {
  return parseFarmerId(value);
}

module.exports = {
  parseVisitBody,
  parseVisitsQuery,
  parseVisitId,
  isValidDate,
  isValidVisitTime,
};
