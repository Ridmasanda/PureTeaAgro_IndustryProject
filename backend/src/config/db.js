const { Pool } = require('pg');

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
  console.log('Supabase PostgreSQL connected successfully');
}

module.exports = pool;
module.exports.connectDB = connectDB;
