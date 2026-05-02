require('dotenv').config();
const express = require('express');
const { httpLogger } = require('../../logging_middleware/httpLogger');
const { Log } = require('../../logging_middleware/logger');
const router = require('./router');

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Global Middleware ────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Attach HTTP request/response logger
app.use(httpLogger);

// ─── Routes ──────────────────────────────────────────────────────────────────
app.use('/api', router);

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  Log('backend', 'warn', 'handler',
    `404 Not Found: ${req.method} ${req.url}`);
  res.status(404).json({ error: `Route not found: ${req.method} ${req.url}` });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  Log('backend', 'fatal', 'handler',
    `Unhandled exception on ${req.method} ${req.url}: ${err.stack}`);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  Log('backend', 'info', 'handler',
    `Vehicle Maintenance Scheduler running on port ${PORT}`);
});

module.exports = app;
