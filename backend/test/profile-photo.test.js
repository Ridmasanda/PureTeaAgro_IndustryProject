const test = require('node:test');
const assert = require('node:assert/strict');
const { parseProfilePhoto } = require('../src/utils/profile-photo');

test('allows an omitted profile photo', () => {
  assert.equal(parseProfilePhoto(undefined), null);
});

test('parses valid JPEG photo data', () => {
  const data = Buffer.from([0xff, 0xd8, 0xff, 0x00]).toString('base64');
  const result = parseProfilePhoto({ data, mimeType: 'image/jpeg' });

  assert.equal(result.mimeType, 'image/jpeg');
  assert.deepEqual(result.data, Buffer.from([0xff, 0xd8, 0xff, 0x00]));
});

test('rejects invalid photo MIME types and data', () => {
  assert.throws(
    () => parseProfilePhoto({ data: 'aGVsbG8=', mimeType: 'text/plain' }),
    /JPEG, PNG, or WebP/,
  );
  assert.throws(
    () => parseProfilePhoto({ data: 'aGVsbG8=', mimeType: 'image/jpeg' }),
    /invalid or too large/,
  );
});

test('rejects profile photos larger than 3 MB', () => {
  const oversizedData = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff]),
    Buffer.alloc(3 * 1024 * 1024),
  ]).toString('base64');

  assert.throws(
    () => parseProfilePhoto({ data: oversizedData, mimeType: 'image/jpeg' }),
    /invalid or too large/,
  );
});
