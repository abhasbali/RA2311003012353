const { fetchNotifications } = require('../handler/apiClient');
const { getTopNByPriority } = require('../domain/priorityScorer');
const cache = require('../cache/notificationCache');
const { Log } = require('../../logging_middleware/logger');

const CACHE_KEY_ALL = 'notifications:all';
const CACHE_TTL_MS = 30 * 1000;

/**
 * GET /notifications
 * Returns all notifications, with in-memory cache (30s TTL).
 */
async function getAllNotifications(req, res) {
  Log('backend', 'info', 'controller',
    'GET /notifications - Fetching all notifications');

  try {
    let notifications = cache.get(CACHE_KEY_ALL);

    if (!notifications) {
      Log('backend', 'debug', 'controller',
        'Cache miss — fetching fresh notifications from evaluation API');
      notifications = await fetchNotifications();
      cache.set(CACHE_KEY_ALL, notifications, CACHE_TTL_MS);
    }

    Log('backend', 'info', 'controller',
      `Returning ${notifications.length} notifications`);

    return res.status(200).json({ notifications });
  } catch (err) {
    Log('backend', 'error', 'controller',
      `GET /notifications failed: ${err.message}`);
    return res.status(500).json({ error: 'Failed to fetch notifications', detail: err.message });
  }
}

/**
 * GET /notifications/:id
 * Returns a single notification by ID.
 */
async function getNotificationById(req, res) {
  const { id } = req.params;
  Log('backend', 'info', 'controller',
    `GET /notifications/${id} - Fetching single notification`);

  try {
    let notifications = cache.get(CACHE_KEY_ALL);
    if (!notifications) {
      notifications = await fetchNotifications();
      cache.set(CACHE_KEY_ALL, notifications, CACHE_TTL_MS);
    }

    const found = notifications.find((n) => n.ID === id);

    if (!found) {
      Log('backend', 'warn', 'controller',
        `Notification not found: ID=${id}`);
      return res.status(404).json({ error: `Notification with ID "${id}" not found` });
    }

    Log('backend', 'info', 'controller',
      `Returning notification ID=${id} Type=${found.Type}`);

    return res.status(200).json(found);
  } catch (err) {
    Log('backend', 'error', 'controller',
      `GET /notifications/${id} failed: ${err.message}`);
    return res.status(500).json({ error: 'Failed to fetch notification', detail: err.message });
  }
}

/**
 * GET /notifications/priority?n=10
 * Returns top N notifications ranked by priority score.
 * Priority = typeWeight + recencyScore
 * Weights: Placement=3, Event=2, Result=1
 */
async function getPriorityNotifications(req, res) {
  const topN = parseInt(req.query.n) || 10;

  Log('backend', 'info', 'controller',
    `GET /notifications/priority?n=${topN} - Computing priority inbox`);

  if (topN <= 0 || topN > 100) {
    Log('backend', 'warn', 'controller',
      `Invalid n=${topN} for priority inbox. Must be 1-100.`);
    return res.status(400).json({ error: 'Query param "n" must be between 1 and 100' });
  }

  try {
    let notifications = cache.get(CACHE_KEY_ALL);
    if (!notifications) {
      notifications = await fetchNotifications();
      cache.set(CACHE_KEY_ALL, notifications, CACHE_TTL_MS);
    }

    const top = getTopNByPriority(notifications, topN);

    Log('backend', 'info', 'controller',
      `Priority inbox: returning top ${top.length} notifications`);

    return res.status(200).json({ topNotifications: top, count: top.length });
  } catch (err) {
    Log('backend', 'error', 'controller',
      `GET /notifications/priority failed: ${err.message}`);
    return res.status(500).json({ error: 'Failed to compute priority inbox', detail: err.message });
  }
}

/**
 * GET /notifications/filter?type=Placement&type=Event
 * Returns notifications filtered by one or more types.
 */
async function getNotificationsByType(req, res) {
  const types = Array.isArray(req.query.type) ? req.query.type : [req.query.type];
  const validTypes = ['Placement', 'Event', 'Result'];

  Log('backend', 'info', 'controller',
    `GET /notifications/filter?type=${types.join(',')} - Filtering notifications`);

  const invalid = types.filter((t) => !validTypes.includes(t));
  if (invalid.length > 0) {
    Log('backend', 'warn', 'controller',
      `Invalid notification types in filter: ${invalid.join(', ')}`);
    return res.status(400).json({
      error: `Invalid type(s): ${invalid.join(', ')}. Allowed: ${validTypes.join(', ')}`,
    });
  }

  try {
    let notifications = cache.get(CACHE_KEY_ALL);
    if (!notifications) {
      notifications = await fetchNotifications();
      cache.set(CACHE_KEY_ALL, notifications, CACHE_TTL_MS);
    }

    const filtered = notifications.filter((n) => types.includes(n.Type));

    Log('backend', 'info', 'controller',
      `Filter result: ${filtered.length} notifications of type(s) [${types.join(', ')}]`);

    return res.status(200).json({ notifications: filtered, count: filtered.length });
  } catch (err) {
    Log('backend', 'error', 'controller',
      `GET /notifications/filter failed: ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
}

module.exports = {
  getAllNotifications,
  getNotificationById,
  getPriorityNotifications,
  getNotificationsByType,
};
