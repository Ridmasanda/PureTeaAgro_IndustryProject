const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isPositiveInteger(value) {
  return typeof value === 'string'
    && /^\d+$/.test(value)
    && Number.isSafeInteger(Number(value))
    && Number(value) > 0;
}

function parseOptionalText(value, maxLength = 100) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.trim().length > maxLength) return null;
  return value.trim();
}

function parseFarmersQuery(query) {
  const search = parseOptionalText(query.search);
  const area = parseOptionalText(query.area);
  const page = query.page === undefined ? 1 : isPositiveInteger(query.page) ? Number(query.page) : null;
  const pageSize = query.pageSize === undefined
    ? 20
    : isPositiveInteger(query.pageSize) && Number(query.pageSize) <= 50
      ? Number(query.pageSize)
      : null;

  if (
    search === null
    || area === null
    || page === null
    || pageSize === null
    || !Number.isSafeInteger((page - 1) * pageSize)
  ) {
    return null;
  }

  return { search, area, page, pageSize };
}

function parseFarmerId(value) {
  return typeof value === 'string' && uuidPattern.test(value) ? value : null;
}

function parseRecordsLimit(value) {
  if (value === undefined) return 20;
  return isPositiveInteger(value) && Number(value) <= 50 ? Number(value) : null;
}

module.exports = {
  parseFarmersQuery,
  parseFarmerId,
  parseRecordsLimit,
};
