const WAITING_PERIOD_DAYS = 15;

function formatSriLankaDate(date) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addDays(dateValue, days) {
  if (typeof dateValue !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) return null;
  const [year, month, day] = dateValue.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function calculateHarvestEligibility(applicationDate, today = formatSriLankaDate(new Date())) {
  if (!applicationDate) {
    return {
      status: 'Ready',
      pluckDate: null,
      sprayAgainDate: null,
      waitingPeriodDays: null,
    };
  }

  const pluckDate = addDays(applicationDate, WAITING_PERIOD_DAYS);
  if (!pluckDate) {
    return {
      status: 'Unknown',
      pluckDate: null,
      sprayAgainDate: null,
      waitingPeriodDays: null,
    };
  }

  return {
    status: pluckDate <= today ? 'Ready' : 'Waiting',
    pluckDate,
    sprayAgainDate: addDays(pluckDate, -1),
    waitingPeriodDays: WAITING_PERIOD_DAYS,
  };
}

module.exports = { calculateHarvestEligibility, WAITING_PERIOD_DAYS };
