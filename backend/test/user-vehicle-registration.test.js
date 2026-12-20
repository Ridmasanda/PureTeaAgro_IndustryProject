const assert = require('node:assert/strict');
const Module = require('node:module');
const test = require('node:test');

let queryText;
let queryValues;
const pool = {
  async query(sql, values) {
    queryText = sql;
    queryValues = values;
    return {
      rows: [{
        id: 'user-id',
        full_name: 'Collector One',
        nic: null,
        mobile: '0711234567',
        email: 'collector@example.com',
        password_hash: 'hash',
        role: 'leaf-collector',
        address: 'Tea Estate Road',
        organization: null,
        district: 'Nuwara Eliya',
        designation: null,
        inspector_id: null,
        employee_id: 'LC-001',
        factory: 'Central Factory',
        vehicle_number: 'KA-1234',
      }],
    };
  },
};

const configPath = require.resolve('../src/config/db');
const configModule = new Module(configPath, module);
configModule.filename = configPath;
configModule.loaded = true;
configModule.exports = pool;
require.cache[configPath] = configModule;

const User = require('../src/models/User');

test('collector registration stores the vehicle number in users', async () => {
  const savedUser = await User.create({
    fullName: 'Collector One',
    email: 'collector@example.com',
    passwordHash: 'hash',
    role: 'leaf-collector',
    employeeId: 'lc-001',
    vehicleNumber: 'ka-1234',
  });

  assert.match(queryText, /vehicle_number/);
  const columns = queryText.match(/\(([^)]+)\) values/)[1].split(',').map((column) => column.trim());
  assert.equal(queryValues[columns.indexOf('vehicle_number')], 'KA-1234');
  assert.equal(savedUser.vehicleNumber, 'KA-1234');
});
