const { getPool } = require('../config/db');

async function findAssignedFarmers(collectorId) {
  const { rows } = await getPool().query(
    `select farmer.id, farmer.farmer_code, farmer.full_name, farmer.district
     from public.collector_farmer_assignments assignment
     join public.users farmer on farmer.id = assignment.farmer_id
     where assignment.collector_id = $1
       and farmer.role = 'farmer'
     order by farmer.full_name asc, farmer.id asc`,
    [collectorId],
  );

  return rows.map((row) => ({
    id: row.id,
    farmerId: row.farmer_code,
    name: row.full_name,
    district: row.district,
  }));
}

async function findAssignedFarmer(collectorId, farmerId) {
  const { rows } = await getPool().query(
    `select farmer.id
     from public.collector_farmer_assignments assignment
     join public.users farmer on farmer.id = assignment.farmer_id
     where assignment.collector_id = $1
       and farmer.farmer_code = $2
       and farmer.role = 'farmer'
     limit 1`,
    [collectorId, farmerId],
  );

  return rows[0]?.id ?? null;
}

async function assignFarmer({ collectorId, farmerId, assignedBy }) {
  const { rows } = await getPool().query(
    `insert into public.collector_farmer_assignments (collector_id, farmer_id, assigned_by)
     select collector.id, farmer.id, $3
     from public.users collector
     cross join public.users farmer
     where collector.id::text = $1
       and collector.role = 'leaf-collector'
       and farmer.id::text = $2
       and farmer.role = 'farmer'
     on conflict (collector_id, farmer_id) do update
       set assigned_by = excluded.assigned_by,
           assigned_at = now()
     returning id, collector_id, farmer_id, assigned_at`,
    [collectorId, farmerId, assignedBy],
  );

  return rows[0] ?? null;
}

module.exports = { assignFarmer, findAssignedFarmer, findAssignedFarmers };
