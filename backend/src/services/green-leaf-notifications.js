async function notifyUsers(db, userIds, title, message) {
  if (userIds.length === 0) return 0;

  const { rows } = await db.query(
    `INSERT INTO public.alerts (inspector_id, type, title, message)
     SELECT recipients.user_id, 'system', $2, $3
     FROM (
       SELECT DISTINCT user_id
       FROM UNNEST($1::UUID[]) AS recipient(user_id)
       WHERE user_id IS NOT NULL
     ) AS recipients
     WHERE NOT EXISTS (
       SELECT 1
       FROM public.alerts AS existing
       WHERE existing.inspector_id = recipients.user_id
         AND existing.type = 'system'
         AND existing.title = $2
         AND existing.message = $3
     )
     RETURNING id`,
    [userIds, title, message],
  );
  return rows.length;
}

async function notifyAssignedInspectors(db, farmerId, title, message) {
  const { rows } = await db.query(
    `INSERT INTO public.alerts (inspector_id, type, title, message)
     SELECT DISTINCT assignment.inspector_id, 'system', $2, $3
     FROM public.inspector_farmer_assignments AS assignment
     JOIN public.users AS inspector ON inspector.id = assignment.inspector_id
     WHERE assignment.farmer_id = $1
       AND assignment.is_active = TRUE
       AND inspector.role = 'tea-inspector'
       AND inspector.approval_status = 'approved'
       AND NOT EXISTS (
         SELECT 1
         FROM public.alerts AS existing
         WHERE existing.inspector_id = assignment.inspector_id
           AND existing.type = 'system'
           AND existing.title = $2
           AND existing.message = $3
       )
     RETURNING id`,
    [farmerId, title, message],
  );
  return rows.length;
}

module.exports = { notifyUsers, notifyAssignedInspectors };
