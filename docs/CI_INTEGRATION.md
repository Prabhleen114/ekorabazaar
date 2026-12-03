# Customer Intelligence Integration (External Service)

Ekora Bazaar delegates all Customer Intelligence analytics, session diagnostics, and retention workflows to the standalone service at [`Prabhleen114/customer-intelligence`](https://github.com/Prabhleen114/customer-intelligence).

## Architecture Guarantees
- **Zero Impact Fallback**: All calls pass through `src/lib/ci-client.ts` with a `1.5s` timeout (`800ms` on reads), 1 transient retry, and a 5-failure / `60s` sliding circuit breaker.
- **Zero Embedded Code**: If `CI_BASE_URL` or `NEXT_PUBLIC_CI_INGEST_URL` is unset, or if the CI server is offline, Ekora Bazaar skips telemetry as a silent no-op and continues operating at 100% capacity.
- **Database Sharing**: Both services may point to the shared PostgreSQL instance when needed by `customer-intelligence`, while Ekora Bazaar code itself contains zero embedded CI routes, pages, cron jobs, or `CI*` table writes.

## Environment Variables (Optional)

| Variable | Scope | Description |
| --- | --- | --- |
| `CI_ENABLED` | Server | Set `"false"` to force-disable server-side CI network calls |
| `CI_BASE_URL` | Server | Base URL of standalone CI service (e.g. `https://ci.ekorabazaar.in`) |
| `CI_SERVICE_API_KEY` | Server | Bearer / `X-CI-Api-Key` token matching CI's `CI_SERVICE_API_KEY` |
| `CI_WEBHOOK_SECRET` | Server | Shared HMAC-SHA256 signing secret (`X-Signature`) |
| `CI_TIMEOUT_MS` | Server | Optional write request timeout override (default `1500` ms) |
| `NEXT_PUBLIC_CI_BASE_URL` | Browser | Base URL for browser beacons (`${url}/api/v1/events/ingest`) |
| `NEXT_PUBLIC_CI_INGEST_URL` | Browser | Direct override URL for event ingest |
| `NEXT_PUBLIC_CI_INGEST_KEY` | Browser | Public write-only ingest key matching `CI_INGEST_PUBLIC_KEY` |
| `NEXT_PUBLIC_CI_DASHBOARD_URL` | Browser | Optional standalone CI dashboard URL linked in `/admin` sidebar |
