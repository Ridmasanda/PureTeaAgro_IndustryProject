const pool = require('../config/db');
const PhiService = require('../services/phi-service');

function mapChemical(row) {
  return {
    id: row.id,
    chemicalType: row.chemical_type,
    productName: row.product_name,
    activeIngredient: row.active_ingredient,
    phiDays: row.phi_days,
    minimumGapDays: row.minimum_gap_days,
    minimumGapLabel: row.minimum_gap_label,
    isActive: row.is_active,
  };
}

async function findAll({ includeUnconfigured = false } = {}) {
  const { rows } = await pool.query(
    `SELECT id, chemical_type, product_name, active_ingredient, phi_days,
            minimum_gap_days, minimum_gap_label, is_active
     FROM approved_agrochemicals
     WHERE $1::BOOLEAN OR is_active = TRUE
     ORDER BY chemical_type, product_name`,
    [includeUnconfigured],
  );
  return rows.map(mapChemical);
}

async function create(chemical) {
  const { rows } = await pool.query(
    `INSERT INTO approved_agrochemicals (
       chemical_type, product_name, active_ingredient, phi_days, minimum_gap_days,
       minimum_gap_label
     ) VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, chemical_type, product_name, active_ingredient, phi_days,
               minimum_gap_days, minimum_gap_label, is_active`,
    [
      chemical.chemicalType,
      chemical.productName,
      chemical.activeIngredient,
      chemical.phiDays,
      chemical.minimumGapDays,
      chemical.minimumGapLabel,
    ],
  );
  return mapChemical(rows[0]);
}

async function update(id, chemical) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(
      `UPDATE approved_agrochemicals
       SET active_ingredient = $2,
           phi_days = $3,
           minimum_gap_days = $4,
           is_active = $5,
           minimum_gap_label = COALESCE($6, minimum_gap_label),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, chemical_type, product_name, active_ingredient, phi_days,
                 minimum_gap_days, minimum_gap_label, is_active`,
      [
        id,
        chemical.activeIngredient,
        chemical.phiDays,
        chemical.minimumGapDays,
        chemical.isActive,
        chemical.minimumGapLabel,
      ],
    );
    if (!rows[0]) {
      await db.query('ROLLBACK');
      return null;
    }

    await db.query(
      `UPDATE agrochemical_applications
       SET phi_days = COALESCE(phi_days, $3),
           minimum_gap_days = COALESCE(minimum_gap_days, $4)
       WHERE chemical_type = $1 AND product_name = $2`,
      [rows[0].chemical_type, rows[0].product_name, rows[0].phi_days, rows[0].minimum_gap_days],
    );
    await PhiService.recalculateForChemical(
      db,
      rows[0].chemical_type,
      rows[0].product_name,
    );
    await db.query('COMMIT');
    return mapChemical(rows[0]);
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}

module.exports = { findAll, create, update };
