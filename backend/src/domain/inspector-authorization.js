const pool = require('../config/db');

function createAuthorizationError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function assertFarmerAssigned(inspectorId, farmerId) {
  const { rows } = await pool.query(
    `SELECT 1
     FROM inspector_farmer_assignments
     WHERE inspector_id = $1
       AND farmer_id = $2
       AND is_active = TRUE
     LIMIT 1`,
    [inspectorId, farmerId],
  );

  if (!rows[0]) {
    throw createAuthorizationError(403, 'Farmer is not assigned to this inspector.');
  }
}

async function assertLandBelongsToFarmer(landId, farmerId) {
  const { rows } = await pool.query(
    `SELECT 1
     FROM tea_lands
     WHERE id = $1
       AND farmer_id = $2
     LIMIT 1`,
    [landId, farmerId],
  );

  if (!rows[0]) {
    throw createAuthorizationError(404, 'Tea land not found for this farmer.');
  }
}

module.exports = { assertFarmerAssigned, assertLandBelongsToFarmer };
