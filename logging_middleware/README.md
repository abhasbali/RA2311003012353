# Logging Middleware

A reusable logging utility that sends structured logs to the AffordMed evaluation server.

## Files

| File | Purpose |
|------|---------|
| `logger.js` | Core `Log()` function — validates fields and POSTs to the log API |
| `httpLogger.js` | Express middleware — logs every HTTP request and response |

## Usage

### Core Logger
```js
const { Log } = require('./logging_middleware/logger');

Log('backend', 'info',  'controller', 'Fetched 5 depots from evaluation API');
Log('backend', 'error', 'db',         'Database connection refused on port 5432');
Log('backend', 'fatal', 'db',         'Critical database connection failure');
Log('backend', 'warn',  'handler',    'Mechanic hours budget is zero for depot ID 3');
Log('backend', 'debug', 'domain',     'Knapsack solver selected 12 tasks with score 87');
```

### HTTP Request Logger (Express)
```js
const { httpLogger } = require('./logging_middleware/httpLogger');
app.use(httpLogger); // attach before routes
```

## Log Function Signature
```js
Log(stack, level, package, message)
```

| Param | Allowed Values |
|-------|---------------|
| `stack` | `backend`, `frontend` |
| `level` | `debug`, `info`, `warn`, `error`, `fatal` |
| `package` | `cache`, `controller`, `cron_job`, `db`, `domain`, `handler`, `middleware`, `router` |
| `message` | Any descriptive string |

## Environment Variables
| Variable | Description |
|----------|-------------|
| `CLIENT_ID` | Your AffordMed client ID from registration |
| `CLIENT_SECRET` | Your AffordMed client secret from registration |
