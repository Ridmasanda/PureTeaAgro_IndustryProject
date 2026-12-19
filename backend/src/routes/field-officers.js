const express = require('express');
const User = require('../models/User');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

const editableFields = new Set([
  'fullName',
  'nic',
  'mobile',
  'email',
  'address',
  'organization',
  'district',
  'designation',
  'employeeId',
]);

function parseProfileUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }

  const entries = Object.entries(body);
  if (entries.length === 0 || entries.some(([field]) => !editableFields.has(field))) {
    return null;
  }

  const profile = {};
  for (const [field, value] of entries) {
    if (typeof value !== 'string' || !value.trim()) {
      return null;
    }
    profile[field] = value.trim();
  }

  if (profile.email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
      return null;
    }
    profile.email = profile.email.toLowerCase();
  }
  if (profile.nic) profile.nic = profile.nic.toUpperCase();
  if (profile.employeeId) profile.employeeId = profile.employeeId.toUpperCase();

  return profile;
}

function publicProfile(user) {
  return {
    _id: user._id,
    fullName: user.fullName,
    nic: user.nic,
    mobile: user.mobile,
    email: user.email,
    address: user.address,
    organization: user.organization,
    district: user.district,
    designation: user.designation,
    employeeId: user.employeeId,
    role: user.role,
  };
}

router.use(authenticate, requireRole('field-officer'));

router.get('/me', async (req, res, next) => {
  try {
    const user = await User.findFieldOfficerById(req.auth.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Field officer profile not found.' });
    }
    return res.status(200).json({ success: true, profile: publicProfile(user) });
  } catch (error) {
    return next(error);
  }
});

router.patch('/me', async (req, res, next) => {
  const profile = parseProfileUpdate(req.body);
  if (!profile) {
    return res.status(400).json({
      success: false,
      message: 'Provide valid field officer profile details to update.',
    });
  }

  try {
    const user = await User.updateFieldOfficerProfile(req.auth.userId, profile);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Field officer profile not found.' });
    }
    return res.status(200).json({ success: true, profile: publicProfile(user) });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An account with one of these details already exists.',
      });
    }
    return next(error);
  }
});

module.exports = router;