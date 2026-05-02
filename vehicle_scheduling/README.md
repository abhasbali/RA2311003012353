# Vehicle Maintenance Scheduler Microservice

## Overview
This microservice solves the vehicle maintenance scheduling problem for a logistics company. Given a list of vehicles requiring maintenance (each with a duration and operational impact score), it determines the optimal subset of vehicles to service within the available mechanic-hour budget per depot.

## Problem
- Each depot has a daily mechanic-hour budget.
- Each vehicle task has a duration (hours) and impact score.
- Goal: **Maximize total impact score** without exceeding available mechanic hours.
- This is a **0/1 Knapsack** problem solved using a greedy approach sorted by impact-per-hour ratio.

## Algorithm
Tasks are sorted by `Impact / Duration` (descending) and greedily selected until the budget is exhausted.

## API Endpoints

### `GET /schedule`
Fetches all depots and vehicle tasks, computes the optimal maintenance schedule for each depot.

**Response:**
```json
{
  "schedule": [
    {
      "depotID": 1,
      "mechanicHoursBudget": 60,
      "totalHoursUsed": 59,
      "totalImpactScore": 95,
      "selectedTasks": [
        { "taskID": "uuid-...", "duration": 5, "impact": 9 }
      ]
    }
  ]
}
```

### `GET /depots`
Proxies the depot data from the evaluation service.

### `GET /vehicles`
Proxies the vehicle/task data from the evaluation service.

## Setup

```bash
npm install
API_KEY=your_api_key node index.js
```

## Environment Variables
| Variable  | Description               |
|-----------|---------------------------|
| `API_KEY` | Key for protected API routes |
| `PORT`    | Server port (default: 3001) |

## Output
The schedule result is saved to `output.json` on each `/schedule` call.
