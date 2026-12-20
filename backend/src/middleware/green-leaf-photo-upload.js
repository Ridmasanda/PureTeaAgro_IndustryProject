const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');

const uploadDirectory = process.env.GREEN_LEAF_UPLOAD_DIR
  ? path.resolve(process.env.GREEN_LEAF_UPLOAD_DIR)
  : path.join(__dirname, '..', '..', 'uploads', 'green-leaf');

fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, file, callback) => {
    const extension = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    }[file.mimetype];
    const filename = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${extension}`;
    callback(null, filename);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      const error = new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname);
      error.message = 'Only JPEG, PNG, and WebP photos are allowed.';
      return callback(error);
    }
    return callback(null, true);
  },
});

function removeUploadedPhoto(file) {
  if (!file?.filename) return;
  fs.unlink(path.join(uploadDirectory, file.filename), (error) => {
    if (error && error.code !== 'ENOENT') {
      console.error('Unable to remove uploaded green leaf photo:', error.message);
    }
  });
}

module.exports = {
  uploadDirectory,
  upload,
  removeUploadedPhoto,
};
