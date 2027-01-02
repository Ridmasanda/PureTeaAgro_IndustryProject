const assert = require('node:assert/strict');
const test = require('node:test');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';

const pool = require('../src/config/db');
const AgrochemicalApplication = require('../src/models/AgrochemicalApplication');
const ApprovedAgrochemical = require('../src/models/ApprovedAgrochemical');
const PhiService = require('../src/services/phi-service');

test('recalculates a land after saving a chemical application in its transaction', async (t) => {
  const originalConnect = pool.connect;
  const originalRecalculate = PhiService.recalculateForLand;
  t.after(() => {
    pool.connect = originalConnect;
    PhiService.recalculateForLand = originalRecalculate;
  });

  const events = [];
  const db = {
    async query(text) {
      events.push(text);
      if (text.includes('SELECT id, land_name FROM tea_lands')) {
        return { rows: [{ id: 'land-1', land_name: 'Tea Land' }] };
      }
      if (text.includes('FROM tea_land_sectors')) {
        return {
          rows: [{ id: 'sector-1', name: 'Sector 1', area_hectares: '1.5' }],
        };
      }
      if (text.includes('FROM approved_agrochemicals')) {
        return { rows: [{ id: 'chemical-1', phi_days: 7, minimum_gap_days: 5 }] };
      }
      if (text.includes('MAX(record.application_date + record.minimum_gap_days)')) {
        return { rows: [] };
      }
      if (text.includes('INSERT INTO agrochemical_applications')) {
        return {
          rows: [{
            id: 'application-1',
            tea_land_id: 'land-1',
            chemical_type: 'Pesticide',
            product_name: 'LeafGuard',
            quantity: 2,
            unit: 'L',
            application_date: '2026-12-01',
            phi_days: 7,
            minimum_gap_days: 5,
            time_of_day: 'Morning',
            reason: 'Pest or Insects',
            status: 'pending',
          }],
        };
      }
      return { rows: [] };
    },
    release() {},
  };
  pool.connect = async () => db;
  PhiService.recalculateForLand = async (transaction, farmerId, landId) => {
    assert.equal(transaction, db);
    events.push(`RECALCULATE:${farmerId}:${landId}`);
  };

  const result = await AgrochemicalApplication.create('farmer-1', {
    landId: 'land-1',
    sectorIds: ['sector-1'],
    chemicalType: 'Pesticide',
    productName: 'LeafGuard',
    quantity: 2,
    unit: 'L',
    applicationDate: '2026-12-01',
    timeOfDay: 'Morning',
    reason: 'Pest or Insects',
  });

  assert.equal(result.application.id, 'application-1');
  const recalculateIndex = events.indexOf('RECALCULATE:farmer-1:land-1');
  const commitIndex = events.indexOf('COMMIT');
  assert.ok(recalculateIndex > -1);
  assert.ok(recalculateIndex < commitIndex);
});

test('recalculates affected lands after approved chemical PHI changes', async (t) => {
  const originalConnect = pool.connect;
  const originalRecalculate = PhiService.recalculateForChemical;
  t.after(() => {
    pool.connect = originalConnect;
    PhiService.recalculateForChemical = originalRecalculate;
  });

  const events = [];
  const db = {
    async query(text) {
      events.push(text);
      if (text.includes('UPDATE approved_agrochemicals')) {
        return {
          rows: [{
            id: 'chemical-1',
            chemical_type: 'Pesticide',
            product_name: 'LeafGuard',
            active_ingredient: 'Updated',
            phi_days: 10,
            minimum_gap_days: 5,
            minimum_gap_label: null,
            is_active: true,
          }],
        };
      }
      return { rows: [] };
    },
    release() {},
  };
  pool.connect = async () => db;
  PhiService.recalculateForChemical = async (transaction, chemicalType, productName) => {
    assert.equal(transaction, db);
    events.push(`RECALCULATE:${chemicalType}:${productName}`);
  };

  const result = await ApprovedAgrochemical.update('chemical-1', {
    activeIngredient: 'Updated',
    phiDays: 10,
    minimumGapDays: 5,
    minimumGapLabel: null,
    isActive: true,
  });

  assert.equal(result.phiDays, 10);
  const recalculateIndex = events.indexOf('RECALCULATE:Pesticide:LeafGuard');
  const commitIndex = events.indexOf('COMMIT');
  assert.ok(recalculateIndex > -1);
  assert.ok(recalculateIndex < commitIndex);
});
