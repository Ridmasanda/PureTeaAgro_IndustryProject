const { uuidPattern } = require('./factory-dispatches');
const { isDateOnly } = require('./factory-processing-batches');

const reportTypes = new Set([
  'green_leaf',
  'chemical_usage',
  'production',
  'tea_dispatch',
  'phi_traceability',
  'field_diary',
]);

const reviewStatuses = new Set(['pending', 'confirmed', 'held', 'rejected']);
const phiStatuses = new Set(['VALID', 'FLAGGED', 'UNVERIFIED']);
const processingStatuses = new Set(['Processing', 'Completed']);
const dispatchStatuses = new Set(['Pending', 'Dispatched']);
const filterKeys = new Set([
  'dateFrom',
  'dateTo',
  'farmerId',
  'fieldOfficerId',
  'batchId',
  'farmer',
  'fieldOfficer',
  'batch',
  'search',
  'grade',
  'status',
  'phiStatus',
  'code',
]);

function parseReportFilters(reportType, input) {
  if (!reportTypes.has(reportType) || !input || typeof input !== 'object' || Array.isArray(input)) {
    return null;
  }
  if (Object.keys(input).some((key) => !filterKeys.has(key))) return null;

  const {
    dateFrom,
    dateTo,
    farmerId,
    fieldOfficerId,
    batchId,
    farmer,
    fieldOfficer,
    batch,
    search,
    grade,
    status,
    phiStatus,
    code,
  } = input;
  if (
    (dateFrom !== undefined && !isDateOnly(dateFrom))
    || (dateTo !== undefined && !isDateOnly(dateTo))
    || (dateFrom && dateTo && dateFrom > dateTo)
    || (farmerId !== undefined && (typeof farmerId !== 'string' || !uuidPattern.test(farmerId)))
    || (fieldOfficerId !== undefined && (
      typeof fieldOfficerId !== 'string' || !uuidPattern.test(fieldOfficerId)
    ))
    || (batchId !== undefined && (typeof batchId !== 'string' || !uuidPattern.test(batchId)))
    || (farmer !== undefined && (typeof farmer !== 'string' || farmer.trim().length > 100))
    || (fieldOfficer !== undefined && (
      typeof fieldOfficer !== 'string' || fieldOfficer.trim().length > 100
    ))
    || (batch !== undefined && (typeof batch !== 'string' || batch.trim().length > 100))
    || (search !== undefined && (typeof search !== 'string' || search.trim().length > 100))
    || (grade !== undefined && (
      typeof grade !== 'string' || grade.trim().length === 0 || grade.trim().length > 50
    ))
    || (status !== undefined && (
      typeof status !== 'string'
      || !(
        (reportType === 'green_leaf' && reviewStatuses.has(status))
        || (reportType === 'production' && processingStatuses.has(status))
        || (reportType === 'tea_dispatch' && dispatchStatuses.has(status))
      )
    ))
    || (phiStatus !== undefined && (
      reportType !== 'green_leaf' || typeof phiStatus !== 'string' || !phiStatuses.has(phiStatus)
    ))
    || (code !== undefined && (
      reportType !== 'phi_traceability'
      || typeof code !== 'string'
      || code.trim().length === 0
      || code.trim().length > 100
    ))
    || (reportType === 'phi_traceability' && (
      typeof code !== 'string' || code.trim().length === 0 || code.trim().length > 100
    ))
  ) {
    return null;
  }

  return {
    dateFrom: dateFrom ?? null,
    dateTo: dateTo ?? null,
    farmerId: farmerId ?? null,
    fieldOfficerId: fieldOfficerId ?? null,
    batchId: batchId ?? null,
    farmer: farmer?.trim() || null,
    fieldOfficer: fieldOfficer?.trim() || null,
    batch: batch?.trim() || null,
    search: search?.trim() || null,
    grade: grade?.trim() || null,
    status: status ?? null,
    phiStatus: phiStatus ?? null,
    code: code?.trim() || null,
  };
}

function parseReportRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const filters = parseReportFilters(body.reportType, body.filters ?? {});
  if (!filters) return null;
  return { reportType: body.reportType, filters };
}

module.exports = { reportTypes, parseReportFilters, parseReportRequest };
