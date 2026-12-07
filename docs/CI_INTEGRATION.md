# Customer Intelligence Integration (External Service)

Ekora Bazaar delegates behavioral analytics, session diagnostics, and retention workflows to the standalone service [`Prabhleen114/customer-intelligence`](https://github.com/Prabhleen114/customer-intelligence), operated as an external third-party-style API.

## Architecture Guarantees
- **Zero Database Sharing**: Customer Intelligence owns a completely separate PostgreSQL instance and runtime. Ekora Bazaar never queries CI's database directly, and CI never queries Ekora Bazaar's database (`DATABASE_URL`).
- **Contract-Driven Integration**: All communication happens over HTTPS/JSON following the CI OpenAPI v1 contract (`/api/v1/health`, `/api/v1/events/ingest`, `/api/v1/webhooks/orders`, `/api/v1/webhooks/customers`, `/api/v1/webhooks/catalog`, `/api/v1/customers/{externalCustomerId}/insights`, `DELETE /api/v1/customers/{externalCustomerId}`).
- **Zero Impact & Non-Blocking Execution**:
  - Server-side CI adapters (`src/lib/server-ci.ts`) schedule calls via Next.js `after()` so commerce and checkout responses never block waiting on CI.
  - All HTTP calls pass through `src/lib/ci-client.ts` with a `1500ms` write timeout (`800ms` on reads), 1 transient retry with jitter on network/5xx errors, and a 5-failure / `60s` sliding circuit breaker.
  - If `CI_BASE_URL` is unset or `CI_ENABLED="false"`, server calls are silent no-ops and Ekora Bazaar operates at 100% capacity.
- **Drift Recovery (Nightly Reconcile)**: `/api/cron/ci-reconcile` (authenticated via `CRON_SECRET`) idempotently syncs recently updated orders and customers to CI with monotonic `occurred_at` timestamps so temporary CI downtime causes zero permanent data drift. CI rejects stale out-of-order updates automatically.

## Environment Variables (Optional on Ekora Bazaar)

| Variable | Scope | Description |
| --- | --- | --- |
| `CI_ENABLED` | Server | Set `"false"` to disable all server-side CI HTTP calls immediately |
| `CI_BASE_URL` | Server | Base URL of standalone CI service (e.g. `https://ci.ekorabazaar.in` or `http://localhost:3100`) |
| `CI_SERVICE_API_KEY` | Server | Bearer / `X-CI-Api-Key` token matching an active key in CI `CI_SERVICE_API_KEYS` |
| `CI_WEBHOOK_SECRET` | Server | HMAC-SHA256 signing secret matching an active secret in CI `CI_WEBHOOK_SECRETS` |
| `CI_TIMEOUT_MS` | Server | Optional write timeout override in ms (default `1500`) |
| `NEXT_PUBLIC_CI_BASE_URL` | Browser | Base URL for browser beacons (`${url}/api/v1/events/ingest`) |
| `NEXT_PUBLIC_CI_INGEST_URL` | Browser | Direct override URL for browser event ingest |
| `NEXT_PUBLIC_CI_INGEST_KEY` | Browser | Public write-only ingest key matching CI `CI_INGEST_PUBLIC_KEYS` |
| `NEXT_PUBLIC_CI_DASHBOARD_URL` | Browser | Optional standalone CI console URL linked in `/admin` sidebar |

## Legacy Schema Cleanup Status (Pending Step 8 Approval)
Historical `CI*` tables and `CustomerFlag` remain untouched in `prisma/schema.prisma` until production backfill into CI's standalone PostgreSQL database is verified and approved for removal.
