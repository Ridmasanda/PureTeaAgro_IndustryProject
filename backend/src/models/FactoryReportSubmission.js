const pool = require('../config/db');
const FieldDiary = require('./FieldDiary');
const FactoryChemicalOrder = require('./FactoryChemicalOrder');
const FactoryDispatch = require('./FactoryDispatch');
const GreenLeafCollection = require('./GreenLeafCollection');
const FactoryProcessingBatch = require('./FactoryProcessingBatch');
const FactoryTraceability = require('./FactoryTraceability');

const reportTitles = {
  green_leaf: 'Green Leaf Collection Report',
  chemical_usage: 'Chemical Usage Report',
  production: 'Production Report',
  tea_dispatch: 'Tea Dispatch Report',
  phi_traceability: 'PHI & Traceability Report',
  field_diary: 'Field Diary Report',
};

function section(title, columns, rows) {
  return { title, columns, rows };
}

function inDateRange(date, filters) {
  if (!date) return !filters.dateFrom && !filters.dateTo;
  const normalized = String(date).slice(0, 10);
  return (!filters.dateFrom || normalized >= filters.dateFrom)
    && (!filters.dateTo || normalized <= filters.dateTo);
}

function includesText(value, filter) {
  if (!filter) return true;
  return String(value ?? '').toLowerCase().includes(filter.toLowerCase());
}

function matchesFilters(row, filters) {
  if (!inDateRange(
    row.date ?? row.collectionDate ?? row.distributionDate ?? row.manufacturedDate
      ?? row.packedDate ?? row.applicationDate ?? row.visitDate,
    filters,
  )) return false;

  if (filters.farmerId) {
    const farmerIds = [row.farmerId, ...(row.farmerIds ?? [])].filter(Boolean);
    if (!farmerIds.includes(filters.farmerId)) return false;
  }
  if (filters.farmer && !includesText(
    `${row.farmerName ?? ''} ${row.farmerNames ?? ''} ${row.sourceSummary ?? ''}`,
    filters.farmer,
  )) return false;
  if (filters.fieldOfficerId && ![
    row.fieldOfficerId,
    row.responsibleOfficerId,
    row.inspectorId,
  ].includes(filters.fieldOfficerId)) return false;
  if (filters.fieldOfficer && !includesText(
    `${row.fieldOfficerName ?? ''} ${row.responsibleOfficerName ?? ''} ${row.inspectorName ?? ''}`,
    filters.fieldOfficer,
  )) return false;
  if (filters.batchId && ![row.batchId, row.processingBatchId].includes(filters.batchId)) return false;
  if (filters.batch && !includesText(`${row.batchCode ?? ''} ${row.dispatchCode ?? ''}`, filters.batch)) {
    return false;
  }
  if (filters.grade && !includesText(row.grade, filters.grade)) return false;
  if (filters.status && (row.reportStatus ?? row.status) !== filters.status) return false;
  if (filters.phiStatus && row.phiStatus !== filters.phiStatus) return false;
  if (filters.search && !JSON.stringify(row).toLowerCase().includes(filters.search.toLowerCase())) {
    return false;
  }
  return true;
}

function filterSections(sections, filters) {
  return sections.map((item) => ({
    ...item,
    rows: item.rows.filter((row) => matchesFilters(row, filters)),
  }));
}

async function buildReport(factory, reportType, filters) {
  let sections;
  switch (reportType) {
    case 'green_leaf': {
      const records = await GreenLeafCollection.findForFactory(factory, {
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        farmerId: filters.farmerId,
        status: filters.status,
        phiStatus: filters.phiStatus,
        search: filters.search,
      });
      sections = [section('Collections', [
        { key: 'collectionCode', label: 'Collection ID' },
        { key: 'date', label: 'Collection date' },
        { key: 'farmerName', label: 'Farmer' },
        { key: 'landName', label: 'Tea land' },
        { key: 'weightKg', label: 'Weight (kg)' },
        { key: 'leafQuality', label: 'Leaf quality' },
        { key: 'moisture', label: 'Moisture (%)' },
        { key: 'reportStatus', label: 'Factory status' },
        { key: 'phiStatus', label: 'PHI status' },
        { key: 'phiSafeDate', label: 'PHI safe date' },
      ], records.map((record) => ({
        id: record.id,
        collectionCode: record.collectionCode,
        date: record.collectionDate,
        farmerId: record.farmerId,
        farmerName: record.farmerName,
        landName: record.landName,
        weightKg: record.weightKg,
        leafQuality: record.qualityDetails.leafQuality,
        moisture: record.qualityDetails.moisture,
        reportStatus: record.factoryReviewStatus,
        phiStatus: record.phiStatus,
        phiSafeDate: record.phiSafeDate,
      })))];
      break;
    }
    case 'chemical_usage': {
      const records = await FactoryChemicalOrder.findDistributions(factory);
      sections = [section('Distributions', [
        { key: 'date', label: 'Date' },
        { key: 'productName', label: 'Chemical' },
        { key: 'activity', label: 'Activity' },
        { key: 'fieldOfficerName', label: 'Field Officer' },
        { key: 'landName', label: 'Tea land' },
        { key: 'quantity', label: 'Quantity' },
        { key: 'unit', label: 'Unit' },
        { key: 'remarks', label: 'Remarks' },
      ], records.map((record) => ({
        id: record.id,
        date: record.date,
        productName: record.productName,
        activity: record.activity,
        fieldOfficerId: record.fieldOfficerId,
        fieldOfficerName: record.fieldOfficerName,
        teaLandId: record.teaLandId,
        landName: record.landName,
        quantity: record.quantity,
        unit: record.unit,
        remarks: record.remarks,
      })))];
      break;
    }
    case 'production': {
      const records = await FactoryProcessingBatch.findBatches(factory);
      sections = [section('Processing batches', [
        { key: 'batchCode', label: 'Batch' },
        { key: 'manufacturedDate', label: 'Manufactured date' },
        { key: 'responsibleOfficerName', label: 'Responsible Officer' },
        { key: 'currentStage', label: 'Current stage' },
        { key: 'status', label: 'Status' },
        { key: 'inputWeightKg', label: 'Input (kg)' },
        { key: 'outputWeightKg', label: 'Output (kg)' },
        { key: 'sourceSummary', label: 'Source collections' },
        { key: 'phiIssue', label: 'PHI issue' },
      ], records.map((record) => ({
        id: record.id,
        batchId: record.id,
        batchCode: record.batchCode,
        manufacturedDate: record.manufacturedDate,
        responsibleOfficerId: record.responsibleOfficerId,
        responsibleOfficerName: record.responsibleOfficerName,
        currentStage: record.currentStage,
        status: record.status,
        inputWeightKg: record.inputWeightKg,
        outputWeightKg: record.outputWeightKg,
        farmerIds: record.sourceCollections.map((source) => source.farmerId),
        farmerNames: [...new Set(record.sourceCollections.map((source) => source.farmerName))].join(', '),
        sourceSummary: record.sourceCollections.map((source) =>
          `${source.collectionCode ?? source.collectionId} · ${source.farmerName} · ${source.quantityKg} kg`,
        ).join('; '),
        phiIssue: record.phiIssue,
      })))];
      break;
    }
    case 'tea_dispatch': {
      const records = await FactoryDispatch.findDispatches(factory, {
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        grade: filters.grade,
        search: filters.search,
      });
      sections = [section('Dispatches', [
        { key: 'dispatchCode', label: 'Dispatch' },
        { key: 'packedDate', label: 'Packed date' },
        { key: 'batchCode', label: 'Batch' },
        { key: 'grade', label: 'Grade' },
        { key: 'quantity', label: 'Quantity' },
        { key: 'unit', label: 'Unit' },
        { key: 'destination', label: 'Destination' },
        { key: 'vehicleNumber', label: 'Vehicle' },
        { key: 'status', label: 'Status' },
        { key: 'dispatchBlocked', label: 'PHI issue' },
      ], records.map((record) => ({
        id: record.id,
        batchId: record.batchId,
        dispatchCode: record.dispatchCode,
        date: record.packedDate,
        packedDate: record.packedDate,
        batchCode: record.batchCode,
        grade: record.grade,
        quantity: record.quantity,
        unit: record.unit,
        destination: record.destination,
        vehicleNumber: record.vehicleNumber,
        status: record.status,
        dispatchBlocked: record.dispatchBlocked,
      })))];
      break;
    }
    case 'phi_traceability': {
      const trace = await FactoryTraceability.findTraceability(factory, filters.code);
      if (!trace) {
        sections = [section('Traceability', [
          { key: 'recordType', label: 'Record type' },
          { key: 'code', label: 'Code' },
        ], [])];
        break;
      }
      const collectionByLandAndFarmer = new Map(
        trace.collections.map((item) => [`${item.tea_land_id}:${item.farmer_id}`, item]),
      );
      sections = [
        section('Collections', [
          { key: 'collectionCode', label: 'Collection' },
          { key: 'date', label: 'Collection date' },
          { key: 'farmerName', label: 'Farmer' },
          { key: 'landName', label: 'Tea land' },
          { key: 'sectorName', label: 'Sector' },
          { key: 'pluckedDate', label: 'Plucked date' },
          { key: 'weightKg', label: 'Weight (kg)' },
          { key: 'phiStatus', label: 'PHI status' },
          { key: 'phiSafeDate', label: 'PHI safe date' },
        ], trace.collections.map((item) => ({
          id: item.id,
          recordType: 'Collection',
          date: item.collection_date,
          collectionCode: item.collection_code,
          farmerId: item.farmer_id,
          farmerName: item.farmer_name,
          landName: item.land_name,
          sectorName: item.sector_name,
          pluckedDate: item.plucked_date,
          weightKg: item.weight_kg,
          phiStatus: item.phi_status ?? 'UNVERIFIED',
          phiSafeDate: item.phi_safe_date,
        }))),
        section('Spray records', [
          { key: 'productName', label: 'Chemical' },
          { key: 'date', label: 'Application date' },
          { key: 'farmerName', label: 'Farmer' },
          { key: 'landName', label: 'Tea land' },
          { key: 'sectors', label: 'Sectors' },
          { key: 'quantity', label: 'Quantity' },
          { key: 'unit', label: 'Unit' },
          { key: 'effectivePhiDays', label: 'PHI days' },
          { key: 'phiSafeDate', label: 'PHI safe date' },
          { key: 'status', label: 'Status' },
        ], trace.sprayRecords.map((item) => {
          const collection = collectionByLandAndFarmer.get(`${item.tea_land_id}:${item.farmer_id}`);
          return {
            id: item.id,
            recordType: 'Spray',
            date: item.application_date,
            productName: item.product_name,
            farmerId: item.farmer_id,
            farmerName: collection?.farmer_name ?? null,
            landName: item.land_name,
            sectors: item.sectors.map((sector) => sector.name).join(', '),
            quantity: item.quantity,
            unit: item.unit,
            effectivePhiDays: item.effective_phi_days,
            phiSafeDate: item.phi_safe_date,
            status: item.status,
          };
        })),
        section('Processing batches', [
          { key: 'batchCode', label: 'Batch' },
          { key: 'manufacturedDate', label: 'Manufactured date' },
          { key: 'currentStage', label: 'Current stage' },
          { key: 'status', label: 'Status' },
          { key: 'inputWeightKg', label: 'Input (kg)' },
          { key: 'outputWeightKg', label: 'Output (kg)' },
        ], trace.batches.map((item) => ({
          id: item.id,
          recordType: 'Batch',
          batchId: item.id,
          batchCode: item.batch_code,
          date: item.manufactured_date,
          manufacturedDate: item.manufactured_date,
          currentStage: item.current_stage,
          status: item.status,
          inputWeightKg: item.input_weight_kg,
          outputWeightKg: item.output_weight_kg,
        }))),
        section('Dispatches', [
          { key: 'dispatchCode', label: 'Dispatch' },
          { key: 'date', label: 'Packed date' },
          { key: 'batchCode', label: 'Batch' },
          { key: 'grade', label: 'Grade' },
          { key: 'quantity', label: 'Quantity' },
          { key: 'unit', label: 'Unit' },
          { key: 'destination', label: 'Destination' },
          { key: 'status', label: 'Status' },
        ], trace.dispatches.map((item) => ({
          id: item.id,
          recordType: 'Dispatch',
          batchId: item.batch_id,
          dispatchCode: item.dispatch_code,
          date: item.packed_date,
          batchCode: item.batch_code,
          grade: item.grade,
          quantity: item.quantity,
          unit: item.unit,
          destination: item.destination,
          status: item.status,
        }))),
        section('Inspection findings', [
          { key: 'visitCode', label: 'Visit' },
          { key: 'date', label: 'Visit date' },
          { key: 'inspectorName', label: 'Inspector' },
          { key: 'farmerName', label: 'Farmer' },
          { key: 'landName', label: 'Tea land' },
          { key: 'adviceCategory', label: 'Finding' },
          { key: 'adviceText', label: 'Advice' },
          { key: 'followUpRequired', label: 'Follow-up required' },
          { key: 'nextVisitDate', label: 'Next visit' },
          { key: 'status', label: 'Status' },
        ], trace.inspections.map((item) => ({
          id: item.id,
          recordType: 'Inspection',
          date: item.visit_date,
          inspectorId: item.inspector_id,
          inspectorName: item.inspector_name,
          farmerId: item.farmer_id,
          farmerName: item.farmer_name,
          landName: item.land_name,
          visitCode: item.visit_code,
          adviceCategory: item.advice_category,
          adviceText: item.advice_text,
          followUpRequired: item.follow_up_required,
          nextVisitDate: item.next_visit_date,
          status: item.status,
        }))),
      ];
      break;
    }
    case 'field_diary': {
      const records = await FieldDiary.findForFactory(factory, {
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        officerId: filters.fieldOfficerId,
        farmerId: filters.farmerId,
        search: filters.search,
      });
      sections = [section('Completed Field Officer diaries', [
        { key: 'date', label: 'Date' },
        { key: 'visitType', label: 'Visit type' },
        { key: 'fieldOfficerName', label: 'Field Officer' },
        { key: 'farmerName', label: 'Farmer' },
        { key: 'landName', label: 'Tea land' },
        { key: 'activity', label: 'Activity' },
        { key: 'advice', label: 'Advice' },
        { key: 'followUpDate', label: 'Follow-up date' },
        { key: 'remarks', label: 'Remarks' },
      ], records.map((record) => ({
        id: record.id,
        date: record.date,
        visitType: record.visitType,
        fieldOfficerId: record.fieldOfficerId,
        fieldOfficerName: record.fieldOfficerName,
        farmerId: record.farmerId,
        farmerName: record.farmerName,
        landName: record.landName,
        activity: record.activity,
        advice: record.advice,
        followUpDate: record.followUpDate,
        remarks: record.remarks,
      })))];
      break;
    }
    default:
      throw new Error(`Unsupported factory report type: ${reportType}`);
  }

  return {
    reportType,
    title: reportTitles[reportType],
    filters,
    sections: filterSections(sections, filters),
  };
}

function mapSubmission(row, userId = null) {
  return {
    id: row.id,
    factoryId: row.factory_id,
    createdBy: row.created_by,
    createdByName: row.created_by_name ?? null,
    reportType: row.report_type,
    status: row.status,
    filters: row.filters,
    snapshot: row.snapshot,
    submittedAt: row.submitted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    canSubmit: row.status === 'Draft' && row.created_by === userId,
  };
}

async function createDraft(factory, userId, reportType, filters) {
  const snapshot = {
    ...(await buildReport(factory, reportType, filters)),
    generatedAt: new Date().toISOString(),
  };
  const { rows } = await pool.query(
    `INSERT INTO public.factory_report_submissions (
       factory_id, created_by, report_type, status, filters, snapshot
     ) VALUES ($1, $2, $3, 'Draft', $4::JSONB, $5::JSONB)
     RETURNING *`,
    [factory.id, userId, reportType, JSON.stringify(filters), JSON.stringify(snapshot)],
  );
  return mapSubmission(rows[0], userId);
}

async function findSubmissions(factory, userId) {
  const { rows } = await pool.query(
    `SELECT submission.*, creator.full_name AS created_by_name
     FROM public.factory_report_submissions AS submission
     JOIN public.users AS creator ON creator.id = submission.created_by
     WHERE submission.factory_id = $1
       AND (submission.status <> 'Draft' OR submission.created_by = $2)
     ORDER BY submission.created_at DESC, submission.id DESC`,
    [factory.id, userId],
  );
  return rows.map((row) => mapSubmission(row, userId));
}

async function findSubmission(factory, userId, submissionId) {
  const { rows } = await pool.query(
    `SELECT submission.*, creator.full_name AS created_by_name
     FROM public.factory_report_submissions AS submission
     JOIN public.users AS creator ON creator.id = submission.created_by
     WHERE submission.factory_id = $1
       AND submission.id = $2
       AND (submission.status <> 'Draft' OR submission.created_by = $3)
     LIMIT 1`,
    [factory.id, submissionId, userId],
  );
  return rows[0] ? mapSubmission(rows[0], userId) : null;
}

async function submitDraft(factory, userId, submissionId) {
  const { rows } = await pool.query(
    `UPDATE public.factory_report_submissions
     SET status = 'Submitted',
         submitted_at = NOW(),
         updated_at = NOW()
     WHERE id = $1
       AND factory_id = $2
       AND created_by = $3
       AND status = 'Draft'
     RETURNING *`,
    [submissionId, factory.id, userId],
  );
  if (rows[0]) return { submission: mapSubmission(rows[0], userId) };

  const current = await findSubmission(factory, userId, submissionId);
  return current
    ? { error: 'NOT_DRAFT' }
    : { error: 'SUBMISSION_NOT_FOUND' };
}

module.exports = {
  buildReport,
  createDraft,
  findSubmissions,
  findSubmission,
  submitDraft,
};
