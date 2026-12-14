# Instacertify API

Phase 0 only. Lead ingest, portal quote links and Zoho are later phases. Do not call Twenty from the customer portal. The portal will call the Hub only.

## Hub health

`GET /health`

`GET /api/v1/health`

No authentication. Example when the process is up and its database and Redis are not configured (unit tests):

```json
{
  "status": "ok",
  "service": "instacertify-hub",
  "environment": "test",
  "checks": {
    "process": "ok",
    "database": "not_configured",
    "redis": "not_configured"
  }
}
```

In Docker, `database` and `redis` should be `"ok"`. If either check fails, the status is `"error"` and the HTTP status is 503.

The body never includes passwords, tokens or connection strings.

## Customer portal health

`GET /api/health` on the portal returns:

```json
{ "status": "ok", "service": "customer-portal" }
```

## Website forms

The ready-to-paste snippet for instacertify.com is Phase 1, when the lead ingest endpoint exists.
