# Campus Notifications Microservice

## Overview
This microservice handles real-time campus notifications for students across Placements, Events, and Results. It is built in Node.js with Express.

## Stages Implemented

| Stage | Description |
|-------|-------------|
| 1 | REST API design, JSON schema, real-time WebSocket contract |
| 2 | PostgreSQL DB schema, scaling strategies, NoSQL alternative |
| 3 | Slow query analysis, optimized SQL, composite indexing |
| 4 | Pagination strategy (cursor-based + Redis caching) |
| 5 | Redesigned `notify_all` with bulk insert + message queue |
| 6 | Priority Inbox — top N notifications by weighted score |

See `notification_system_design.md` for the full design document.

## API Endpoints

### `GET /notifications`
Returns all notifications from the evaluation service.

### `GET /notifications/priority?n=10`
Returns top N priority notifications. Priority is calculated as:
```
score = type_weight + (1 / (hours_elapsed + 1))
```
Weights: Placement=3, Event=2, Result=1

### `GET /notifications/:id`
Returns a single notification by ID.

## Setup

```bash
npm install
API_KEY=your_api_key node index.js
```

## Run Priority Inbox (Stage 6)

```bash
API_KEY=your_api_key node stage6/priority_inbox.js 10
```

## Environment Variables

| Variable  | Description                   |
|-----------|-------------------------------|
| `API_KEY` | Key for protected API routes  |
| `PORT`    | Server port (default: 3002)   |
