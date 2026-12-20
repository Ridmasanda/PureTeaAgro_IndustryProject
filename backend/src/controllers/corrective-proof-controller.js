const CorrectiveProofService = require('../services/corrective-proof-service');
const {
  isUuid,
  parseProofUpload,
  parseProofReview,
} = require('../validation/corrective-proof');

function invalid(res, message) {
  return res.status(400).json({ success: false, message });
}

async function submitProof(req, res, next) {
  if (!isUuid(req.params.visitId)) return invalid(res, 'Invalid visit ID.');
  const proof = parseProofUpload(req.body);
  if (!proof) return invalid(res, 'Provide a proof URL or file name and a valid note.');
  try {
    const saved = await CorrectiveProofService.submitProof(req.user.id, req.params.visitId, proof);
    return res.status(201).json({ success: true, proof: saved });
  } catch (error) {
    return next(error);
  }
}

async function listProofs(req, res, next) {
  if (!isUuid(req.params.visitId)) return invalid(res, 'Invalid visit ID.');
  try {
    const proofs = await CorrectiveProofService.listProofsForVisit(req.user.id, req.params.visitId);
    return res.status(200).json({ success: true, proofs });
  } catch (error) {
    return next(error);
  }
}

async function reviewProof(req, res, next) {
  if (!isUuid(req.params.proofId)) return invalid(res, 'Invalid proof ID.');
  const review = parseProofReview(req.body);
  if (!review) return invalid(res, 'Provide a valid status and reviewer note.');
  try {
    const proof = await CorrectiveProofService.reviewProof(req.user.id, req.params.proofId, review);
    return res.status(200).json({ success: true, proof });
  } catch (error) {
    return next(error);
  }
}

module.exports = { submitProof, listProofs, reviewProof };
