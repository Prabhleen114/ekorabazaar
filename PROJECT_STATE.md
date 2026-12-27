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

---

## 2. Partially Implemented / Incorrectly Implemented Features & Known Regressions

### A. Rupee / Paisa Conversion & Base Inventory (Resolved & Verified)
- Root causes fixed across `export-catalog-json.ts`, `variants.ts`, `admin-products.ts`, `sync-readymade-bases.ts`, PostgreSQL, and `products.json` (`6,284` active published products, `0` currency/unit anomalies remaining). Regression suite added in `tests/currency-and-bases-regression.test.ts`.

### B. Cart Loading & Update Performance (Partially Implemented)
- `src/app/cart/page.tsx`, `src/server/api/handlers/cart.ts`, and `src/components/checkout/RecommendationShelf.tsx` received initial debouncing and `select` trimming, **but major bottlenecks remain**:
  - `MiniCartDrawer.tsx` still calls `/api/auth/me` -> `/api/cart` (or `/api/cart/guest`) -> `/api/checkout/quote` sequentially on every open/mutation, fires `POST /api/cart` for guests before falling back on 401, and calls `notifyCartUpdated()` + `loadCartData()` together (3–5 duplicate reload cascades per click because `notifyCartUpdated` emits both `cart-updated` and `cart_updated`).
  - `BuyerNavbar.tsx` and `CartIcon.tsx` both subscribe to both `cart-updated` and `cart_updated`, triggering double `/api/cart` fetches.
  - `handleGetCart` and `handleGuestCart` import `products.json` / construct search maps and resolve shipping/variants repeatedly without separating fast cart mutations from quote/recommendation refreshes.

### C. Checkout Recommendations — "You May Like" (Needs Rebuild)
- `scripts/train-apriori-rules.ts` wrote `196` rules under `v2_apriori_impulse` in `rec_model_state`/`rec_rules`, but:
  - `27`+ rules / fallback logic in `handleRecommendations` rely on static curated IDs and simple `priceINR <= 1200` / regex exclusions (`5 kg`, etc.) rather than dynamic cart-value-relative scoring, recency, segment/order-value analysis, variant suitability, and customer purchase behavior.
  - Impressions, add-to-cart, conversions, and incremental order value telemetry are not yet tracked end-to-end.

### D. Homepage Best Sellers Showcase (Partially Implemented)
- `src/lib/trending-showcase.ts` implements `selectDiversifiedSandwichShowcase()` (`maxPerCategory = 3`, `minDistance = 3`, 10–15 items, daily rotation), **but**:
  - `BestSellersSection.tsx` still shows the static heading `"Best Sellers · Fragrance Oils & Moulds / Top Studio Fragrances & Precision Moulds"` even when `studio` items (attar bottles, wick holders, measuring cups) are mixed in.
  - Ranking currently uses raw `OrderItem` + `Lead` counts (`take: 400`) without distinct-order weighting, growth/recency decay, bulk-order outlier damping, or duplicate/near-identical product deduplication, and caches in-memory per instance only (no persisted daily/weekly showcase snapshot).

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

1. Measure and optimize cart loading/update performance across `MiniCartDrawer`, `CartPage`, `BuyerNavbar`, `CartIcon`, `/api/cart*`, and `/api/checkout/quote`.
2. Rebuild checkout impulse recommendations (`v3_impulse_scored`) using anonymized real order/lead/customer behavior, dynamic eligibility, and impression/conversion telemetry.
4. Upgrade homepage Best Sellers showcase with persisted daily/weekly ranking, diversity caps, duplicate/outlier protection, and accurate copy.
5. Correct product `0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a` (naming, verified stock, Natural & Cream studio imagery, gallery variant switching).
6. Apply V6 fragrance `"Inspired by ..."` naming & stock/price verification across the catalog.
7. Safely drop `houseTransferINR` and verify zero transfer-price exposure across DB/code/imports.
8. Process `Ekora-Catalogue-Audit.html` / `Ekora-Catalogue-Map.json` corrections in tracked, reversible batches.
9. Enforce deterministic single-template-per-category Python label workflow across fragrance categories with image backups.
10. Resolve test regressions, run full `tsc --noEmit`, Vitest, `npm run build`, and verify production metrics.
