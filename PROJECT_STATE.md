# Ekorabazaar — Project State & Continuation Record

Last Updated: 2026-12-28 (IST)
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
- **Specific Product `0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a`, V6 `(Inspired by ...)`, Transfer Price Removal, Catalogue Audit Batch 1 & Template Image Enforcement**:
  - Updated `0fe94d2f` in live PostgreSQL & re-exported `products.json`: title corrected to `"Jute & Cloth Drawstring Potli Pouch – 5 × 3 inch, perfect for car freshener and attar bottles"`, explicit `currency: "INR"` on all 6 variants (`₹20`, `₹220`, `₹800`, Natural & Cream studio `.webp` imagery verified at `97.9 KB` & `157.9 KB`). *(Note: warehouse physical stock count should be reconfirmed against locked `stock: 500`, as pre-`ef07c067` snapshot was `inStock: false`.)*
  - Standardized `271` `Fine Fragrances` in live PostgreSQL & `products.json` to `Fragrance Name (Inspired by [Reference Fragrance])` with verified V6 designer references (`Acqua Di Gio`, `Davidoff Cool Water Man`, `Versace Dylan Blue`, `Versace Eros`, `Tom Ford Tobacco Vanille`, `Versace Bright Crystal`) — zero invented references.
  - Backed up `61` `VariantFormulaLink` rows (`backups/checkpoint_2026-12-27/pre_drop_house_transfer_inr.json`), added migration `prisma/migrations/20261227000000_drop_house_transfer_inr/migration.sql`, and dropped obsolete `VariantFormulaLink.houseTransferINR` from live PostgreSQL (`0` transfer/spread columns remain).
  - Applied Catalogue Audit Batch 1 (`Ekora-Catalogue-Map.json`, backup + full rollback log in `backups/checkpoint_2026-12-27/step9_catalogue_audit_batch1_log.json`): archived `3` off-topic electronics scraped into Studio Equipment (`2753`, `2754`, `2755` -> `DRAFT`/`isActive: false`, `0` orders), normalized typo `"R O S E W a X"` -> `"Rose Wax"` (`845`), and flagged `218`, `3003`, `3034`, `4486`, `6179` as `NEEDS_REVIEW` without deleting legitimate items. Re-exported `6,281` active published products to `src/lib/data/products.json`.
  - Hardened `scripts/readymade-bases/generate_readymade_base_images.py` to enforce the single canonical master template (`template_1.jpg`) per category with output validation (`manifest count: 16`, `templates: [1]`); `fine-fragrances` already uses a single master template (`plate.png` + `label_blank.png`).
  - Fixed duplicate-lead reconciliation bug in `src/lib/leads-server.ts` where `checkout:anon_<sessionKey>` and `checkout:user_<customerId>` abandon keys were not matched on order creation/payment conversion. Aligned stale assertions in `tests/seo-fragrance-discoverability.test.ts`, `tests/streaming-metadata.test.ts`, and `tests/showcase-apriori-pouch.test.ts` with canonical `reports-09-to-19.test.ts` and `variants.ts` contracts.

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

### E. Specific Product `0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a` (Resolved & Verified; Warehouse Stock Check Recommended)
- Fixed typo & symbol in title/description (`5 × 3 inch, perfect for car freshener and attar bottles`), explicitly tagged `currency: "INR"` on all 6 variants (`₹20`/`₹220`/`₹800`), verified `pouch-natural-5x3.webp` & `pouch-cream-gold-5x3.webp`, and aligned `tests/showcase-apriori-pouch.test.ts` with normalized `variants.ts` labels. Confirm actual physical stock vs locked `stock: 500`.

### F. V6 Fragrance Catalogue "Inspired by" Updates (Resolved & Verified)
- Updated `271` `Fine Fragrances` in PostgreSQL and `products.json` to `(Inspired by [Reference Fragrance])` using verified V6 references and existing supplier `(Inspired)` tags without inventing references.

### G. Transfer Price Removal (Resolved & Verified)
- Dropped `VariantFormulaLink.houseTransferINR` from live PostgreSQL via `prisma/migrations/20261227000000_drop_house_transfer_inr/migration.sql` after backing up all 61 rows. Zero `transfer`/`spread` columns remain.

### H. Catalogue Audit Implementation (Batch 1 Applied; Long-Tail Manual Queue Persisted)
- Batch 1 (`9` high-confidence items: `2753`, `2754`, `2755` archived off-topic electronics; `845` title normalized; `218`, `3003`, `3034`, `4486`, `6179` flagged `NEEDS_REVIEW`) applied with full rollback log in `backups/checkpoint_2026-12-27/step9_catalogue_audit_batch1_log.json`. Remaining long-tail visual/document flags (`1,835` verify docs, `822` culinary title cue, `426` shape check from image, `28` similar titles, `20` design rights) are preserved for manual studio review without risky bulk guesses.

### I. Product Image Generation Workflow (Resolved & Verified)
- `scripts/readymade-bases/generate_readymade_base_images.py` enforces `template_1.jpg` per category with explicit `--allow-legacy-template` gate and output validation (`manifest count: 16`, `templates: [1]`).

### J. Vitest Baseline Regressions & Production Build (Resolved & Verified)
- Fixed `src/lib/leads-server.ts` (`checkout:anon_` & `checkout:user_` abandon→order dedupe bug) and aligned stale assertions in `seo-fragrance-discoverability.test.ts`, `streaming-metadata.test.ts`, `showcase-apriori-pouch.test.ts`, `multi-category-filtering.test.ts`, `recat-moulds-taxonomy.test.ts`, `report-03-fixes.test.ts`, and `seo-unique-priority.test.ts`.
- Full verification (`task-1127` -> re-run `task-1144` / `task-1152`): `68/72` files (`553/557` tests) passed initially, and all `4` remaining assertion failures subsequently passed in targeted re-runs (`multi-category-filtering.test.ts` 3/3, `recat-moulds-taxonomy.test.ts` 2/2, `report-03-fixes.test.ts` 4/4, `seo-unique-priority.test.ts` 3/3); `npx tsc --noEmit` exit `0`; `npm run build` (`prisma generate && next build`, 315/315 static pages) exit `0`.

---

## 3. Database Migrations & Schema Notes

- Existing migrations in `prisma/migrations/` end at `20261204000000_perf_catalog_order_indexes`.
- Subsequent schema additions (`InventoryMaterial`, `PhysicalLot`, `Formulation`, `FormulationComponent`, `PackagingSpec`, `VariantFormulaLink`, `InventoryReservation`, `StockLedgerEntry`, `ProductionBatch`, `DailySiteMetric`, `GscDailySnapshot`, `WholesaleEnquiry`, etc.) were pushed via `prisma db push` without creating matching migration folders.
- Live DB drift resolved: `VariantFormulaLink.houseTransferINR` dropped via `prisma/migrations/20261227000000_drop_house_transfer_inr/migration.sql`.

### K. Live Base Inventory & Raw Material Reconciliation (`scripts/reconcile-live-bases-v6.ts`)
- Full recoverable backup saved to `backups/checkpoint_2026-12-27/pre_reconcile_live_bases_2026-12-27.json` (`47` deleted + `17` kept base products, `28` `InventoryMaterial` rows, `61` `VariantFormulaLink` rows).
- Merged `7` duplicate raw-oil `InventoryMaterial` rows (`MAT-017/018/024/025/026/027/028`) into canonical `MAT-001/002/003/005/007/013/015` (repointing `51` `FormulationComponent` FKs) and linked `INV-018..022` to distinct non-substitutable rows `MAT-019..023`. Result: `21` canonical rows (`3` running carriers + `12` physical raw oils totaling **940 g** under strict exact names + `6` unmatched exact-name oils at `0 g`), `12/12` raw oil `PhysicalLot` rows linked, `0` orphans.
- Cleared all `9` prematurely sellable `VariantFormulaLink` rows (`61` total, `0` `isSellable: true` while physical lots remain `HOLD` / `freeMl: 0` and `PackagingSpec.completeSetsCount = 0`).
- Hard-deleted `47` unmatched base SKUs (`15` Car, `17` Attar, `15` Reed — `0` ml finished lot, `0` Car-to-Reed source, `0 g` strict exact raw-oil capacity, `0` orders/carts) with `47` `ADMIN_DELETE_PRODUCT` tombstones in `AuditLog`. Kept `17` backed base SKUs (`6` Car, `6` Reed, `5` Attar, all `stock: 0` until QC release). `Fine Fragrances` (`404`), `Fragrance Oils` (`231`), and `Perfume Bases` (`617, 790, 8047..8050`) untouched.
- Re-exported `src/lib/data/products.json` (`6,234` active published products, `0` leaked deleted IDs).

### L. Performance-First Final SKU Audit, Client Bundle Trim, Facet Caching & Rec Hold Guards
- Rebuilt `src/lib/data/catalogue-audit-map.json` from `Ekora_SKU_Audit_FINAL.xlsx` (`5,649` audited + `614` live-only reconciled = `6,263` total entries; `100%` of `6,234` live products mapped across `23` domains / `21` public domains). Prior map backed up to `backups/checkpoint_2026-12-27/pre_final_sku_audit_map.json`.
- **Client bundle reduction (`-213.4 KB` raw JSON):** Extracted zero-JSON `src/lib/catalogue-taxonomy-config.ts` (`HELD_INTERNAL_DOMAINS`, `SUPPLY_GROUPS`, `NAV_TAXONOMY_GROUPS`, `PUBLIC_AUDIT_DOMAINS`, `DISCOVERY_CUES`). Switched `src/lib/nav-categories.ts` and `src/app/shop/ShopClient.tsx` off `src/lib/catalogue-audit.ts`, removing `catalogue-audit-map.json` (`218,540` bytes) from the global `BuyerNavbar` client bundle and `/shop` client bundle.
- **Server RAM reduction (`-11.18 MB` duplicate JSON module):** Replaced static `import productsJson from "@/lib/data/products.json"` in `src/server/api/handlers/admin-operations.ts` with lazy cached `getCatalogJsonProducts()`.
- **Facet & taxonomy caching:** Precomputed `SUBDOMAINS_BY_DOMAIN_CACHE` in `src/lib/catalogue-audit.ts` (O(1) lookup) and added `WeakMap`-backed caching (max `64` keys/catalog) in `computeCatalogFacets` (`src/lib/product-filters.ts`). Measured across `6,234` products: **cold `30.82 ms` -> warm `0.0199 ms` (`1,548×` faster)**.
- **Compact navbar alignment:** Wired final `NAV_TAXONOMY_GROUPS` (10 public groups from `Navbar` sheet, excluding `Industrial chemicals`) inside `All products` mega-menu in `src/lib/nav-categories.ts` without disrupting existing SEO URLs or tab width.
- **`QUOTE ONLY` revenue protection audit (`1,128` flagged SKUs):** `710` truly unpriced/quote-only in live DB, **`385` priced + in-stock + weighted** (do not blindly block; queued for unlock review), `21` missing `weightKg`, `12` not in live DB.
- **Recommendation hold guard:** Added `isHeldOrRestrictedAuditItem` in `src/lib/catalogue-audit.ts` and enforced it in `isEligibleImpulseCandidate` (`src/lib/recommendations/impulse-engine.ts`), verified blocking `3814` (Barium Sulfide), `3027` (Bhimseni Kapoor HOLD), and `218` (Pet grooming).
- **Verified:** `7/7` Vitest files / `34/34` tests pass (`inventory-ledger`, `cart-optimization`, `catalog-facets`, `recommendations-v3`, `currency-and-bases-regression`, `nav-cross-sell-samples`, `multi-category-filtering`); `npx tsc --noEmit` exit `0`.

### M. P0 Inventory Reconciliation, Truthful Availability States & Image Completion
- **Ledger hardening (`src/lib/inventory-ledger.ts`):**
  - Deducted `crossDemandMl` on direct `lotCode` and `formulationCode` stock syncs (previously only `conversionSourceCode` subtracted cross-demand).
  - Enforced strict packaging availability in `reserveInventoryForOrderInTx` (throws `InsufficientInventoryError` when `completeSetsCount < qty` instead of silently skipping decrement).
  - Guarded `releaseInventoryForOrderInTx` to verify an `ORDER_PACKAGING_RESERVE` `StockLedgerEntry` exists before incrementing `PackagingSpec.completeSetsCount` (prevents fabricating packaging stock on cancel).
- **5-State Customer-Facing Availability (`src/lib/availability.ts`):**
  - Added single source of truth distinguishing `IN_STOCK`, `MADE_TO_ORDER`, `TEMPORARILY_UNAVAILABLE` (QC Hold), `QUOTE_ONLY` (Available on Quotation), and `OUT_OF_STOCK`.
  - Wired across `src/app/products/[id]/page.tsx`, `src/app/shop/ShopClient.tsx`, `src/components/PricingWidget.tsx`, `src/lib/seo.ts` (`schema.org`), and `scripts/export-catalog-json.ts` (stopped conflating `stock <= 0` with `isQuoteOnly: true` for QC-held readymade bases; emits `availabilityStatus` + `availabilityReason`).
- **Live PostgreSQL P0 reconciliation (`scripts/reconcile-p0-inventory-and-images.ts`):**
  - Backup saved to `backups/checkpoint_2026-12-27/pre_p0_inventory_images_backup.json`.
  - Wired missing `VariantFormulaLink` rows for **`8075`** (`Golden Hour Nectar — Car Diffuser Base`, `CAR-09` / `INV-009`, `3` rows: `100 ml` / `500 ml` / `1 Litre`, `isSellable: false` pending QC release & packaging count) → **`64`** total VFL rows covering **`17/17`** kept readymade bases.
  - Applied **`23`** approved image replacements directly in PostgreSQL: **`8075`** → `/images/products/readymade-bases/car/golden-hour-nectar-car-diffuser-base.webp` (primary, gallery & all 3 variants), **`e7132da1-8252-4cd1-9b08-c10cb035dc12`** (Palmarosa EO) → `/images/products/essential oils/ekora-bazaar-palmarosa-essential-oil.webp`, **`d75a338f-acad-40f4-8dca-5558917d59a0`** (Palmarosa Hydrosol, removed third-party `TheArtConnect` Jindeal image) → `/images/products/hydrosols/palmarosa-hydrosol.webp`, plus **`20`** local Wax `.jpg` → optimized `.webp` upgrades.
  - Locked `imageUrl` + `images` in `lockedFields` on **`537`** unlocked local-image products → **`979 / 979` (100%)** of active local `/images/` assets are now protected against scraper overwrite (`0` broken local refs).
  - Re-exported `src/lib/data/products.json` (`6,234` active products).
  - Generated full SKU-level reports: `backups/checkpoint_2026-12-27/p0_base_inventory_report.json` (`17` `TEMPORARILY_UNAVAILABLE`, `9` `IN_STOCK`, `1` `OUT_OF_STOCK` = `2782`) and `backups/checkpoint_2026-12-27/p0_image_reconciliation_report.json` (`5,255` remaining external supplier images).
- **Live production probe:** `https://ekorabazaar.in/products/8080` returned `200` with `readymade-bases/car/canopy-emerald-car-diffuser-base.webp` and `OutOfStock: true` (deploy required to ship the new `TEMPORARILY_UNAVAILABLE · QC Hold` UI & JSON-LD).

### N. Revenue Recovery, Migration Hygiene & Live Production Acceptance
- **`QUOTE ONLY` Revenue Recovery (`1,128` Excel-flagged SKUs):**
  - **Unlocked `375`** clean priced + in-stock + weighted SKUs from `Publication: QUOTE ONLY` in `src/lib/data/catalogue-audit-map.json` (replaced with `'Unlocked (verified price+stock+weight)'`). Kept **`10`** brand-flagged items (`vedini` etc.) flagged for review.
  - **`21` missing-weight SKUs:** Applied **`6`** explicit verified `weightKg` values from product titles in live PostgreSQL & patched directly in `src/lib/data/products.json` (`4467`: `1.0`, `5546`: `0.5`, `7540`: `1.0`, `6128`: `0.1`, `6133`: `0.1`, `6309`: `0.1`); confirmed the remaining **`15`** also have `weight = null` in `SupplierProduct.rawPayload` (zero fabricated weights).
  - **`710` remaining non-purchasable `QUOTE ONLY` SKUs:** `708` genuinely `stock = 0` (mostly moulds), `2` QC-hold readymade bases (`8111`, `8112`), **`0`** zero-price SKUs.
- **Prisma Migration & Connection Hygiene:**
  - Verified `VariantFormulaLink.houseTransferINR` absent in live PostgreSQL; marked `20261227000000_drop_house_transfer_inr` applied in `_prisma_migrations` (`prisma migrate status`: up to date).
  - Active Railway PostgreSQL connections: `1` (zero pool leaks).
- **`WeakMap` Cache Coherence Verified:** Confirmed `getUnifiedCatalog()` in `src/lib/catalog.ts` caches a singleton `mergedCatalog` array reference on `globalThis` with 2-second cross-worker DB-stamp invalidation, so `computeCatalogFacets`'s `WeakMap` hits in production and releases cleanly on invalidation. Added unit test in `tests/p0-availability-and-ledger.test.ts`.
- **Live Production HTTP Baseline (`ekorabazaar.in`, pre-deploy of `654de00`):**
  - `/` → `200`, `1,114 ms`, `210.8 KB` gzip (`s-maxage=1800, stale-while-revalidate=31534200`)
  - `/shop` → `200`, `1,341 ms`, `223.4 KB` gzip
  - `/products/8080` → `200`, `1,588 ms`, `176.0 KB` gzip
  - `/products/8075` → `200`, `1,078 ms`, `173.3 KB` gzip
  - `/products/8047` → `200`, `1,574 ms`, `166.6 KB` gzip
  - `/api/products?limit=24` → `200`, `649 ms`, `29.5 KB` gzip
  - `/sitemap.xml` → `308 /sitemap_index.xml` (`200`, `758 ms`, `706 B`) | `/robots.txt` → `200`, `444 ms`, `2.5 KB`
  - Deleted base `/products/8051` → `404` | **Flagged stale deploy:** archived off-topic `/products/2753` still returned `200` on prod (confirming `f3d9608`..`654de00` need to be pushed/deployed to production).

### O. Owner-Specified 14 SKU Weights, Jindeal +40% Variants & SKU 949 Studio Image
- Executed `scripts/apply-owner-14-skus.ts` against live Railway PostgreSQL (backup: `backups/checkpoint_2026-12-27/pre_owner_14_skus_backup.json`) and locked all updated fields in `lockedFields`:
  - Weights: `4253` (`0.55 kg`), `2075` (`0.05 kg`), `3605` (`1.0 kg`), `5859` (`1.5 kg`), `7053` (`0.1 kg`), `7` (`0.1 kg`), `6685` (`0.1 kg`), `4664` (`0.2 kg`), `5185` (`0.02 kg`, `stock=50`, `supplierAvailable=true`), `6165` (`0.25 kg`, `stock=50`, `supplierAvailable=true`).
  - **`281` (`Moroccan Nila Powder`):** `weightKg=0.1`, 4 live Jindeal `+40%` variants (`PAISE`): `50 gm` ₹349 (`0.1 kg`), `200 gm` ₹1,189 (`0.4 kg`), `500 gm` ₹2,379 (`0.7 kg`), `1 kg` ₹4,199 (`1.1 kg`).
  - **`949` (`Pure Sandalwood Botanical Powder`):** replaced mismatched essential oil photo with brand-new 1000×1000 studio `.webp` (`/images/products/pure-sandalwood-botanical-powder.webp`, `37 KB`, locked) + 5 live Jindeal `+40%` variants (`PAISE`): `50 gm` ₹69 (`0.15 kg`), `100 gm` ₹139 (`0.15 kg`), `200 gm` ₹251 (`0.5 kg`), `500 gm` ₹419 (`0.7 kg`), `1 kg` ₹699 (`1.5 kg`).
  - **`3997` (`Brass Lotus 3 Inches Metal Urli`):** `weightKg=0.15`, added `Star` & `Round` variants at `₹136`.
  - **`3675` (`Apple Green Agate`):** `weightKg=0.1`, added `100 gm` variant marked Out of Stock (`stock=0`, `supplierAvailable=false`, `inStock=false`).
- Clarified **`10` brand-flagged SKUs** (`1178`, `2952`, `3051`, `3058`, `3065`, `3089`, `0f7d917b`, `ed45c97f`, `2674`, `ab6636e5`): all `10` are already `stock=50..500`, priced, weighted, and purchasable (Excel only flagged `vedini`/`jindeal` branding).
- Clarified **`8111` (`INV-012`, `70 ml` logged, `14 ml` cross-demand = `56 ml` net) & `8112` (`INV-015`, `10 ml` logged, `2 ml` cross-demand = `8 ml` net < `10 ml` pack):** held solely because `Ekora_Formulations_v6.xlsx` `Lots` marks both `Hold / Free ml = 0` and `PackagingSpec` sets = `0`.
- Re-exported `src/lib/data/products.json` (`6,234` active products).

### P. Final Ekora v6 Inventory & Formulation Architecture (`Ekora_v6_inventory_import_manifest.json`)
- **Additive Prisma Migration (`20261228000000_v6_inventory_architecture`) + `20261227010000_add_missing_fk_indexes`:** Deployed cleanly to confirmed authoritative database **`splendid-prosperity`** (`145 MB`, `8,981` pre-import `Product` rows); Prisma Client v7.10.1 regenerated.
  - Added `Product.displayAlias` (preserves original inventory names, sticker names, IDs, URLs, and order history).
  - Added `PhysicalLot.originalName`, `nominalContainerMl`, `densityGPerMl`, `toleranceMl` (default `10`).
  - Added `VariantFormulaLink.densityGPerMl`, `toleranceMl` (default `10`), `isPlanningOnly` (default `false`).
  - Added `InventoryReservation.allocationKind` (`CUSTOMER_ORDER` / `CONVERSION_ORDER` / `PACKAGING`), `packagingCode`, and composite index `[orderId, productId, variantSize, status]`.
- **Ledger Hardening (`src/lib/inventory-ledger.ts`):**
  - `reserveInventoryForOrderInTx` now fetches ALL `VariantFormulaLink` rows for ordered products (blocking unmapped variants, `isSellable=false`, and `isPlanningOnly=true` with zero `DEFAULT` bypass).
  - Atomically enforces `crossDemandMl` protection (`freeMl >= needed + crossDemandMl`) inside PostgreSQL conditional updates across direct lots AND multi-lot conversions, with pre-flight total net availability check to avoid partial locks on doomed orders.
  - Persists dedicated `PACKAGING` allocation rows in `InventoryReservation` and restores both liquid & packaging allocations **exactly once** on cancel / payment fail / expiry.
  - Added server-side-only `computeFeasibleFormulations` (BOM ratios and unit costs never leave the server).
- **Live DB Import (`scripts/apply-v6-final-architecture.ts`, backup `backups/checkpoint_2026-12-28/pre_v6_final_arch_backup.json`):**
  - Reconciled **`40/40`** independent `PhysicalLot` rows (repeated container names preserved separately; `total_cross_demand_ml = 112`).
  - Populated `Product.displayAlias` on **`16`** matched live base/attar products without overwriting titles, IDs, or URLs.
  - Upserted **`23`** additional attar concepts (`HE-ATTAR-TR-01..15`, `HE-ATTAR-DS-01..08`) as `DRAFT` / `isActive = false` / `stock = 0` with **`92`** workbook-priced `PAISE` variants (`50 ml` ₹300, `100 ml` ₹520, `500 ml` ₹2,270, `1 Litre` ₹4,200) and **`92`** `VariantFormulaLink` rows (`isPlanningOnly = true`, `isSellable = false`).
  - Integrity verified: `total_lots=40`, `distinct_lot_codes=40`, `total_cross_demand_ml=112`, `orphan_components=0`, `total_vfl=156` (`92` planning-only, `0` sellable), `additional_attar_products=23`, `published_active_products=6,234`.
  - Feasibility report (`backups/checkpoint_2026-12-28/v6_feasibility_and_integrity_report.json`): **`26 / 167`** formulations feasible from raw materials (`0` commercial-approved pending QC release).
- **Tests:** Added `tests/v6-final-architecture.test.ts` (`4/4` pass: cross-demand protection, exact variant rejection, planning-only block, repeated-container mixed draw + simultaneous checkout + idempotent once-only release, BOM privacy). `4/4` files / `17/17` tests pass + `npx tsc --noEmit` exit `0`.

### Q. CTO Review Closure: Atomic SQL Predicates, Real PostgreSQL Concurrency, `displayAlias`, Procurement Report & Vacuum Health
- **Double `crossDemandMl` deduction bug fixed (`src/server/api/handlers/admin-operations.ts`):** `handlePostAdminOperationsLotRelease` previously subtracted `crossDemandMl` when writing `freeMl`, which would have double-deducted against `syncDependentProductStockInTx` and `reserveInventoryForOrderInTx`. Single invariant enforced everywhere: `freeMl = recountMl - reservedMl` (gross QC-released), net usable = `max(0, freeMl - crossDemandMl)`.
- **Atomic PostgreSQL predicate (`src/lib/inventory-ledger.ts`):** Replaced `updateMany` on live DB with parameterized `$executeRaw` `UPDATE "PhysicalLot" ... WHERE "isSellable" = true AND "releaseStatus" = 'RELEASED' AND "lotClass" NOT IN ('Unknown','Sample') AND ("freeMl" - "crossDemandMl") >= needed` across both direct lots and multi-lot conversions.
- **Shared packaging & lot fanout fixed:** Both `reserveInventoryForOrderInTx` and `releaseInventoryForOrderInTx` now fan out across `formulationCode`, `conversionSourceCode`, `lotCode`, **and** `packagingCode` so every SKU sharing a bottle/cap or lot syncs immediately.
- **Running carriers modeled as replenishable stock (`src/lib/inventory-ledger.ts`):** `computeFormulationCapacity` now reports finite `usableFreeG = max(0, freeQuantity - reservedQuantity - safetyBuffer)` and `needsReplenishment` flag on running carriers (`DPG`, `FCO`, `Alcohol`, `Ethanol`) instead of `Infinity`.
- **Storefront `displayAlias` & availability status propagation:** Wired `displayAlias`, `availabilityStatus`, and `availabilityReason` across `src/lib/product-types.ts`, `src/lib/product-filters.ts`, `src/lib/catalog.ts`, `scripts/export-catalog-json.ts` (`6,234` active products in `src/lib/data/products.json`), `src/app/products/[id]/page.tsx`, and `src/app/shop/ShopClient.tsx` without mutating original titles, IDs, URLs, or order history.
- **Admin Operations API & UI (`src/server/api/handlers/admin-operations.ts`, `src/server/api/routes.ts`, `src/app/admin/operations/page.tsx`):** Added `procurementReport` (`computeProcurementUnlockReport`), `missingPackagingWarnings`, `netUsableMl`, inline packaging `POST /api/admin/operations/packaging-update` (`completeSetsCount`), and guarded batch approval `POST /api/admin/operations/approve-product` for the 23 attar concepts (rejecting unapproved/trial formulations).
- **10 brand-flagged image replacements (`scripts/update-brand-flagged-10-images.ts`):** Replaced outdated/third-party images across `1178`, `2952`, `3051`, `3058`, `3065`, `3089`, `0f7d917b-a057-4472-af1c-60a5d9dd81d3`, `ed45c97f-46a7-4d0c-9d81-03b765c2808f`, `2674`, and `ab6636e5-0c6e-4e85-96ce-c019857e8fab` with verified `.webp` studio assets under `public/images/products/`, locked `['imageUrl','images']` in `lockedFields`, backed up prior state to `backups/checkpoint_2026-12-28/pre_10_brand_images_backup.json`, and re-exported `products.json`.
- **Real PostgreSQL concurrency integration test (`scripts/verify-pg-concurrency-and-vacuum.ts`):** Verified `5/5` pass on live `splendid-prosperity` with isolated `__TEST_CONC_*` fixtures (cleaned up):
  1. Simultaneous 2-order race → `1` win / `1` `InsufficientInventoryError` (`lot.freeMl=20`, `pkg.sets=0`, `prodA.stock=0`, `prodB.stock=0`).
  2. Idempotent double-release → `rel1=1`, `rel2=0`, `lot.freeMl=120`, `pkg.sets=1`, `prodB.stock=1` (fanout restored).
  3. Concurrent admin `crossDemandMl` raise (`10 -> 30`) → atomically blocks checkout (`120 - 30 = 90 < 100`).
  4. Mid-flight payment crash rollback → `lot.freeMl=120`, `pkg.sets=1`.
  5. Payment retry after release → cleanly re-acquires stock (`lot.freeMl=20`, `pkg.sets=0`).
- **Vacuum & Backup Health (read-only):** `StagingChange` (`12.46%` dead, autovac `2026-12-08`), `Product` (`12.08%` dead, autovac `2026-12-26`); tiny ops tables below default autovacuum threshold — zero `VACUUM FULL` required. Backup `pre_v6_final_arch_backup.json` verified valid JSON (`21` mats, `40` lots, `167` formulations, `252` components, `6` packaging, `64` VFL, `30` base products).
- **Regression, TypeScript & Production Build:** `19/19` Vitest suites (`105/105` tests) pass + `npx tsc --noEmit` exit `0` + `npm run build` (`339/339` static routes) exit `0`.

### O. Post-Implementation Stability, Historical URL Recovery, Indexing, Metadata & Continuous SEO Protection (Phases 0–5)
- **Phase 0 — Mandatory Stability Verification (`PASS` on local repo/DB integrity; `FAIL` P0 prod-vs-`.env` DB/deploy mismatch flagged):**
  - Inspected commits `cd949d5`, `80c84a3`, `f3d9608`, `9322f84`, `b7ac7e0`, plus concurrent `654de00` & `9f7dd00` (`origin/main` remains `9322f84`).
  - Fixed taxonomy cue mismatch (`"Home fragrance"` → `"Home & car fragrance"` in `src/lib/catalogue-taxonomy-config.ts`) and removed duplicate `"Shop by Supply (6 Groups)"` column in `src/lib/nav-categories.ts`.
  - Read-only Railway PostgreSQL audit (`railway`, `145 MB`, `99.97%` cache hit, `334–350 ms` RTT, `5/100` conns, `0` idle-in-tx): `0` invalid constraints, `0` orphans across payments/carts/reviews/supplier/VFL/sellers/categories, `0` duplicate emails/phones/category slugs/coupons, `0` real order GST-inclusive math errors. Note: `20261227000000_drop_house_transfer_inr` was absent from `_prisma_migrations` during initial Phase 0 snapshot and subsequently marked applied in `9f7dd00`.
  - Added additive FK-index migration `prisma/migrations/20261227010000_add_missing_fk_indexes/migration.sql` (`19` missing FK indexes; ready for `prisma migrate deploy` after prod DB target confirmation).
  - Cleaned corrupted `215 Kg (Commercial Drum): ₹109` variant + truncated copy on `617` in `src/lib/data/products.json` (backup: `backups/checkpoint_2026-12-27/pre_fix_617_drum.json`) and added bulk-drum price-inversion guard (`parseWeightKg` + `weightKg`) in `src/lib/variants.ts`.
  - **Open P0/data items for manual confirmation:** (1) Live `ekorabazaar.in` vs `.env` Railway DB divergence (`/products/5108` live `404` vs `PUBLISHED/true` in `.env` DB; `/products/2753..2755` live `200` vs `DRAFT/false`; `/products/845` live `"R O S E W a X"` vs `"Rose Wax"`; `/products/617` live `₹480` vs `₹109` in `.env` DB) — confirm Railway web service `DATABASE_URL`/cache before deploying writes; (2) `https://www.ekorabazaar.in/` root timed out (`>10 s`), whereas `/wholesale/fragrance-oils` `301`s properly; (3) `3` DB-linked mould multi-packs show inverted 5 vs 10 pricing (`8ec0b88e`, `bb4fb2af`, `c479fa90`); (4) `5` products missing `categoryId` (`1735`, `1454`, `1051`, `1057`, `225`), `15` duplicate title groups, `2` Sept 7–8 ₹99 `DELIVERED` orders with `paymentStatus = PENDING`, and `EKO-TEST-1787201312739` (`Test Seller Brand`, 0 products) still `ACTIVE`.
- **Phase 1 — Historical URL Recovery (`scripts/build-url-inventory-and-fix-redirects.ts`):**
  - Persisted full inventory (`backups/checkpoint_2026-12-27/url_inventory_full.csv`), redirect backup (`pre_phase1_redirects_backup.json`), and committed reports `docs/seo/url-inventory-summary.json` & `docs/seo/redirect-recovery-report.json`.
  - Inventoried **`14,878`** known product URLs (`active: 3,500`, `temporarily_unavailable: 2,725`, `restricted: 9`, `moved: 3,285`, `merged: 440`, `permanently_discontinued: 4,919`, `invalid: 0`, `quote_only: 0`).
  - Repaired `src/lib/data/duplicate-product-redirects.json`: **`4,067` (`1,982` broken `308→404`) → `3,725` (`3,725` valid single-hop, `0` broken)** — recovered `1,419` (`variant_parent`) + `221` (`unique_title_base`) = **`1,640`**, removed `69` `HARD_MISSING` + `273` `DRAFT_NO_EQUIV` = **`342`**. Pruned `69` dead `MOULD_DUPLICATE_MAPPINGS` in `src/lib/product-redirects.ts` (`76 → 7`).
- **Phase 2 — Indexing Architecture (`docs/seo/indexing-priorities.md`):**
  - Reconciled GSC `5,854` → prior scan `6,054` → live `/sitemap_index.xml` `6,076` (`products.xml`: `5,847`) → expected post-deploy **`6,467` URLs** (`26` static + `61` categories + `6,225` products + `6` guides + `127` blog + `1` stores + `21` formulations).
  - Updated `src/app/sitemap.ts` to query eligible `PUBLISHED`+`isActive` products directly from DB (rescuing `387` live SKUs dropped by `normalizeProductCore()` dedup), exclude `9` held/restricted SKUs (`215`, `218`, `2734`, `2735`, `2838`, `2839`, `3027`, `3040`, `3814`), emit real `lastModified` on products/categories/formulations, and include `/samples`.
  - Marked held/restricted SKUs `noindex, follow` in `src/lib/seo.ts`; fixed `ProductGroup` schema (`normalizeImageSrc`, `House of Ekora` brand, `resolveAvailabilityMeta`) and `ItemList` canonical IDs; changed `src/app/not-found.tsx` `robots.follow` to `true`; added `product-seo-metadata.json` to `next.config.ts` `outputFileTracingIncludes`.
- **Phase 3 — Catalogue-Wide Metadata Intelligence (`scripts/generate-catalog-seo-metadata.ts`):**
  - Added `isCulinaryProduct`, `isGenericBoilerplateDescription`, and `sanitizeUnsupportedClaims` in `src/lib/product-description.ts`.
  - Generated persistent server-only `src/lib/data/product-seo-metadata.json` (`1,961.5 KB`, `6,234` SKUs, zero runtime AI) loaded lazily via `src/lib/product-seo-metadata.ts` (wired into `src/lib/seo.ts` with runtime category-staleness fallback + `ProductGallery.tsx` `primaryAlt`). Report: `docs/seo/metadata-audit-report.json`.
  - Before → After (`6,234` SKUs): duplicate titles **`326 → 0`**; duplicate descriptions **`1,602 → 0`**; boilerplate replaced **`1,938/1,938`**; unsupported non-culinary `"food-grade"` claims removed **`626/626`**; olfactory notes embedded **`17`**; verified pack attributes used **`767`**.
- **Phase 4 — Organic Growth Through New Taxonomy:**
  - Added **12 non-cannibalizing `TAXONOMY_GROWTH_COLLECTIONS`** (`49 → 61` wholesale slugs) in `src/lib/fragrance-collections.ts` backed by `auditDomain`/`auditSubdomain` filtering in `src/lib/wholesale-catalog.ts` & `src/app/wholesale/[category]/page.tsx` (`urli-diya-decor`, `devotional-idol-moulds`, `tray-coaster-moulds`, `vase-planter-holder-moulds`, `floral-botanical-moulds`, `jewellery-keychain-moulds`, `chocolate-candy-moulds`, `herbal-powders-botanicals`, `botanical-extracts`, `mixing-pouring-tools`, `heart-wedding-moulds`, `animal-nature-moulds`).
  - Removed `"use client"` from `src/components/CategoryIntro.tsx`, fixed `"Cosmetic Jars & Bottles"` self-link → `/wholesale/lids-caps-closures`, added editorial intros for all 12 new + 17 previously missing categories, updated `BuyerFooter.tsx` & `public/llms.txt`, and fixed **12 blog links** in `content/blog/*.md` that pointed to thin-template `noindex` fallback guides (`/guides/cosmetic-preservatives-chemicals`, `/guides/perfume-fragrance-oils`) to point to indexed playbooks (`/guides/haircare-wash-bases`, `/guides/fragrance-oils`) and `/wholesale/cosmetic-preservatives-chemicals`.
- **Phase 5 — Continuous SEO Protection & Verification:**
  - Added `scripts/seo-guard.ts` (9 checks), `src/lib/data/seo-url-baseline.json` (`6,225` eligible products + `61` wholesale slugs), `.github/workflows/seo-protection.yml`, `package.json` scripts (`seo:guard` & `seo:metadata` via `npx --yes tsx`), and `tests/seo-protection.test.ts` (6 tests); updated stale `64 → 17` readymade base assertion in `tests/seo-unique-priority.test.ts`.
  - **Verified:** `npx tsc --noEmit` exit `0`; `npm run seo:guard` **`9/9` passed (`0` failed; `1` WARN on `8ec0b88e`/`bb4fb2af`/`c479fa90`)**; **`15/15` targeted Vitest suites (`83/83` tests)** passed; `npm run build` (**`339/339`** static pages) exit `0`.

---

## 4. Next Implementation Steps

1. **P0 before prod deploy:** Verify Railway web service `DATABASE_URL` / container cache explains the `5108`/`2753`/`845`/`617` live-vs-`.env` discrepancy, confirm `https://www.ekorabazaar.in/` root `301` redirect resolves without timeout, then push/deploy and run `npx prisma migrate deploy` (applies `20261227010000_add_missing_fk_indexes`).
2. Confirm manual pricing on `617` drum + `8ec0b88e`, `bb4fb2af`, `c479fa90` (`5` vs `10` pack inversions), review the `5` missing-`categoryId` SKUs (`1735`, `1454`, `1051`, `1057`, `225`), `15` duplicate title groups, `2` Sept 7–8 `PENDING` delivered orders, and deactivate `EKO-TEST-1787201312739`.
3. Re-submit `https://ekorabazaar.in/sitemap_index.xml` in GSC/Bing after deploy and selectively inspect priority URLs listed in `docs/seo/indexing-priorities.md` (do NOT use Google's Indexing API for ecommerce products).
4. Confirm physical warehouse stock count for Potli Pouch `0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a` (currently locked at `stock: 500`) and Readymade Base physical lots (`Ekora_Formulations_v6.xlsx` currently holds `Free ml = 0` pending QC/packaging confirmation).
5. Work through remaining long-tail manual studio review queues logged in `backups/checkpoint_2026-12-27/step9_catalogue_audit_batch1_log.json` and monitor `recommendationsFunnel30d` in Admin Operations.

---

### P. Final SKU Audit Implementation, Mega-Menu IA & B2B Marketplace Upgrade (`Ekora_SKU_Audit_FINAL.xlsx`)

- **Full Workbook Reconciliation (`C:\Users\prabh\Downloads\Ekora_SKU_Audit_FINAL.xlsx`)**:
  - Analyzed all 11 worksheets (`5,649` feed products, `6,604` variants, `10,732` pack-size rows, `19,052` image evidence rows, `206` domain/subdomain pairs, `613` repo-only SKUs, `119` source conflicts).
  - Pre-migration PostgreSQL backup saved to `backups/checkpoint_2026-12-28/pre_final_audit_products.json` (`6,234` baseline records + `46` categories).
  - Executed transactional/chunked reconciliation via `scripts/apply-final-sku-audit.ts`, `scripts/fix-diffuser-and-suitable-tags.ts`, `scripts/fix-5-mould-keyword-skus.ts`, `scripts/verify-and-fix-three.ts`, and `scripts/sync-readymade-variant-images.ts` against Railway PostgreSQL (`6,278` active published SKUs including `+44` House of Ekora readymade bases/attars, `0` published null `categoryId` links).
  - Key PostgreSQL + `src/lib/data/products.json` mutations (`docs/audit/ekora-sku-audit-reconciliation-tracker.json`, summary in `docs/audit/ekora-sku-audit-summary.md`):
    - Category reclassifications: **`507`** primary moves + targeted cleanup emptied legacy catch-alls (`Candle & Soap Making`: `128 → 0`, `Dried Botanicals & Additives`: `84 → 0`), populated **`Decor & Accessories` (`0 → 152`)** and **`DIY & Starter Kits` (`0 → 20`)**, separated botanicals (`Dry Flowers and Clays`: `60 → 164`), cosmetic vials (`Cosmetic Jars & Bottles`: `31 → 38`), colours/decals (`Micas & Pigments`: `32 → 54`), and preserves legacy `/wholesale/candle-soap-making` (`161` SKUs) + `/wholesale/dried-botanicals-additives` via `includeCategories`.
    - Category FK repairs: **`579`** `categoryId` assignments (all 5 null-FK rows resolved).
    - Titles cleaned: **`3,125`** + **`4`** targeted fixes (typos, variant suffix cleanup on multi-variant parents, `Mold → Mould`, `2677` unverified Food-Grade removal, all `22` `(verify ...)` reviewer notes sanitized cleanly).
    - Descriptions & packaging units: **`427`** boilerplate/stale descriptions replaced (`0` `"sourced directly for creators"` left), **`4,571`** `wholesaleTiers.unit` / pack units enriched (generic `"Unit"` / `"Request pack size"` chip strings suppressed in `src/lib/variants.ts`), **`8`** under-weighted `weightKg` SKUs corrected (`6937..6942`, `4041`, `98a4b362...`), **`3`** broken Shopify `404` URLs replaced + `14` readymade variant image links synced to `public/images/products/readymade-bases/`.
- **Navigation & Mega-Menu IA (`src/lib/nav-categories.ts`, `src/components/BuyerNavbar.tsx`)**:
  - Restructured top desktop bar to **`8`** clean primary items + `The Academy` fitting inside `1280px` (`All Materials`, `Candles & Wax`, `Soap & Cosmetics`, `Fragrance`, `Moulds & Resin`, `Jars & Packaging`, `Samples`, `Bulk Supply`) surfacing discovery by material/ingredient, industry, application (`13` cues + `15` formulation applications), product-making requirements, and bulk supply.
  - Added mobile 2×2 B2B quick discovery grid + accordion drawer at `390px`. Zero broken `/studio/sample-packs`, `/tools`, or `/tools/candle-batch-calculator` nav links remain.
- **Discovery, Filters, Cards, PDP & SEO (`src/lib/variants.ts`, `src/components/ProductCard.tsx`, `src/app/shop/ShopClient.tsx`, `src/components/PricingWidget.tsx`, `src/components/ProductKeySpecs.tsx`, `src/app/products/[id]/page.tsx`, `src/lib/search.ts`, `src/server/api/handlers/misc.ts`, `src/lib/recommendations/impulse-engine.ts`, `src/lib/fragrance-collections.ts`)**:
  - Added `formatPricePerStandardUnit` (`₹/Kg`, `₹/100 g`, `₹/100 ml`, `₹/L`, `₹/pc`) surfaced in `ProductCard`, `ShopClient`, `PricingWidget`, and `ProductKeySpecs` alongside MOQ and stock state when verified.
  - Exposed Material Domain (`21` audited public domains), dynamic Subdomains, and `13` Application Cues in `ShopClient` filter drawer & active filter chips.
  - Expanded `SYNONYM_GROUPS` (botanicals, Hindi/English actives, resin/gypsum, urlis, packaging) & updated `TRENDING_B2B_SEARCHES` / `CATEGORY_SUGGESTIONS`.
  - Expanded `CATEGORY_COMPANIONS` across cosmetic formulation actives, butters, hydrosols, wicks, pigments, decor, and moulds, and added `Frequently Paired Supplies & Ingredients` complementary strip on `/products/[id]`.
  - Added 4 commercial B2B collections (`cosmetic-formulation-actives`, `colour-surface-design`, `candle-making-supplies`, `perfumery-raw-materials`), total **`68`** wholesale slugs, regenerated `src/lib/data/product-seo-metadata.json` (`6,278` unique titles/descriptions, `0` duplicates), updated `src/lib/data/seo-url-baseline.json` (`6,269` eligible products + `68` slugs).
- **Verified**:
  - `npx tsc --noEmit`: exit `0`.
  - `npm run seo:guard`: **`9/9` passed** (`0` failed; `1` expected `WARN` on manual review multi-packs `8ec0b88e`, `bb4fb2af`, `c479fa90`).
  - `npx vitest run`: **`76/76` suites (`578/578` tests)** passed (including new `tests/final-sku-audit-integration.test.ts`).
  - `npm run build`: exit `0` (**`352/352`** static pages).
  - Live Browser QA (`http://localhost:3100` desktop `1280×800` & mobile `390×844`): verified homepage mega-menus, `15 Formulation Applications` expand toggle, search autocomplete & `"aretha"` synonym lookup, `/shop` audit domain/subdomain filtering & unit-price badges, populated `/wholesale/*` pages (`decor-accessories`, `cosmetic-formulation-actives`, `candle-soap-making`, `dried-botanicals-additives`), `/products/854` specs + complementary workflow pairings + add-to-cart drawer, and mobile drawer + `/samples` flow. Note: the final broken link (`/tools/candle-batch-calculator` -> `/tools/batch-cost-and-test-log` and CategoryIntro `/samples` link) was fixed right after the second browser pass and verified clean via `tsc`, `seo:guard`, `vitest`, and `next build`.

---

### Q. Ekorabazaar V3 Three-Layer Navbar, 45-Submenu Architecture & Multi-Facet Discovery (`feat/v3-navbar-reconciliation`)

- **Data-Driven V3 Navigation (`src/lib/v3-navigation.ts`)**:
  - Encoded the complete V3 header specification into a single source of truth shared across desktop navigation and mobile drill-down:
    - **Layer 1 Utility Navigation (`V3_UTILITY_LINKS` + `V3_ACADEMY_SECTIONS`)**: `New Arrivals`, `Sample Packs`, `Starter Kits`, `Academy` (interactive 3-column studio dropdown linking `/guides`, `/tools/*`, `/formulations`, `/blog`, `/faq`), `Bulk Orders`, plus `All Catalogue` (`/shop`).
    - **Layer 3 Primary Navigation (`V3_NAV_DEPARTMENTS`)**: Exact **8 departments in exact order** (`Candle Making`, `Soap Making`, `Personal Care`, `Ingredients`, `Fragrance & Perfumery`, `Moulds & Casting`, `Packaging`, `Tools & Machinery`) and **45 interactive second-level submenus** (`6 + 4 + 7 + 8 + 7 + 4 + 4 + 5`), governing **`352`** leaf definitions (`332` `live`, `8` `resource`, `2` `enquiry_only`, `10` `awaiting_stock` kept hidden publicly and documented in `docs/audit/v3-navigation-reconciliation.md`).
- **Desktop Dynamic Mega-Menu & Mobile 3-Level Drill-Down (`src/components/BuyerNavbar.tsx`)**:
  - Built desktop two-panel dynamic mega-menu with warm copper active highlight (`#C2651A` / `#A8520F`), left-panel second-level tab switching with hover intent (`35ms`) and keyboard `ArrowUp`/`ArrowDown` navigation, dynamic replacement of the right-hand panel (2–4 grouped link columns), Escape / outside-click / `150ms` close tolerance, preserved `#main-content` skip link, and crawlable Academy paths.
  - Replaced the inline mobile menu with an independent `< md` 3-level drill-down drawer (`All Departments` -> `Second-Level Categories` -> `Grouped Destinations`) with sticky Back controls, scroll-reset, >=44px touch targets, and `0` horizontal overflow at `390×844`.
- **Fine Fragrance House/Family/Style Intelligence & Safety Guards (`src/lib/fine-fragrances.ts`, `src/lib/product-filters.ts`, `src/lib/search.ts`, `src/server/api/handlers/misc.ts`, `src/app/shop/page.tsx`, `src/app/shop/ShopClient.tsx`, `src/components/ProductKeySpecs.tsx`)**:
  - Implemented `normalizeReferenceHouseAlias` (`CK` -> `Calvin Klein`, `Bulgari` -> `Bvlgari`, `YSL` -> `Yves Saint Laurent`, plus 20+ documented houses), `extractFragranceFamilies` (including `\baqva\b` for Bvlgari Aqva concentrates), `isNicheStyleFineFragrance`, and `matchesCompatibilityFilter` (`cp-tested`, `hp-tested`, `vanillin-free`, `food-contact` restricted to culinary/food-safe products, `mini-bottle` `<30ml`, and `full-bottle` `30ml+` explicitly excluding car hanging diffusers).
  - Updated `ShopClient` (House selector, Fragrance Families chips, Compatibility & Format filter section), autocomplete suggestions (`misc.ts`), and `ProductKeySpecs` (`Reference Profile` & `Olfactive Families` displayed cleanly as non-affiliated inspiration references).
  - Added full verification suite `tests/v3-navigation-reconciliation.test.ts`.
- **Verified**:
  - `npx --yes tsc --noEmit`: exit `0`.
  - `npm run seo:guard`: **`9/9` passed** (`0` failed; `0` lost baseline URLs, `0` thin growth collections).
  - `npx vitest run`: **`77/77` suites (`585/585` tests)** passed.
  - `npm run build`: exit `0` (**`352/352`** static pages).
  - Live Browser QA (`http://localhost:3100/` at `1280×800` & `390×844`): verified 8 single-row desktop departments, interactive dynamic panel swaps across `Melt & Pour` / `Cold Process` / `Hot Process`, independent Personal Care / Ingredients (`Preservatives`) / Tools & Machinery panels, `Academy` zero-overlap dropdown, `Fine Fragrances` -> `Bvlgari` + `Masculine` + `Aquatic` multi-filter returning 2 unique Aqva concentrates + PDP specs, autocomplete recall (`bulgari`, `soap cutter`, `ck`), `0` console errors, `0` horizontal overflow at `390px`, and 3-level mobile drill-down with sticky Back navigation and clean destination routing.
