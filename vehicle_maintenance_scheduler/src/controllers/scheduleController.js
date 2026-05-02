const { fetchDepots, fetchVehicles } = require('../handler/apiClient');
const { greedyScheduler } = require('../domain/scheduler');
const { Log } = require('../../logging_middleware/logger');

/**
 * GET /schedule
 *
 * Fetches all depots and vehicle tasks from the evaluation API,
 * then computes the optimal maintenance schedule for each depot
 * using a greedy knapsack algorithm.
 *
 * Response shape:
 * {
 *   "schedule": [
 *     {
 *       "depotID": 1,
 *       "mechanicHoursBudget": 60,
 *       "totalHoursUsed": 58,
 *       "totalImpactScore": 97,
 *       "tasksScheduled": 12,
 *       "selectedTasks": [ { "taskID": "...", "duration": 5, "impact": 9 } ]
 *     }
 *   ]
 * }
 */
async function getSchedule(req, res) {
  Log('backend', 'info', 'controller',
    'GET /schedule - Computing optimal maintenance schedule for all depots');

  try {
    // Fetch data concurrently for efficiency
    Log('backend', 'debug', 'controller',
      'Fetching depots and vehicles concurrently from evaluation service');

    const [depots, vehicles] = await Promise.all([fetchDepots(), fetchVehicles()]);

    Log('backend', 'info', 'controller',
      `Data fetched: ${depots.length} depots, ${vehicles.length} vehicle tasks`);

    const schedule = depots.map((depot) => {
      Log('backend', 'debug', 'controller',
        `Processing depot ID=${depot.ID} with MechanicHours=${depot.MechanicHours}`);

      const { selected, totalHours, totalImpact } = greedyScheduler(
        vehicles,
        depot.MechanicHours
      );

      return {
        depotID: depot.ID,
        mechanicHoursBudget: depot.MechanicHours,
        totalHoursUsed: totalHours,
        totalImpactScore: totalImpact,
        tasksScheduled: selected.length,
        selectedTasks: selected.map((t) => ({
          taskID: t.TaskID,
          duration: t.Duration,
          impact: t.Impact,
        })),
      };
    });

    Log('backend', 'info', 'controller',
      `Schedule computed for ${schedule.length} depots. Returning response.`);

    return res.status(200).json({ schedule });
  } catch (err) {
    Log('backend', 'error', 'controller',
      `GET /schedule failed: ${err.message}`);
    return res.status(500).json({ error: 'Failed to compute schedule', detail: err.message });
  }
}

/**
 * GET /depots
 * Proxy endpoint to return raw depot data from evaluation service.
 */
async function getDepots(req, res) {
  Log('backend', 'info', 'controller', 'GET /depots - Proxying depot data');
  try {
    const { fetchDepots: fetch } = require('../handler/apiClient');
    const depots = await fetch();
    return res.status(200).json({ depots });
  } catch (err) {
    Log('backend', 'error', 'controller', `GET /depots failed: ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
}

/**
 * GET /vehicles
 * Proxy endpoint to return raw vehicle/task data from evaluation service.
 */
async function getVehicles(req, res) {
  Log('backend', 'info', 'controller', 'GET /vehicles - Proxying vehicle tasks data');
  try {
    const { fetchVehicles: fetch } = require('../handler/apiClient');
    const vehicles = await fetch();
    return res.status(200).json({ vehicles });
  } catch (err) {
    Log('backend', 'error', 'controller', `GET /vehicles failed: ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
}

module.exports = { getSchedule, getDepots, getVehicles };
