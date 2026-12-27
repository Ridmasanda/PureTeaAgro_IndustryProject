function isUuid(value) {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function parseProofUpload(body) {
  if (!body || typeof body !== 'object') return null;
  const proofUrl = typeof body.proofUrl === 'string' ? body.proofUrl.trim() : '';
  const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (!proofUrl && !fileName) return null;
  if (proofUrl && !/^https?:\/\//i.test(proofUrl)) return null;
  if (fileName.length > 255 || note.length > 2000) return null;
  return { proofUrl: proofUrl || null, fileName: fileName || null, note: note || null };
}

function parseProofReview(body) {
  if (!body || !['accepted', 'rejected'].includes(body.status)) return null;
  if (typeof body.reviewerNote !== 'string' || body.reviewerNote.trim().length > 2000) return null;
  if (body.status === 'rejected' && !body.reviewerNote.trim()) return null;
  return { status: body.status, reviewerNote: body.reviewerNote.trim() };
}

module.exports = { isUuid, parseProofUpload, parseProofReview };
