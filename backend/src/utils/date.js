function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function toSriLankaDate(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
  } else if (typeof value !== 'string') {
    return null;
  } else if (isValidDateOnly(value)) {
    return value;
  } else if (!/^\d{4}-\d{2}-\d{2}T/.test(value) || !isValidDateOnly(value.slice(0, 10))) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

module.exports = { toSriLankaDate };
