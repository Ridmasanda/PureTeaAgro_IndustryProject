const { Pool } = require('pg');
const fs = require('node:fs');
const path = require('node:path');

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not configured in the environment.');
}

const pool = new Pool({
  connectionString,
  connectionTimeoutMillis: 10000,
});

async function connectDB() {
  await pool.query('SELECT 1');
  const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('Supabase PostgreSQL connected successfully');
}

module.exports = pool;
module.exports.connectDB = connectDB;
