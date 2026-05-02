# Vehicle Maintenance Scheduler

Optimises daily vehicle maintenance scheduling across logistics depots. Selects the best subset of vehicle tasks to **maximise total operational impact** within each depot's mechanic-hour budget.

## Algorithm

Greedy 0/1 Knapsack (no external algorithm libraries):
1. Sort tasks by `Impact / Duration` ratio (descending)
2. Greedily select tasks that fit within remaining budget
3. Time complexity: **O(n log n)**

## Folder Structure

```
src/
├── index.js                    # App entry point, Express setup
├── router/index.js             # Route definitions
├── controllers/
│   └── scheduleController.js  # Request handlers
├── handler/
│   └── apiClient.js           # Evaluation API client
└── domain/
    └── scheduler.js           # Core knapsack algorithm
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/schedule` | Optimal schedule for all depots |
| GET | `/api/depots` | Raw depot data |
| GET | `/api/vehicles` | Raw vehicle task data |
| GET | `/api/health` | Health check |

### Example Response — `GET /api/schedule`
```json
{
  "schedule": [
    {
      "depotID": 1,
      "mechanicHoursBudget": 60,
      "totalHoursUsed": 58,
      "totalImpactScore": 97,
      "tasksScheduled": 12,
      "selectedTasks": [
        { "taskID": "8a7ff5b1-335c-4a2f-...", "duration": 6, "impact": 10 }
      ]
    }
  ]
}
```

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure credentials
cp .env.example .env
# Edit .env with your CLIENT_ID and CLIENT_SECRET

# 3. Start server
npm start          # production
npm run dev        # development with auto-reload
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `CLIENT_ID` | ✅ | AffordMed client ID from registration |
| `CLIENT_SECRET` | ✅ | AffordMed client secret from registration |
| `PORT` | ❌ | Port (default: 3001) |
