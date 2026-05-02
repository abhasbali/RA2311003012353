const { Log } = require('../../logging_middleware/logger');

/**
 * Greedy 0/1 Knapsack Solver
 *
 * Selects the optimal subset of vehicle tasks to maximise total impact score
 * without exceeding the available mechanic-hour budget.
 *
 * Strategy: Sort tasks by Impact/Duration ratio (descending), then greedily
 * pick tasks that fit within the remaining budget.
 *
 * Time complexity: O(n log n) for sorting + O(n) for selection = O(n log n)
 * Space complexity: O(n)
 *
 * No external algorithm libraries are used — implemented from scratch.
 *
 * @param {Array<{TaskID: string, Duration: number, Impact: number}>} tasks
 * @param {number} budgetHours - Available mechanic hours for the depot
 * @returns {{ selected: Array, totalHours: number, totalImpact: number }}
 */
function greedyScheduler(tasks, budgetHours) {
  Log('backend', 'debug', 'domain',
    `Knapsack solver started: ${tasks.length} tasks, budget=${budgetHours}h`);

  if (!tasks || tasks.length === 0) {
    Log('backend', 'warn', 'domain', 'No tasks provided to scheduler');
    return { selected: [], totalHours: 0, totalImpact: 0 };
  }

  if (budgetHours <= 0) {
    Log('backend', 'warn', 'domain',
      `Budget is zero or negative (${budgetHours}h). No tasks can be scheduled.`);
    return { selected: [], totalHours: 0, totalImpact: 0 };
  }

  // Sort by Impact-per-hour ratio, descending
  const sorted = [...tasks].sort((a, b) => {
    const ratioA = a.Impact / a.Duration;
    const ratioB = b.Impact / b.Duration;
    return ratioB - ratioA;
  });

  let totalHours = 0;
  let totalImpact = 0;
  const selected = [];

  for (const task of sorted) {
    if (totalHours + task.Duration <= budgetHours) {
      selected.push(task);
      totalHours += task.Duration;
      totalImpact += task.Impact;
      Log('backend', 'debug', 'domain',
        `Task selected: ID=${task.TaskID} | Duration=${task.Duration}h | Impact=${task.Impact} | RunningHours=${totalHours}`);
    } else {
      Log('backend', 'debug', 'domain',
        `Task skipped (exceeds budget): ID=${task.TaskID} | Duration=${task.Duration}h | RemainingBudget=${budgetHours - totalHours}h`);
    }
  }

  Log('backend', 'info', 'domain',
    `Scheduler complete: selected=${selected.length} tasks | totalHours=${totalHours}h | totalImpact=${totalImpact}`);

  return { selected, totalHours, totalImpact };
}

module.exports = { greedyScheduler };
