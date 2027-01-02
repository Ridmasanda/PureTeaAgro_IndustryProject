const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function authenticate(req, res, next) {
  const authorization = req.get('authorization');
  const [scheme, token] = authorization ? authorization.split(' ') : [];

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication is required.',
    });
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return next(new Error('JWT_SECRET is not configured in the environment.'));
  }

  try {
    const payload = jwt.verify(token, jwtSecret);
    if (
      typeof payload !== 'object' ||
      typeof payload.userId !== 'string' ||
      typeof payload.role !== 'string'
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
      });
    }

    const user = await User.findById(payload.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The account for this token no longer exists.',
      });
    }

    if (user.status === 'suspended' || user.status === 'rejected') {
      return res.status(403).json({
        success: false,
        message: `This account is ${user.status}.`,
      });
    }

    if (user.role !== payload.role) {
      return res.status(403).json({
        success: false,
        message: 'Your account permissions have changed. Please sign in again.',
      });
    }

    req.user = { ...user, id: user._id.toString() };
    req.auth = { userId: payload.userId, role: user.role };
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired authentication token.',
      });
    }

    return next(error);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return res.status(403).json({ success: false, message: 'You do not have permission to perform this action.' });
    }
    return next();
  };
}

const requireTeaInspector = requireRole('tea-inspector');

async function requireApprovedInspector(req, res, next) {
  if (!req.user || typeof req.user.id !== 'string') {
    return res.status(401).json({ success: false, message: 'Authentication is required.' });
  }

  try {
    const approvalStatus = await User.findApprovalStatusById(req.user.id);
    if (approvalStatus !== 'approved') {
      return res.status(403).json({
        success: false,
        message: approvalStatus === 'pending'
          ? 'Your account is pending approval.'
          : 'Your account has not been approved.',
      });
    }

    return next();
  } catch (error) {
    return next(error);
  }
}

async function requireApprovedFactoryOfficer(req, res, next) {
  if (!req.user || typeof req.user.id !== 'string') {
    return res.status(401).json({ success: false, message: 'Authentication is required.' });
  }

  if (
    req.user.role !== 'factory-officer' ||
    req.user.status !== 'approved' ||
    req.user.approvalStatus !== 'approved'
  ) {
    return res.status(403).json({
      success: false,
      message: 'Only approved Factory Officers can access this resource.',
    });
  }

  return next();
}

module.exports = authenticate;
module.exports.authenticate = authenticate;
module.exports.requireRole = requireRole;
module.exports.requireTeaInspector = requireTeaInspector;
module.exports.requireApprovedInspector = requireApprovedInspector;
module.exports.requireFactoryOfficer = requireRole('factory-officer');
module.exports.requireApprovedFactoryOfficer = requireApprovedFactoryOfficer;
