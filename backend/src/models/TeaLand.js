const pool = require('../config/db');

function mapSector(row) {
  return {
    id: row.id,
    name: row.name,
    area: Number(row.area_hectares),
    teaVariety: row.tea_variety,
    plantAge: row.plant_age_years === null ? '' : String(row.plant_age_years),
    boundaryPoints: row.boundary_points,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapLand(row, sectors = []) {
  return {
    id: row.id,
    farmerId: row.farmer_id,
    landName: row.land_name,
    registrationNumber: row.registration_number,
    address: row.address,
    district: row.district,
    division: row.division,
    area: Number(row.area_hectares),
    ownership: row.ownership,
    location: row.location,
    teaVariety: row.tea_variety,
    teaBushes: row.tea_bushes,
    irrigation: row.irrigation,
    status: row.status,
    createdAt: row.created_at,
    sectors,
  };
}

async function loadSectors(db, landId) {
  const { rows } = await db.query(
    `SELECT id, name, area_hectares, tea_variety, plant_age_years, status,
            boundary_points, created_at
     FROM tea_land_sectors
     WHERE tea_land_id = $1
     ORDER BY created_at, id`,
    [landId],
  );
  return rows.map(mapSector);
}

async function create(farmerId, land, sectors) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(
      `INSERT INTO tea_lands (
        farmer_id, land_name, registration_number, address, district, division,
        area_hectares, ownership, location, tea_variety, tea_bushes, irrigation
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        farmerId,
        land.landName,
        land.registrationNumber || null,
        land.address,
        land.district,
        land.division,
        land.area,
        land.ownership || null,
        land.location,
        land.teaVariety || null,
        land.teaBushes,
        land.irrigation || null,
      ],
    );
    const landRow = rows[0];
    const savedSectors = [];
    for (const sector of sectors) {
      savedSectors.push(mapSector(await insertSector(db, landRow.id, sector)));
    }
    await db.query('COMMIT');
    return mapLand(landRow, savedSectors);
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function insertSector(db, landId, sector) {
  return db.query(
    `INSERT INTO tea_land_sectors (
      tea_land_id, name, area_hectares, tea_variety, plant_age_years, boundary_points
    ) VALUES ($1, $2, $3, $4, $5, $6::JSONB)
    RETURNING id, name, area_hectares, tea_variety, plant_age_years, status, boundary_points, created_at`,
    [
      landId,
      sector.name,
      sector.area,
      sector.teaVariety,
      sector.plantAge === '' ? null : Number(sector.plantAge),
      JSON.stringify(sector.boundaryPoints),
    ],
  ).then((result) => result.rows[0]);
}

async function findByFarmer(farmerId) {
  const { rows } = await pool.query(
    `SELECT * FROM tea_lands
     WHERE farmer_id = $1
     ORDER BY created_at DESC`,
    [farmerId],
  );
  return Promise.all(rows.map(async (row) => mapLand(row, await loadSectors(pool, row.id))));
}

async function findById(id, farmerId) {
  const { rows } = await pool.query(
    'SELECT * FROM tea_lands WHERE id = $1 AND farmer_id = $2 LIMIT 1',
    [id, farmerId],
  );
  if (!rows[0]) return null;
  return mapLand(rows[0], await loadSectors(pool, id));
}

async function addSector(landId, farmerId, sector) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(
      'SELECT area_hectares FROM tea_lands WHERE id = $1 AND farmer_id = $2 FOR UPDATE',
      [landId, farmerId],
    );
    if (!rows[0]) {
      await db.query('ROLLBACK');
      return null;
    }
    const { rows: totals } = await db.query(
      'SELECT COALESCE(SUM(area_hectares), 0) AS assigned_area FROM tea_land_sectors WHERE tea_land_id = $1',
      [landId],
    );
    const remaining = Number(rows[0].area_hectares) - Number(totals[0].assigned_area);
    if (sector.area > remaining + 0.000001) {
      const error = new Error(`Sector area exceeds the remaining land area of ${Math.max(0, remaining).toFixed(1)} ha.`);
      error.code = 'AREA_LIMIT';
      throw error;
    }
    const inserted = await db.query(
      `INSERT INTO tea_land_sectors (
        tea_land_id, name, area_hectares, tea_variety, plant_age_years, boundary_points
      ) VALUES ($1, $2, $3, $4, $5, $6::JSONB)
      RETURNING id, name, area_hectares, tea_variety, plant_age_years, status, boundary_points, created_at`,
      [
        landId,
        sector.name,
        sector.area,
        sector.teaVariety,
        sector.plantAge === '' ? null : Number(sector.plantAge),
        JSON.stringify(sector.boundaryPoints),
      ],
    );
    await db.query('COMMIT');
    return mapSector(inserted.rows[0]);
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

async function updateSectorStatus(sectorId, status) {
  const { rows } = await pool.query(
    `UPDATE tea_land_sectors
     SET status = $2
     WHERE id = $1
     RETURNING id, name, area_hectares, tea_variety, plant_age_years,
               status, boundary_points, created_at`,
    [sectorId, status],
  );
  return rows[0] ? mapSector(rows[0]) : null;
}

module.exports = { create, findByFarmer, findById, addSector, updateSectorStatus };
