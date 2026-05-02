# Notification System Design

---

## Stage 1

### REST API Design & Contract

The campus notification platform delivers real-time updates to students for **Placements**, **Events**, and **Results**.

---

### Core Endpoints

#### `GET /api/notifications`
Fetch all notifications for the authenticated student.

**Headers:**
```
client-id: <your_client_id>
client-secret: <your_client_secret>
Content-Type: application/json
```

**Response `200 OK`:**
```json
{
  "notifications": [
    {
      "ID": "d146095a-0d86-4a34-9c69-3900a14576bc",
      "Type": "Result",
      "Message": "mid-sem",
      "Timestamp": "2026-04-22T17:51:30"
    }
  ]
}
```

---

#### `GET /api/notifications/priority?n=10`
Returns top N notifications ranked by a weighted priority score.

**Query Params:** `n` (integer, 1–100, default 10)

**Response `200 OK`:**
```json
{
  "topNotifications": [
    {
      "ID": "b283218f-ca5a-4b7c-93a9-1f2f248d64b0",
      "Type": "Placement",
      "Message": "CSX Corporation hiring",
      "Timestamp": "2026-04-22T17:51:18",
      "priorityScore": 3.000271
    }
  ],
  "count": 10
}
```

---

#### `GET /api/notifications/filter?type=Placement&type=Event`
Filter notifications by one or more types.

**Response `200 OK`:**
```json
{
  "notifications": [...],
  "count": 4
}
```

---

#### `GET /api/notifications/:id`
Returns a single notification by ID.

**Response `200 OK`:**
```json
{
  "ID": "d146095a-0d86-4a34-9c69-3900a14576bc",
  "Type": "Result",
  "Message": "mid-sem",
  "Timestamp": "2026-04-22T17:51:30"
}
```

**Response `404 Not Found`:**
```json
{ "error": "Notification with ID \"xyz\" not found" }
```

---

### Real-Time Mechanism

WebSockets via **Socket.IO** for live push notifications:

```js
// Server — emit to a student's private room on new notification
io.to(`student_${studentId}`).emit('notification:new', notificationPayload);

// Client — listen for incoming notifications
socket.on('notification:new', (data) => {
  // Append to UI without page reload
});
```

Students join their own room (`student_<id>`) on login. When a new notification is created, the server emits to all relevant rooms immediately.

---

### JSON Schema

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "ID":        { "type": "string", "format": "uuid" },
    "Type":      { "type": "string", "enum": ["Placement", "Event", "Result"] },
    "Message":   { "type": "string" },
    "Timestamp": { "type": "string", "format": "date-time" }
  },
  "required": ["ID", "Type", "Message", "Timestamp"]
}
```

---

## Stage 2

### Persistent Storage — PostgreSQL

**Why PostgreSQL?**
- Relational structure maps naturally to students owning notifications.
- Strong indexing support for high-read workloads.
- ACID guarantees ensure no notifications are lost during bulk sends.
- Handles scale well with read replicas and connection pooling.

---

### DB Schema

```sql
CREATE TABLE students (
    student_id   SERIAL PRIMARY KEY,
    name         VARCHAR(255) NOT NULL,
    email        VARCHAR(255) UNIQUE NOT NULL,
    created_at   TIMESTAMP DEFAULT NOW()
);

CREATE TYPE notification_type AS ENUM ('Placement', 'Event', 'Result');

CREATE TABLE notifications (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id        INT REFERENCES students(student_id) ON DELETE CASCADE,
    type              notification_type NOT NULL,
    message           TEXT NOT NULL,
    is_read           BOOLEAN DEFAULT FALSE,
    created_at        TIMESTAMP DEFAULT NOW()
);

-- Indexes for common access patterns
CREATE INDEX idx_notifications_student_unread
    ON notifications (student_id, is_read, created_at DESC);

CREATE INDEX idx_notifications_type
    ON notifications (type, created_at DESC);
```

---

### Scaling Concerns (50,000 students, 5M notifications)

1. **Pagination** — Never return all rows. Use cursor-based pagination (see Stage 4).
2. **Composite Index** — `(student_id, is_read, created_at DESC)` covers all common queries.
3. **Read Replicas** — Route read queries (GET notifications) to replicas.
4. **Connection Pooling** — Use PgBouncer to manage DB connections efficiently.
5. **Archival** — Move notifications older than 90 days to a `notifications_archive` table.

---

### NoSQL Alternative — MongoDB

For schema flexibility:
```json
{
  "_id": "uuid",
  "studentId": 1042,
  "type": "Placement",
  "message": "CSX Corporation hiring",
  "isRead": false,
  "createdAt": "2026-04-22T17:51:18Z"
}
```
Compound index: `{ studentId: 1, isRead: 1, createdAt: -1 }`

---

## Stage 3

### Slow Query Analysis

**Original Query:**
```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY created_at DESC;
```

#### Why is it slow?
1. `SELECT *` retrieves all columns — unnecessary I/O.
2. No index on `(studentID, isRead)` → full table scan at 5M rows.
3. `ORDER BY created_at DESC` without a covering index → in-memory sort.

#### Is indexing every column good advice?
**No.** Each index:
- Consumes disk space.
- Slows down every INSERT/UPDATE (all indexes must be updated).
- Adds query planner overhead.

Only index columns used in `WHERE`, `JOIN ON`, or `ORDER BY` clauses that appear in frequent queries.

#### Optimised Query:
```sql
SELECT id, type, message, created_at
FROM notifications
WHERE student_id = 1042
  AND is_read = false
ORDER BY created_at DESC;
```

#### Recommended Index:
```sql
CREATE INDEX idx_notifications_student_unread
ON notifications (student_id, is_read, created_at DESC);
```
This index fully covers the WHERE clause and ORDER BY — no extra sort step needed.

---

### Find students who received a Placement notification in last 7 days:

```sql
SELECT DISTINCT s.student_id, s.name, s.email
FROM students s
JOIN notifications n ON s.student_id = n.student_id
WHERE n.type = 'Placement'
  AND n.created_at >= NOW() - INTERVAL '7 days';
```

---

## Stage 4

### Pagination — Solving Page Load Performance

**Problem:** Fetching all notifications per page load causes DB overload at scale.

---

### Strategy 1: Offset-Based Pagination
```sql
SELECT * FROM notifications
WHERE student_id = :id
ORDER BY created_at DESC
LIMIT 20 OFFSET :offset;
```
- **Pros:** Simple. Supports "go to page N".
- **Cons:** Slow at large offsets (DB scans all skipped rows). Inconsistent when new rows arrive mid-pagination.

---

### Strategy 2: Cursor-Based Pagination ✅ Recommended
```sql
SELECT * FROM notifications
WHERE student_id = :id
  AND created_at < :cursor
ORDER BY created_at DESC
LIMIT 20;
```
- **Pros:** Consistent, O(1) regardless of data size. Ideal for infinite scroll.
- **Cons:** Cannot jump to an arbitrary page.

Client sends the `created_at` of the last seen notification as the next cursor.

---

### Strategy 3: Redis Cache for First Page
- Cache the 50 most recent notifications per student (key: `notif:student:<id>`, TTL: 30s).
- On new notification: invalidate cache entry for relevant students.
- **Pros:** Sub-millisecond first-page load.
- **Cons:** Cache invalidation complexity.

**Recommended:** Combine cursor-based pagination with Redis caching for the first page. Initial load is near-instant from cache; older notifications are fetched on demand via cursor.

---

## Stage 5

### Redesigned `notify_all` — Reliable Bulk Notification

#### Original Pseudocode Problems:
```
function notify_all(student_ids, message):
  for student_id in student_ids:
    send_email(student_id, message)
    save_to_db(student_id, message)
    push_to_app(student_id, message)
```
Issues:
1. Sequential loop over 50,000 students — extremely slow.
2. `send_email` failed for 200 students — no retry, no error tracking.
3. 50,000 individual DB INSERTs — catastrophic write amplification.
4. No transaction — email/push can succeed while DB write fails.
5. Single failure can crash the entire loop.

---

### Redesigned Pseudocode

```
function notify_all(student_ids: array, message: string):
  // Step 1: Atomic bulk insert — single DB transaction
  bulk_insert_notifications(student_ids, message)
  // Creates one notification record per student in one round-trip

  // Step 2: Enqueue async jobs in chunks of 500
  for chunk in split(student_ids, size=500):
    enqueue("send_email_batch",  { students: chunk, message })
    enqueue("push_to_app_batch", { students: chunk, message })

// Email worker — processes one chunk asynchronously
function worker_send_email_batch(job):
  failed = []
  for student_id in job.students:
    result = send_email(student_id, job.message)
    if result.failed:
      failed.append(student_id)

  if failed is not empty:
    log_failures(failed, job.message)
    schedule_retry(failed, job.message, attempt=job.attempt+1, max=3)

// Push worker — processes one chunk asynchronously
function worker_push_to_app_batch(job):
  for student_id in job.students:
    push_to_app(student_id, job.message)
```

**Key improvements:**
- **Bulk DB insert** — one transaction, not 50,000.
- **Message queue** (BullMQ / RabbitMQ / SQS) — non-blocking, durable.
- **Chunked parallel workers** — horizontal scale.
- **Retry with backoff** — up to 3 retries for failed emails.
- **DB is source of truth** — written first and guaranteed. Email/push are best-effort.

#### Should DB save and email happen together?
No. The DB insert guarantees the notification exists. The email is a side effect — decoupling via queue means the email can be retried independently without re-doing the DB write.

---

## Stage 6

### Priority Inbox — Top N Notifications

#### Scoring Formula
```
priorityScore = typeWeight + recencyScore
recencyScore  = 1 / (hoursElapsed + 1)
```

| Type | Weight |
|------|--------|
| Placement | 3 |
| Event | 2 |
| Result | 1 |

Newer notifications score higher within each type. A brand-new Placement notification scores ~4.0; a day-old Result notification scores ~1.04.

#### Maintaining Top 10 Efficiently as New Notifications Arrive

Use a **min-heap of size N**:
- Maintain a heap of the top N notifications by score.
- When a new notification arrives, calculate its score.
- If score > heap minimum, replace the minimum with the new notification.
- This gives O(log N) insertion time, far better than re-sorting the full list each time.

In practice with Node.js: re-sort is fine up to ~10,000 notifications (O(n log n) is negligible). For high-throughput production systems, a min-heap or Redis sorted set (`ZADD`/`ZREVRANGE`) is the right tool.

Implementation: see `notification_app_be/src/domain/priorityScorer.js`
