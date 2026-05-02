# Backend Track — Microservices

## Repository Structure

```
.
├── .gitignore
├── notification_system_design.md        # System design (all 6 stages)
│
├── logging_middleware/                  # Reusable logging utility
│   ├── logger.js                        # Core Log() function
│   ├── httpLogger.js                    # Express HTTP request logger
│   ├── package.json
│   └── README.md
│
├── vehicle_maintenance_scheduler/       # Depot scheduling microservice
│   ├── src/
│   │   ├── index.js
│   │   ├── router/
│   │   ├── controllers/
│   │   ├── handler/
│   │   └── domain/                      # Greedy knapsack algorithm
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
└── notification_app_be/                 # Campus notifications microservice
    ├── src/
    │   ├── index.js
    │   ├── router/
    │   ├── controllers/
    │   ├── handler/
    │   ├── domain/                      # Priority scoring
    │   └── cache/                       # In-memory cache
    ├── .env.example
    ├── package.json
    └── README.md
```

## Setup

Each service shares the `logging_middleware` folder at the repo root.

### 1. Install dependencies

```bash
cd logging_middleware && npm install && cd ..
cd vehicle_maintenance_scheduler && npm install && cd ..
cd notification_app_be && npm install && cd ..
```

### 2. Configure credentials

```bash
cp vehicle_maintenance_scheduler/.env.example vehicle_maintenance_scheduler/.env
cp notification_app_be/.env.example notification_app_be/.env
```

Edit each `.env` file and add your `CLIENT_ID` and `CLIENT_SECRET`.

### 3. Start services

```bash
# Vehicle Maintenance Scheduler (port 3001)
cd vehicle_maintenance_scheduler && npm start

# Notification App Backend (port 3002)
cd notification_app_be && npm start
```

## Key Endpoints

| Service | Endpoint | Description |
|---------|----------|-------------|
| Scheduler | `GET /api/schedule` | Optimal maintenance plan for all depots |
| Scheduler | `GET /api/health` | Health check |
| Notifications | `GET /api/notifications` | All notifications |
| Notifications | `GET /api/notifications/priority?n=10` | Top N priority notifications |
| Notifications | `GET /api/notifications/filter?type=Placement` | Filter by type |
| Notifications | `GET /api/health` | Health check |
