# 02 — Complete System Architecture & Dependency Map

## 1. Multi-Repository Ecosystem Discovered

| Location | Repo / Purpose | Runtime / Stack | Current Status |
| :--- | :--- | :--- | :--- |
| `C:\Users\prabh\Documents\code projects\ekorabazaar` | Main storefront, API gateway, admin/seller portals, SEO/feeds, Prisma schema | Next.js `16.4.6`, React `19.2.4`, Prisma `7.9.1`, Node `22+`, Railway (`railway-hikari` edge `sin1`) | **Active production app** (HEAD `4dafc49`, 412 commits, 8 modified + 5 untracked files) |
| `C:\Users\prabh\Documents\code projects\ekorabazaar\stock-verification` | **Nested (gitignored!) active multi-supplier Vault pipeline** (`crawlerVault.ts`, `diffEngine.ts`, `applyEngine.ts`, `aiCategorizer.ts`, `classifier.ts`, `sync.log`) | TypeScript / Node + Gemini `gemini-3.8-flash` | **Active ingestion engine** (last logged run `2026-12-08`) |
| `C:\Users\prabh\Documents\code projects\stock-verification` | Legacy standalone Jindeal-only scraper | TypeScript / Node | **Superseded / broken** (hardcoded relative path, `Number(productId)` SQL bug) |
| `C:\Users\prabh\Documents\code projects\variant-price-add` | Standalone WooCommerce multi-variant pricing & CSV matrix pipeline | Python (`scraper.py`, `normalizer.py`, `pricing_engine.py`, `sync_catalog.py`) | **Unwired offline tool** (writes `data/target_products.json`, not Postgres) |
| `C:\Users\prabh\Documents\code projects\customer-intelligence` | Decoupled standalone CI analytics service (OpenAPI 3.1 v1) | Next.js + separate Postgres Prisma schema | Extracted Dec 8 (`e4b13e7`); main app uses fault-tolerant HTTP client (`ci-client.ts`) |
| `C:\Users\prabh\Documents\code projects\ekorabazaar-ci-decouple` | Git worktree used for CI decoupling | Next.js (linked `.git` file) | Branch artifact |
| `C:\Users\prabh\Documents\code projects\scent-quest` | Extracted craft kit builder (`468409c`) | Next.js standalone | **Note:** Uncommitted `src/components/ScentQuest.tsx` & `src/lib/scent-quest.ts` exist again in `ekorabazaar`! |

---

## 2. End-to-End Architecture & Dependency Graph

```mermaid
flowchart TD
  subgraph Suppliers
    J["Jindeal (WooCommerce HTML)"]
    M["Matin Impex (Shopify JSON)"]
    E["Manual / Excel Catalogues (EKORA_OFFICIAL / CATALOG)"]
  end

  subgraph Ingestion
    V["ekorabazaar/stock-verification Vault (crawlerVault + diffEngine + applyEngine)"]
    AI["Gemini gemini-3.8-flash (5s timeout → boilerplate fallback)"]
    EX["scripts/export-catalog-json.ts"]
    PY["variant-price-add (Python offline tool)"]
  end

  subgraph DataLayer
    PG1["Local .env Railway PG (junction.proxy.rlwy.net:42738/railway) — STALE ORDERS (Dec 6)"]
    PG2["Live Prod Railway PG (inferred separate DB, e.g. splendid_prosperity)"]
    PJ["src/lib/data/products.json (13.32 MB, 7,796 SKUs, 0 weights)"]
    SB["Supabase Storage (kdueextytvccwonwvkvz.supabase.co) — STILL ACTIVE"]
    FB["Firebase Storage (unauth KYC uploads: PAN/Aadhaar/GST)"]
  end

  subgraph App["Next.js 16.4.6 App Router (ekorabazaar.in on Railway)"]
    SSR["Pages: /, /shop, /wholesale/*, /products/[id], /blog, /guides, /formulations, /tools/*"]
    API["Catch-all /api/[...slug]/route.ts → router.ts (allRoutes)"]
    PROXY["src/proxy.ts (RBAC boundary: /admin, /seller/dashboard, /account, /api/admin, /api/seller)"]
    SEO["sitemap.ts (7 sub-sitemaps) + feeds/products.xml + llms.txt + robots.txt"]
  end

  subgraph External["External Services"]
    RZP["Razorpay (Orders, Callback, Webhook — 0 WebhookEvent rows!)"]
    SR["Shiprocket (Manual AWB today; 0 API-created orders)"]
    GA["GA4 (G-YTRDDR6JBB) + Microsoft Clarity (xl8241neb6)"]
    CI["Customer Intelligence Service (HTTP HMAC, optional)"]
    RES["Resend (order/reset emails) + Nodemailer/Gmail (/api/apply)"]
    GHA["GitHub Actions (restore-expired q15m, ci-reconcile nightly)"]
  end

  J --> V
  M --> V
  V --> AI
  V --> PG1
  E --> PG1
  E --> PG2
  PG1 --> EX --> PJ
  PJ --> SSR
  PG2 --> SSR
  PG2 --> SEO
  API --> PG2
  API --> SB
  SSR --> FB
  API --> RZP
  API --> SR
  API --> CI
  API --> RES
  SSR --> GA
  GHA --> API
  PROXY --> API
```

---

## 3. Critical Architectural Finding: Split-Brain Production Databases (P0)

**Classification:** Systemic architectural problem / Critical data integrity issue

| Evidence Point | Local `.env` DB (`junction.proxy.rlwy.net:42738/railway`) | Live Production `https://ekorabazaar.in` |
| :--- | :--- | :--- |
| Max `Order.createdAt` | `2026-12-06T06:55:55.445Z` (0 orders in 15 days) | Unknown (cannot inspect prod Railway env directly) |
| Max `Event.createdAt` / `User.createdAt` / `Lead.createdAt` | `2026-12-06T06:56Z` | Active live site serving pages |
| Max `Product.createdAt` / `updatedAt` | `2026-12-19T14:47:54.643Z` (2,354 rows created post-Dec 6!) | — |
| Product `877bd063-9590-461b-80a7-e89ee91e9234` (`Body Butter Base`, ₹1) | `status = 'PUBLISHED'`, `isActive = true` (also in `products.json`) | **HTTP `404 Not Found`** |
| Product `3074` (`Papaya Sk Fragrance Oil`) | `source = 'SCRAPER'`, `price = 10900`, `wholesaleTiers = null` (NOT in `products.json`) | **HTTP `200`, `₹109`, `InStock`** |
| Product `790` (`Perfume Base Liquid`) | `source = 'EKORA_OFFICIAL'`, `price = 35000`, `wholesaleTiers = null` | **HTTP `200`, `wholesaleTiers` active → rendered `₹12,000` / `₹25,000` / `₹35,000`!** |
| Supabase Storage URLs in `Product` | **0 rows** (`DB_SUPABASE_IMGS: []`) | **3 live URLs on `/shop`** uploaded **Dec 8 & Dec 16, 2026** (`1796753631870`, `1796753791102`, `1797445652262`) |
| Restore logs in `backups/` | `railway_restore_2026-12-06.log` (5,077 B) **AND** `splendid_prosperity_restore_2026-12-06.log` (5,077 B) | Likely connected to the **second** Dec 6 restore target |

### 5-Level Root-Cause Trace
1. **Symptom:** Data anomalies seen in `.env` DB contradict live website URLs (404s, prices, images).
2. **Immediate technical cause:** Two separate PostgreSQL databases were restored on `2026-12-06` (`railway` and `splendid_prosperity`).
3. **Underlying business logic:** During Supabase-to-Railway migration, operators restored both DB instances; local `.env` kept pointing at one while Railway prod env points at the other.
4. **Architectural root cause:** No single environment registry, DB fingerprint banner in `/api/admin/overview`, or migration lock verifying `target_db === prod_db`.
5. **Downstream consequences:** Local scripts (`stock-verification`, `export-catalog-json`, price cleanups) may mutate the **wrong** DB, while real customer orders/leads/events post-Dec 6 live only in the other DB.

**Required Access to Verify:** Read-only `DATABASE_URL` hostname/db fingerprint from Railway production service variables (do NOT print password).

---

## 4. Catch-All API Consolidation Architecture
- **`src/app/api/[...slug]/route.ts`** routes ALL ~90 API endpoints through a single `src/server/api/router.ts` + `src/server/api/routes.ts` registry (originally built to bypass Vercel serverless function limits — see `docs/function-consolidation-final-report.md`).
- **Residual side effect:** `src/proxy.ts:80-88` only matches `/api/admin/:path*` and `/api/seller/:path*`; every other route relies exclusively on handler-level auth guards.
- **Residual deployment artifact:** `vercel.json` (`{"crons": []}`), `.vercelignore`, `@vercel/analytics` in `package.json`, and CSP allowances for `va.vercel-scripts.com` remain even though production now runs on **Railway** (`railway.json`, `nixpacks.toml`, `Procfile`).

---

## 5. Hidden Cross-System Dependencies
1. **`pricing.ts` ↔ `Product.source` ↔ `wholesale/[category]/page.tsx` ↔ `ProductCard.tsx`:** A page pre-normalizing `price` without setting `_isINR: true` causes `ProductCard` to silently divide by 100 again!
2. **`crawlerVault.ts` (`flagMouldsOutOfStock`) ↔ `Product.stock` ↔ `products.json` ↔ SEO:** A scraper flag for `MATIN_IMPEX` turned **49.4% of all moulds** into OOS/unbuyable pages indexed in Google.
3. **`Product.weightKg` (93.4% NULL) ↔ `shipping.ts` ↔ `checkout.ts` ↔ `Order.shipping`:** Missing DB weights silently collapse every domestic order to ₹90 flat shipping regardless of real weight.
4. **`CartItem` (`@@unique([cartId, productId])`) ↔ `ekora_cart_variants` cookie ↔ `guest-cart.ts` ↔ `handleSyncCart`:** Splitting variant identity between Postgres and a 50-item cookie corrupts multi-variant carts on login.
5. **`AuditLog` tombstones (`deleted-products.ts`) ↔ `products/[id]/page.tsx` vs `sitemap.ts`:** PDPs respect delete tombstones; `sitemap.ts` does NOT!
6. **`ci-client.ts` ↔ `ci-reconcile.ts` ↔ `CookieConsent.tsx`:** Decoupled CI service still receives `consent_granted: true` hardcoded on server-side events.
