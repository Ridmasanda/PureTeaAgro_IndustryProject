const jwt = require('jsonwebtoken');
const User = require('../models/User');

function authenticate(req, res, next) {
  const authorization = req.get('Authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication is required.' });
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    return next(new Error('JWT_SECRET is not configured in the environment.'));
  }

  try {
    const payload = jwt.verify(token, jwtSecret);
    if (!payload || typeof payload !== 'object' || typeof payload.userId !== 'string' || typeof payload.role !== 'string') {
      return res.status(401).json({ success: false, message: 'Invalid authentication token.' });
    }

    req.user = { id: payload.userId, role: payload.role };
    req.auth = { userId: payload.userId, role: payload.role };
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired authentication token.' });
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

module.exports = {
  authenticate,
  requireRole,
  requireTeaInspector,
  requireApprovedInspector,
};