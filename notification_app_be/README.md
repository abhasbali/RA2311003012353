# Notification App — Backend

Campus notification service providing real-time updates for Placements, Events, and Results.

## Folder Structure

```
src/
├── index.js                         # App entry, Express setup
├── router/index.js                  # Route definitions
├── controllers/
│   └── notificationController.js   # Request handlers
├── handler/
│   └── apiClient.js                # Evaluation API client
├── domain/
│   └── priorityScorer.js           # Priority scoring logic (Stage 6)
└── cache/
    └── notificationCache.js        # In-memory cache (30s TTL)
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/notifications` | All notifications (cached 30s) |
| GET | `/api/notifications/priority?n=10` | Top N by priority score |
| GET | `/api/notifications/filter?type=Placement` | Filter by type |
| GET | `/api/notifications/:id` | Single notification by ID |
| GET | `/api/health` | Health check |

### Priority Scoring (Stage 6)
```
score = typeWeight + (1 / (hoursElapsed + 1))
```
| Type | Weight |
|------|--------|
| Placement | 3 |
| Event | 2 |
| Result | 1 |

## Setup

```bash
npm install
cp .env.example .env
# Add your CLIENT_ID and CLIENT_SECRET to .env
npm start
```
