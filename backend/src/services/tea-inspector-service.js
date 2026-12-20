const pool = require('../config/db');
const { assertFarmerAssigned } = require('../domain/inspector-authorization');

function createNotFoundError(message) {
  const error = new Error(message);
  error.statusCode = 404;
  return error;
}

async function assertAssignedFarmer(inspectorId, farmerId) {
  try {
    await assertFarmerAssigned(inspectorId, farmerId);
  } catch (error) {
    if (error.statusCode === 403) {
      throw createNotFoundError('Farmer not found.');
    }
    throw error;
  }
}

function farmerFilters(inspectorId, { search, area }) {
  const values = [inspectorId];
  const conditions = [
    "farmer.role = 'farmer'",
    `EXISTS (
      SELECT 1
      FROM inspector_farmer_assignments AS assignment
      WHERE assignment.inspector_id = $1
        AND assignment.farmer_id = farmer.id
        AND assignment.is_active = TRUE
    )`,
  ];

  if (search) {
    values.push(`%${search}%`);
    const searchParameter = `$${values.length}`;
    conditions.push(`(
      farmer.full_name ILIKE ${searchParameter}
      OR COALESCE(farmer.farmer_code, '') ILIKE ${searchParameter}
      OR farmer.id::text ILIKE ${searchParameter}
    )`);
  }

  if (area) {
    values.push(`%${area}%`);
    const areaParameter = `$${values.length}`;
    conditions.push(`EXISTS (
      SELECT 1
      FROM tea_lands AS area_land
      WHERE area_land.farmer_id = farmer.id
        AND (
          COALESCE(
            NULLIF(BTRIM(area_land.location), ''),
            NULLIF(BTRIM(area_land.address), ''),
            NULLIF(BTRIM(farmer.district), ''),
            NULLIF(BTRIM(farmer.address), '')
          ) ILIKE ${areaParameter}
          OR area_land.district ILIKE ${areaParameter}
          OR area_land.division ILIKE ${areaParameter}
        )
    )`);
  }

  return { values, whereClause: conditions.join('\n AND ') };
}

async function listFarmers(inspectorId, filters) {
  const { values, whereClause } = farmerFilters(inspectorId, filters);
  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::INTEGER AS total
     FROM users AS farmer
     WHERE ${whereClause}`,
    values,
  );
  const total = Number(countRows[0].total);
  const offset = (filters.page - 1) * filters.pageSize;
  const listValues = [...values, filters.pageSize, offset];
  const { rows } = await pool.query(
    `SELECT farmer.id,
            farmer.full_name,
            farmer.farmer_code,
            COALESCE(
              NULLIF(BTRIM(location_land.location), ''),
              NULLIF(BTRIM(location_land.address), ''),
              NULLIF(BTRIM(farmer.district), ''),
              NULLIF(BTRIM(farmer.address), '')
            ) AS village,
            COUNT(DISTINCT land.id)::INTEGER AS tea_lands_count,
            MAX(visit.visit_date)::TEXT AS last_visit_date
     FROM users AS farmer
     LEFT JOIN tea_lands AS land ON land.farmer_id = farmer.id
     LEFT JOIN LATERAL (
       SELECT candidate.location, candidate.address
       FROM tea_lands AS candidate
       WHERE candidate.farmer_id = farmer.id
       ORDER BY candidate.created_at DESC, candidate.id
       LIMIT 1
     ) AS location_land ON TRUE
     LEFT JOIN visits AS visit
       ON visit.farmer_id = farmer.id
      AND visit.inspector_id = $1
     WHERE ${whereClause}
     GROUP BY farmer.id, farmer.full_name, farmer.farmer_code,
              location_land.location, location_land.address,
              farmer.district, farmer.address
     ORDER BY farmer.full_name, farmer.id
     LIMIT $${listValues.length - 1}
     OFFSET $${listValues.length}`,
    listValues,
  );

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.full_name,
      farmerCode: row.farmer_code,
      village: row.village,
      teaLandsCount: Number(row.tea_lands_count),
      lastVisitDate: row.last_visit_date,
    })),
    total,
    page: filters.page,
  };
}

async function listAreas(inspectorId) {
  const { rows } = await pool.query(
    `SELECT DISTINCT COALESCE(
              NULLIF(BTRIM(land.location), ''),
              NULLIF(BTRIM(land.address), ''),
              NULLIF(BTRIM(farmer.district), ''),
              NULLIF(BTRIM(farmer.address), '')
            ) AS area
     FROM inspector_farmer_assignments AS assignment
     JOIN users AS farmer
       ON farmer.id = assignment.farmer_id
      AND farmer.role = 'farmer'
     LEFT JOIN tea_lands AS land ON land.farmer_id = farmer.id
     WHERE assignment.inspector_id = $1
       AND assignment.is_active = TRUE
       AND COALESCE(
         NULLIF(BTRIM(land.location), ''),
         NULLIF(BTRIM(land.address), ''),
         NULLIF(BTRIM(farmer.district), ''),
         NULLIF(BTRIM(farmer.address), '')
       ) IS NOT NULL
     ORDER BY area`,
    [inspectorId],
  );
  return rows.map((row) => row.area);
}

async function getFarmer(inspectorId, farmerId) {
  await assertAssignedFarmer(inspectorId, farmerId);

  const { rows } = await pool.query(
    `SELECT farmer.id,
            farmer.full_name,
            farmer.farmer_code,
            farmer.mobile,
            COALESCE(
              MIN(NULLIF(BTRIM(land.location), '')),
              MIN(NULLIF(BTRIM(land.address), '')),
              NULLIF(BTRIM(farmer.district), ''),
              NULLIF(BTRIM(farmer.address), '')
            ) AS village,
            COUNT(DISTINCT land.id)::INTEGER AS tea_lands_count
     FROM users AS farmer
     LEFT JOIN tea_lands AS land ON land.farmer_id = farmer.id
     WHERE farmer.id = $1
       AND farmer.role = 'farmer'
       AND EXISTS (
         SELECT 1
         FROM inspector_farmer_assignments AS assignment
         WHERE assignment.inspector_id = $2
           AND assignment.farmer_id = farmer.id
           AND assignment.is_active = TRUE
       )
     GROUP BY farmer.id, farmer.full_name, farmer.farmer_code,
              farmer.mobile, farmer.district, farmer.address`,
    [farmerId, inspectorId],
  );

  if (!rows[0]) {
    throw createNotFoundError('Farmer not found.');
  }

  const row = rows[0];
  return {
    id: row.id,
    name: row.full_name,
    farmerCode: row.farmer_code,
    phone: row.mobile,
    village: row.village,
    teaLandsCount: Number(row.tea_lands_count),
  };
}

async function listFarmerLands(inspectorId, farmerId) {
  await assertAssignedFarmer(inspectorId, farmerId);

  const { rows } = await pool.query(
    `SELECT land.id AS land_id,
            land.registration_number,
            land.land_name,
            land.area_hectares,
            land.location,
            sector.id AS sector_id,
            sector.name AS sector_name,
            sector.area_hectares AS sector_area_hectares
     FROM tea_lands AS land
     JOIN users AS farmer
       ON farmer.id = land.farmer_id
      AND farmer.role = 'farmer'
     LEFT JOIN tea_land_sectors AS sector ON sector.tea_land_id = land.id
     WHERE land.farmer_id = $1
       AND EXISTS (
         SELECT 1
         FROM inspector_farmer_assignments AS assignment
         WHERE assignment.inspector_id = $2
           AND assignment.farmer_id = land.farmer_id
           AND assignment.is_active = TRUE
       )
     ORDER BY land.created_at DESC, land.id, sector.created_at, sector.id`,
    [farmerId, inspectorId],
  );

  const landsById = new Map();
  for (const row of rows) {
    let land = landsById.get(row.land_id);
    if (!land) {
      land = {
        id: row.land_id,
        landCode: row.registration_number || row.land_name,
        sizeHectares: Number(row.area_hectares),
        location: row.location,
        sectors: [],
      };
      landsById.set(row.land_id, land);
    }

    if (row.sector_id) {
      land.sectors.push({
        id: row.sector_id,
        name: row.sector_name,
        areaHectares: Number(row.sector_area_hectares),
      });
    }
  }

  return [...landsById.values()];
}

function dateOnly(value) {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

function calculateWaitingDaysRemaining(applicationDate, phiDays, today) {
  if (phiDays === null || phiDays === undefined) return null;
  const applicationDay = Date.parse(`${dateOnly(applicationDate)}T00:00:00Z`);
  const currentDay = Date.parse(`${dateOnly(today)}T00:00:00Z`);
  if (!Number.isFinite(applicationDay) || !Number.isFinite(currentDay)) return null;
  const phiExpiryDay = applicationDay + Number(phiDays) * 86400000;
  return Math.max(0, Math.ceil((phiExpiryDay - currentDay) / 86400000));
}

async function listFarmerAgrochemicalRecords(inspectorId, farmerId, limit) {
  await assertAssignedFarmer(inspectorId, farmerId);

  const { rows } = await pool.query(
    `SELECT application.id,
            application.product_name AS chemical_name,
            application.chemical_type,
            application.quantity,
            application.unit,
            application.application_date::TEXT AS application_date,
            approved.phi_days,
            CURRENT_DATE::TEXT AS today
     FROM agrochemical_applications AS application
     JOIN tea_lands AS land
       ON land.id = application.tea_land_id
      AND land.farmer_id = application.farmer_id
     LEFT JOIN approved_agrochemicals AS approved
       ON approved.chemical_type = application.chemical_type
      AND approved.product_name = application.product_name
     WHERE application.farmer_id = $1
       AND EXISTS (
         SELECT 1
         FROM inspector_farmer_assignments AS assignment
         WHERE assignment.inspector_id = $2
           AND assignment.farmer_id = application.farmer_id
           AND assignment.is_active = TRUE
       )
     ORDER BY application.application_date DESC, application.created_at DESC
     LIMIT $3`,
    [farmerId, inspectorId, limit],
  );

  return rows.map((row) => {
    const waitingDaysRemaining = calculateWaitingDaysRemaining(
      row.application_date,
      row.phi_days,
      row.today,
    );
    return {
      id: row.id,
      chemicalName: row.chemical_name,
      chemicalType: row.chemical_type,
      quantity: Number(row.quantity),
      unit: row.unit,
      applicationDate: row.application_date,
      waitingDaysRemaining,
      waitingPeriodLabel: waitingDaysRemaining === null
        ? 'PHI not configured'
        : waitingDaysRemaining === 0
          ? 'No waiting period'
          : `${waitingDaysRemaining} days (PHI)`,
    };
  });
}

module.exports = {
  listFarmers,
  listAreas,
  getFarmer,
  listFarmerLands,
  listFarmerAgrochemicalRecords,
  calculateWaitingDaysRemaining,
};
