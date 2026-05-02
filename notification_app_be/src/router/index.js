const express = require('express');
const {
  getAllNotifications,
  getNotificationById,
  getPriorityNotifications,
  getNotificationsByType,
} = require('../controllers/notificationController');
const { Log } = require('../../logging_middleware/logger');

const router = express.Router();

Log('backend', 'debug', 'router', 'Notification app router initialised');

/**
 * GET /notifications/priority?n=10
 * Must be defined BEFORE /:id to avoid "priority" being matched as an ID.
 */
router.get('/notifications/priority', getPriorityNotifications);

/**
 * GET /notifications/filter?type=Placement
 * Filter notifications by type.
 */
router.get('/notifications/filter', getNotificationsByType);

/**
 * GET /notifications
 * Returns all notifications.
 */
router.get('/notifications', getAllNotifications);

/**
 * GET /notifications/:id
 * Returns a specific notification by ID.
 */
router.get('/notifications/:id', getNotificationById);

/**
 * GET /health
 * Health check.
 */
router.get('/health', (req, res) => {
  Log('backend', 'debug', 'router', 'Health check requested on notification service');
  return res.status(200).json({ status: 'ok', service: 'notification-app-be' });
});

module.exports = router;
