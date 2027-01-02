const pool = require('../config/db');
const { toSriLankaDate } = require('../utils/date');
const PhiService = require('../services/phi-service');

function mapApplication(row) {
  return {
    id: row.id,
    landId: row.tea_land_id,
    landName: row.land_name,
    chemicalType: row.chemical_type,
    productName: row.product_name,
    quantity: Number(row.quantity),
    unit: row.unit,
    applicationDate: toSriLankaDate(row.application_date),
    phiDays: row.phi_days,
    minimumGapDays: row.minimum_gap_days,
    timeOfDay: row.time_of_day,
    reason: row.reason,
    status: row.status,
    createdAt: row.created_at,
    sectors: row.sectors ?? [],
  };
}

async function create(farmerId, application) {
  const db = await pool.connect();
  let transactionStarted = false;
  try {
    await db.query('BEGIN');
    transactionStarted = true;

    const { rows: lands } = await db.query(
      'SELECT id, land_name FROM tea_lands WHERE id = $1 AND farmer_id = $2 LIMIT 1',
      [application.landId, farmerId],
    );
    if (!lands[0]) {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return { error: 'LAND_NOT_FOUND' };
    }

    const { rows: sectors } = await db.query(
      `SELECT id, name, area_hectares
       FROM tea_land_sectors
       WHERE tea_land_id = $1 AND id = ANY($2::UUID[])
       ORDER BY id
       FOR UPDATE`,
      [application.landId, application.sectorIds],
    );
    if (sectors.length !== application.sectorIds.length) {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return { error: 'INVALID_SECTORS' };
    }

    const { rows: chemicals } = await db.query(
      `SELECT id, phi_days, minimum_gap_days
       FROM approved_agrochemicals
       WHERE chemical_type = $1
         AND product_name = $2
         AND is_active = TRUE
       LIMIT 1
       FOR SHARE`,
      [application.chemicalType, application.productName],
    );
    if (!chemicals[0]) {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return { error: 'PRODUCT_NOT_APPROVED' };
    }
    if (chemicals[0].phi_days === null || chemicals[0].minimum_gap_days === null) {
      await db.query('ROLLBACK');
      transactionStarted = false;
      return { error: 'PRODUCT_NOT_CONFIGURED' };
    }

    const { rows: intervals } = await db.query(
      `SELECT sector_record.sector_id,
              MAX(record.application_date + record.minimum_gap_days) AS next_application_date,
              BOOL_OR(record.minimum_gap_days IS NULL) AS has_unconfigured_gap
       FROM agrochemical_application_sectors AS sector_record
       JOIN agrochemical_applications AS record
         ON record.id = sector_record.application_id
       WHERE sector_record.sector_id = ANY($1::UUID[])
       GROUP BY sector_record.sector_id`,
      [application.sectorIds],
    );
    for (const interval of intervals) {
      if (interval.has_unconfigured_gap) {
        await db.query('ROLLBACK');
        transactionStarted = false;
        return { error: 'MINIMUM_GAP_NOT_CONFIGURED' };
      }
      const nextApplicationDate = interval.next_application_date
        ? String(interval.next_application_date).slice(0, 10)
        : null;
      if (nextApplicationDate && application.applicationDate < nextApplicationDate) {
        await db.query('ROLLBACK');
        transactionStarted = false;
        return {
          error: 'MINIMUM_GAP_NOT_MET',
          nextApplicationDate,
        };
      }
    }

    const { rows: applications } = await db.query(
      `INSERT INTO agrochemical_applications (
        farmer_id, tea_land_id, chemical_type, product_name, quantity,
        unit, application_date, phi_days, minimum_gap_days, time_of_day, reason
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        farmerId,
        application.landId,
        application.chemicalType,
        application.productName,
        application.quantity,
        application.unit,
        application.applicationDate,
        chemicals[0].phi_days,
        chemicals[0].minimum_gap_days,
        application.timeOfDay,
        application.reason,
      ],
    );
    const saved = applications[0];

    await db.query(
      `INSERT INTO agrochemical_application_sectors (application_id, sector_id)
       SELECT $1, selected.sector_id
       FROM UNNEST($2::UUID[]) AS selected(sector_id)`,
      [saved.id, application.sectorIds],
    );
    await PhiService.recalculateForLand(db, farmerId, application.landId);
    await db.query('COMMIT');
    transactionStarted = false;

    return {
      application: mapApplication({
        ...saved,
        land_name: lands[0].land_name,
        sectors: sectors.map((sector) => ({
          id: sector.id,
          name: sector.name,
          area: Number(sector.area_hectares),
        })),
      }),
    };
  } catch (error) {
    if (transactionStarted) await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function findByFarmer(farmerId, sectorId) {
  const { rows } = await pool.query(
    `SELECT application.*, land.land_name,
            COALESCE(
              JSON_AGG(JSON_BUILD_OBJECT(
                'id', sector.id,
                'name', sector.name,
                'area', sector.area_hectares
              )) FILTER (WHERE sector.id IS NOT NULL),
              '[]'::JSON
            ) AS sectors
     FROM agrochemical_applications AS application
     JOIN tea_lands AS land ON land.id = application.tea_land_id
     LEFT JOIN agrochemical_application_sectors AS link
       ON link.application_id = application.id
     LEFT JOIN tea_land_sectors AS sector ON sector.id = link.sector_id
     WHERE application.farmer_id = $1
       AND ($2::UUID IS NULL OR EXISTS (
         SELECT 1
         FROM agrochemical_application_sectors AS sector_link
         WHERE sector_link.application_id = application.id
           AND sector_link.sector_id = $2
       ))
     GROUP BY application.id, land.land_name
     ORDER BY application.application_date DESC, application.created_at DESC`,
    [farmerId, sectorId ?? null],
  );
  return rows.map(mapApplication);
}

module.exports = { create, findByFarmer };
