const { toSriLankaDate } = require('../utils/date');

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
  const dateOnly = toSriLankaDate(dateValue);
  if (!dateOnly) return null;
  const [year, month, day] = dateOnly.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function calculateHarvestEligibility(
  applications,
  sectorStatus,
  today = formatSriLankaDate(new Date()),
) {
  if (applications.length === 0) {
    return {
      status: sectorStatus === 'Ready for Plucking'
        ? 'Ready'
        : sectorStatus === 'Fallow' || sectorStatus === 'Pruned'
          ? 'Fallow'
          : 'Unknown',
      pluckDate: null,
      sprayAgainDate: null,
      waitingPeriodDays: null,
      daysRemaining: null,
      limitingApplication: null,
      reason: sectorStatus === 'Ready for Plucking'
        ? null
        : sectorStatus === 'Fallow' || sectorStatus === 'Pruned'
          ? sectorStatus
          : 'SECTOR_STATUS_UNKNOWN',
    };
  }

  const pluckDates = [];
  const sprayAgainDates = [];
  let hasUnconfiguredPhi = false;
  let hasUnconfiguredGap = false;
  for (const application of applications) {
    const applicationDate = toSriLankaDate(application.applicationDate);
    if (!applicationDate) {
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

    if (Number.isInteger(application.phiDays) && application.phiDays >= 0) {
      const pluckDate = addDays(applicationDate, application.phiDays);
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
    } else {
      hasUnconfiguredPhi = true;
    }

    if (Number.isInteger(application.minimumGapDays) && application.minimumGapDays >= 0) {
      const sprayAgainDate = addDays(applicationDate, application.minimumGapDays);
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
    } else {
      hasUnconfiguredGap = true;
    }
  }

  const latestPluck = pluckDates.reduce((latest, item) =>
    !latest || item.date > latest.date ? item : latest, null);
  const pluckDate = hasUnconfiguredPhi ? null : latestPluck?.date ?? null;
  const sprayAgainDate = hasUnconfiguredGap
    ? null
    : sprayAgainDates.reduce((latest, date) =>
      !latest || date > latest ? date : latest, null);
  const daysRemaining = pluckDate
    ? Math.max(0, (Date.parse(`${pluckDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
    : null;
  const limitingApplication = latestPluck?.application ?? null;
  const harvestStatus = sectorStatus === 'Fallow' || sectorStatus === 'Pruned'
    ? 'Fallow'
    : sectorStatus !== 'Ready for Plucking' || hasUnconfiguredPhi
      ? 'Unknown'
      : pluckDate <= today
        ? 'Ready'
        : 'Waiting';

  return {
    status: harvestStatus,
    pluckDate,
    sprayAgainDate,
    waitingPeriodDays: limitingApplication?.phiDays ?? null,
    daysRemaining,
    limitingApplication: limitingApplication ? {
      productName: limitingApplication.productName,
      applicationDate: toSriLankaDate(limitingApplication.applicationDate),
    } : null,
    reason: hasUnconfiguredPhi
      ? 'PHI_NOT_CONFIGURED'
      : hasUnconfiguredGap
        ? 'MINIMUM_GAP_NOT_CONFIGURED'
        : sectorStatus === 'Fallow' || sectorStatus === 'Pruned'
          ? sectorStatus
          : sectorStatus === 'Ready for Plucking'
            ? null
            : 'SECTOR_STATUS_UNKNOWN',
  };
}

module.exports = { calculateHarvestEligibility };
