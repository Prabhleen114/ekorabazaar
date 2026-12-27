# Ekorabazaar — Project State & Continuation Record

Last Updated: 2026-12-27 (IST)
Active Branch: `main`
Latest Checkpoint Commit: `6458ce0` (`chore(checkpoint): preserve prior continuation WIP before audit and fixes`)
Previous Work Commit: `b3434ee` (`chore: ship CTO analytics, checkout P2002, inventory ledger, CEO dashboard, and SEO upgrades`)
Database: Railway-hosted PostgreSQL (single source of truth; Supabase is not used)
Scoped Backups: `backups/checkpoint_2026-12-27/` (git-ignored local snapshot before continuation edits)

---

## 1. Completed & Verified Tasks

- **Checkpoint & Repository State (`6458ce0`)**:
  - Preserved all 45 prior WIP files cleanly on `main` (verified zero secrets, zero PII, zero temporary exports).
  - Created scoped live PostgreSQL backups under `backups/checkpoint_2026-12-27/` (`pouch_0fe94d2f.json`, `bases_and_fine_fragrances.json`, `variant_formula_links.json`, `formulations.json`, `physical_lots.json`, `rec_rules_and_state.json`).
- **TypeScript Baseline**:
  - `npx tsc --noEmit` passes with exit code `0`.
- **Operations Ledger Seeded in Live PostgreSQL (`b3434ee` + prior sync)**:
  - Verified live row counts: `28` `InventoryMaterial`, `40` `PhysicalLot` (`INV-001`..`INV-040`, `14` `RELEASED` & `isSellable = true`), `167` `Formulation`, `252` `FormulationComponent`, `6` `PackagingSpec`, `61` `VariantFormulaLink`, `13` `GscDailySnapshot`.
- **Guest Checkout `P2002` & Consent-Safe Analytics (`b3434ee`)**:
  - `tests/checkout-guest-phone.test.ts` (2/2) and `tests/consent-analytics.test.ts` (4/4) pass.
- **Readymade Base DB Sync (`64` SKUs — `8051..8113` + `8572`) & Step 2 Rupee/Paisa Reconciliation**:
  - Audited all `6,284` active published products across PostgreSQL, `src/lib/data/products.json`, `export-catalog-json.ts`, `variants.ts`, `admin-products.ts`, `sync-readymade-bases.ts`, and `Ekora_Formulations_v6.xlsx` / `Ekora_Operations.xlsx`:
    - Fixed `scripts/export-catalog-json.ts`: removed the destructive `/100` heuristic (`vp >= priceRupees * 50 && v?.price >= 5000`) that corrupted 7 bulk SKUs (`617`, `932`, `1283`, `2377`, `2382`, `2398`, `2404`), switched DB-variant resolution to normalize `resolveDbProductTiersToINR`, normalized `mrp` via `normalizeProductMrpToINR`, and preserved variant `id`, `stock`, and `inStock`.
    - Fixed `src/lib/variants.ts`: preserved variant-level `stock` and `inStock` on `ProductVariantNormalized` across both DB `wholesaleTiers.variants` and JSON fallback paths.
    - Fixed `src/server/api/handlers/admin-products.ts`: exported `buildStoredWholesaleTiersState` and enforced explicit `currency: isPaiseProductSource(source) ? 'PAISE' : 'INR'` whenever storing converted variant prices so admin edits can never mix `PAISE` prices with stale `currency: 'INR'`.
    - Repaired `6` `SELLER`/`SCRAPER` rows storing paise (`×100`) in live PostgreSQL: `2282` (65000->650), `5108` (28000->280 + `INR`), `768`/`769`/`772` (10900->109), `2939` (10900->109).
    - Tagged `wholesaleTiers` explicitly with `currency: 'PAISE'` & integer paise prices on `45`, `124`, `8047..8050`, and all `8051..8113, 8572`.
    - Reconciled base inventory strictly to `Ekora_Formulations_v6.xlsx` (`Lots`: `Hold` / `Free ml = 0`, `Pack check` packaging blank -> `PackagingSpec.completeSetsCount = 0`, `Guide Step 05`: Reeds `isSellable = false`): restored the `48` deleted public `8051..8113` SKUs at `stock = 0` (`inStock: false`, `isQuoteOnly: true`) and synced `8054..8572` cleanly via `syncDependentProductStockInTx` (backup: `backups/checkpoint_2026-12-27/pre_step2_currency_bases_backup.json`; log: `backups/checkpoint_2026-12-27/step2_reconciliation_log.json`).
  - Verified: `npx tsc --noEmit` exit `0`; `6` Vitest files / `84` tests pass (`currency-and-bases-regression.test.ts`, `admin-product-variants-and-status.test.ts`, `storewide-pricing-parity.test.ts`, `product-pricing-consistency.test.ts`, `inventory-ledger.test.ts`, `cart-pricing.test.ts`).
- **Cart Loading & Update Performance Optimization**:
  - Measured before/after latency on live Railway PostgreSQL with zero added Redis/infrastructure cost (`-9.59 MB` RSS delta):
    - `POST /api/cart`: `2,461–2,506 ms` (`q=4`, 5–6 SQL RTTs) -> **`331.5 ms`** (single-RTT atomic Postgres CTE, `-86.7%` latency, `~7.5x` faster).
    - `GET /api/cart`: `1,219–1,249 ms` (nested `include` = ~4 sequential RTTs) -> **`321.6 ms`** (single SQL LEFT JOIN, `-74.0%`, `~3.8x` faster). Also added `?includeQuote=1` reusing preloaded `Product` rows (`316.2 ms` warm inline quote, `q=1`, `0` duplicate Product queries, vs `~1,880 ms` combined `GET /api/cart` + `POST /api/checkout/quote`).
    - `PATCH /api/cart/[itemId]`: `937–3,065 ms` (`q=2`) -> **`322.0 ms`** (single-RTT CTE `UPDATE` returning authoritative recomputed `item`, `2.9x–9.5x` faster).
    - `DELETE /api/cart/[itemId]`: `946.5 ms` (`q=2`) -> **`319.7 ms`** (single SQL `DELETE ... USING`, `~3x` faster).
    - `POST /api/cart/guest` + inline quote: **`649.3 ms`** (`q=1`) eliminating sequential `/api/checkout/quote` RTT.
  - Eliminated frontend reload & duplicate-event cascades:
    - Added synchronous cached auth state (`getCachedClientAuthUser`/`setCachedClientAuthUser` in `src/lib/client-auth.ts`) so guests mutate `localStorage` in `0 ms` instead of probing `POST /api/cart` for a `401`.
    - Standardized on a single `'cart-updated'` event carrying `{ count, source, skipDrawerReload }` (`src/lib/guest-cart.ts`), removing duplicate `'cart_updated'` listeners in `CartIcon`, `BuyerNavbar`, and `MiniCartDrawer` (`CartIcon` updates badge in `0 ms` with `0` DB queries when `count` is provided).
    - Upgraded `MiniCartDrawer.tsx` & `src/app/cart/page.tsx` with instant optimistic UI updates + snapshot rollback on server rejection, per-item `220 ms` coalesced `PATCH` updates guarded by monotonic sequence tokens (`qtySeqRef`/`latestQtySeqRef`), and coarse `gapBucket` bucketing + sorted unique IDs in `RecommendationShelf.tsx` so quantity clicks never re-trigger `/api/checkout/recommendations`.
    - Skipped noisy `tier_evaluated` DB writes during passive cart drawer syncs (`logCheckoutEvent` fires only when `sessionId` is active) and extended `checkout-config.ts` cache TTL to 3 min.
  - Verified: `npx tsc --noEmit` exit `0`; `6` Vitest files / `69` tests pass including `tests/cart-optimization.test.ts` (7/7), `cart-pricing.test.ts` (12/12), `storewide-pricing-parity.test.ts` (25/25), `performance-and-analytics.test.ts` (6/6), `currency-and-bases-regression.test.ts` (4/4), and `audit-remediation.test.ts` (15/15).
- **Checkout Impulse Recommendations Rebuild (`v3_impulse_scored`)**:
  - Replaced static/naive `v2_apriori_impulse` logic (which had 12/14 top consequents as identical Gold Attar Bottles and a flat ₹1,200 ceiling) with `src/lib/recommendations/impulse-engine.ts` (`v3_impulse_scored`):
    - Dynamic cart-value-relative price ceiling grounded in live order quantiles (p25 ₹246, median ₹473, p75 ₹958), expanding gracefully when closing a milestone tier gap.
    - Hard eligibility gates excluding bulk chemicals/drums (`2kg`–`200kg`, `5L`–`10L`, `drum`, `carboy`), out-of-stock SKUs, `< ₹15` anomalies, missing images, already-in-cart products, and broken variant records.
    - Multi-signal scoring (`0.30 * apriori + 0.24 * categoryComplementarity + 0.18 * priceSuitability + 0.12 * recencyVelocity + 0.08 * stockConfidence + 0.08 * personalRepeatAffinity + gapCloserBoost`).
    - Silhouette clustering (`attar-bottle`, `reed-sticks`, `soap-base`, `100ml-candle-jar`, `potli-pouch`) + category cap (`<= 2`) + non-consecutive category interleaving.
    - Retrained live PostgreSQL `rec_rules` / `rec_model_state` via `scripts/train-apriori-rules.ts` (`53` weighted baskets, `1,558` eligible SKUs, `155` saved rules: `product=4`, `category=135`, `default=16`; `v2_apriori_impulse` cleared).
    - End-to-end funnel telemetry wired (`rec_impression`, `rec_add_to_cart`, `rec_order_converted` via `CheckoutEvent` + `recommendationsFunnel30d` in `admin-operations.ts`).
  - Verified live across 4 cart scenarios (empty cart, ₹225 Goat Milk Soap, ₹335 Soy Pillar Wax, ₹4,750 Masala Chai gap ₹250) — zero bulk chemicals, zero attar-bottle monopoly, contextually relevant ₹30–₹238 add-ons.
  - Verified: `npx tsc --noEmit` exit `0`; `4` Vitest files / `51` tests pass (`recommendations-v3.test.ts` 4/4, `cart-optimization.test.ts` 7/7, `audit-remediation.test.ts` 15/15, `storewide-pricing-parity.test.ts` 25/25).
- **Homepage Best Sellers v2 Showcase**:
  - Upgraded `src/lib/trending-showcase.ts` with outlier-damped popularity scoring (`Math.sqrt(qty)` capped per order line), distinct orders & distinct buyers weighting, 30d-vs-60d growth/recency momentum, India IST seasonal relevance multiplier, visual silhouette deduplication (`attar-bottle:<tone>`, `soap-base:<type>`, `reed-sticks`), max `3`/category, spacing `>= 2` intervening items, and persisted daily snapshot in `CheckoutConfig` (`homepage_best_sellers_snapshot_v2`, zero new tables/Redis).
  - Updated `src/components/BestSellersSection.tsx`: accurate heading (`"Best Sellers · Trending Across the Studio"` / `"Most Loved Fragrances, Moulds & Essentials"`), `"Essentials"` filter tab when studio items are present, and removed hardcoded `"15 ml"` QuickAdd variant assumption.
  - Verified live daily snapshot (`12` items: `Skin Safe Fragrances: 3`, `Eco-Resin & Stone Moulds: 3`, `Fragrance Oils: 3`, `Candle & Soap Making: 1`, `Perfume Bases: 1`, `Resin & Concrete Craft: 1`); `tests/best-sellers-v2.test.ts` (4/4 pass).

---

## 2. Partially Implemented / Incorrectly Implemented Features & Known Regressions

### A. Rupee / Paisa Conversion & Base Inventory (Resolved & Verified)
- Root causes fixed across `export-catalog-json.ts`, `variants.ts`, `admin-products.ts`, `sync-readymade-bases.ts`, PostgreSQL, and `products.json` (`6,284` active published products, `0` currency/unit anomalies remaining). Regression suite added in `tests/currency-and-bases-regression.test.ts`.

### B. Cart Loading & Update Performance (Resolved & Verified)
- Fixed backend RTT bloat and frontend reload/duplicate-event cascades across `src/server/api/handlers/cart.ts`, `src/lib/pricing/server-quote.ts`, `src/server/api/handlers/checkout.ts`, `src/lib/checkout-config.ts`, `src/lib/client-auth.ts`, `src/lib/guest-cart.ts`, `MiniCartDrawer.tsx`, `cart/page.tsx`, `CartIcon.tsx`, `BuyerNavbar.tsx`, `AddToCartButton.tsx`, `QuickAddButton.tsx`, `PricingWidget.tsx`, `cart-actions.ts`, and `RecommendationShelf.tsx`. Regression suite added in `tests/cart-optimization.test.ts`.

### C. Checkout Recommendations — "You May Like" (Resolved & Verified)
- Rebuilt under `v3_impulse_scored` (`src/lib/recommendations/impulse-engine.ts`, `scripts/train-apriori-rules.ts`, `src/server/api/handlers/checkout.ts`, `src/components/checkout/RecommendationShelf.tsx`, `src/server/api/handlers/admin-operations.ts`). Live DB active version is `v3_impulse_scored` (155 rules). Regression suite added in `tests/recommendations-v3.test.ts`.

### D. Homepage Best Sellers Showcase (Resolved & Verified)
- Upgraded `src/lib/trending-showcase.ts` and `src/components/BestSellersSection.tsx` with outlier-damped scoring, recency/growth, seasonal weighting, silhouette deduplication, daily persisted `CheckoutConfig` snapshot, accurate copy, and `Essentials` tab. Regression tests in `tests/best-sellers-v2.test.ts`.

### E. Specific Product `0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a` (Partially / Incorrectly Implemented)
- Live DB & `products.json` have title `"Jute & Cloth Drawstring Potli Pouch – 5 x 3 Inch, Perfect for Car Freshner and Attar Bottles"`:
  - Contains typo `"Freshner"` (should be `"freshener"`) and `"x"` instead of `"5 × 3 inch, perfect for car freshener and attar bottles"`.
  - `stock: 500` was written without verified physical stock (original HEAD product was out-of-stock / `isQuoteOnly: true`). Need to verify true stock/availability policy before publishing variants as available.
  - `export-catalog-json.ts` normalized `"1 Pc / Natural"` to `"1 pc / Natural"` and `"Pack of 12 / Natural"` to `"Pack of 12 pcs / Natural"`, breaking `tests/showcase-apriori-pouch.test.ts` (1 failure).
  - Need to verify color swatch + image switching works cleanly across `Natural` (`pouch-natural-5x3.webp`) and `Cream` (`pouch-cream-gold-5x3.webp`) on the live PDP.

### F. V6 Fragrance Catalogue "Inspired by" Updates (Partially Implemented)
- `scripts/build_operations_seed.py` added `(Inspired by ...)` to `DS-01..08` and `FRM-086/087` inside `operations-seed-data.json` / `Formulation` table, **but**:
  - Live `Product` catalog (`Fine Fragrances`, `Ready-to-Use Attars`, `Ekora_Attar_Launch_v6.md`, `Ekora_Formulations_v6.xlsx` designer references) has NOT been systematically audited/updated with `Fragrance Name (Inspired by [Reference Fragrance])` and accurate pricing/stock verification.

### G. Transfer Price Removal (Incomplete in Live DB)
- `houseTransferINR` was removed from `prisma/schema.prisma`, `operations-seed-data.json`, and `src/app/admin/operations/page.tsx`, **but**:
  - `VariantFormulaLink.houseTransferINR` (`double precision`, 61 non-null rows) **STILL EXISTS in live PostgreSQL** because `prisma db push` failed on production data-loss guardrails and no SQL migration was applied!
  - Need full audit of all DB tables, JSON files, admin routes, and backups before executing a safe migration dropping `houseTransferINR`.

### H. Catalogue Audit Implementation (`Ekora-Catalogue-Audit.html` & `Ekora-Catalogue-Map.json`) (Navigation Only; Batch Corrections Pending)
- Only read-only taxonomy/filter cues (`catalogue-audit-map.json`, `auditDomain`/`subdomain`/`cue` facets, Admin Audit Queue tab) were wired.
- Actual product corrections (misclassified categories/domains, misleading names, undefined units/pack sizes, wrong weights, variant inconsistencies, duplicates, unrelated images, pricing, inventory, manual-review items) have **not** been executed in tracked batches yet.

### I. Product Image Generation Workflow (Partially Corrected)
- `generate_readymade_base_images.py` was changed back to default `template = 1` and 10 readymade `.webp` images were regenerated, **but** `in-stock-manifest.json` / script structure still retains multi-template scaffolding and `fine-fragrances` / other fragrance categories need audit for deterministic single-template + Python label-only workflow, image backups, and quality validation.

### J. Vitest Baseline Regressions (4 Failing Tests out of 538 across 68 Files)
Running `npx vitest run` (68 files, 538 tests) reported **64 files passed, 4 failed (534 passed, 4 failed)**:
1. `tests/payment-leads-classification.test.ts`: `same checkout sessionKey transitioning from abandon to create-order and then paid never leaves duplicate leads` (`expected 2 to be 1`).
2. `tests/showcase-apriori-pouch.test.ts`: `1 pc / Natural` vs `1 Pc / Natural` casing mismatch on `0fe94d2f`.
3. `tests/seo-fragrance-discoverability.test.ts`: expects `Disallow: /checkout/` whereas commit `2378d68` updated `public/robots.txt` to `Disallow: /checkout` (enforced by `tests/reports-09-to-19.test.ts`).
4. `tests/streaming-metadata.test.ts`: expects `htmlLimitedBots` to match all UAs (`/.*/`) whereas commit `2378d68` narrowed `next.config.ts` `htmlLimitedBots` to preview bots (enforced by `tests/reports-09-to-19.test.ts`).

---

## 3. Database Migrations & Schema Notes

- Existing migrations in `prisma/migrations/` end at `20261204000000_perf_catalog_order_indexes`.
- Subsequent schema additions (`InventoryMaterial`, `PhysicalLot`, `Formulation`, `FormulationComponent`, `PackagingSpec`, `VariantFormulaLink`, `InventoryReservation`, `StockLedgerEntry`, `ProductionBatch`, `DailySiteMetric`, `GscDailySnapshot`, `WholesaleEnquiry`, etc.) were pushed via `prisma db push` without creating matching migration folders.
- Live DB drift detected: `VariantFormulaLink.houseTransferINR` still exists in PostgreSQL despite removal from `prisma/schema.prisma`.

---

## 4. Next Implementation Steps

1. Upgrade homepage Best Sellers showcase with persisted daily/weekly ranking, diversity caps, duplicate/outlier protection, and accurate copy.
2. Correct product `0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a` (naming, verified stock, Natural & Cream studio imagery, gallery variant switching).
3. Apply V6 fragrance `"Inspired by ..."` naming & stock/price verification across the catalog.
4. Safely drop `houseTransferINR` and verify zero transfer-price exposure across DB/code/imports.
5. Process `Ekora-Catalogue-Audit.html` / `Ekora-Catalogue-Map.json` corrections in tracked, reversible batches.
6. Enforce deterministic single-template-per-category Python label workflow across fragrance categories with image backups.
7. Resolve remaining Vitest regressions (`tests/payment-leads-classification.test.ts`, `showcase-apriori-pouch.test.ts`, `seo-fragrance-discoverability.test.ts`, `streaming-metadata.test.ts`), run full `tsc --noEmit`, Vitest, `npm run build`, and verify production metrics.
