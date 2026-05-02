const { Log } = require('./logger');

/**
 * Express middleware that logs every incoming HTTP request and outgoing response.
 * Attach this middleware globally in your Express app using app.use(httpLogger).
 */
function httpLogger(req, res, next) {
  const startTime = Date.now();
  const { method, url, body } = req;

  Log(
    'backend',
    'info',
    'middleware',
    `Incoming request: ${method} ${url} | Body: ${JSON.stringify(body) || '{}'}`
  );

  // Intercept response finish to log response details
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const level = res.statusCode >= 500 ? 'error'
                : res.statusCode >= 400 ? 'warn'
                : 'info';

    Log(
      'backend',
      level,
      'middleware',
      `Response sent: ${method} ${url} | Status: ${res.statusCode} | Duration: ${duration}ms`
    );
  });

  next();
}

module.exports = { httpLogger };
