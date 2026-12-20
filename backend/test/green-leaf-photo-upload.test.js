const assert = require('node:assert/strict');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const express = require('express');

const temporaryUploadDirectory = fsSync.mkdtempSync(path.join(os.tmpdir(), 'puretea-photo-'));
process.env.GREEN_LEAF_UPLOAD_DIR = temporaryUploadDirectory;

const {
  upload,
  uploadDirectory,
} = require('../src/middleware/green-leaf-photo-upload');

test.after(async () => {
  await fs.rm(temporaryUploadDirectory, { recursive: true, force: true });
});

test('stores a multipart leaf quality photo on disk', async (context) => {
  const app = express();
  app.post('/upload', upload.single('photo'), (req, res) => {
    res.json({ filename: req.file.filename });
  });
  app.use((error, _req, res, _next) => {
    res.status(400).json({ message: error.message });
  });

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const form = new FormData();
  const jpegBytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  form.append('photo', new Blob([jpegBytes], { type: 'image/jpeg' }), 'leaf.jpg');

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/upload`, {
    method: 'POST',
    body: form,
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.filename.endsWith('.jpg'), true);
  assert.deepEqual(
    await fs.readFile(path.join(uploadDirectory, body.filename)),
    Buffer.from(jpegBytes),
  );

  const invalidForm = new FormData();
  invalidForm.append('photo', new Blob(['not a photo'], { type: 'text/plain' }), 'leaf.txt');
  const invalidResponse = await fetch(`http://127.0.0.1:${address.port}/upload`, {
    method: 'POST',
    body: invalidForm,
  });

  assert.equal(invalidResponse.status, 400);
});
