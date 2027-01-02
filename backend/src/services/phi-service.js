const { toSriLankaDate } = require('../utils/date');
const {
  notifyAssignedInspectors,
  notifyUsers,
} = require('./green-leaf-notifications');

function addDays(dateValue, days) {
  const dateOnly = toSriLankaDate(dateValue);
  if (!dateOnly || !Number.isInteger(days) || days < 0) return null;
  const [year, month, day] = dateOnly.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function effectivePhiDays(application) {
  const phiDays = application.phiDays === null || application.phiDays === undefined
    ? application.approvedPhiDays
    : application.phiDays;
  return Number.isInteger(phiDays) && phiDays >= 0 ? phiDays : null;
}

function calculatePhiWindow(applications) {
  const hasApplicationList = Array.isArray(applications);
  const applicationList = hasApplicationList ? applications : [];
  const entries = [];
  let hasInvalidApplicationDate = !hasApplicationList;
  let hasUnconfiguredPhi = !hasApplicationList || applicationList.length === 0;

  for (const application of applicationList) {
    const applicationDate = toSriLankaDate(application.applicationDate);
    if (!applicationDate) {
      hasInvalidApplicationDate = true;
      continue;
    }

    const phiDays = effectivePhiDays(application);
    if (phiDays === null) {
      hasUnconfiguredPhi = true;
      continue;
    }

    entries.push({
      safeDate: addDays(applicationDate, phiDays),
      phiDays,
      application,
    });
  }

  const limitingEntry = entries.reduce((latest, entry) =>
    !latest || entry.safeDate > latest.safeDate ? entry : latest, null);

  return {
    safeDate: limitingEntry?.safeDate ?? null,
    waitingPeriodDays: limitingEntry?.phiDays ?? null,
    limitingApplication: limitingEntry?.application ?? null,
    hasApplications: applicationList.length > 0,
    hasInvalidApplicationDate,
    hasUnconfiguredPhi,
  };
}

function assessPlucking(applications, pluckedDate) {
  const normalizedPluckedDate = toSriLankaDate(pluckedDate);
  const window = calculatePhiWindow(applications);
  let status = 'UNVERIFIED';
  let reason = !normalizedPluckedDate ? 'PLUCKED_DATE_MISSING' : 'APPLICATION_DATA_MISSING';

  if (normalizedPluckedDate && window.safeDate && normalizedPluckedDate < window.safeDate) {
    status = 'FLAGGED';
    reason = 'PLUCKED_BEFORE_SAFE_DATE';
  } else if (
    normalizedPluckedDate
    && window.hasApplications
    && !window.hasInvalidApplicationDate
    && !window.hasUnconfiguredPhi
  ) {
    status = 'VALID';
    reason = null;
  }

  return {
    status,
    safeDate: window.safeDate,
    limitingApplicationId: window.limitingApplication?.id ?? null,
    reason,
  };
}

function calculateWaitingDaysRemaining(applicationDate, phiDays, today) {
  if (!Number.isInteger(phiDays) || phiDays < 0) return null;
  const safeDate = addDays(applicationDate, phiDays);
  const todayDate = toSriLankaDate(today);
  if (!safeDate || !todayDate) return null;
  const safeDateTimestamp = Date.parse(`${safeDate}T00:00:00Z`);
  const todayTimestamp = Date.parse(`${todayDate}T00:00:00Z`);
  return Math.max(0, (safeDateTimestamp - todayTimestamp) / 86_400_000);
}

async function recalculateForLand(db, farmerId, landId) {
  const { rows } = await db.query(
    `SELECT collection.id AS collection_id,
            collection.collection_code,
            collection.farmer_id,
            collection.collector_id,
            collection.sector_id,
            collection.plucked_date,
            application.id AS application_id,
            application.application_date,
            application.product_name,
            COALESCE(application.phi_days, approved.phi_days) AS phi_days
     FROM public.green_leaf_collections AS collection
     LEFT JOIN public.agrochemical_applications AS application
       ON application.farmer_id = collection.farmer_id
      AND application.tea_land_id = collection.tea_land_id
      AND (
        collection.sector_id IS NULL
        OR NOT EXISTS (
          SELECT 1
          FROM public.agrochemical_application_sectors AS any_sector
          WHERE any_sector.application_id = application.id
        )
        OR EXISTS (
          SELECT 1
          FROM public.agrochemical_application_sectors AS matching_sector
          WHERE matching_sector.application_id = application.id
            AND matching_sector.sector_id = collection.sector_id
        )
      )
     LEFT JOIN public.approved_agrochemicals AS approved
       ON approved.chemical_type = application.chemical_type
      AND approved.product_name = application.product_name
     WHERE collection.farmer_id = $1
       AND collection.tea_land_id = $2
     ORDER BY collection.id, application.application_date, application.created_at`,
    [farmerId, landId],
  );

  const collections = new Map();
  for (const row of rows) {
    let collection = collections.get(row.collection_id);
    if (!collection) {
      collection = {
        id: row.collection_id,
        collectionCode: row.collection_code,
        farmerId: row.farmer_id,
        collectorId: row.collector_id,
        pluckedDate: row.plucked_date,
        applications: [],
      };
      collections.set(row.collection_id, collection);
    }

    if (row.application_id !== null) {
      collection.applications.push({
        id: row.application_id,
        applicationDate: row.application_date,
        productName: row.product_name,
        phiDays: row.phi_days,
      });
    }
  }

  const assessments = [];
  for (const collection of collections.values()) {
    const assessment = assessPlucking(collection.applications, collection.pluckedDate);
    const reviewReason = assessment.status === 'FLAGGED'
      ? `Automatically held: plucked date ${collection.pluckedDate} is before PHI safe date ${assessment.safeDate}.`
      : 'Automatically held: PHI status is UNVERIFIED because plucked date or application PHI data is missing.';
    await db.query(
      `UPDATE public.green_leaf_collections
       SET phi_status = $2,
           phi_safe_date = $3,
           phi_limiting_application_id = $4,
           factory_review_status = CASE
             WHEN $2 = 'VALID' THEN factory_review_status
             ELSE 'held'
           END,
           factory_review_reason = CASE
             WHEN $2 = 'VALID' THEN factory_review_reason
             ELSE $5
           END,
           factory_reviewed_by = CASE
             WHEN $2 = 'VALID' THEN factory_reviewed_by
             ELSE NULL
           END,
           factory_reviewed_at = CASE
             WHEN $2 = 'VALID' THEN factory_reviewed_at
             ELSE NULL
           END,
           phi_calculated_at = NOW()
       WHERE id = $1`,
      [
        collection.id,
        assessment.status,
        assessment.safeDate,
        assessment.limitingApplicationId,
        reviewReason,
      ],
    );
    if (assessment.status !== 'VALID') {
      const collectionCode = collection.collectionCode ?? collection.id;
      const title = `Delivery held: ${collectionCode}`;
      const message = `${reviewReason} PHI status: ${assessment.status}.`;
      await notifyUsers(
        db,
        [collection.farmerId, collection.collectorId],
        title,
        message,
      );
      await notifyAssignedInspectors(
        db,
        collection.farmerId,
        `PHI review required: ${collectionCode}`,
        `${message} Review the delivery before it is accepted.`,
      );
    }
    assessments.push({
      collectionId: collection.id,
      ...assessment,
      factoryReviewStatus: assessment.status === 'VALID' ? null : 'held',
      factoryReviewReason: assessment.status === 'VALID' ? null : reviewReason,
    });
  }

  return assessments;
}

async function recalculateForChemical(db, chemicalType, productName) {
  const { rows } = await db.query(
    `SELECT DISTINCT farmer_id, tea_land_id
     FROM public.agrochemical_applications
     WHERE chemical_type = $1
       AND product_name = $2`,
    [chemicalType, productName],
  );

  for (const land of rows) {
    await recalculateForLand(db, land.farmer_id, land.tea_land_id);
  }
}

module.exports = {
  addDays,
  calculatePhiWindow,
  assessPlucking,
  calculateWaitingDaysRemaining,
  recalculateForLand,
  recalculateForChemical,
};
