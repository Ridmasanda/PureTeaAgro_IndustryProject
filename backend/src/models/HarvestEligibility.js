const pool = require('../config/db');
const { calculateHarvestEligibility } = require('../domain/harvest-eligibility');

async function findByFarmer(farmerId) {
  const { rows } = await pool.query(
    `SELECT land.id AS land_id,
            sector.id AS sector_id,
            sector.status AS sector_status,
            record.application_date,
            record.product_name,
            record.phi_days,
            record.minimum_gap_days
     FROM tea_lands AS land
     JOIN tea_land_sectors AS sector ON sector.tea_land_id = land.id
     LEFT JOIN agrochemical_application_sectors AS sector_record
       ON sector_record.sector_id = sector.id
     LEFT JOIN agrochemical_applications AS record
       ON record.id = sector_record.application_id
     WHERE land.farmer_id = $1
     ORDER BY land.created_at DESC, sector.created_at, sector.id,
              record.application_date, record.created_at`,
    [farmerId],
  );

  const sectors = new Map();
  for (const row of rows) {
    let sector = sectors.get(row.sector_id);
    if (!sector) {
      sector = {
        landId: row.land_id,
        sectorId: row.sector_id,
        applications: [],
        sectorStatus: row.sector_status,
      };
      sectors.set(row.sector_id, sector);
    }
    if (row.application_date !== null) {
      sector.applications.push({
        applicationDate: row.application_date,
        productName: row.product_name,
        phiDays: row.phi_days,
        minimumGapDays: row.minimum_gap_days,
      });
    }
  }

  return [...sectors.values()].map(({ landId, sectorId, applications, sectorStatus }) => ({
    landId,
    sectorId,
    ...calculateHarvestEligibility(applications, sectorStatus),
  }));
}

module.exports = { findByFarmer };
