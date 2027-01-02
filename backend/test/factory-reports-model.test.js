const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const FactoryReportSubmission = require('../src/models/FactoryReportSubmission');
const FieldDiary = require('../src/models/FieldDiary');
const FactoryChemicalOrder = require('../src/models/FactoryChemicalOrder');
const FactoryDispatch = require('../src/models/FactoryDispatch');
const GreenLeafCollection = require('../src/models/GreenLeafCollection');
const FactoryProcessingBatch = require('../src/models/FactoryProcessingBatch');
const FactoryTraceability = require('../src/models/FactoryTraceability');

const factory = { id: '64000000-0000-4000-8000-000000000001', name: 'Hatton Factory' };
const officerId = '64000000-0000-4000-8000-000000000002';
const submissionId = '64000000-0000-4000-8000-000000000003';
const findDistributions = FactoryChemicalOrder.findDistributions;

const modelMethods = [
  [FieldDiary, 'findForFactory'],
  [FactoryChemicalOrder, 'findDistributions'],
  [FactoryDispatch, 'findDispatches'],
  [GreenLeafCollection, 'findForFactory'],
  [FactoryProcessingBatch, 'findBatches'],
  [FactoryTraceability, 'findTraceability'],
];

const originals = {
  query: pool.query,
  methods: modelMethods.map(([model, name]) => [model, name, model[name]]),
};

test.after(() => {
  pool.query = originals.query;
  for (const [model, name, method] of originals.methods) model[name] = method;
});

test('all six report builders use the logged-in officer factory source queries', async () => {
  const calls = [];
  FieldDiary.findForFactory = async (scope) => { calls.push(['field_diary', scope]); return []; };
  FactoryChemicalOrder.findDistributions = async (scope) => { calls.push(['chemical_usage', scope]); return []; };
  FactoryDispatch.findDispatches = async (scope) => { calls.push(['tea_dispatch', scope]); return []; };
  GreenLeafCollection.findForFactory = async (scope) => { calls.push(['green_leaf', scope]); return []; };
  FactoryProcessingBatch.findBatches = async (scope) => { calls.push(['production', scope]); return []; };
  FactoryTraceability.findTraceability = async (scope) => { calls.push(['phi_traceability', scope]); return null; };

  const reportTypes = [
    'green_leaf',
    'chemical_usage',
    'production',
    'tea_dispatch',
    'phi_traceability',
    'field_diary',
  ];
  for (const reportType of reportTypes) {
    const report = await FactoryReportSubmission.buildReport(factory, reportType, {});
    assert.equal(report.reportType, reportType);
  }

  assert.deepEqual(calls.map(([reportType]) => reportType).sort(), [...reportTypes].sort());
  assert.ok(calls.every(([, scope]) => scope === factory));
});

test('chemical snapshots preserve separate quantities and units without combining them', async () => {
  FactoryChemicalOrder.findDistributions = async () => [
    {
      id: 'distribution-1',
      date: '2026-10-01',
      productName: 'Chemical A',
      activity: 'Application',
      fieldOfficerId: officerId,
      fieldOfficerName: 'Officer One',
      teaLandId: 'land-1',
      landName: 'North Land',
      quantity: 3,
      unit: 'kg',
      remarks: null,
      farmerId: 'farmer-1',
      farmerName: 'Nimal',
    },
    {
      id: 'distribution-2',
      date: '2026-10-02',
      productName: 'Chemical B',
      activity: 'Application',
      fieldOfficerId: officerId,
      fieldOfficerName: 'Officer One',
      teaLandId: 'land-2',
      landName: 'South Land',
      quantity: 500,
      unit: 'ml',
      remarks: null,
      farmerId: 'farmer-2',
      farmerName: 'Sunil',
    },
  ];

  const report = await FactoryReportSubmission.buildReport(factory, 'chemical_usage', {});
  const rows = report.sections[0].rows;
  assert.deepEqual(rows.map(({ quantity, unit }) => [quantity, unit]), [[3, 'kg'], [500, 'ml']]);
  assert.equal(report.sections[0].columns.some(({ key }) => key.toLowerCase().includes('total')), false);
});

test('chemical report source query scopes by its factory distribution and includes farmer filter data', async () => {
  let query;
  pool.query = async (text, values) => {
    query = { text, values };
    return {
      rows: [{
        id: 'distribution-1',
        distribution_date: '2026-10-01',
        quantity: '4',
        unit: 'kg',
        issued_to_user_id: officerId,
        field_officer_name: 'Officer One',
        farmer_id: 'farmer-1',
        farmer_name: 'Nimal Perera',
        tea_land_id: 'land-1',
        land_name: 'North Land',
      }],
    };
  };

  const distributions = await findDistributions(factory);
  assert.match(query.text, /distribution\.factory_id = \$1/);
  assert.match(query.text, /LEFT JOIN public\.users AS farmer/);
  assert.deepEqual(query.values, [factory.id]);
  assert.equal(distributions[0].farmerId, 'farmer-1');
  assert.equal(distributions[0].farmerName, 'Nimal Perera');
});

test('draft creation stores a filtered server-built snapshot and submission returns that snapshot unchanged', async () => {
  const originalFindForFactory = FieldDiary.findForFactory;
  const sourceRecords = [
    {
      id: 'diary-1',
      date: '2026-10-02',
      visitType: 'Crop Quality',
      fieldOfficerId: officerId,
      fieldOfficerName: 'Officer One',
      farmerId: 'farmer-1',
      farmerName: 'Nimal Perera',
      landName: 'North Land',
      activity: 'Plucking',
      advice: 'Inspect the new shoots.',
      followUpDate: '2026-10-16',
      remarks: 'Healthy leaves.',
    },
    {
      id: 'diary-2',
      date: '2026-10-02',
      visitType: 'Crop Quality',
      fieldOfficerId: officerId,
      fieldOfficerName: 'Officer One',
      farmerId: 'farmer-2',
      farmerName: 'Sunil Perera',
      landName: 'South Land',
      activity: 'Plucking',
      advice: 'Check drainage.',
      followUpDate: null,
      remarks: 'Waterlogged.',
    },
  ];
  FieldDiary.findForFactory = async () => sourceRecords;

  let storedRow;
  pool.query = async (text, values) => {
    assert.match(text, /INSERT INTO public\.factory_report_submissions/);
    const snapshot = JSON.parse(values[4]);
    assert.equal(snapshot.sections[0].rows.length, 1);
    assert.equal(snapshot.sections[0].rows[0].farmerName, 'Nimal Perera');
    assert.equal(snapshot.sections[0].rows[0].advice, 'Inspect the new shoots.');
    assert.notEqual(snapshot.sections[0].rows[0].advice, snapshot.sections[0].rows[0].remarks);
    storedRow = {
      id: submissionId,
      factory_id: factory.id,
      created_by: officerId,
      report_type: 'field_diary',
      status: 'Draft',
      filters: JSON.parse(values[3]),
      snapshot,
      submitted_at: null,
      created_at: '2026-10-03T05:00:00.000Z',
      updated_at: '2026-10-03T05:00:00.000Z',
    };
    return { rows: [storedRow] };
  };

  const filters = {
    dateFrom: '2026-10-01',
    dateTo: '2026-10-31',
    farmer: 'Nimal',
  };
  try {
    const draft = await FactoryReportSubmission.createDraft(factory, officerId, 'field_diary', filters);
    assert.equal(draft.status, 'Draft');
    assert.equal(draft.canSubmit, true);
    assert.deepEqual(draft.filters, filters);

    sourceRecords[0].farmerName = 'Changed after submission';
    pool.query = async (text, values) => {
      assert.match(text, /WHERE submission\.factory_id = \$1/);
      assert.deepEqual(values, [factory.id, submissionId, officerId]);
      return { rows: [storedRow] };
    };
    const reloaded = await FactoryReportSubmission.findSubmission(factory, officerId, submissionId);
    assert.equal(reloaded.snapshot.sections[0].rows[0].farmerName, 'Nimal Perera');
  } finally {
    FieldDiary.findForFactory = originalFindForFactory;
  }
});

test('submission updates only the creating officer’s Draft in the same factory', async () => {
  let updateSql;
  let updateParams;
  pool.query = async (text, values) => {
    updateSql = text;
    updateParams = values;
    return {
      rows: [{
        id: submissionId,
        factory_id: factory.id,
        created_by: officerId,
        report_type: 'field_diary',
        status: 'Submitted',
        filters: {},
        snapshot: { reportType: 'field_diary', sections: [] },
        submitted_at: '2026-10-03T05:00:00.000Z',
        created_at: '2026-10-03T04:00:00.000Z',
        updated_at: '2026-10-03T05:00:00.000Z',
      }],
    };
  };

  const result = await FactoryReportSubmission.submitDraft(factory, officerId, submissionId);
  assert.equal(result.submission.status, 'Submitted');
  assert.equal(result.submission.canSubmit, false);
  assert.match(updateSql, /factory_id = \$2/);
  assert.match(updateSql, /created_by = \$3/);
  assert.match(updateSql, /status = 'Draft'/);
  assert.deepEqual(updateParams, [submissionId, factory.id, officerId]);
});

test('submission listing is factory-scoped and hides other officers’ Drafts', async () => {
  let query;
  pool.query = async (text, values) => {
    query = { text, values };
    return { rows: [] };
  };

  await FactoryReportSubmission.findSubmissions(factory, officerId);
  assert.match(query.text, /submission\.factory_id = \$1/);
  assert.match(query.text, /submission\.status <> 'Draft' OR submission\.created_by = \$2/);
  assert.deepEqual(query.values, [factory.id, officerId]);
});
