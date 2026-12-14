const pool = require('../config/db');

async function findForTeaLand(landId, farmerId) {
  const { rows } = await pool.query(
    `SELECT collector.id AS collector_id,
            collector.full_name,
            collector.mobile,
            collector.district
     FROM tea_lands AS land
     LEFT JOIN users AS collector
       ON collector.role = 'leaf-collector'
       AND LOWER(BTRIM(collector.district)) = LOWER(BTRIM(land.district))
     WHERE land.id = $1 AND land.farmer_id = $2
     ORDER BY collector.full_name, collector.id`,
    [landId, farmerId],
  );

  if (rows.length === 0) {
    return null;
  }

  return rows
    .filter((row) => row.collector_id !== null)
    .map((row) => ({
      id: row.collector_id,
      fullName: row.full_name,
      mobile: row.mobile,
      district: row.district,
    }));
}

module.exports = { findForTeaLand };
