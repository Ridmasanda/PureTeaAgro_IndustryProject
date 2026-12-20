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
    vehicleNumber: row.vehicle_number,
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
      vehicle_number, profile_photo_mime_type, status, created_at, updated_at
    FROM users WHERE email = $1 LIMIT 1`,
    [email],
  );

  return mapUser(rows[0]);
}

async function findFieldOfficerById(id) {
  const { rows } = await pool.query(
    `SELECT * FROM users
     WHERE id = $1 AND role = 'field-officer'
     LIMIT 1`,
    [id],
  );

  return mapUser(rows[0]);
}

async function updateFieldOfficerProfile(id, profile) {
  const columns = {
    fullName: 'full_name',
    nic: 'nic',
    mobile: 'mobile',
    email: 'email',
    address: 'address',
    organization: 'organization',
    district: 'district',
    designation: 'designation',
    employeeId: 'employee_id',
  };
  const fields = Object.entries(profile);

  if (fields.length === 0 || fields.some(([field]) => !columns[field])) {
    throw new Error('Invalid field officer profile update.');
  }

  const values = fields.map(([, value]) => value);
  const assignments = fields.map(
    ([field], index) => `${columns[field]} = $${index + 2}`,
  );
  const { rows } = await pool.query(
    `UPDATE users
     SET ${assignments.join(', ')}, updated_at = NOW()
     WHERE id = $1 AND role = 'field-officer'
     RETURNING *`,
    [id, ...values],
  );

  return mapUser(rows[0]);
}

async function create(user) {
  const { rows } = await pool.query(
    `INSERT INTO users (
      full_name, nic, mobile, email, password_hash, role, address,
      organization, district, designation, inspector_id, employee_id, factory,
      vehicle_number, profile_photo, profile_photo_mime_type
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
    )
    RETURNING
      id, full_name, nic, mobile, email, password_hash, role, address,
      organization, district, designation, inspector_id, employee_id, factory,
      vehicle_number, profile_photo_mime_type, status, created_at, updated_at`,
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
      user.vehicleNumber?.trim().toUpperCase() || null,
      user.profilePhotoData || null,
      user.profilePhotoMimeType || null,
    ],
  );

  return mapUser(rows[0]);
}

module.exports = {
  findByEmail,
  findFieldOfficerById,
  updateFieldOfficerProfile,
  findById,
  create,
};

async function findById(id) {
  const { rows } = await pool.query(
    'SELECT * FROM users WHERE id = $1 LIMIT 1',
    [id],
  );

  return mapUser(rows[0]);
}
