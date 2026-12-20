const pool = require('../config/db');

const userColumns = {
  fullName: 'full_name',
  nic: 'nic',
  mobile: 'mobile',
  email: 'email',
  passwordHash: 'password_hash',
  role: 'role',
  address: 'address',
  organization: 'organization',
  district: 'district',
  designation: 'designation',
  inspectorId: 'inspector_id',
  employeeId: 'employee_id',
  factory: 'factory',
  vehicleNumber: 'vehicle_number',
  profilePhotoData: 'profile_photo',
  profilePhotoMimeType: 'profile_photo_mime_type',
  farmerCode: 'farmer_code',
  status: 'status',
  approvalStatus: 'approval_status',
};

function fromDatabase(row) {
  const user = {
    _id: row.id,
    profilePhotoData: row.profile_photo || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  for (const [apiColumn, databaseColumn] of Object.entries(userColumns)) {
    user[apiColumn] = row[databaseColumn];
  }

  return user;
}

function toDatabase(user) {
  const row = {};

  for (const [apiColumn, databaseColumn] of Object.entries(userColumns)) {
    if (user[apiColumn] !== undefined) {
      const value = user[apiColumn];
      row[databaseColumn] = typeof value === 'string' ? value.trim() : value;
    }
  }

  for (const column of ['nic', 'inspector_id', 'employee_id', 'vehicle_number']) {
    if (typeof row[column] === 'string') {
      row[column] = row[column].toUpperCase();
    }
  }

  if (typeof row.email === 'string') {
    row.email = row.email.toLowerCase();
  }

  return row;
}

async function findByEmail(email) {
  const { rows } = await pool.query(
    `select
      id, full_name, nic, mobile, email, password_hash, role, address,
      organization, district, designation, inspector_id, employee_id, factory,
      vehicle_number, profile_photo_mime_type, farmer_code, status, approval_status,
      created_at, updated_at
    from public.users where email = $1 limit 1`,
    [email],
  );
  return rows[0] ? fromDatabase(rows[0]) : null;
}

async function findById(id) {
  const { rows } = await pool.query(
    'select * from public.users where id = $1 limit 1',
    [id],
  );
  return rows[0] ? fromDatabase(rows[0]) : null;
}

async function findFieldOfficerById(id) {
  const { rows } = await pool.query(
    `select * from public.users
     where id = $1 and role = 'field-officer'
     limit 1`,
    [id],
  );

  return rows[0] ? fromDatabase(rows[0]) : null;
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
    `update public.users
     set ${assignments.join(', ')}, updated_at = now()
     where id = $1 and role = 'field-officer'
     returning *`,
    [id, ...values],
  );

  return rows[0] ? fromDatabase(rows[0]) : null;
}

async function findApprovalStatusById(id) {
  const { rows } = await pool.query(
    'SELECT approval_status FROM users WHERE id = $1 LIMIT 1',
    [id],
  );

  return rows[0]?.approval_status ?? null;
}

async function create(user) {
  const databaseUser = toDatabase(user);
  const columns = Object.values(userColumns).filter((column) => column in databaseUser);
  const values = columns.map((column) => databaseUser[column]);
  const placeholders = values.map((_, index) => `$${index + 1}`);
  const { rows } = await pool.query(
    `insert into public.users (${columns.join(', ')}) values (${placeholders.join(', ')}) returning *`,
    values,
  );

  return fromDatabase(rows[0]);
}

module.exports = {
  create,
  findByEmail,
  findById,
  findFieldOfficerById,
  findApprovalStatusById,
  updateFieldOfficerProfile,
};
