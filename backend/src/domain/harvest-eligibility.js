const { toSriLankaDate } = require('../utils/date');
const { addDays, calculatePhiWindow } = require('../services/phi-service');

function calculateHarvestEligibility(
  applications,
  sectorStatus,
  today = toSriLankaDate(new Date()),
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

  const phiWindow = calculatePhiWindow(applications);
  if (phiWindow.hasInvalidApplicationDate) {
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

  const latestPluck = phiWindow.limitingApplication
    ? { date: phiWindow.safeDate, application: phiWindow.limitingApplication }
    : null;
  const sprayAgainDates = [];
  const hasUnconfiguredPhi = phiWindow.hasUnconfiguredPhi;
  let hasUnconfiguredGap = false;
  for (const application of applications) {
    const applicationDate = toSriLankaDate(application.applicationDate);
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
    waitingPeriodDays: phiWindow.waitingPeriodDays,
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
