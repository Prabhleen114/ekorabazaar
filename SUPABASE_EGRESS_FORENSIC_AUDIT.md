# Supabase Egress & Database Bandwidth Forensic Audit — Ekora Bazaar

**Audit Target:** Ekora Bazaar (`ekorabazaar`)  
**Repository State Audited:** `HEAD` at commit `d719483` (with git history inspected back through `0b72847` on `2026-11-29` and `970ddff` on `2026-12-02`)  
**Scope & Mode:** Strict read-only forensic code audit. Zero source files, dependencies, environment variables, schemas, or database state were modified.

---

## 1. Executive Summary

### Incident Metrics Provided
- **Supabase Free Plan Allowance:** 5 GB included uncached egress  
- **Total Egress Consumed:** 9.16 GB (4.16 GB overage)  
- **Daily Spikes Attributed 100% to Shared Pooler Egress:**
  - **Nov 29:** ~1.191 GB Shared Pooler Egress
  - **Dec 02:** ~897.822 MB Shared Pooler Egress
- **Google Analytics (Last 7 Days):** 465 active users, 438 new users, 2.3K page views, 8K events

### Key Forensic Conclusion
1. **Why 100% of Daily Egress Is Shared Pooler Egress (Confirmed):**  
   Ekora Bazaar does **not** use the Supabase PostgREST Data API (`supabase.from(...)` = 0 occurrences across `src/`), and `src/lib/data/products.json` (`5,583` products / `5,638` image references) contains **zero `.supabase.co` URLs** (images are primarily served from `cdn.shopify.com` (`2,780`), `jindeal.com` (`2,084`), local `/images/` (`550`), and `matinimpex.com` (`186`)). Instead, **100% of PostgreSQL read/write traffic** flows through `pg.Pool` + `@prisma/adapter-pg` in `src/lib/db.ts` connected to Supabase's **Shared Transaction Pooler (`pooler.supabase.com:6543`)**. Consequently, every byte returned from PostgreSQL `SELECT` queries—wide product descriptions, `images[]` arrays, JSONB fields (`wholesaleTiers`, `addressSnapshot`, `pricingSnapshot`), and full-table catalog/sitemap scans—is billed directly under **Shared Pooler Egress**.
2. **Why Shared Pooler Egress Is Massively Disproportionate to GA Traffic (Confirmed Mechanisms + Production Verification Required):**  
   Google Analytics JS tags only measure human/JS-executing browsers (~2.3K page views). They do **not** measure search-engine bots, AI crawlers, merchant-feed pollers, RSS/sitemap crawlers, or uncached SSR requests. Specifically:
   - **Pre-`d719483` Production State (Active on Nov 29–Dec 02):** Until commit `d719483` (2026-12-03 01:32 IST), `src/app/page.tsx` (`revalidate = 300`) invoked `getUnifiedCatalog()` on every 5-minute homepage ISR refresh—pulling every `PUBLISHED` active `Product` row including wide columns (`description`, `wholesaleTiers`, `images`) just to render 4 trending cards—while `src/app/feeds/products.xml/route.ts` executed an unfiltered full-table `prisma.product.findMany` (`OR: [{ sellerId: null }, { sellerId: { not: null } }]`) selecting `description`, `images`, `category`, and `seller`.
   - **Active Remaining Egress Drivers on Current `HEAD` (`d719483`):**
     1. **Fully Dynamic `/shop` Route Calling `getUnifiedCatalog()` (`src/app/shop/page.tsx`, `src/lib/catalog.ts`, `src/server/api/handlers/misc.ts`):** `/shop` has no ISR (`revalidate`) and reads `searchParams` dynamically on every SSR hit. Whenever the 60-second `globalThis.__ekoraCatalogDbCache` expires, restarts, or is cleared by `invalidateCatalogCache()` (called on 9 mutation paths including **every checkout order creation** and Razorpay webhook), `getUnifiedCatalog()` fetches **all** active `PUBLISHED` `Product` rows with wide payload columns (`description`, `wholesaleTiers`, `images`, `categoryRef`, `seller`) plus all non-published product IDs. Both `/shop` SSR and `/api/products` infinite-scroll/filter requests hit this function, and `ShopClient.tsx` passes hydrated products to client state.
     2. **Duplicate Un-cached PDP Queries Amplified by Permissive Crawler Rules (`src/app/products/[id]/page.tsx`, `public/robots.txt`, `next.config.ts`):** On every PDP cache miss or 300s revalidation, `generateMetadata()` and `ProductDetailsPage()` each call `getProductData()` independently **without React `cache()`**—executing **2 identical `prisma.product.findUnique` (with `seller` join)** and up to **2 `prisma.product.findMany` variant queries** per page render, plus `getPublicProductReviews()`. `public/robots.txt` explicitly allows `/` for `Googlebot`, `Bingbot`, `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `Google-Extended`, `PerplexityBot`, `ClaudeBot`, and `Applebot-Extended`, while `next.config.ts` sets `htmlLimitedBots: /.*/` (forcing synchronous full-page SSR/blocking render for bots).
     3. **N+1 & Full-Table Sitemap Generation (`src/app/sitemap.ts`):** `sitemap.ts` (`revalidate = 3600`) runs a loop of ~43 `prisma.product.findFirst` queries inside `categories` sitemap AND another loop of ~43 `prisma.product.findFirst` queries inside `guides` sitemap (~86 sequential DB round-trips), while the `products` sitemap queries **every row in `Product`** without a `take` limit or `PUBLISHED` DB filter.
     4. **Unbounded Admin/Seller Endpoints & Heavy Lead Sync (`admin.ts`, `seller.ts`, `leads-server.ts`):** `handleGetAdminProducts`, `handleGetAdminSellers`, `handleGetAdminPriceRequests`, `handleGetSellerOrders`, and `handleGetSellerProducts` fetch unbounded collections with full wide columns (`description`, `wholesaleTiers`, `images`, `addressSnapshot`, `pricingSnapshot`, `OrderItem`). `syncLeadsFromExistingData()` (`GET /api/admin/leads`) pulls up to 250 `Order` rows + 150 `Cart` rows with nested relations and performs N+1 per-item queries.
     5. **Redundant Client Requests (`BuyerNavbar.tsx` + `CartIcon.tsx`):** Every page mount across the site triggers **two separate `GET /api/auth/me` calls** (`BuyerNavbar` line 33 and `CartIcon` line 17), each querying `prisma.user.findUnique` with `seller` and `addresses`.

*(Note: Quantitative breakdown of how much of the 1.191 GB / 897.82 MB came from `getUnifiedCatalog()` vs PDP crawls vs `/feeds/products.xml` vs admin/leads requires Supabase `pg_stat_statements` and Railway HTTP access logs, detailed in Section 15.)*

---

## 2. Existing Application Architecture

- **Framework & Runtime:** Next.js App Router (`next.config.ts`), deployed as Node.js server (`NIXPACKS` on Railway per `docs/PRODUCTION_ROLLOUT.md`, using standard `output` SSR + ISR).
- **Database Access Layer (`src/lib/db.ts`):**
  - Uses `@prisma/client` with `@prisma/adapter-pg` (`PrismaPg`) backed by a lazy-initialized `pg.Pool` singleton stored on `globalThis.__prismaPool`.
  - Reads `DATABASE_URL` and rewrites `pooler.supabase.com:5432` to `pooler.supabase.com:6543` (`Session` -> `Transaction` mode Shared Pooler).
  - Pool sizing: `max = 10` for `:6543` (`2` during Next production build phase, `5` if direct/5432). `connectionTimeoutMillis: 20000`, `idleTimeoutMillis: 30000`.
- **Supabase Client (`src/lib/supabase.ts`):**
  - Single server-side client `supabaseServer` created via `@supabase/supabase-js` using `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
  - Used **only** for Storage bucket uploads (`product-images`) in `admin-products.ts`, `seller.ts`, and a storage status check in `misc.ts`. Zero database queries go through `@supabase/supabase-js`.
- **Unified Catalog Hybrid Architecture (`src/lib/catalog.ts`, `src/lib/catalog-json.ts`):**
  - Static baseline catalog: `src/lib/data/products.json` (`11+ MB`, `5,583` product entries). Lazy-parsed once per Node worker process by `catalog-json.ts`.
  - Live database overlay: PostgreSQL `Product` table via Prisma overrides JSON entries by matching `id` and appends seller/admin-created products.
  - `getUnifiedCatalog()` caches DB result arrays (`pubRows`, `nonPublishedIds`) on `globalThis.__ekoraCatalogDbCache` for `60_000 ms` (60s) and caches the merged `{ catalog, facets }` for `60_000 ms` on `globalThis.__ekoraCatalogMergedCache`. `invalidateCatalogCache()` clears both caches immediately upon product/order/seller mutations.
- **API Routing (`src/app/api/[...slug]/route.ts`, `src/server/api/routes.ts`):**
  - Catch-all Node.js API router (`export const dynamic = 'force-dynamic'`, `maxDuration = 60`), dispatching ~115 HTTP route entries across modular handler files (`auth.ts`, `cart.ts`, `checkout.ts`, `account.ts`, `seller.ts`, `admin.ts`, `admin-products.ts`, `reviews.ts`, `scent-quest.ts`, `webhooks-cron.ts`, `misc.ts`).
- **Route Protection (`src/proxy.ts`):**
  - Intercepts `/`, `/admin/:path*`, `/seller/dashboard/:path*`, `/api/admin/:path*`, `/api/seller/:path*`, and `/account/:path*` using signed JWT cookie verification (`decrypt`) without hitting the database.
- **Image Pipeline (`next.config.ts`, `src/lib/image-optimization.ts`, `src/components/ProductImageClient.tsx`):**
  - Next.js Image Optimization enabled for `image/avif` and `image/webp`.
  - `shouldBypassImageOptimizer()` intentionally bypasses `/_next/image` for `.supabase.co` URLs (and `jindeal.com`, `cdn.shopify.com`, etc. unless routed otherwise) — note `cdn.shopify.com` and `jindeal.com` are routed or bypassed per `image-optimization.ts`.

---

## 3. Complete Supabase Query Inventory

All PostgreSQL queries execute through Prisma -> `pg.Pool` -> Supabase Shared Pooler (`src/lib/db.ts`). Below is the complete operational inventory organized by subsystem.

### A. Storefront Catalog, Search & Feeds (Public / Crawler-Facing)

| Location / Function | Prisma Query | Columns / Relations Selected | Limits / Caching | Risk Level |
|---|---|---|---|---|
| `src/lib/catalog.ts` (`getUnifiedCatalog`) | `prisma.product.findMany` (x2 in `Promise.all`) | Published query selects `id, title, price, customerPrice, mrp, stock, moq, status, isActive, categoryId, category, source, imageUrl, images, description, wholesaleTiers, excludedFromTiers, sellerId, createdAt, categoryRef(name), seller(id, brandName, accountStatus)`; second query selects `{ id }` for non-published rows. | **Unbounded** (`all` matching rows). 60s `globalThis` TTL; invalidated on 9 mutation sites. | **P0** |
| `src/lib/catalog.ts` (`getCatalogProductsByIds`) | `prisma.product.findMany` | `where: { id: { in: cleanIds }, status: PUBLISHED, isActive: true }`; same wide select + `seller` | Bounded to passed IDs (`4` on homepage `/`). No in-memory cache; relies on page ISR (`revalidate = 300`). | **P3** |
| `src/app/products/[id]/page.tsx` (`getProductData`) | `prisma.product.findUnique` + optional `prisma.product.findMany` (variant IDs) | **All `Product` scalar columns** (no `select`, uses `include: { seller: { select: ... } }`) + variant `Product` rows (`include: { seller }`) | **Called twice per render** (`generateMetadata` + `ProductDetailsPage` without `React.cache()`). Route `revalidate = 300`. | **P0** |
| `src/lib/reviews-server.ts` (`getPublicProductReviews`) | `prisma.review.findMany` | `id, productId, rating, title, comment, reviewerName, isVerifiedPurchase, createdAt` where `APPROVED` | **Unbounded** (no `take` limit on reviews per product). Executed on every PDP render & `GET /api/products/:id/reviews`. | **P2** |
| `src/app/store/[sellerId]/page.tsx` (`getSellerWithProducts`) | `prisma.seller.findUnique` | `Seller` + `user(businessName, name)` + `businessDetails` + **all columns** of `products` where `PUBLISHED & isActive` | **Unbounded** products array per seller. Calls `getSellerWithProducts` twice (`generateMetadata` + page), though Next `fetch`/route has `revalidate = 3600`. | **P2** |
| `src/app/blog/[slug]/page.tsx` | `prisma.product.findMany` | Full `Product` scalar rows (`take: 4`) | `take: 4`, SSG (`dynamicParams = false`). | **Low** |
| `src/app/sitemap.ts` (`sitemap()`) | `prisma.product.findFirst` (in `for` loops for `categories` & `guides`) + `prisma.product.findMany` (`products`) + `prisma.seller.findMany` (`sellers`) | `findFirst` selects `{ id }` in N+1 loops (~43 categories + ~43 guides = ~86 queries). `products` selects `{ id, status, isActive, sellerId, updatedAt, seller }` across **all rows**. | `revalidate = 3600`. Unbounded `products` table scan + ~86 sequential `findFirst` calls. | **P1** |
| `src/app/feeds/products.xml/route.ts` | `prisma.product.findMany` (x2 in `HEAD` `d719483`; was 1 wide unfiltered scan before `d719483`) | Live query selects `id, title, description, price, customerPrice, stock, isActive, status, category, imageUrl, images, sellerId, createdAt, updatedAt, seller`. Override query selects `{ id }`. | `revalidate = 3600`. Unbounded live DB product export. Prior to `d719483`, lacked `PUBLISHED/isActive/stock > 0` filters. | **P1** |
| `src/server/api/handlers/scent-quest.ts` | `prisma.product.findMany` | `where: { id: { in: allIds } }`; `select: { id, stock, isActive, status }` | Bounded (`allIds` fixed static list). No `Cache-Control` or server TTL cache. | **P3** |

### B. Auth, Account, Cart & Checkout

| Location / Function | Prisma Query | Columns / Relations Selected | Frequency / Risk |
|---|---|---|---|
| `src/server/api/handlers/auth.ts` (`handleMe`) | `prisma.user.findUnique` | `id, email, name, phone, businessName, role, createdAt`, `seller(id, brandName, accountStatus)`, `addresses(name, phone, take: 1)` | Called **twice** on every page mount (`BuyerNavbar` + `CartIcon`). High RPS for logged-in users. (**P1**) |
| `src/server/api/handlers/auth.ts` (`handleLogin`, `handleSignup`, `handleGoogleCallback`, `handleForgotPassword`, `handleResetPassword`) | `user.findUnique`, `user.create`, `user.update`, `user.upsert` | `User` + `Seller` (`handleLogin` loads `seller` + `addresses`) | Auth-only (low RPS). |
| `src/server/api/handlers/account.ts` (`handleGetAccountOrders`) | `prisma.order.findMany` | **All `Order` scalars** (`addressSnapshot`, `pricingSnapshot`, etc.) + `items`, `payments`, `statusHistory`, `shipments` | Unbounded history per customer (`no take`). (**P2**) |
| `src/server/api/handlers/account.ts` (`handleGetAddresses`, `Post`, `Patch`, `Delete`) | `address.findMany`, `count`, `updateMany`, `create`, `findFirst`, `update`, `delete` | `Address` scalars | Low volume (account/checkout pages). |
| `src/server/api/handlers/cart.ts` (`handleGetCart`, `handlePostCart`, `handleSyncCart`, `handleGuestCart`) | `cart.findUnique` / `product.findMany` / `product.findUnique` / `cartItem.*` | Explicit `select` on `Product` including **`description` and `wholesaleTiers`** on every cart read (`handleGetCart` / `handleGuestCart` / `loadCatalogVariantDbMap`)! | `description` unused in cart summary; triggers DB hits on cart view & every cart mutation. (**P2**) |
| `src/server/api/handlers/checkout.ts` (`handleQuote`) | `product.findMany`, `coupon.findUnique`, `couponUsage.count` | Used by `PricingEngine` (also `checkout-config.ts` loads `checkoutTier` + `checkoutConfig` with 60s memory cache) | Triggered on cart mount, quantity updates, coupon apply/re-validation, checkout mount. |
| `src/server/api/handlers/checkout.ts` (`handleRecommendations`) | `recModelState.findUnique`, `recRule.findMany`, `product.findMany` | `Product`: `id, title, price, customerPrice, imageUrl, category, wholesaleTiers, source` (`take: 40`) | Fires on Cart page mount and whenever `cartProductIds` or `gap` changes. (**P2**) |
| `src/server/api/handlers/checkout.ts` (`handleCreateOrder`) | `prisma.$transaction`: `product.findMany`, atomic `product.updateMany`, `coupon.*`, `ekoraPointsLedger.*`, `order.create`, `payment.create`, `cartItem.deleteMany`, plus `invalidateCatalogCache()` | Transactional checkout write + calls `upsertOrderLead(orderId)` | Low RPS (only on actual checkout submissions), **but clears catalog cache globally**. |
| `src/server/api/handlers/checkout.ts` (`handleGetOrderSummary`) | `prisma.order.findUnique` (`include: { items: true }`) | **All `Order` columns** + `items` | Success page only. |
| `src/server/api/handlers/checkout.ts` (`handleCheckoutAbandon`) | `upsertAbandonedCheckoutLead` -> `lead.findFirst`, `lead.upsert` | `Lead` | Rate-limited (`20/min/IP`), beacon on checkout unload. |

### C. Telemetry, Reviews, Coupons & Seller/Admin Endpoints

| Location / Function | Prisma Query | Columns / Relations Selected | Frequency / Risk |
|---|---|---|---|
| `src/server/api/handlers/misc.ts` (`handleEvents` / `POST /api/events`) | `prisma.event.create` | Inserts telemetry row (`select: { id: true }`) | Write-only (`select: { id }`), minimal egress. |
| `src/server/api/handlers/misc.ts` (`handleCollect` / `POST /api/collect`) | `prisma.cIEvent.createMany`, `prisma.cIIdentityLink.upsert` | Inserts batched UI events (up to 50/batch every 5s from client) | Write-only (minimal DB response bytes). |
| `src/server/api/handlers/misc.ts` (`handleCouponsValidate`) | `prisma.coupon.findUnique`, `prisma.couponUsage.count` | All `Coupon` scalars | Fires automatically on Cart/Checkout re-validation effects. |
| `src/server/api/handlers/misc.ts` (`handleApply`) | `user.findUnique`, `seller.create`, `sellerBusiness.create` | Onboarding write | Minimal. |
| `src/server/api/handlers/admin.ts` (`handleGetAdminProducts`) | `prisma.product.findMany` | **Unbounded**, **no `select`** (returns every column including `description`, `wholesaleTiers`, `images`) + `include: { seller: true }` | **P1** (large JSON payload per admin `/admin/products` load). |
| `src/server/api/handlers/admin.ts` (`handleGetAdminSellers`) | `prisma.seller.findMany` | **Unbounded**, `include: { businessDetails: true, user: { ... } }` | **P2** |
| `src/server/api/handlers/admin.ts` (`handleGetAdminPriceRequests`) | `prisma.priceChangeRequest.findMany` | **Unbounded**, `include: { product: true, seller: true }` (pulls full `Product` & `Seller` rows) | **P2** |
| `src/server/api/handlers/admin.ts` (`handleGetAdminOrders`) | `prisma.order.findMany`, `count`, `groupBy` | `limit` capped at `1000` (UI uses `20`), selects `addressSnapshot` JSONB + `items` + `payments` + `_count` | **P2** (especially if called with large `limit`). |
| `src/server/api/handlers/admin.ts` (`handleGetAdminOverview`) | 11 parallel `count`/`aggregate` queries | Counts/aggregates only | Low response bytes. |
| `src/server/api/handlers/admin.ts` (`handleGetAdminLeads`) -> `src/lib/leads-server.ts` (`syncLeadsFromExistingData`) | `order.findMany` (`take: 250`, `include: { items, customer, payments }`), `cart.findMany` (`take: 150`, nested `user{addresses, orders}`, `items{product}`), plus **up to 400 sequential N+1 `lead.findFirst` + `lead.upsert` queries**! | Wide nested `Order` (`addressSnapshot`, `pricingSnapshot`) & `Cart`/`Product` rows | **P1** (triggered directly on `GET /api/admin/leads`, 30s cooldown). |
| `src/server/api/handlers/admin-products.ts` (`handleGetAdminProductCategories`, `handleGetAdminManageProducts`) | `category.findMany`, `product.groupBy`, `product.findMany({ select: { id } })`, paginated `product.findMany` | `handleGetAdminManageProducts` selects `{ id }` across **all DB products** every page/filter click when `shouldIncludeJson=true`, plus full `Product` row columns on the paginated `take: 24` query (`no select`) | **P2** |
| `src/server/api/handlers/seller.ts` (`handleGetSellerOrders`) | `prisma.orderItem.findMany` | **Unbounded** (`no take`), `include: { order: true }` (full `Order` including `addressSnapshot`, `pricingSnapshot`) | **P1** |
| `src/server/api/handlers/seller.ts` (`handleGetSellerProducts`) | `prisma.seller.findUnique` | **Unbounded** `products` (`no select`, `no take`) | **P1** |
| `src/lib/reviews-server.ts` (`queryAdminReviews`) | `prisma.review.findMany`, `count`, `groupBy` (x2), `product.findMany` | Includes `order.addressSnapshot` | Moderate (`take: limit`, paginated). |
| `src/server/api/handlers/webhooks-cron.ts` (`handleRazorpayWebhook`, `handleShiprocketWebhook`, `handleCronRestoreExpired`) | `webhookEvent`, `payment`, `order`, `orderItem`, `product`, `orderShipment` | `restoreExpiredOrders` fetches `PAYMENT_PENDING` orders (`include: { items, payments }`) + loops updates | Calls `invalidateCatalogCache()` on payment capture / expired stock restoration. |

---

## 4. Frontend API Request Inventory

| Component / Page | Endpoint Called | Trigger & `useEffect` Behavior | Redundancy / Egress Impact |
|---|---|---|---|
| `src/components/BuyerNavbar.tsx:33` | `GET /api/auth/me` | `useEffect(..., [])` on mount (every buyer page!) | **Duplicate!** Runs alongside `CartIcon.tsx` below. |
| `src/components/CartIcon.tsx:17` | `GET /api/auth/me` then `GET /api/cart` (only if `user` is non-null) | `useEffect(..., [])` on mount (inside `Navbar` & `BuyerNavbar`!) | **Confirmed Double Query:** Every page load makes **2x `/api/auth/me`** calls, hitting `prisma.user.findUnique` twice for logged-in users! |
| `src/components/BuyerNavbar.tsx` -> 2x `<NavbarSearchBox />` | `GET /api/search/suggestions?q=` | Mounts in both desktop and mobile navbar DOM slots simultaneously | Fires **2x** on mount (static data / `s-maxage=300`, no DB hit, redundant HTTP). |
| `src/components/CITracker.tsx` (`src/lib/ci-tracker.ts`) | `POST /api/collect` | Queues `page_view`/UI events, flushes every `5000ms` via `sendBeacon` / `fetch` | Write-only to DB (`cIEvent.createMany`); negligible response egress. |
| `src/app/shop/ShopClient.tsx:202` | `GET /api/products?page=...&limit=48&...` | `IntersectionObserver` (`rootMargin: "300px"`) infinite scroll triggers `loadNextPage()` | Backend calls `getUnifiedCatalog()`. If 60s cache expired or invalidated, refetches full DB `Product` catalog. |
| `src/app/scent-quest/ScentQuestClient.tsx:444,679` | `GET /api/scent-quest/options`, `POST /api/cart` | Mount effect `[]` + user Add to Cart | Minimal DB projection (`4` columns for curated IDs). |
| `src/app/cart/page.tsx:78,123,136,158` & `37` | `GET /api/cart`, `POST /api/cart/guest`, `POST /api/cart/sync`, `POST /api/checkout/quote`, `POST /api/coupons/validate` | Mount + `cart-updated` / `storage` events + re-validates coupon & calls `syncQuote` on `[total, syncQuote, items]` change | `syncQuote` + `coupons/validate` can fire sequentially (`syncQuote` runs on cart load, and again inside coupon validation effect!). Notice `cart/page.tsx:76-103` dependency array `[total, syncQuote, items]` re-runs whenever `items` reference changes! |
| `src/components/checkout/RecommendationShelf.tsx:43` | `GET /api/checkout/recommendations?cartProductIds=...&gap=...` | `useEffect(..., [cartProductIds.join(","), gap])` on Cart page | Triggers 3 DB queries (`recModelState`, `recRule`, `product.findMany(take: 40)`) whenever cart gap/items update. |
| `src/app/checkout/page.tsx:83,112,166-188` | `GET /api/cart`, `GET /api/addresses`, `POST /api/cart/guest`, `POST /api/coupons/validate`, `POST /api/checkout/quote` | Mount + `[total, items.length]` effect | Standard checkout flow; `quote` runs after `cart` fetch. |
| `src/app/account/page.tsx:66-82,110-159` | `GET /api/auth/me`, `GET /api/account/orders`, `GET /api/addresses` | Mount effect | Another `GET /api/auth/me` + unbounded customer orders fetch. |
| `src/app/account/orders/page.tsx:38` | `GET /api/account/orders` | Mount effect | Unbounded customer orders fetch (`include: { items, statusHistory, payments, shipments }`). |
| `src/app/admin/orders/page.tsx:57,82` | `GET /api/admin/orders?page=1&limit=1` + `GET /api/admin/orders?page=...&limit=20` | Mount runs **both** `fetchCounts()` and `fetchOrders()` in parallel | Fires 2 requests to `/api/admin/orders` on initial load (both run `order.findMany` + `count` + `groupBy`). |
| `src/app/admin/leads/page.tsx:89` | `GET /api/admin/leads?page=1&limit=20` | Mount & filter change | Triggers `syncLeadsFromExistingData()` (up to 250 orders + 150 carts + N+1 loop)! |
| `src/app/admin/products/page.tsx:25` | `GET /api/admin/products` | Mount | Fetches **entire unbounded DB product list with all columns** into browser. |
| `src/app/admin/product-management/page.tsx:60,85` | `GET /api/admin/product-management/categories`, `.../products?page=1&limit=24` | Mount & filter/page change | `products` endpoint fetches all DB product IDs + 24 full `Product` rows per request. |

*(No `useSWR`, React Query `useQuery`, `EventSource`, or `WebSocket` usage exists anywhere in `src/`.)*

---

## 5. Backend API Audit

Audit of `src/server/api/routes.ts` & `src/server/api/handlers/*.ts`:

1. **Zero HTTP Cache-Control on `/api/*` Catalog & Read Endpoints:**  
   `src/app/api/[...slug]/route.ts` sets `export const dynamic = 'force-dynamic'`. Outside of `misc.ts` (`handleTrending` with `s-maxage=21600`/`3600`, `handleSearchSuggestions` with `s-maxage=300`, `handleDocs` with `max-age=3600`, `getPublicProductReviews`? No — `reviews.ts` `GET /api/products/:id/reviews` has NO `Cache-Control`), **`GET /api/products`, `GET /api/scent-quest/options`, `GET /api/products/:id/reviews`, and `GET /api/checkout/recommendations` emit zero HTTP `Cache-Control` / `s-maxage` headers**.
2. **`GET /api/products` (`misc.ts:handleProducts`):**  
   Calls `getUnifiedCatalog()` even when filtering by `category`, `q`, or requesting `page=2&limit=48`. Whenever `globalThis.__ekoraCatalogDbCache` is stale (>60s) or cleared, an API request forces PostgreSQL to stream **every `PUBLISHED` active `Product` row** with `description`, `wholesaleTiers`, `images`, `categoryRef`, and `seller`.
3. **`GET /api/admin/products` (`admin.ts:1587`):**  
   Executes `prisma.product.findMany({ where: sellerId ? { sellerId } : undefined, include: { seller: true }, orderBy: { createdAt: 'desc' } })`. No `select`, no `take`, returns full product descriptions, JSON `wholesaleTiers`, and `images[]` for every DB row.
4. **`GET /api/admin/leads` (`admin.ts:414` -> `leads-server.ts`):**  
   Calls `await syncLeadsFromExistingData()` (lines 433-443). Even with a 30s in-memory cooldown, once every 30s per container an admin load reads **up to 250 unconfirmed `Order` records** (with `addressSnapshot`, `pricingSnapshot`, `items`, `customer`, `payments`) + **up to 150 `Cart` records** (with nested `user.addresses`, `user.orders`, `items.product.wholesaleTiers`), then executes sequential `prisma.lead.findFirst` + `prisma.lead.upsert` queries inside `for` loops.
5. **`GET /api/seller/orders` (`seller.ts:724`) & `GET /api/seller/products` (`seller.ts:764`):**  
   Both are completely unbounded (`no take`, `no select`), returning full `Order` records (including JSONB `addressSnapshot`, `pricingSnapshot`) and full `Product` records.
6. **`GET /api/admin/orders` (`admin.ts:532`):**  
   Accepts `?limit=` up to `1000` (`Math.min(1000, ...)`), selecting `addressSnapshot` and nested `items` + `payments` per order. Plus `AdminOrdersPage` calls it twice on load (`limit=1` for `statusCounts` and `limit=20` for rows), duplicating the `count` + `groupBy` work.

---

## 6. Shared Pooler Investigation

### Evidence from `src/lib/db.ts` and `src/lib/supabase.ts`
- **Database Driver (`src/lib/db.ts:31-68`):**
  ```ts
  if (rawConnectionString.includes('pooler.supabase.com:5432')) {
    finalConnectionString = rawConnectionString.replace('pooler.supabase.com:5432', 'pooler.supabase.com:6543');
  }
  ```
  `pg.Pool` wraps this URI via `PrismaPg` (`@prisma/adapter-pg`). Every Prisma operation travels over PostgreSQL wire protocol through Supabase's **Shared Pooler (`:6543`, Supavisor transaction mode)** back to the Node server.
- **Why Supabase Attributes 100% of Egress to Shared Pooler Egress:**
  - `src/lib/supabase.ts` creates `supabaseServer`, but repo-wide inspection shows **0 `supabase.from(...)` PostgREST queries**. Storage calls exist only for uploads (`admin-products.ts:775`, `seller.ts:471`).
  - Therefore, **Data API egress = 0**, **Storage egress ≈ 0** (confirmed further in Section 10/Product Image Audit), and **100% of data read out of Supabase is SQL row result sets traversing Supavisor Shared Pooler (`:6543`)**.
- **Pool Sizing Note (Distinguishing Connections vs Bandwidth):**
  - Prior to commit `d719483` (e.g., on `6163fa2` / Nov 30 and `970ddff` / Dec 02), `src/lib/db.ts` set `maxPoolSize = 2` (later raised to `10` for `:6543` in `d719483`).
  - Importantly, **connection count does not create egress by itself**—large/repeated `SELECT` payloads do. However, a small pool (`max = 2`) under SSR/bot bursts queued queries and caused timeouts/retries (`10s` catalog fallback + Next.js ISR retries or page re-renders), whereas the underlying cause of **GBs of egress** is the total byte volume of rows returned over those pooler connections (`Product.description`, `Product.images`, `Product.wholesaleTiers`, `Order.addressSnapshot`, etc.).

---

## 7. Repeated Query Findings

1. **PDP Double Query on Every Render (`src/app/products/[id]/page.tsx:281-307` — P0):**  
   `generateMetadata()` calls `await getProductData(canonicalId)` (`line 284`), and `ProductDetailsPage()` calls `await getProductData(id)` (`line 301`). Unlike `src/app/shop/page.tsx` (which wraps `getProductsData` in `React.cache()`), `getProductData` in `products/[id]/page.tsx` is **NOT** wrapped in `cache()`. Furthermore, Prisma runs over `pg.Pool` rather than Next.js patched `fetch()`, so Next.js request memoization does **not** deduplicate Prisma calls. Every single cold PDP render or 300s ISR revalidation executes **2x `prisma.product.findUnique` (all `Product` columns + `Seller`)** and **2x variant `prisma.product.findMany`**.
2. **Homepage Full-Catalog Re-query Prior to `d719483` (`git show 970ddff:src/app/page.tsx` — Historical P0):**  
   Between `2026-11-29` / `2026-11-30` and `2026-12-03 01:32 IST` (`d719483`), `src/app/page.tsx` (`revalidate = 300`) called `getUnifiedCatalog()` instead of `getCatalogProductsByIds(...)`. Every 5 minutes (or on every `revalidate` trigger), the homepage pulled the **entire DB product table** just to show 4 trending items. On `d719483`, `/` now calls `getCatalogProductsByIds(["790","904","907","905"])`.
3. **Sitemap N+1 Query Loops (`src/app/sitemap.ts` — P1):**  
   Inside `sitemap()`, the `categories` and `guides` sitemap generators iterate over ~43 category definitions each and issue individual `await prisma.product.findFirst({ where: ..., select: { id: true } })` calls sequentially (~86 queries per hourly regeneration of both sitemaps).
4. **Duplicate `GET /api/auth/me` on Every Client Page Load (`BuyerNavbar.tsx:33` + `CartIcon.tsx:17` — P1):**  
   Both mounted components independently `fetch('/api/auth/me')`, causing 2x `prisma.user.findUnique` (plus `seller` and `addresses` joins) on every logged-in page navigation/hard load.
5. **Global Catalog Cache Invalidation Churn (`src/lib/catalog.ts` — P0):**  
   `invalidateCatalogCache()` clears **both** the DB row cache and the merged catalog cache. It is called in 9 places (`checkout.ts:604` on **every order creation**, `webhooks-cron.ts:187` on Razorpay capture, `orders-server.ts:76` on expired order restoration, plus seller/admin edits). Under active orders or stock adjustments, the 60s `getUnifiedCatalog()` TTL resets immediately, forcing the next `/shop` or `/api/products` request to re-download all DB `Product` rows with wide columns (`description`, `wholesaleTiers`, `images`).
6. **Admin Orders & Leads Duplicate / N+1 Fetches:**  
   - `AdminOrdersPage` (`src/app/admin/orders/page.tsx:50-53`) fires `limit=1` and `limit=20` concurrently on mount (2x `count` + 2x `groupBy`).
   - `syncLeadsFromExistingData()` (`src/lib/leads-server.ts`) runs sequential N+1 `lead.findFirst`/`lead.upsert` queries across up to 400 orders/carts.

---

## 8. Large Response Findings

Inspecting `prisma/schema.prisma`, the heaviest columns by byte width in hot tables are:
- **`Product` (`prisma/schema.prisma:77-125`):** `description` (`String?`, long HTML/text), `images` (`String[]`, multiple CDN URLs per row), `wholesaleTiers` (`Json?`), `lockedFields` (`String[]`), `rejectionReason` (`String?`), `seller` join.
- **`Order` (`prisma/schema.prisma:143-201`):** `addressSnapshot` (`Json?`), `pricingSnapshot` (`Json?`), nested `items` (`OrderItem[]` including `productNameSnapshot`), `payments` (`Payment[]`).

Large DB response offenders confirmed in code:
1. **`getUnifiedCatalog()` (`src/lib/catalog.ts:305-370`):** Returns **every `PUBLISHED` active `Product`** from PostgreSQL with **`description`**, **`wholesaleTiers`**, **`images`**, **`categoryRef`**, and **`seller`**—even when the consumer (`/shop` grid cards or `/api/products` listing) never renders full product `description` HTML in card views (`ShopClient` / `ProductCard` only show title, price, image, MOQ, category).
2. **`getProductData()` (`src/app/products/[id]/page.tsx:67-70`):** Uses `prisma.product.findUnique({ where: { id }, include: { seller: ... } })` **without `select`**, returning **all scalar columns** (including `lockedFields`, `rejectionReason`, dimensions, internal timestamps, etc.) **twice per page render**, plus any linked variant `Product` rows with full scalars.
3. **`/feeds/products.xml` (`src/app/feeds/products.xml/route.ts`):** Returns all DB live products with `title`, `description`, `images`, `category`, `seller`. Prior to `d719483`, this query lacked `status: PUBLISHED` / `isActive: true` / `stock > 0` filters (`OR: [{ sellerId: null }, { sellerId: { not: null } }]`), pulling draft/inactive/zero-stock rows too.
4. **`sitemap.ts` (`products` sitemap):** Runs `prisma.product.findMany({ select: { id, status, isActive, sellerId, updatedAt, seller: ... } })` over the **entire `Product` table** with zero `where` filter and zero `take` cap, transferring every row over the pooler before filtering in JavaScript.
5. **Unbounded Admin & Seller APIs:**
   - `handleGetAdminProducts` (`admin.ts:1587`): All DB `Product` rows, all columns (`no select`, `no take`), `include: { seller: true }`.
   - `handleGetSellerProducts` (`seller.ts:764`) & `handleGetSellerOrders` (`seller.ts:724`): Unbounded `Product` rows and unbounded `OrderItem` + full `Order` (`addressSnapshot`, `pricingSnapshot`).
   - `handleGetAdminPriceRequests` (`admin.ts:1648`): Unbounded `include: { product: true, seller: true }`.
   - `syncLeadsFromExistingData` (`leads-server.ts`): Up to 250 full `Order` records + 150 nested `Cart` records (`items.product.wholesaleTiers`, `user.addresses`, `user.orders`).
6. **`handleGetCart` / `handleGuestCart` (`cart.ts`):** Selects `description` on every `CartItem -> Product` lookup even though cart line items do not display full descriptions.

---

## 9. Caching Problems

| Layer | Current State | Specific Problems Identified |
|---|---|---|
| **`/shop` Page SSR (`src/app/shop/page.tsx`)** | Dynamic SSR (`ƒ`), **no `export const revalidate`** | Reading `searchParams` forces per-request SSR. If 100 bots/users hit `/shop?page=2`, `/shop?category=...`, or `/shop?sort=...`, every unique query runs full SSR (calling `getUnifiedCatalog()`). |
| **In-Memory Catalog Cache (`src/lib/catalog.ts`)** | `globalThis.__ekoraCatalogDbCache` TTL = **60 seconds** | 1) 60s TTL means up to 1,440 full DB product-table transfers/day per worker instance when receiving continuous bot/shop traffic. 2) Clears completely on every order (`checkout.ts:604`), payment webhook (`webhooks-cron.ts:187`), or Railway container restart/scale event. |
| **PDP Caching & Memoization (`src/app/products/[id]/page.tsx`)** | `export const revalidate = 300` (5 min), **no `generateStaticParams`**, **no `React.cache()`** | 1) 5-minute TTL across thousands of product URLs means continuous crawlers frequently hit stale/cold PDPs (>300s apart). 2) Absence of `React.cache()` doubles DB queries on every ISR miss/revalidation. |
| **API `Cache-Control` Headers (`src/app/api/[...slug]/route.ts`)** | `force-dynamic`, mostly uncached | Public endpoints `GET /api/products`, `GET /api/products/:id/reviews`, and `GET /api/scent-quest/options` lack CDN `Cache-Control: public, s-maxage=..., stale-while-revalidate=...` headers. |
| **Client Caching** | Raw `fetch()` everywhere | No `React Query`, `SWR`, or shared Auth Context (`BuyerNavbar` + `CartIcon` duplicate `/api/auth/me`). |
| **Cron Scheduling (`vercel.json` vs `docs/PRODUCTION_ROLLOUT.md`)** | `vercel.json` lists `/api/cron/restore-expired` & `/api/cron/intelligence` | Hosted on Railway (`NIXPACKS`), which ignores `vercel.json` unless triggered externally; `webhooks-cron.ts` itself only triggers when externally called with `CRON_SECRET`. |

---

## 10. Bot & Automated Traffic Risks (Plus Image & Storage Audit)

### A. Bot & Crawler Amplification Analysis (`public/robots.txt`, `next.config.ts`, `sitemap.ts`)
- **`public/robots.txt:1-78` (Confirmed):** Explicitly grants `Allow: /` across **10 named crawler user-agents**: `*`, `Googlebot`, `Bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `GPTBot`, `Google-Extended`, `PerplexityBot`, `ClaudeBot`, and `Applebot-Extended`.  
  - It disallows `/api/`, `/admin/`, `/seller/dashboard/`, `/account/`, `/checkout/`, `/cart/`, **but permits all `/products/*`, `/shop`, `/wholesale/*`, `/store/*`, `/guides/*`, `/sitemap_index.xml`, and `/feeds/products.xml`**.
  - `shop/page.tsx` even allows paginated URLs (`/shop?page=N`) to be crawled (`rel="next"` / `fix(seo): connect guide index parity, wholesale hubs, public stores, and crawlable shop pagination` in commit `0f58c66` on `2026-12-02`)!
- **`next.config.ts` (`htmlLimitedBots: /.*/`, commit `68d1a23` on `2026-12-02`):**  
  - Sets `htmlLimitedBots: /.*/`, disabling streaming metadata and forcing **full synchronous SSR + metadata generation before flushing HTML** for **all** matching bot User-Agents. Combined with 10 allowed bots hitting `/products/*` (thousands of catalog URLs) and `/shop?page=N` (uncached dynamic SSR), bots generate high server/DB load that **is invisible in Google Analytics** (`465` active users / `2.3K` JS page views)!
- **Abusable Public Endpoints (`src/server/api/handlers/misc.ts`):**
  - `GET /api/products` has **zero rate limiting** and **zero `Cache-Control`**, allowing arbitrary query strings (`?q=...`, `?page=...`) to bypass any CDN cache and repeatedly invoke `getUnifiedCatalog()`.

### B. Product & Image Egress Audit (Distinguishing Storage vs Pooler)
- **Measured Host Breakdown in `src/lib/data/products.json` (`5,583` products, `5,638` image references):**
  - `cdn.shopify.com`: `2,780` (`49.3%`)
  - `jindeal.com`: `2,084` (`37.0%`)
  - Local `/images/...`: `550` (`9.8%`)
  - `matinimpex.com`: `186` (`3.3%`)
  - Local placeholders (`/placeholder-product.svg`, `/og-image.jpg`): `33` (`0.6%`)
  - `soapytwist.com`: `3`, `5.imimg.com`: `2`
  - **`.supabase.co`: `0`** in static JSON catalog!
- **Supabase Storage Usage (`src/lib/supabase.ts`, `admin-products.ts`, `seller.ts`):**
  - Used only for newly uploaded admin/seller images (`product-images` bucket).
  - `src/lib/image-optimization.ts` (`shouldBypassImageOptimizer`) bypasses Next.js `/_next/image` optimization for `.supabase.co` URLs (`unoptimized={true}`).
  - **Conclusion:** Image assets did **not** cause the Nov 29 (`1.191 GB`) or Dec 02 (`897.82 MB`) spikes, matching Supabase's dashboard showing **100% Shared Pooler Egress** on both days.

---

## 11. Root Cause Analysis

Comparing the code and git timeline (`0b72847` on Nov 29 -> `6163fa2` on Nov 30 -> `9073b9f`/`970ddff` on Dec 02 -> `d719483` on Dec 03) with the telemetry gap (`1.191 GB` and `897.82 MB` Shared Pooler Egress vs `2.3K` GA page views):

1. **Confirmed Structural Cause — 100% Database Traffic Flows via Shared Pooler (`src/lib/db.ts`):** Every Prisma query's result payload returns over `pooler.supabase.com:6543`, making wide `SELECT` responses directly consume Shared Pooler Egress.
2. **Confirmed Primary Amplifier (Nov 29 – Dec 02, partially mitigated in `d719483`) — Homepage & Feed Full-Catalog Scans:**
   - Before `d719483`, `/` (`revalidate = 300`) called `getUnifiedCatalog()`, pulling all DB `Product` rows (including `description`, `wholesaleTiers`, `images`) every 5 minutes (plus cache invalidations on orders).
   - Before `d719483`, `/feeds/products.xml` ran an unfiltered query returning all DB `Product` records with descriptions and arrays.
3. **Confirmed Active Cause — Dynamic `/shop` + `getUnifiedCatalog()` Returning Heavy Columns (`description`, `wholesaleTiers`, `images`) on Every 60s Expiry or Order Invalidation:** `/shop` has no ISR cache, runs per-request SSR on every category/page URL, and shares `getUnifiedCatalog()` with `/api/products`, which refreshes all DB `Product` rows with wide unused fields whenever the 60s cache expires or an order (`checkout.ts:604` / `webhooks-cron.ts:187`) clears it.
4. **Confirmed Active Cause — Double DB Queries per PDP (`products/[id]/page.tsx`) + 10 Unthrottled AI/Search Crawlers (`robots.txt` + `htmlLimitedBots: /.*/`):** Every uncached or 300s-revalidated PDP hit executes `getProductData()` twice (metadata + page render, no `React.cache()`, no `select`), downloading full `Product` rows twice while bots (`GPTBot`, `ClaudeBot`, `Googlebot`, `Bingbot`, etc.) crawl thousands of product/shop pages invisible to GA4.
5. **Confirmed Active Secondary Causes:** `sitemap.ts` (~86 N+1 `findFirst` queries + unbounded `Product` scan), unbounded `admin.ts` / `seller.ts` queries, `syncLeadsFromExistingData()` (250 orders + 150 carts + N+1 loop), and duplicate `/api/auth/me` calls on every page view.

*(Note: Assigning exact byte percentages among these confirmed mechanisms requires Supabase `pg_stat_statements` and Railway HTTP access logs; see Section 15.)*

---

## 12. Evidence with File Paths and Code References

- **DB Pooler Routing:** `src/lib/db.ts:31-68` (`pooler.supabase.com:5432` -> `:6543`, `PrismaPg`, `pg.Pool`)
- **Supabase Client Usage:** `src/lib/supabase.ts:6-15` (single `supabaseServer`); uploads only in `src/server/api/handlers/admin-products.ts:775` and `src/server/api/handlers/seller.ts:471`
- **Catalog Wide Query & Global Cache Invalidation:** `src/lib/catalog.ts:54` (`invalidateCatalogCache`), `src/lib/catalog.ts:305-370` (`getUnifiedCatalog` selecting `description`, `wholesaleTiers`, `images`, `categoryRef`, `seller`); invalidation callers at `checkout.ts:604`, `webhooks-cron.ts:187`, `orders-server.ts:76`, `admin.ts:757,1137,1222,1274,1453`, `admin-products.ts:77`, `seller.ts:365`
- **Dynamic `/shop` SSR:** `src/app/shop/page.tsx:25-65` (`getProductsData` calling `getUnifiedCatalog()`, no `export const revalidate`)
- **Un-deduplicated PDP Double Fetch:** `src/app/products/[id]/page.tsx:32` (`revalidate = 300`), `63-70` (`getProductData` with `include: { seller }`, no `select`), `284` (`generateMetadata`), `301` (`ProductDetailsPage`), `307` (`getPublicProductReviews`)
- **Pre-`d719483` Homepage & Feed History:** `git show 970ddff:src/app/page.tsx` (`getUnifiedCatalog()` + `revalidate = 300`), `src/app/feeds/products.xml/route.ts` (`revalidate = 3600`)
- **Sitemap N+1 & Full Scan:** `src/app/sitemap.ts` (`categories` / `guides` loops running `prisma.product.findFirst`, `products` running unbounded `prisma.product.findMany`)
- **Permissive Crawler & SSR Config:** `public/robots.txt:1-78` (10 bot sections with `Allow: /`), `next.config.ts` (`htmlLimitedBots: /.*/`), `src/app/api/[...slug]/route.ts:6` (`export const dynamic = 'force-dynamic'`)
- **Duplicate Navbar Auth Fetch:** `src/components/BuyerNavbar.tsx:33` and `src/components/CartIcon.tsx:17` (both calling `fetch('/api/auth/me')`)
- **Unbounded Admin/Seller & N+1 Leads Sync:** `src/server/api/handlers/admin.ts:1587,1611,1648`, `src/server/api/handlers/seller.ts:724,764`, `src/lib/leads-server.ts` (`syncLeadsFromExistingData`), `src/app/admin/orders/page.tsx:50-53,57,82`
- **Image Host Breakdown:** Measured via `node` against `src/lib/data/products.json` (`5,583` products / `5,638` image refs; 0 `.supabase.co` refs); bypass rule in `src/lib/image-optimization.ts`.

---

## 13. Prioritized Optimization Recommendations

### P0: Critical Bandwidth Issues

#### P0-1. Deduplicate PDP Queries & Narrow `Product` Column Selection
- **Exact file path:** `src/app/products/[id]/page.tsx` (`getProductData`, lines 63-195, 281-307)
- **Current implementation:** `getProductData` is a plain `async function` using `prisma.product.findUnique({ where: { id }, include: { seller: ... } })` (all `Product` columns) and is invoked twice per render (`generateMetadata` + `ProductDetailsPage`). `revalidate` is `300`.
- **Identified problem:** Every cold render or 5-minute ISR refresh transfers **2 full `Product` rows** (plus up to **2 variant `findMany` sets**) over the Shared Pooler. Bot sweeps across thousands of PDP URLs multiply this directly.
- **Recommended change:** Wrap `getProductData` and `getPublicProductReviews` in React `cache()`, add explicit Prisma `select` excluding unused columns (`lockedFields`, `rejectionReason`, internal audit metadata; only pick `title, description, price, customerPrice, mrp, stock, moq, status, isActive, category, source, imageUrl, images, wholesaleTiers, sellerId, excludedFromTiers, updatedAt`), raise `revalidate` from `300` to `3600` (relying on existing `revalidatePath('/products/' + id)` on mutations), and add a bounded `take: 50` on `getPublicProductReviews`.
- **Expected impact:** Cuts per-PDP DB round-trips and payload bytes on cold/revalidated renders by ~50% per hit, and reduces time-based ISR refreshes up to 12x (exact GB savings depend on bot PDP hit rate in Railway logs).
- **Potential risks:** Stock counts shown in SSR HTML could lag up to 60 minutes if stock changes outside mutations calling `revalidatePath` (mitigate by ensuring order/webhook/restoration paths call `revalidatePath('/products/' + id)` as `admin-products.ts` already does).

#### P0-2. Remove `description` & Heavy Unused Fields from `getUnifiedCatalog()` Listings and Stop Clearing Catalog Cache on Order Checkout
- **Exact file path:** `src/lib/catalog.ts` (`getUnifiedCatalog`), `src/server/api/handlers/checkout.ts:604`, `src/server/api/handlers/webhooks-cron.ts:187`, `src/lib/orders-server.ts:76`
- **Current implementation:** `getUnifiedCatalog()` selects `description` and `wholesaleTiers` across all active `PUBLISHED` DB rows and refreshes every `60_000 ms` OR immediately after `invalidateCatalogCache()` (which is called on every checkout order, payment capture, and expired order restore).
- **Identified problem:** Shop cards (`ShopClient`, `handleProducts`) do not display full HTML `description`; fetching `description` for hundreds/thousands of DB products every 60s or on every order makes catalog refreshes unnecessarily wide, while `invalidateCatalogCache()` on every checkout collapses the 60s TTL under customer traffic.
- **Recommended change:** Remove `description` from the `getUnifiedCatalog()` `select` (falling back to PDP `getProductData` when full description is needed), increase `CACHE_TTL_MS` from `60_000` to `300_000–600_000` (backed by DB catalog query), and on order creation/capture update only the affected product stock in cache in-place (or invalidate only when a product transitions across `stock <= 0` boundary) rather than wiping the entire catalog cache on every order.
- **Expected impact:** Significantly reduces row width (KB/refresh) and dramatically cuts full-catalog re-query frequency during active shopping/checkout windows.
- **Potential risks:** Minor delay (up to TTL) for exact `stock` count displayed on `/shop` grid cards between orders unless patched in-memory; checkout itself always re-queries live `Product.stock` inside `$transaction`, so overselling protection remains intact.

#### P0-3. Add ISR / Caching on Crawl-Accessible `/shop` & `GET /api/products`
- **Exact file path:** `src/app/shop/page.tsx`, `src/server/api/handlers/misc.ts` (`handleProducts`, lines 1008-1052)
- **Current implementation:** `/shop` is uncached dynamic SSR reading `searchParams`; `GET /api/products` sits behind `force-dynamic` with zero `Cache-Control` headers and no rate limiting.
- **Identified problem:** Crawlers hitting paginated `/shop?page=N` or category URLs trigger SSR repeatedly, and bots/clients calling `/api/products` cannot leverage CDN/browser caching.
- **Recommended change:** Add `Cache-Control: public, s-maxage=300, stale-while-revalidate=600` to `handleProducts` responses (`GET /api/products`), add per-IP `rateLimit()` protection on `/api/products`, and ensure `getUnifiedCatalog()` serves paginated/filtered slices from a persistent warm cache (longer TTL / `unstable_cache` with tag `catalog`) rather than dynamic 60s cold fetches.
- **Expected impact:** Prevents repeat bot/pagination traffic from triggering DB `SELECT` storms and offloads JSON responses to CDN/browser caches.
- **Potential risks:** Filtered `/api/products` results may reflect price/stock updates up to 5 minutes (`s-maxage=300`) old; cart and checkout always fetch live DB state.

---

### P1: High-Impact Optimizations

#### P1-1. Eliminate Sitemap N+1 Query Loops & Unbounded `Product` Table Scan
- **Exact file path:** `src/app/sitemap.ts` (`categories`, `guides`, and `products` sitemap generators)
- **Current implementation:** Runs ~43 `prisma.product.findFirst` calls in `categories` + ~43 in `guides`, and runs an unfiltered `prisma.product.findMany` over all rows in `products`.
- **Identified problem:** Every hourly sitemap regeneration executes ~86 sequential DB round-trips plus a full `Product` table transfer including unpublished/inactive rows.
- **Recommended change:** Push `status: 'PUBLISHED', isActive: true` into the `prisma.product.findMany` `where` clause for `products` sitemap (no `seller` object needed beyond `accountStatus` filter in `where: { OR: [{ sellerId: null }, { seller: { accountStatus: 'ACTIVE' } }] }`), and replace the ~86 `findFirst` loops in `categories` and `guides` with a single `prisma.product.groupBy({ by: ['category'], where: { status: 'PUBLISHED', isActive: true }, _count: { _all: true } })`.
- **Expected impact:** Collapses ~87 DB queries down to 2 narrow queries per sitemap cycle and excludes non-public rows from pooler wire transfer.
- **Potential risks:** Very low; verify category name matching equivalence against `groupBy` results before deploying.

#### P1-2. Deduplicate Navbar `/api/auth/me` Requests & Trim Cart `Product.description`
- **Exact file path:** `src/components/BuyerNavbar.tsx:33`, `src/components/CartIcon.tsx:17`, `src/server/api/handlers/cart.ts:55,103`
- **Current implementation:** Both `BuyerNavbar` and `CartIcon` call `fetch('/api/auth/me')` independently on mount; `cart.ts` selects `Product.description` inside `handleGetCart` and `loadCatalogVariantDbMap`.
- **Identified problem:** Doubles `prisma.user.findUnique` + `seller` + `addresses` DB queries for every logged-in storefront page view, and pulls unused `description` HTML in cart queries.
- **Recommended change:** Pass user/auth state via a lightweight shared React Context (or prop from `BuyerNavbar` / `Navbar` to `CartIcon`, or dedupe via module-level in-flight promise cache in client) so `/api/auth/me` runs at most once per page session, and remove `description` from `cart.ts` `Product` `select` blocks (or verify `resolveProductVariantsAndUnit` does not require it—Wait: if `variants.ts` inspects `description` for packaging parsing, replace only if verified unused; otherwise cache variant metadata).
- **Expected impact:** Cuts `/api/auth/me` DB query volume in half on every page load.
- **Potential risks:** Must verify whether `resolveProductVariantsAndUnit` in `cart.ts` reads `product.description` before omitting `description` from cart `select`.

#### P1-3. Bound & Narrow Admin/Seller Queries and Fix `syncLeadsFromExistingData()` N+1
- **Exact file path:** `src/server/api/handlers/admin.ts:1587` (`handleGetAdminProducts`), `src/server/api/handlers/seller.ts:724,764` (`handleGetSellerOrders`, `handleGetSellerProducts`), `src/lib/leads-server.ts` (`syncLeadsFromExistingData`), `src/app/admin/orders/page.tsx:50-57`
- **Current implementation:** Unbounded `findMany` queries pull full `Product` and `Order` records (including `description`, `wholesaleTiers`, `addressSnapshot`, `pricingSnapshot`); `syncLeadsFromExistingData` loads 250 orders + 150 carts and loops N+1 DB lookups/upserts.
- **Identified problem:** Single admin/seller page views transfer megabytes of JSON/Text payloads and execute hundreds of sequential queries across the Shared Pooler.
- **Recommended change:** Add pagination (`take`/`skip`) and narrow `select` (omit `description`, `wholesaleTiers`, `pricingSnapshot` from table list endpoints) to `handleGetAdminProducts`, `handleGetSellerProducts`, and `handleGetSellerOrders`; convert `syncLeadsFromExistingData()` to a cron/explicit action or bulk `findMany` + `createMany` using narrow `select`; drop the redundant `limit=1` fetch in `AdminOrdersPage` and read `statusCounts` from the main `limit=20` fetch.
- **Expected impact:** Eliminates multi-hundred-query bursts and wide payload transfers on admin/seller dashboards.
- **Potential risks:** Admin/seller UIs must render pagination controls and not rely on missing hidden fields (`description`) in list rows.

#### P1-4. Throttle Aggressive AI Crawlers & Restrict Non-Essential Bot SSR
- **Exact file path:** `public/robots.txt`, `next.config.ts` (`htmlLimitedBots`)
- **Current implementation:** `robots.txt` explicitly invites 10 bots (`GPTBot`, `ClaudeBot`, `PerplexityBot`, `OAI-SearchBot`, `ChatGPT-User`, `Google-Extended`, `Applebot-Extended`, `Googlebot`, `Bingbot`, `*`) to crawl `/products/*`, `/shop`, etc., while `htmlLimitedBots: /.*/` forces blocking full SSR on all bots.
- **Identified problem:** AI training/scraping bots (e.g., `GPTBot`, `ClaudeBot`, `Google-Extended`) generate repeated uncached SSR hits across 5,500+ product URLs without generating human sessions in GA4.
- **Recommended change:** Disallow `/shop?*` faceted/paginated query combinations in `robots.txt`, selectively disallow non-search AI training bots (`GPTBot`, `Google-Extended`, `ClaudeBot`, `Applebot-Extended`) if not required for business acquisition (preserving `Googlebot`, `Bingbot`, and optional `OAI-SearchBot`/`PerplexityBot` if desired), and scope `htmlLimitedBots` to actual search bots rather than `/.*/`.
- **Expected impact:** Directly reduces crawler-driven SSR database renders that bypass GA4 tracking.
- **Potential risks:** Disallowing AI crawlers stops inclusion in those platforms' training/answer indices; restricting faceted `/shop?*` is standard SEO best practice and lowers crawl budget waste.

---

### P2: Medium-Impact Optimizations

#### P2-1. Add HTTP `Cache-Control` to Public Read APIs & Dedupe Seller Storefront Page
- **Exact file path:** `src/server/api/handlers/reviews.ts:34`, `src/server/api/handlers/scent-quest.ts:10`, `src/app/store/[sellerId]/page.tsx:21-96`
- **Current implementation:** Public `/api/products/:id/reviews` and `/api/scent-quest/options` return zero `Cache-Control` headers; `store/[sellerId]/page.tsx` calls `getSellerWithProducts` twice without `React.cache()` and fetches all `Product` columns (including `description`).
- **Recommended change:** Wrap `getSellerWithProducts` in `React.cache()` and narrow `products.select` to card fields; add `s-maxage=300, stale-while-revalidate=600` on public review and scent-quest GETs.
- **Expected impact:** Eliminates duplicate query on cold seller store renders and enables CDN/edge caching on read APIs.
- **Potential risks:** New reviews take up to 5 minutes to appear via API unless client triggers fresh read.

#### P2-2. Bound Customer Orders History & Narrow Cart/Admin Selects
- **Exact file path:** `src/server/api/handlers/account.ts:7`, `src/server/api/handlers/admin.ts:1611,1648`, `src/server/api/handlers/admin-products.ts:279`
- **Current implementation:** Unbounded `order.findMany` for customer orders (returning `addressSnapshot` + `pricingSnapshot`), unbounded `seller.findMany` and `priceChangeRequest.findMany`, and full DB ID scans (`product.findMany({ select: { id: true } })`) on every admin catalog page load.
- **Recommended change:** Omit `pricingSnapshot` from order list responses, add pagination (`take: 25`), and cache DB ID list briefly or count cleanly in `admin-products.ts`.
- **Expected impact:** Shrinks response byte sizes and eliminates full-ID list transfers per admin filter click.
- **Potential risks:** Returning users with >25 orders would need a "Load more" control.

#### P2-3. Avoid Duplicated Mount Calls & Unused Effects in Cart/Navbar Search
- **Exact file path:** `src/components/BuyerNavbar.tsx` (dual `<NavbarSearchBox />`), `src/app/cart/page.tsx:76-103`
- **Current implementation:** Dual `<NavbarSearchBox />` mounts trigger duplicate `/api/search/suggestions?q=` fetches; `cart/page.tsx` includes `items` in the coupon re-validation `useEffect` dependency array.
- **Recommended change:** Only auto-fetch empty-query trending suggestions once (or render a single responsive `<NavbarSearchBox />`); key the cart coupon validation `useEffect` strictly on `total` and `appliedCoupon?.code` rather than the `items` array reference to prevent duplicate `/api/coupons/validate` + `/api/checkout/quote` round-trips.
- **Expected impact:** Prevents redundant API + DB lookups on cart updates.
- **Potential risks:** Low; verify coupon minimum-subtotal revalidation still fires cleanly on item add/remove.

---

### P3: Low-Impact Optimizations

#### P3-1. Route Supabase Storage Uploaded Images Through Next.js Optimizer When Appropriate & Check `feeds/products.xml` Select
- **Exact file path:** `src/lib/image-optimization.ts`, `src/app/feeds/products.xml/route.ts`
- **Current implementation:** `.supabase.co` URLs bypass `/_next/image` caching; `feeds/products.xml` has `revalidate = 3600` (already filtered & narrowed in `d719483` vs prior commits).
- **Recommended change:** Monitor Supabase Storage egress separately; consider keeping Next image cache or Cloudflare CDN in front of `.supabase.co` images as seller catalog grows. Ensure `feeds/products.xml` omits `wholesaleTiers` and unnecessary columns and adds CDN `Cache-Control: public, s-maxage=3600, stale-while-revalidate=7200`.
- **Expected impact:** Protects against future Storage egress growth and shields `feeds/products.xml` behind CDN caching.
- **Potential risks:** Routing external/storage images through `/_next/image` increases Node server CPU/memory slightly.

---

## 14. Expected Impact and Measurement Method

Because repository inspection alone cannot observe live production request counts or byte payloads per query:
1. **Do NOT extrapolate synthetic MB/GB savings from source code alone.** Instead, establish baseline and post-change measurements directly in Supabase and Railway:
   - **Query-Level Proof (`pg_stat_statements`):** Query `calls`, `rows`, `total_exec_time`, and average row size/table hit ratios before and 24h/7d after deploying P0/P1 changes.
   - **Daily Shared Pooler Egress Comparison:** Compare Supabase Dashboard **Shared Pooler Egress (MB/day)** across consecutive 24h windows (`Nov 29: 1,191 MB`, `Dec 02: 897.8 MB`, post-`d719483` baseline, and post-P0/P1 remediation).
   - **Route & User-Agent Correlation (Railway Access Logs):** Measure request volume per route (`/`, `/products/[id]`, `/shop`, `/feeds/products.xml`, `/sitemap/*.xml`, `/api/products`, `/api/auth/me`, `/api/admin/*`) broken down by `User-Agent` (human browsers vs bots/crawlers).
   - **Payload Size Verification:** Measure actual response sizes (`Content-Length` / gzipped & uncompressed JSON sizes) before and after narrowing Prisma `select` clauses on `/api/products`, `/api/admin/products`, `/api/seller/orders`, and `/api/cart`.

---

## 15. Production Logs / Data Still Required

To definitively quantify which specific route/query generated the largest fraction of the **1.191 GB (Nov 29)** and **897.822 MB (Dec 02)** Shared Pooler Egress spikes, inspect the following telemetry in production (unavailable in the local git repo):

1. **Supabase Query Performance / `pg_stat_statements` (Read-Only Query):**
   - Run on Supabase SQL Editor to rank top queries by total calls, rows returned, and mean execution time:
     ```sql
     SELECT query, calls, rows, round(total_exec_time::numeric, 2) AS total_ms,
            round(mean_exec_time::numeric, 2) AS mean_ms
     FROM pg_stat_statements
     ORDER BY rows DESC, calls DESC
     LIMIT 30;
     ```
   - Inspect **Database Health -> Query Performance** in Supabase Dashboard for Nov 29 & Dec 02 if retained, plus current post-`d719483` windows.
2. **Railway HTTP Access Logs (Nov 29 & Dec 02 + Current 24h):**
   - Top requested paths by request count and response status codes (`200`, `304`, `500`, `504`).
   - Breakdown of requests by `User-Agent` (`GPTBot`, `ClaudeBot`, `Googlebot`, `Bingbot`, `OAI-SearchBot`, merchant feed fetchers, headless scrapers vs real browsers).
   - Check how frequently `/api/products`, `/feeds/products.xml`, `/sitemap.xml` / `/sitemap/*.xml`, `/shop`, `/products/*`, and `/api/admin/leads` were hit.
3. **Railway Container Restart / OOM / Deployment Logs (Nov 29 – Dec 02):**
   - Frequent container restarts wipe `globalThis.__ekoraCatalogDbCache`, `globalThis.__ekoraCatalogMergedCache`, and Next.js ISR memory/disk cache—forcing immediate cold full-catalog and PDP DB reads.
4. **Live `Product` Table Row Size Inspection (Read-Only):**
   - Run read-only size check to verify average row byte size of `Product` (`description`, `wholesaleTiers`, `images`) and total active DB row count:
     ```sql
     SELECT count(*) AS total_products,
            pg_size_pretty(pg_total_relation_size('"Product"')) AS total_size,
            round(avg(octet_length(coalesce(description, '')))) AS avg_desc_bytes
     FROM "Product";
     ```
5. **Supabase Pooler Logs:**
   - Check Supavisor logs around Nov 29 & Dec 02 for timeout/disconnect bursts (`db.ts` previously had `max = 2`) that could trigger retry amplification.
