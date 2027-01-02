const assert = require('node:assert/strict');
const test = require('node:test');
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const FactoryTraceability = require('../src/models/FactoryTraceability');

const factory = { id: '55000000-0000-4000-8000-000000000001', name: 'Hatton Factory' };
const collectionId = '55000000-0000-4000-8000-000000000002';
const batchId = '55000000-0000-4000-8000-000000000003';
const originalPoolQuery = pool.query;

test.after(() => {
  pool.query = originalPoolQuery;
});

test('collection trace returns factory-scoped farm, PHI, spray, batch and inspection links', async () => {
  const calls = [];
  pool.query = async (text, params) => {
    calls.push({ text, params });
    if (text.includes('FROM public.factory_dispatches AS dispatch') && text.includes('upper(dispatch.dispatch_code)')) {
      return { rows: [] };
    }
    if (text.includes('FROM public.processing_batches AS batch') && text.includes('upper(batch.batch_code)')) {
      return { rows: [] };
    }
    if (text.includes('upper(collection.collection_code)')) {
      return { rows: [{ id: collectionId, collection_code: 'COL-000001' }] };
    }
    if (text.includes('SELECT DISTINCT batch.id')) {
      return { rows: [{ id: batchId }] };
    }
    if (text.includes('batch.manufactured_date::TEXT')) {
      return {
        rows: [{
          id: batchId,
          batch_code: 'BATCH-00001',
          manufactured_date: '2026-12-30',
          current_stage: 'Completed',
          status: 'Completed',
          input_weight_kg: '50',
          output_weight_kg: '42.5',
        }],
      };
    }
    if (text.includes('collection.factory_review_reason')) {
      return {
        rows: [{
          id: collectionId,
          collection_code: 'COL-000001',
          farmer_id: '55000000-0000-4000-8000-000000000004',
          farmer_name: 'Nimal Perera',
          farmer_code: 'F-100',
          tea_land_id: '55000000-0000-4000-8000-000000000005',
          land_name: 'North Estate',
          registration_number: 'LAND-10',
          land_location: 'Hatton',
          land_address: 'Estate Road',
          sector_id: '55000000-0000-4000-8000-000000000006',
          sector_name: 'Sector A',
          collection_date: '2026-12-31',
          plucked_date: '2026-12-30',
          weight_kg: '50.000',
          phi_status: 'UNVERIFIED',
          phi_safe_date: null,
          factory_review_status: 'held',
          factory_review_reason: 'PHI needs review.',
        }],
      };
    }
    if (text.includes('FROM public.agrochemical_applications AS application')) {
      return {
        rows: [{
          id: '55000000-0000-4000-8000-000000000007',
          land_name: 'North Estate',
          product_name: 'Copper hydroxide',
          quantity: '2.5',
          effective_phi_days: 7,
          phi_safe_date: '2027-01-07',
          status: 'pending',
          sectors: [{ id: '55000000-0000-4000-8000-000000000006', name: 'Sector A' }],
        }],
      };
    }
    if (text.includes('FROM public.visits AS visit')) {
      return {
        rows: [{
          id: '55000000-0000-4000-8000-000000000008',
          visit_code: 'VST-00001',
          land_name: 'North Estate',
          status: 'follow_up_required',
          record_status: 'submitted',
        }],
      };
    }
    if (text.includes('FROM public.factory_dispatches AS dispatch')) return { rows: [] };
    throw new Error(`Unexpected mocked SQL: ${text}`);
  };

  const result = await FactoryTraceability.findTraceability(factory, ' col-000001 ');
  assert.equal(result.matchedType, 'collection');
  assert.equal(result.collections[0].farmer_name, 'Nimal Perera');
  assert.equal(result.collections[0].weight_kg, 50);
  assert.equal(result.collections[0].phi_status, 'UNVERIFIED');
  assert.equal(result.batches[0].output_weight_kg, 42.5);
  assert.equal(result.sprayRecords[0].effective_phi_days, 7);
  assert.equal(result.sprayRecords[0].phi_safe_date, '2027-01-07');
  assert.equal(result.inspections[0].status, 'follow_up_required');

  const collectionLookup = calls.find(({ text }) => text.includes('upper(collection.collection_code)'));
  assert.deepEqual(collectionLookup.params, [factory.id, factory.name, 'COL-000001']);
  assert.match(collectionLookup.text, /collection\.factory_id = \$1/);
  assert.match(collectionLookup.text, /collection\.factory_id IS NULL/);
  const linkedBatchLookup = calls.find(({ text }) => text.includes('SELECT DISTINCT batch.id'));
  assert.match(linkedBatchLookup.text, /batch\.factory_id = \$2/);
  const collectionDetail = calls.find(({ text }) => text.includes('collection.factory_review_reason'));
  assert.match(collectionDetail.text, /collection\.factory_id IS NULL/);
});

test('unmatched trace codes are searched only in the officer factory', async () => {
  const calls = [];
  pool.query = async (text, params) => {
    calls.push({ text, params });
    return { rows: [] };
  };
  assert.equal(await FactoryTraceability.findTraceability(factory, 'DISP-99999'), null);
  assert.equal(calls.length, 3);
  assert.ok(calls.every(({ text }) => text.includes('factory_id = $1')));
  assert.ok(calls.every(({ params }) => params[0] === factory.id));
});

test('batch and dispatch codes resolve only inside their factory', async () => {
  for (const lookupType of ['batch', 'dispatch']) {
    pool.query = async (text) => {
      if (text.includes('upper(dispatch.dispatch_code)')) {
        return {
          rows: lookupType === 'dispatch'
            ? [{ dispatch_code: 'DISP-00001', batch_id: batchId }]
            : [],
        };
      }
      if (text.includes('upper(batch.batch_code)')) {
        return {
          rows: lookupType === 'batch'
            ? [{ id: batchId, batch_code: 'BATCH-00001' }]
            : [],
        };
      }
      if (text.includes('batch.manufactured_date::TEXT')) {
        return {
          rows: [{
            id: batchId,
            batch_code: 'BATCH-00001',
            manufactured_date: '2026-12-30',
            current_stage: 'Completed',
            status: 'Completed',
            input_weight_kg: '50',
            output_weight_kg: '42',
          }],
        };
      }
      if (text.includes('collection.factory_review_reason')) return { rows: [] };
      if (text.includes('FROM public.factory_dispatches AS dispatch')) return { rows: [] };
      throw new Error(`Unexpected mocked SQL: ${text}`);
    };
    const result = await FactoryTraceability.findTraceability(
      factory,
      lookupType === 'batch' ? 'BATCH-00001' : 'DISP-00001',
    );
    assert.equal(result.matchedType, lookupType);
    assert.equal(result.batches[0].batch_code, 'BATCH-00001');
    assert.equal(result.batches[0].output_weight_kg, 42);
  }
});
