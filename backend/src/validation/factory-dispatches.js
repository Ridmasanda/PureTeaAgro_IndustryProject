const { isDateOnly, parseWeight } = require('./factory-processing-batches');

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseDispatchFilters(query) {
  const { search, dateFrom, dateTo, grade } = query;
  if (
    (search !== undefined && (typeof search !== 'string' || search.trim().length > 100))
    || (dateFrom !== undefined && !isDateOnly(dateFrom))
    || (dateTo !== undefined && !isDateOnly(dateTo))
    || (dateFrom && dateTo && dateFrom > dateTo)
    || (grade !== undefined && (
      typeof grade !== 'string' || grade.trim().length < 1 || grade.trim().length > 50
    ))
  ) {
    return null;
  }

  return {
    search: search?.trim() || null,
    dateFrom: dateFrom ?? null,
    dateTo: dateTo ?? null,
    grade: grade?.trim() || null,
  };
}

function parseCreateDispatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const quantity = parseWeight(body.quantity);
  const grade = typeof body.grade === 'string' ? body.grade.trim() : '';
  const destination = typeof body.destination === 'string' ? body.destination.trim() : '';
  const vehicleNumber = typeof body.vehicleNumber === 'string' ? body.vehicleNumber.trim() : '';
  const remarks = body.remarks === undefined || body.remarks === null ? '' : body.remarks;

  if (
    typeof body.batchId !== 'string'
    || !uuidPattern.test(body.batchId)
    || !grade
    || grade.length > 50
    || quantity === null
    || (body.unit !== undefined && body.unit !== 'kg')
    || !destination
    || destination.length > 150
    || !vehicleNumber
    || vehicleNumber.length > 50
    || !isDateOnly(body.packedDate)
    || typeof remarks !== 'string'
    || remarks.length > 1000
  ) {
    return null;
  }

  return {
    batchId: body.batchId,
    grade,
    quantity,
    unit: 'kg',
    destination,
    vehicleNumber,
    packedDate: body.packedDate,
    remarks: remarks.trim() || null,
  };
}

module.exports = { uuidPattern, parseDispatchFilters, parseCreateDispatch };
