const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const authenticate = require('../middleware/auth');
const { rateLimit } = require('express-rate-limit');
const User = require('../models/User');
const { parseProfilePhoto } = require('../utils/profile-photo');

const router = express.Router();
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  },
});

const allowedRoles = [
  'farmer',
  'tea-inspector',
  'field-officer',
  'factory-officer',
  'leaf-collector',
];

function createToken(user) {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error('JWT_SECRET is not configured in the environment.');
  }

  return jwt.sign(
    {
      userId: user._id.toString(),
      role: user.role,
    },
    jwtSecret,
    { expiresIn: '7d' },
  );
}

function publicUser(user) {
  const publicData = { ...user };
  const profilePhotoMimeType = publicData.profilePhotoMimeType
    || publicData.profile_photo_mime_type;

  delete publicData.passwordHash;
  delete publicData.password_hash;
  delete publicData.profilePhotoData;
  delete publicData.profile_photo;
  delete publicData.profilePhotoMimeType;
  delete publicData.profile_photo_mime_type;

  if (user.role === 'leaf-collector') {
    publicData.collectorId = user.employeeId;
    publicData.assignedFactory = user.factory;
  }

  if (profilePhotoMimeType) {
    publicData.profilePhotoUrl = `/auth/profile-photo/${user._id}`;
  }

  publicData._id = user._id.toString();
  return publicData;
}

router.get('/me', authenticate, (req, res) => {
  return res.status(200).json({
    success: true,
    user: publicUser(req.user),
  });
});

router.post('/register', async (req, res, next) => {
  try {
    const {
      fullName,
      email,
      password,
      role,
      nic,
      mobile,
      address,
      organization,
      district,
      designation,
      inspectorId,
      employeeId,
      factory,
      vehicleNumber,
      profilePhoto,
    } = req.body || {};

    if (
      typeof fullName !== 'string' ||
      !fullName.trim() ||
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      !password ||
      typeof role !== 'string' ||
      !role
    ) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, password, and role are required.',
      });
    }

    if (role === 'administrator') {
      return res.status(403).json({
        success: false,
        message: 'Administrator accounts must be provisioned by an authorized administrator.',
      });
    }

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user role.',
      });
    }

    let parsedProfilePhoto;
    try {
      parsedProfilePhoto = parseProfilePhoto(profilePhoto);
    } catch (photoError) {
      return res.status(400).json({
        success: false,
        message: photoError.message,
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findByEmail(normalizedEmail);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      fullName,
      email: normalizedEmail,
      passwordHash,
      role,
      nic,
      mobile,
      address,
      organization,
      district,
      designation,
      inspectorId,
      employeeId,
      factory,
      vehicleNumber,
      profilePhotoData: parsedProfilePhoto?.data,
      profilePhotoMimeType: parsedProfilePhoto?.mimeType,
    });

    const token = createToken(user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: publicUser(user),
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An account with one of these unique fields already exists.',
      });
    }

    return next(error);
  }
});

router.get('/profile-photo/:userId', async (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Authentication is required.' });
  }

  let tokenUser;
  try {
    tokenUser = jwt.verify(authorization.slice(7), process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ success: false, message: 'Authentication token is invalid.' });
  }

  if (tokenUser.userId !== req.params.userId && tokenUser.role !== 'administrator') {
    return res.status(403).json({ success: false, message: 'You cannot access this profile photo.' });
  }

  try {
    const user = await User.findById(req.params.userId);
    if (!user || !user.profilePhotoData || !user.profilePhotoMimeType) {
      return res.status(404).json({ success: false, message: 'Profile photo not found.' });
    }

    res.set('Content-Type', user.profilePhotoMimeType);
    res.set('Cache-Control', 'private, max-age=3600');
    return res.send(user.profilePhotoData);
  } catch (error) {
    return next(error);
  }
});

router.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findByEmail(email.trim().toLowerCase());

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (user.status === 'suspended' || user.status === 'rejected') {
      return res.status(403).json({
        success: false,
        message: `This account is ${user.status}.`,
      });
    }

    if (user.role === 'tea-inspector' && user.approvalStatus !== 'approved') {
      return res.status(403).json({
        success: false,
        message: user.approvalStatus === 'pending'
          ? 'Your account is pending approval.'
          : 'Your account has not been approved.',
      });
    }

    const token = createToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: publicUser(user),
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
