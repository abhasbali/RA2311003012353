const { Log } = require('../../logging_middleware/logger');

/**
 * Type weight map for priority scoring.
 * Placement is highest priority, followed by Event, then Result.
 */
const TYPE_WEIGHT = {
  Placement: 3,
  Event: 2,
  Result: 1,
};

/**
 * Calculate the priority score of a notification.
 *
 * Formula: score = typeWeight + recencyScore
 * recencyScore = 1 / (hoursElapsed + 1)
 *
 * This ensures:
 * - Placement > Event > Result for same-age notifications
 * - Newer notifications rank higher within the same type
 *
 * @param {Object} notification
 * @returns {number} priority score
 */
function calculatePriorityScore(notification) {
  const typeWeight = TYPE_WEIGHT[notification.Type] ?? 0;
  const now = new Date();
  const notifTime = new Date(notification.Timestamp);

  if (isNaN(notifTime.getTime())) {
    Log('backend', 'warn', 'domain',
      `Invalid Timestamp for notification ID=${notification.ID}. Defaulting recency to 0.`);
    return typeWeight;
  }

  const hoursElapsed = (now - notifTime) / (1000 * 60 * 60);
  const recencyScore = 1 / (hoursElapsed + 1);

  return typeWeight + recencyScore;
}

/**
 * Returns the top N notifications sorted by priority score (descending).
 *
 * @param {Array} notifications - Raw notification array
 * @param {number} topN - Number of notifications to return
 * @returns {Array} Scored and sorted notifications
 */
function getTopNByPriority(notifications, topN = 10) {
  Log('backend', 'info', 'domain',
    `Scoring ${notifications.length} notifications to find top ${topN}`);

  if (!notifications || notifications.length === 0) {
    Log('backend', 'warn', 'domain', 'Empty notifications array passed to priority scorer');
    return [];
  }

  const scored = notifications.map((n) => ({
    ...n,
    priorityScore: parseFloat(calculatePriorityScore(n).toFixed(6)),
  }));

  scored.sort((a, b) => b.priorityScore - a.priorityScore);

  const top = scored.slice(0, topN);

  Log('backend', 'info', 'domain',
    `Top ${top.length} notifications selected. Highest score: ${top[0]?.priorityScore}`);

  return top;
}

module.exports = { calculatePriorityScore, getTopNByPriority, TYPE_WEIGHT };
