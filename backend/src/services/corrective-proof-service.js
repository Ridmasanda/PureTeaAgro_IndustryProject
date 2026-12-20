const pool = require('../config/db');

function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function toProof(row) {
  return {
    id: row.id,
    visitId: row.visit_id,
    farmerId: row.farmer_id,
    inspectorId: row.inspector_id,
    proofUrl: row.proof_url,
    fileName: row.file_name,
    note: row.note,
    status: row.status,
    reviewerNote: row.reviewer_note,
    uploadedAt: row.uploaded_at,
    reviewedAt: row.reviewed_at,
  };
}

async function submitProof(farmerId, visitId, proof) {
  const visitResult = await pool.query(
    `SELECT id, farmer_id, inspector_id, follow_up_required, status
     FROM visits
     WHERE id = $1
       AND farmer_id = $2
       AND follow_up_required = TRUE
     LIMIT 1`,
    [visitId, farmerId],
  );
  const visit = visitResult.rows[0];
  if (!visit) throw createHttpError(404, 'Follow-up visit not found.');

  const { rows } = await pool.query(
    `INSERT INTO corrective_proofs (
       visit_id, farmer_id, inspector_id, proof_url, file_name, note
     ) VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [visit.id, farmerId, visit.inspector_id, proof.proofUrl, proof.fileName, proof.note],
  );
  const alertUpdate = await pool.query(
    `UPDATE alerts
     SET title = 'Corrective proof submitted',
         message = 'The farmer submitted corrective proof for review.',
         is_read = FALSE
     WHERE inspector_id = $1
       AND related_visit_id = $2
       AND type = 'follow_up_due'
     RETURNING id`,
    [visit.inspector_id, visit.id],
  );
  if (alertUpdate.rowCount === 0) {
    await pool.query(
      `INSERT INTO alerts (
         inspector_id, type, title, message, related_visit_id
       ) VALUES ($1, 'follow_up_due', 'Corrective proof submitted',
                 'The farmer submitted corrective proof for review.', $2)`,
      [visit.inspector_id, visit.id],
    );
  }
  return toProof(rows[0]);
}

async function listProofsForVisit(inspectorId, visitId) {
  const visitResult = await pool.query(
    `SELECT id
     FROM visits
     WHERE id = $1
       AND inspector_id = $2
     LIMIT 1`,
    [visitId, inspectorId],
  );
  if (!visitResult.rows[0]) throw createHttpError(404, 'Visit not found.');

  const { rows } = await pool.query(
    `SELECT *
     FROM corrective_proofs
     WHERE visit_id = $1
     ORDER BY uploaded_at DESC, id DESC`,
    [visitId],
  );
  return rows.map(toProof);
}

async function reviewProof(inspectorId, proofId, review) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const proofResult = await client.query(
      `SELECT proof.*
       FROM corrective_proofs AS proof
       JOIN visits AS visit ON visit.id = proof.visit_id
       WHERE proof.id = $1
         AND proof.inspector_id = $2
         AND visit.inspector_id = $2
       FOR UPDATE`,
      [proofId, inspectorId],
    );
    if (!proofResult.rows[0]) throw createHttpError(404, 'Corrective proof not found.');

    const proof = proofResult.rows[0];
    const updatedResult = await client.query(
      `UPDATE corrective_proofs
       SET status = $3,
           reviewer_note = $4,
           reviewed_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [proofId, inspectorId, review.status, review.reviewerNote],
    );

    if (review.status === 'accepted') {
      await client.query(
        `UPDATE visits
         SET status = 'completed',
             follow_up_required = FALSE,
             next_visit_date = NULL,
             updated_at = NOW()
         WHERE id = $1
           AND inspector_id = $2`,
        [proof.visit_id, inspectorId],
      );
      await client.query(
        `DELETE FROM alerts
         WHERE inspector_id = $1
           AND related_visit_id = $2
           AND type IN ('follow_up_due', 'upcoming_visit')`,
        [inspectorId, proof.visit_id],
      );
    } else {
      await client.query(
        `UPDATE visits
         SET status = 'follow_up_required',
             follow_up_required = TRUE,
             updated_at = NOW()
         WHERE id = $1
           AND inspector_id = $2`,
        [proof.visit_id, inspectorId],
      );
    }
    await client.query('COMMIT');
    return toProof(updatedResult.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { submitProof, listProofsForVisit, reviewProof };
