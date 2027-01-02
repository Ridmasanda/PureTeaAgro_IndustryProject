const express = require('express');
const multer = require('multer');
const GreenLeafCollection = require('../models/GreenLeafCollection');
const { authenticate, requireRole } = require('../middleware/auth');
const {
  upload,
  removeUploadedPhoto,
} = require('../middleware/green-leaf-photo-upload');
const { parseGreenLeafCollection } = require('../validation/green-leaf-collection');

const router = express.Router();

router.use(authenticate, requireRole('leaf-collector'));

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

router.get('/mine', async (req, res, next) => {
  try {
    const collections = await GreenLeafCollection.findByCollector(req.auth.userId);
    return res.status(200).json({ success: true, collections });
  } catch (error) {
    return next(error);
  }
});

router.get('/mine/stats', async (req, res, next) => {
  const dateParam = req.query.date;

  if (dateParam !== undefined && (typeof dateParam !== 'string' || !isValidDate(dateParam))) {
    return res.status(400).json({
      success: false,
      message: 'The date must use YYYY-MM-DD format.',
    });
  }

  const todayDate = typeof dateParam === 'string' ? dateParam : null;

  try {
    const stats = await GreenLeafCollection.findDashboardStats(req.auth.userId, todayDate);
    return res.status(200).json({ success: true, stats });
  } catch (error) {
    return next(error);
  }
});

function parseMultipartBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (typeof body.qualityDetails !== 'string') return body;

  try {
    return {
      ...body,
      qualityDetails: JSON.parse(body.qualityDetails),
    };
  } catch {
    return null;
  }
}

function getPhotoUrl(req, file) {
  if (!file) return null;
  const publicApiUrl = process.env.PUBLIC_API_URL;
  const baseUrl = publicApiUrl
    ? publicApiUrl.replace(/\/api\/?$/, '').replace(/\/$/, '')
    : `${req.protocol}://${req.get('host')}`;
  return `${baseUrl}/uploads/green-leaf/${encodeURIComponent(file.filename)}`;
}

router.post('/', (req, res, next) => {
  upload.single('photo')(req, res, (error) => {
    if (error) {
      const message = error instanceof multer.MulterError
        ? error.message
        : 'Unable to upload the leaf quality photo.';
      return res.status(400).json({ success: false, message });
    }
    return next();
  });
}, async (req, res, next) => {
  const parsedBody = parseMultipartBody(req.body);
  const qualityDetails = parsedBody?.qualityDetails;
  const collection = qualityDetails && typeof qualityDetails === 'object'
    ? parseGreenLeafCollection({
      ...parsedBody,
      qualityDetails: {
        ...qualityDetails,
        photoUrl: req.file ? getPhotoUrl(req, req.file) : qualityDetails.photoUrl,
      },
    })
    : null;

  if (!collection) {
    removeUploadedPhoto(req.file);
    return res.status(400).json({
      success: false,
      message: 'Provide valid collection details and quality details.',
    });
  }

  try {
    const result = await GreenLeafCollection.create(req.auth.userId, collection);
    if (result.error === 'FARMER_NOT_ASSIGNED') {
      removeUploadedPhoto(req.file);
      return res.status(404).json({
        success: false,
        message: 'This farmer is not assigned to your account.',
      });
    }
    if (result.error === 'LAND_NOT_FOUND') {
      removeUploadedPhoto(req.file);
      return res.status(404).json({
        success: false,
        message: 'Tea land not found for this assigned farmer.',
      });
    }
    if (result.error === 'FACTORY_NOT_FOUND') {
      removeUploadedPhoto(req.file);
      return res.status(409).json({
        success: false,
        message: 'Your account is not assigned to a configured factory.',
      });
    }

    return res.status(201).json({
      success: true,
      collection: result.collection,
    });
  } catch (error) {
    removeUploadedPhoto(req.file);
    return next(error);
  }
});

module.exports = router;
