const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

const BASE_URL = 'http://20.207.122.201/evaluation-service';
const API_KEY = process.env.API_KEY || '';

const headers = {
  'x-api-key': API_KEY
};

// Logging middleware
app.use((req, res, next) => {
  const log = {
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.url,
    body: req.body,
  };
  console.log(JSON.stringify(log));
  next();
});

/**
 * Knapsack-based greedy solver:
 * Maximize total impact score without exceeding mechanic hours budget.
 * Uses a greedy approach sorted by impact/duration ratio (fractional knapsack style, but 0/1).
 */
function selectTasks(tasks, mechanicHours) {
  // Sort by impact per hour (descending)
  const sorted = [...tasks].sort((a, b) => (b.Impact / b.Duration) - (a.Impact / a.Duration));

  let totalHours = 0;
  let totalImpact = 0;
  const selected = [];

  for (const task of sorted) {
    if (totalHours + task.Duration <= mechanicHours) {
      selected.push(task);
      totalHours += task.Duration;
      totalImpact += task.Impact;
    }
  }

  return { selected, totalHours, totalImpact };
}

// GET /schedule - Fetch depots and vehicles, then compute optimal maintenance schedule
app.get('/schedule', async (req, res) => {
  try {
    // Fetch depots
    const depotsResponse = await axios.get(`${BASE_URL}/depots`, { headers });
    const depots = depotsResponse.data.depots;

    // Fetch vehicles/tasks
    const vehiclesResponse = await axios.get(`${BASE_URL}/vehicles`, { headers });
    const tasks = vehiclesResponse.data.vehicles;

    const results = [];

    for (const depot of depots) {
      const { ID, MechanicHours } = depot;
      const { selected, totalHours, totalImpact } = selectTasks(tasks, MechanicHours);

      results.push({
        depotID: ID,
        mechanicHoursBudget: MechanicHours,
        totalHoursUsed: totalHours,
        totalImpactScore: totalImpact,
        selectedTasks: selected.map(t => ({
          taskID: t.TaskID,
          duration: t.Duration,
          impact: t.Impact,
        })),
      });
    }

    // Save output screenshot data
    const outputPath = path.join(__dirname, 'output.json');
    fs.writeFileSync(outputPath, JSON.stringify({ schedule: results }, null, 2));

    return res.status(200).json({ schedule: results });
  } catch (error) {
    console.error('Error fetching data:', error.message);
    return res.status(500).json({ error: error.message });
  }
});

// GET /depots - Proxy depots endpoint
app.get('/depots', async (req, res) => {
  try {
    const response = await axios.get(`${BASE_URL}/depots`, { headers });
    return res.status(200).json(response.data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// GET /vehicles - Proxy vehicles endpoint
app.get('/vehicles', async (req, res) => {
  try {
    const response = await axios.get(`${BASE_URL}/vehicles`, { headers });
    return res.status(200).json(response.data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Vehicle Scheduling Microservice running on port ${PORT}`);
});

module.exports = app;
