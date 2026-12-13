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

function calculateHarvestEligibility(
  applications,
  sectorStatus,
  today = formatSriLankaDate(new Date()),
) {
  if (sectorStatus === 'Fallow' || sectorStatus === 'Pruned') {
    return {
      status: 'Fallow',
      pluckDate: null,
      sprayAgainDate: null,
      waitingPeriodDays: null,
      daysRemaining: null,
      limitingApplication: null,
      reason: sectorStatus,
    };
  }

  if (sectorStatus !== 'Ready for Plucking') {
    return {
      status: 'Unknown',
      pluckDate: null,
      sprayAgainDate: null,
      waitingPeriodDays: null,
      daysRemaining: null,
      limitingApplication: null,
      reason: 'SECTOR_STATUS_UNKNOWN',
    };
  }

  if (applications.length === 0) {
    return {
      status: 'Ready',
      pluckDate: null,
      sprayAgainDate: null,
      waitingPeriodDays: null,
      daysRemaining: null,
      limitingApplication: null,
      reason: null,
    };
  }

  const pluckDates = [];
  const sprayAgainDates = [];
  for (const application of applications) {
    if (!Number.isInteger(application.phiDays) || application.phiDays < 0) {
      return {
        status: 'Unknown',
        pluckDate: null,
        sprayAgainDate: null,
        waitingPeriodDays: null,
        daysRemaining: null,
        limitingApplication: null,
        reason: 'PHI_NOT_CONFIGURED',
      };
    }

    const pluckDate = addDays(application.applicationDate, application.phiDays);
    if (!pluckDate) {
      return {
        status: 'Unknown',
        pluckDate: null,
        sprayAgainDate: null,
        waitingPeriodDays: null,
        daysRemaining: null,
        limitingApplication: null,
        reason: 'APPLICATION_DATE_INVALID',
      };
    }
    pluckDates.push({ date: pluckDate, application });

    if (!Number.isInteger(application.minimumGapDays) || application.minimumGapDays < 0) {
      return {
        status: 'Unknown',
        pluckDate: null,
        sprayAgainDate: null,
        waitingPeriodDays: null,
        daysRemaining: null,
        limitingApplication: null,
        reason: 'MINIMUM_GAP_NOT_CONFIGURED',
      };
    }

    const sprayAgainDate = addDays(application.applicationDate, application.minimumGapDays);
    if (!sprayAgainDate) {
      return {
        status: 'Unknown',
        pluckDate: null,
        sprayAgainDate: null,
        waitingPeriodDays: null,
        daysRemaining: null,
        limitingApplication: null,
        reason: 'APPLICATION_DATE_INVALID',
      };
    }
    sprayAgainDates.push(sprayAgainDate);
  }

  const latestPluck = pluckDates.reduce((latest, item) =>
    item.date > latest.date ? item : latest);
  const pluckDate = latestPluck.date;
  const sprayAgainDate = sprayAgainDates.reduce((latest, date) => date > latest ? date : latest);
  const daysRemaining = Math.max(0, (Date.parse(`${pluckDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  const limitingApplication = latestPluck.application;

  return {
    status: pluckDate <= today ? 'Ready' : 'Waiting',
    pluckDate,
    sprayAgainDate,
    waitingPeriodDays: limitingApplication.phiDays,
    daysRemaining,
    limitingApplication: {
      productName: limitingApplication.productName,
      applicationDate: limitingApplication.applicationDate,
    },
    reason: null,
  };
}

module.exports = { calculateHarvestEligibility };
