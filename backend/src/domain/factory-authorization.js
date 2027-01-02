const pool = require('../config/db');

async function findOfficerFactory(officerId) {
  const { rows } = await pool.query(
    `SELECT factory.id, factory.name
     FROM public.users AS officer
     JOIN public.factories AS factory
       ON (
         officer.factory_id IS NOT NULL
         AND factory.id = officer.factory_id
       )
       OR (
         officer.factory_id IS NULL
         AND officer.factory IS NOT NULL
         AND lower(regexp_replace(btrim(officer.factory), '\\s+', ' ', 'g'))
           = lower(regexp_replace(btrim(factory.name), '\\s+', ' ', 'g'))
       )
     WHERE officer.id = $1
       AND officer.role = 'factory-officer'`,
    [officerId],
  );

  return rows.length === 1 ? rows[0] : null;
}

module.exports = { findOfficerFactory };
