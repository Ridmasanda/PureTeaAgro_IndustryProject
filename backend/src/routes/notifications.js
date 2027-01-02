const express = require('express');
const UserNotifications = require('../services/user-notifications-service');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.use(authenticate);

router.get('/mine', async (req, res, next) => {
  try {
    const notifications = await UserNotifications.findByUser(req.auth.userId);
    return res.status(200).json({ success: true, notifications });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:notificationId/read', async (req, res, next) => {
  if (!uuidPattern.test(req.params.notificationId)) {
    return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
  }

  try {
    const notification = await UserNotifications.markRead(
      req.auth.userId,
      req.params.notificationId,
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    return res.status(200).json({ success: true, notification });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
