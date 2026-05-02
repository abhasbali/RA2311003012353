const { Log } = require('../../logging_middleware/logger');

/**
 * Simple in-memory cache for notifications.
 *
 * In production this would be replaced with Redis for distributed caching.
 * TTL defaults to 30 seconds — balances freshness vs. DB/API load.
 */

const DEFAULT_TTL_MS = 30 * 1000; // 30 seconds

const store = new Map();

/**
 * Get a cached value by key. Returns null if missing or expired.
 * @param {string} key
 * @returns {any|null}
 */
function get(key) {
  const entry = store.get(key);
  if (!entry) {
    Log('backend', 'debug', 'cache', `Cache MISS for key="${key}"`);
    return null;
  }

  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    Log('backend', 'debug', 'cache', `Cache EXPIRED for key="${key}"`);
    return null;
  }

  Log('backend', 'debug', 'cache', `Cache HIT for key="${key}"`);
  return entry.value;
}

/**
 * Set a value in the cache with an optional TTL.
 * @param {string} key
 * @param {any} value
 * @param {number} ttlMs - Time-to-live in milliseconds
 */
function set(key, value, ttlMs = DEFAULT_TTL_MS) {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  Log('backend', 'debug', 'cache',
    `Cache SET for key="${key}" | TTL=${ttlMs}ms | Entries=${store.size}`);
}

/**
 * Invalidate a specific cache key.
 * @param {string} key
 */
function invalidate(key) {
  store.delete(key);
  Log('backend', 'info', 'cache', `Cache INVALIDATED for key="${key}"`);
}

/**
 * Clear all cache entries.
 */
function flush() {
  store.clear();
  Log('backend', 'info', 'cache', 'Cache FLUSHED — all entries cleared');
}

module.exports = { get, set, invalidate, flush };
