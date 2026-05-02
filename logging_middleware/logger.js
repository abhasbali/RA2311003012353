const axios = require('axios');

const LOG_API_URL = 'http://20.207.122.201/evaluation-service/logs';

/**
 * Central logging function that sends logs to the AffordMed evaluation server.
 *
 * @param {string} stack   - "backend" | "frontend"
 * @param {string} level   - "debug" | "info" | "warn" | "error" | "fatal"
 * @param {string} pkg     - "cache" | "controller" | "cron_job" | "db" | "domain" | "handler" | "middleware" | "router"
 * @param {string} message - Descriptive log message
 */
async function Log(stack, level, pkg, message) {
  const VALID_STACKS = ['backend', 'frontend'];
  const VALID_LEVELS = ['debug', 'info', 'warn', 'error', 'fatal'];
  const VALID_PACKAGES = [
    'cache', 'controller', 'cron_job', 'db', 'domain',
    'handler', 'middleware', 'router'
  ];

  if (!VALID_STACKS.includes(stack)) {
    console.error(`[Logger] Invalid stack: "${stack}"`);
    return;
  }
  if (!VALID_LEVELS.includes(level)) {
    console.error(`[Logger] Invalid level: "${level}"`);
    return;
  }
  if (!VALID_PACKAGES.includes(pkg)) {
    console.error(`[Logger] Invalid package: "${pkg}"`);
    return;
  }

  const payload = { stack, level, package: pkg, message };

  // Always print to console regardless of API success
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${stack.toUpperCase()}] [${level.toUpperCase()}] [${pkg}] ${message}`);

  try {
    const clientID = process.env.CLIENT_ID;
    const clientSecret = process.env.CLIENT_SECRET;

    if (!clientID || !clientSecret) {
      console.warn('[Logger] CLIENT_ID or CLIENT_SECRET not set. Skipping remote log.');
      return;
    }

    await axios.post(LOG_API_URL, payload, {
      headers: {
        'Content-Type': 'application/json',
        'client-id': clientID,
        'client-secret': clientSecret,
      },
    });
  } catch (err) {
    // Never let logging failures crash the application
    console.error(`[Logger] Failed to send log to remote server: ${err.message}`);
  }
}

module.exports = { Log };
