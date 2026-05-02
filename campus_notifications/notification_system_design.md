# Notification System Design

---

## Stage 1

### REST API Design & Contract

#### Overview
The campus notification platform delivers real-time updates to students for **Placements**, **Events**, and **Results**. Below are the core REST API endpoints.

---

### Endpoints

#### 1. `GET /notifications`
Fetch all notifications for a logged-in student.

**Headers:**
```
Authorization: Bearer <token>
Content-Type: application/json
```

**Response (200 OK):**
```json
{
  "notifications": [
    {
      "id": "uuid",
      "type": "Placement | Event | Result",
      "message": "string",
      "timestamp": "ISO8601",
      "isRead": false
    }
  ]
}
```

---

#### 2. `GET /notifications/:id`
Fetch a single notification by ID.

**Response (200 OK):**
```json
{
  "id": "uuid",
  "type": "Result",
  "message": "mid-sem",
  "timestamp": "2026-04-22T17:51:30",
  "isRead": false
}
```

**Response (404 Not Found):**
```json
{ "error": "Notification not found" }
```

---

#### 3. `POST /notifications`
Create a new notification (admin/HR only).

**Request Body:**
```json
{
  "type": "Placement",
  "message": "CSX Corporation hiring",
  "studentIds": ["student_1", "student_2"]
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "notificationId": "uuid"
}
```

---

#### 4. `PATCH /notifications/:id/read`
Mark a specific notification as read.

**Response (200 OK):**
```json
{ "success": true }
```

---

#### 5. `PATCH /notifications/read-all`
Mark all notifications as read for the authenticated student.

**Response (200 OK):**
```json
{ "markedRead": 12 }
```

---

#### 6. `DELETE /notifications/:id`
Delete a notification by ID.

**Response (204 No Content)**

---

### Real-Time Mechanism
For real-time notifications, we use **WebSockets** (via Socket.IO).

- On login, students connect to the WebSocket server.
- When a new notification is created (e.g., via `POST /notifications`), the server emits an event to the relevant student's socket room.
- Event name: `notification:new`
- Payload: same as notification object above.

```js
// Server emits:
io.to(`student_${studentId}`).emit('notification:new', notificationPayload);

// Client listens:
socket.on('notification:new', (data) => { /* update UI */ });
```

---

### JSON Schemas

**Notification Object:**
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "id":        { "type": "string", "format": "uuid" },
    "type":      { "type": "string", "enum": ["Placement", "Event", "Result"] },
    "message":   { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" },
    "isRead":    { "type": "boolean" }
  },
  "required": ["id", "type", "message", "timestamp", "isRead"]
}
```

---

## Stage 2

### Persistent Storage Design

#### Recommended Database: **PostgreSQL**

**Why PostgreSQL?**
- Relational structure suits notification ownership (students → notifications).
- Supports indexing for fast queries.
- ACID-compliant for reliable read/write operations.
- Scales well with proper indexing and partitioning.

---

### DB Schema

```sql
CREATE TABLE students (
    studentID   SERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    email       VARCHAR(255) UNIQUE NOT NULL,
    created_at  TIMESTAMP DEFAULT NOW()
);

CREATE TABLE notifications (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    studentID        INT REFERENCES students(studentID) ON DELETE CASCADE,
    type             VARCHAR(50) CHECK (type IN ('Placement', 'Event', 'Result')),
    message          TEXT NOT NULL,
    isRead           BOOLEAN DEFAULT FALSE,
    notification_type VARCHAR(50),  -- enum for notification_type column
    created_at       TIMESTAMP DEFAULT NOW()
);
```

---

### Scaling Concerns

As data grows from 1,000 to 50,000 students and 5,000,000 notifications:

1. **Pagination**: Never return all rows. Use `LIMIT`/`OFFSET` or cursor-based pagination.
2. **Indexing**: Add indexes on `studentID`, `isRead`, and `created_at`.
3. **Archival**: Move old (>90 day) notifications to a cold storage table.
4. **Connection Pooling**: Use PgBouncer or built-in pool to manage DB connections.
5. **Read Replicas**: Offload read queries (fetch notifications) to replicas.

---

### SQL Queries

**Fetch unread notifications for a student (from Stage 3 scenario):**
```sql
-- Original slow query:
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY created_at DESC;
```

---

### NoSQL Alternative (MongoDB)

If schemaless flexibility is needed:
```json
{
  "_id": "uuid",
  "studentID": 1042,
  "type": "Placement",
  "message": "CSX Corporation hiring",
  "isRead": false,
  "createdAt": "2026-04-22T17:51:18Z"
}
```
- Use MongoDB Atlas with compound indexes on `{ studentID, isRead, createdAt }`.

---

## Stage 3

### Slow Query Analysis & Optimization

**Original Query:**
```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY created_at DESC;
```

#### Why is it slow?
1. `SELECT *` fetches all columns — unnecessary overhead.
2. No index on `(studentID, isRead)` — causes full table scan at 5M rows.
3. `ORDER BY created_at DESC` without an index causes in-memory sort.

#### Is adding indexes on every column good advice?
**No.** Adding indexes on every column is wasteful:
- Indexes consume disk space.
- Write operations (INSERT/UPDATE) become slower because each index must be updated.
- Only index columns that appear in `WHERE`, `JOIN`, or `ORDER BY` clauses frequently.

#### Optimized Query:
```sql
SELECT id, type, message, created_at
FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY created_at DESC;
```

#### Recommended Index:
```sql
CREATE INDEX idx_notifications_student_unread
ON notifications (studentID, isRead, created_at DESC);
```

This composite index supports:
- Filtering by `studentID` and `isRead`
- Sorting by `created_at DESC` — no separate sort step needed.

---

### Find students who received a Placement notification in the last 7 days:

```sql
SELECT DISTINCT s.studentID, s.name, s.email
FROM students s
JOIN notifications n ON s.studentID = n.studentID
WHERE n.notification_type = 'Placement'
  AND n.created_at >= NOW() - INTERVAL '7 days';
```

---

## Stage 4

### Pagination Strategy — Solving Page Load Performance

#### Problem
Every page load fetches ALL notifications for a student from the DB. With 5M+ notifications, this overwhelms the DB and causes slow responses.

---

### Solutions & Tradeoffs

#### Strategy 1: Offset-Based Pagination
```sql
SELECT * FROM notifications
WHERE studentID = :id
ORDER BY created_at DESC
LIMIT 20 OFFSET :offset;
```
- **Pros**: Simple to implement, easy for "go to page N".
- **Cons**: Gets slower as offset grows (DB scans all skipped rows). Inconsistent if new rows are inserted during pagination.

#### Strategy 2: Cursor-Based Pagination ✅ Recommended
```sql
SELECT * FROM notifications
WHERE studentID = :id AND created_at < :cursor
ORDER BY created_at DESC
LIMIT 20;
```
- **Pros**: Consistent, fast regardless of data size. Works well for infinite scroll.
- **Cons**: Cannot jump to arbitrary pages.

#### Strategy 3: Caching with Redis
- Cache the top 50 notifications per student in Redis (TTL: 30s–60s).
- On new notification, invalidate cache.
- **Pros**: Near-instant reads for most users.
- **Cons**: Cache invalidation complexity; stale data window.

#### Recommended Approach:
Use **cursor-based pagination** for the API + **Redis caching** for the first page load. This gives:
- Fast initial load from cache.
- Consistent infinite-scroll via cursor for older notifications.

---

## Stage 5

### Redesigned `notify_all` — Reliable & Fast

#### Original Pseudocode Issues:
```
function notify_all(student_ids, message):
  for student_id in student_ids:
    send_email(student_id, message)   # calls Email API
    save_to_db(student_id, message)   # DB Insert
    push_to_app(student_id, message)  # real-time push
```

**Problems:**
1. **Sequential loop** over 50,000 students — extremely slow (O(n) blocking).
2. `send_email` failed for 200 students midway — no retry logic, no error tracking.
3. DB inserts inside the loop — 50,000 separate INSERT calls.
4. If email fails, DB save and push already happened (inconsistency).
5. No fault tolerance — one failure can crash the whole function.

---

### Redesigned Pseudocode

```
function notify_all(student_ids: array, message: string):
  // Step 1: Bulk insert all notifications into DB atomically
  bulk_insert_notifications(student_ids, message)  // single DB call

  // Step 2: Push to queue for async processing
  for chunk in split(student_ids, size=500):
    enqueue_job("send_email_chunk", { chunk, message })
    enqueue_job("push_to_app_chunk", { chunk, message })

// Worker processes jobs from the queue:
function worker_send_email_chunk(job):
  for student_id in job.chunk:
    result = send_email(student_id, job.message)
    if result.failed:
      log_failure(student_id, job.message)
      retry_later(student_id, job.message, max_retries=3)

function worker_push_to_app_chunk(job):
  for student_id in job.chunk:
    push_to_app(student_id, job.message)
```

**Improvements:**
1. **Bulk DB insert** — one transaction instead of 50,000 inserts.
2. **Message queue** (e.g., BullMQ, RabbitMQ, AWS SQS) — async, non-blocking.
3. **Chunked processing** — workers process in parallel batches of 500.
4. **Retry logic** — failed emails are retried up to 3 times with exponential backoff.
5. **Failure logging** — failed sends are logged for audit without crashing other sends.
6. DB is written first → emails/pushes are best-effort. DB is the source of truth.

---

### Should DB save and email happen together?
Not necessarily. The DB insert (notification record) should happen first and be guaranteed. Email delivery is a best-effort side effect. Using a queue decouples them: even if the email service is down, the notification is saved in DB and email can be retried later.

---

## Stage 6

### Priority Inbox — Top N Unread Notifications

#### Approach

A Priority Inbox scores each notification using:

```
priority_score = weight(type) + recency_score
```

Where:
- `weight`: Placement = 3, Event = 2, Result = 1
- `recency_score`: Decreases over time (e.g., `1 / (hours_elapsed + 1)`)

This ranks Placement notifications highest, then Events, then Results, with newer notifications scoring higher within each type.

---

#### Implementation (Node.js)

See `stage6/priority_inbox.js` for the full implementation.

The service:
1. Fetches notifications from the provided API.
2. Scores each notification using the priority formula.
3. Returns the top N notifications sorted by score.

The system handles new incoming notifications efficiently by re-sorting only the active set, maintaining O(n log n) performance.
