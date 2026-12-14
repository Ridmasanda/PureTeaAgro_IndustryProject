const { getPool } = require('../config/db');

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
  farmerCode: 'farmer_code',
  status: 'status',
};

function fromDatabase(row) {
  const user = {
    _id: row.id,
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

  for (const column of ['nic', 'inspector_id', 'employee_id']) {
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
  const { rows } = await getPool().query(
    'select * from public.users where email = $1 limit 1',
    [email],
  );
  return rows[0] ? fromDatabase(rows[0]) : null;
}

async function findById(id) {
  const { rows } = await getPool().query(
    'select * from public.users where id = $1 limit 1',
    [id],
  );
  return rows[0] ? fromDatabase(rows[0]) : null;
}

async function create(user) {
  const databaseUser = toDatabase(user);
  const columns = Object.values(userColumns).filter((column) => column in databaseUser);
  const values = columns.map((column) => databaseUser[column]);
  const placeholders = values.map((_, index) => `$${index + 1}`);
  const { rows } = await getPool().query(
    `insert into public.users (${columns.join(', ')}) values (${placeholders.join(', ')}) returning *`,
    values,
  );

  return fromDatabase(rows[0]);
}

module.exports = { create, findByEmail, findById };
