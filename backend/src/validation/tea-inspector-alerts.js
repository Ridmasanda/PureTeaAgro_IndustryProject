const { parseFarmerId } = require('./tea-inspector');

function isPositiveInteger(value) {
  return typeof value === 'string'
    && /^\d+$/.test(value)
    && Number.isSafeInteger(Number(value))
    && Number(value) > 0;
}

function parseAlertsQuery(query) {
  const page = query.page === undefined || query.page === ''
    ? 1
    : isPositiveInteger(query.page) ? Number(query.page) : null;
  const pageSize = query.pageSize === undefined || query.pageSize === ''
    ? 20
    : isPositiveInteger(query.pageSize) && Number(query.pageSize) <= 50
      ? Number(query.pageSize)
      : null;

  if (
    page === null
    || pageSize === null
    || !Number.isSafeInteger((page - 1) * pageSize)
  ) {
    return null;
  }

  return { page, pageSize };
}

module.exports = {
  parseAlertsQuery,
  parseAlertId: parseFarmerId,
};
