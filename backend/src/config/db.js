const { Pool } = require('pg');
const fs = require('node:fs');
const path = require('node:path');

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
  const database = getPool();
  await database.query('select 1');
  const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await database.query(schema);
  console.log('Supabase PostgreSQL connected successfully');
}

const database = {
  query(...args) {
    return getPool().query(...args);
  },
  connect(...args) {
    return getPool().connect(...args);
  },
  on(...args) {
    getPool().on(...args);
    return database;
  },
};

module.exports = database;
module.exports.getPool = getPool;
module.exports.connectDB = connectDB;
