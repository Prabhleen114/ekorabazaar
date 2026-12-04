# Production Rollout & Environment Configuration Checklist

Do NOT run any of these commands automatically against production without explicit review and approval.

## 1. Required / Security-Critical Railway Environment Variables

Verify or configure these in the Railway production service variables:

| Variable | Requirement | Purpose |
| :--- | :--- | :--- |
| `JWT_SECRET` (or `SESSION_SECRET`) | **Mandatory** | Dedicated HMAC-SHA256 signing secret for sessions, order summary access tokens, and password reset tokens. Do NOT reuse `SUPABASE_SERVICE_ROLE_KEY`. |
| `CRON_SECRET` | **Mandatory** | Bearer token protecting `POST /api/cron/restore-expired` and `GET /api/cron/intelligence`. Now fail-closed (`500`/`401` if unset). |
| `RESEND_API_KEY` | **Recommended** | Required for admin order notification emails and customer password reset emails. |
| `RESEND_FROM_EMAIL` | **Recommended** | Verified Resend sender domain identity (e.g. `Ekora Bazaar Orders <orders@ekorabazaar.in>`). |
| `SHIPROCKET_WEBHOOK_TOKEN` | **Recommended** | Shared secret verified with `crypto.timingSafeEqual` on `POST /api/webhooks/shiprocket`. |
| `DATABASE_SSL_CA` / `DB_SSL_REJECT_UNAUTHORIZED` | **Optional hardening** | Provide Supabase root CA PEM in `DATABASE_SSL_CA` to enable strict TLS certificate verification (`rejectUnauthorized: true`). |

## 2. Database Migration Reconciliation (Supabase PostgreSQL)

Pre-existing baseline audit observed older local migrations absent from `_prisma_migrations` (`20260907000000_add_customer_cart_address`, `20260914000000_shiprocket_integration`, `20260915100000_add_dispatched_at_and_intelligence`, `20261112150000_add_coupon_system`, `20261120000000_add_checkout_growth_system`, `20261128000000_admin_portal_enhancements`), plus additive index migrations `20261129000000_audit_log_indexes_and_cascade` and `20261204000000_perf_catalog_order_indexes` (reconciling missing `Product` and `Order` indexes against live PostgreSQL).

Safe production rollout sequence:
1. Inspect live `_prisma_migrations` and confirm whether objects from those older migrations are already applied in PostgreSQL.
2. For each already-present migration, mark it resolved without re-running destructive SQL:
   ```bash
   npx prisma migrate resolve --applied <migration_name>
   ```
3. Run forward-only migration deployment once reconciled:
   ```bash
   npx prisma migrate deploy
   ```

## 3. Infrastructure & Latency Recommendations (Railway / Supabase / Cloudflare)

- **Supabase <-> Railway region alignment (verify in Railway runtime)**: External HTTP headers on `ekorabazaar.in` report edge `sin1` while the configured database pooler hostname resolves to `aws-0-ap-northeast-1.pooler.supabase.com`. Verify actual Railway-to-Supabase query RTT from inside the production Railway runtime; if cross-region latency is confirmed, co-locating the Supabase database or read replica closer to the Railway region will reduce uncached DB round-trip time.
- **Railway `DB_POOL_MAX`**: Ensure `DATABASE_URL` points to the Supabase transaction pooler (`:6543`) and keep `DB_POOL_MAX=10` to avoid connection exhaustion during SSR bursts.
- **DNS / Edge Routing**: `www.ekorabazaar.in` currently proxies via Cloudflare (`A` + `AAAA`) and `301`-redirects to apex `ekorabazaar.in` (`153.52.255.1` on Railway). Keep canonical links pointing to `https://ekorabazaar.in` to avoid the extra redirect hop, and verify IPv6 connectivity if proxying apex through Cloudflare.

## 3. Railway Scheduled Cron Replacement (`vercel.json`)

Because production runs on Railway (`NIXPACKS`), `vercel.json` cron entries do not execute automatically. Configure a Railway Cron service or external scheduler calling:

- Every 15 minutes: `POST https://ekorabazaar.in/api/cron/restore-expired`
  Header: `Authorization: Bearer <CRON_SECRET>`
- Daily / Hourly per schedule: `GET https://ekorabazaar.in/api/cron/intelligence`
  Header: `Authorization: Bearer <CRON_SECRET>`
