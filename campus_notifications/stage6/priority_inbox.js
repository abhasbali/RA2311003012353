const axios = require('axios');

const BASE_URL = 'http://20.207.122.201/evaluation-service';
const API_KEY = process.env.API_KEY || '';

const headers = {
  'x-api-key': API_KEY
};

// Weight map for notification types
const TYPE_WEIGHT = {
  Placement: 3,
  Event: 2,
  Result: 1
};

/**
 * Calculate priority score for a notification.
 * Score = type_weight + recency_score
 * recency_score = 1 / (hours_elapsed + 1)  [newer = higher]
 */
function calculatePriorityScore(notification) {
  const typeWeight = TYPE_WEIGHT[notification.Type] || 0;
  const now = new Date();
  const notifTime = new Date(notification.Timestamp);
  const hoursElapsed = (now - notifTime) / (1000 * 60 * 60);
  const recencyScore = 1 / (hoursElapsed + 1);
  return typeWeight + recencyScore;
}

/**
 * Fetch notifications from API, score them, and return top N.
 * @param {number} topN - Number of top notifications to return (default: 10)
 */
async function getTopNPriorityNotifications(topN = 10) {
  try {
    const response = await axios.get(`${BASE_URL}/notifications`, { headers });
    const notifications = response.data.notifications;

    if (!notifications || notifications.length === 0) {
      console.log('No notifications found.');
      return [];
    }

    // Score each notification
    const scored = notifications.map(n => ({
      ...n,
      priorityScore: calculatePriorityScore(n)
    }));

    // Sort by priority score descending
    scored.sort((a, b) => b.priorityScore - a.priorityScore);

    // Return top N
    const topNotifications = scored.slice(0, topN);

    return topNotifications;
  } catch (error) {
    console.error('Error fetching notifications:', error.message);
    throw error;
  }
}

/**
 * Display priority inbox
 */
async function displayPriorityInbox(topN = 10) {
  console.log(`\n===== PRIORITY INBOX (Top ${topN}) =====\n`);
  const top = await getTopNPriorityNotifications(topN);

  top.forEach((n, idx) => {
    console.log(`[${idx + 1}] Score: ${n.priorityScore.toFixed(4)}`);
    console.log(`    ID: ${n.ID}`);
    console.log(`    Type: ${n.Type}`);
    console.log(`    Message: ${n.Message}`);
    console.log(`    Timestamp: ${n.Timestamp}`);
    console.log('');
  });

  return top;
}

// Run if called directly
if (require.main === module) {
  const N = parseInt(process.argv[2]) || 10;
  displayPriorityInbox(N).catch(console.error);
}

module.exports = { getTopNPriorityNotifications, calculatePriorityScore, displayPriorityInbox };
