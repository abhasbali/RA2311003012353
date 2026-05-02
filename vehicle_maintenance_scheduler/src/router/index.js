const express = require('express');
const { getSchedule, getDepots, getVehicles } = require('../controllers/scheduleController');
const { Log } = require('../../logging_middleware/logger');

const router = express.Router();

// Log router initialisation
Log('backend', 'debug', 'router', 'Vehicle scheduler router initialised');

/**
 * GET /schedule
 * Returns optimal vehicle maintenance schedule for all depots.
 * Uses greedy knapsack to maximise impact within mechanic-hour budgets.
 */
router.get('/schedule', getSchedule);

/**
 * GET /depots
 * Returns raw depot data from the evaluation service.
 */
router.get('/depots', getDepots);

/**
 * GET /vehicles
 * Returns raw vehicle task data from the evaluation service.
 */
router.get('/vehicles', getVehicles);

/**
 * GET /health
 * Health check endpoint.
 */
router.get('/health', (req, res) => {
  Log('backend', 'debug', 'router', 'Health check requested');
  return res.status(200).json({ status: 'ok', service: 'vehicle-maintenance-scheduler' });
});

module.exports = router;
