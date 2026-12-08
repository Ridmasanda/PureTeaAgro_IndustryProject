const pool = require('../config/db');
const { calculateHarvestEligibility } = require('../domain/harvest-eligibility');

async function findByFarmer(farmerId) {
  const { rows } = await pool.query(
    `SELECT land.id AS land_id,
            sector.id AS sector_id,
            application.application_date
     FROM tea_lands AS land
     JOIN tea_land_sectors AS sector ON sector.tea_land_id = land.id
     LEFT JOIN LATERAL (
       SELECT record.application_date
       FROM agrochemical_application_sectors AS sector_record
       JOIN agrochemical_applications AS record
         ON record.id = sector_record.application_id
       WHERE sector_record.sector_id = sector.id
       ORDER BY record.application_date DESC, record.created_at DESC
       LIMIT 1
     ) AS application ON TRUE
     WHERE land.farmer_id = $1
     ORDER BY land.created_at DESC, sector.created_at, sector.id`,
    [farmerId],
  );

  return rows.map((row) => ({
    landId: row.land_id,
    sectorId: row.sector_id,
    ...calculateHarvestEligibility(row.application_date),
  }));
}

module.exports = { findByFarmer };
