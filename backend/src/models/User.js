const pool = require('../config/db');

function mapUser(row) {
  if (!row) {
    return null;
  }

  return {
    _id: row.id,
    fullName: row.full_name,
    nic: row.nic,
    mobile: row.mobile,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    address: row.address,
    organization: row.organization,
    district: row.district,
    designation: row.designation,
    inspectorId: row.inspector_id,
    employeeId: row.employee_id,
    factory: row.factory,
    profilePhotoData: row.profile_photo || null,
    profilePhotoMimeType: row.profile_photo_mime_type || null,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function findByEmail(email) {
  const { rows } = await pool.query(
    `SELECT
      id, full_name, nic, mobile, email, password_hash, role, address,
      organization, district, designation, inspector_id, employee_id, factory,
      profile_photo_mime_type, status, created_at, updated_at
    FROM users WHERE email = $1 LIMIT 1`,
    [email],
  );

  return mapUser(rows[0]);
}

async function create(user) {
  const { rows } = await pool.query(
    `INSERT INTO users (
      full_name, nic, mobile, email, password_hash, role, address,
      organization, district, designation, inspector_id, employee_id, factory,
      profile_photo, profile_photo_mime_type
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15
    )
    RETURNING
      id, full_name, nic, mobile, email, password_hash, role, address,
      organization, district, designation, inspector_id, employee_id, factory,
      profile_photo_mime_type, status, created_at, updated_at`,
    [
      user.fullName.trim(),
      user.nic?.trim().toUpperCase() || null,
      user.mobile?.trim() || null,
      user.email.trim().toLowerCase(),
      user.passwordHash,
      user.role,
      user.address?.trim() || null,
      user.organization?.trim() || null,
      user.district?.trim() || null,
      user.designation?.trim() || null,
      user.inspectorId?.trim().toUpperCase() || null,
      user.employeeId?.trim().toUpperCase() || null,
      user.factory?.trim() || null,
      user.profilePhotoData || null,
      user.profilePhotoMimeType || null,
    ],
  );

  return mapUser(rows[0]);
}

async function findById(id) {
  const { rows } = await pool.query(
    'SELECT * FROM users WHERE id = $1 LIMIT 1',
    [id],
  );

  return mapUser(rows[0]);
}

module.exports = { findByEmail, findById, create };
