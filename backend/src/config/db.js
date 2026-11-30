const { Pool } = require('pg');

let pool;

function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error('DATABASE_URL is not configured in the environment.');
    }

    pool = new Pool({
      connectionString,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
    });

    pool.on('error', (error) => {
      console.error('Unexpected Supabase database pool error:', error.message);
    });
  }

  return pool;
}

async function connectDB() {
  await getPool().query('select 1');
  console.log('Supabase database connected successfully');
}

module.exports = { connectDB, getPool };
