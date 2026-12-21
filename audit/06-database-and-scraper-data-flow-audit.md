# 06 — Database & Scraper Data-Flow Audit

## 1. Live Database Profile (Railway PG 18.7 — 133 MB, 47 Tables)

Top tables by size and exact row count:
- `StagingChange`: **24,388 rows** (36 MB) — **`11,488+` stuck `PENDING`!**
- `SupplierProduct`: **12,174 rows** (39 MB) — `JINDEAL`: `5,809`; `MATIN_IMPEX`: `6,365`
- `Product`: **13,147 rows** (26 MB) — `7,943` `PUBLISHED` (`isActive=true`), **`5,204` `DRAFT`** (`isActive=true`!)
- `SyncAuditLog`: **9,329 rows** (11 MB)
- `Event`: **7,978 rows** (5.6 MB) — halted `2026-12-06` in `.env` DB
- `ci_events`: **5,971 rows** (3.0 MB) — halted `2026-12-04`
- `checkout_events`: **2,859 rows** (912 kB)
- `ci_sessions`: **629 rows** (344 kB) — halted `2026-11-22`
- `Category`: **44 rows** (`6` published products have `categoryId = NULL`!)
- `CrawlRun`: **16 rows** (4 `APPLIED` despite failed guardrails, 5 `FAILED`, 4 `CRAWLED`, 1 `HALTED_GUARDRAIL`, 1 `ROLLED_BACK`, 1 `ABORTED`)
- `User`: 71 (`3` ADMIN, `65` CUSTOMER, `3` SELLER), `Order`: 35, `Payment`: 35, `OrderItem`: 100, `Lead`: 60, `OrderShipment`: 12, `AuditLog`: 5, `WebhookEvent`: **0**, `Review`: **0**, `CouponUsage`: **0**, `rec_rules`: **0**

---

## 2. Complete Lifecycle Map & Attribute Loss Audit

```text
Jindeal (Woo HTML) / Matin Impex (Shopify JSON)
   ──► ekorabazaar/stock-verification/server/crawlerVault.ts
         • Writes CrawlRun + SupplierProduct (rawPayload, contentHash)
         • [BUG] MATIN_IMPEX: flagMouldsOutOfStock defaults TRUE → forces available=false!
         • [BUG] WooCommerce crawler.ts:602 skips detail fetch if !isVariable && galleryImages.length > 1
         • [LOSS] 0/12,174 SupplierProduct rows contain weight/grams in rawPayload!
         • [LOSS] 0/12,174 SupplierProduct rows contain body_html/description >50 chars in rawPayload!
   ──► diffEngine.ts
         • Matches: id → sibling → SKU → cleanTitle → baseTitle
         • [BUG] extractModelCode regex matches non-SKU tokens (ML100, LED12, UV36)
         • [BUG] stripPackSuffix collapses 15ml & 30L or 1kg & 25kg onto ONE Product row!
         • [BUG] Excludes FO & Wax (~1,114/run on Jindeal; ~896/run on Matin Impex)
         • [BUG] Multiplies liveProduct.price * 100 assuming Rupees (100× error on CATALOG/EKORA_OFFICIAL!)
         • [PRICING] cost * 1.40 rounded to ₹1 (vs variant-price-add: cost * 1.30 rounded to ₹10!)
   ──► aiCategorizer.ts
         • Calls Gemini gemini-3.8-flash (5s timeout)
         • [MASS CORRUPTION] Timeout fallback → category='Silicone & Baking Molds' +
           IDENTICAL boilerplate desc ("Premium food-grade silicone mold designed for baking...")
         • Live DB proof: 2,433 published rows share that EXACT prefix (30.6%!)
   ──► classifier.ts
         • [DRIFT] Still emits 3 OLD category names redirected in next.config.ts:147-149
         • Keyword precedence misclassifies non-moulds (mask #3032, shipping fee #2744, pop socket #6505, distilled water #2808, charcoal powder #3082)
   ──► applyEngine.ts
         • [CRITICAL] Allows applying HALTED_GUARDRAIL runs!
         • [DATA LOSS] Forces fake 0.25kg / 15×10×5cm metrics; hardcodes stock=50 on restock
         • [BUG] Writes raw rp.body_html or "Premium quality X..." boilerplate
         • [RESIDUAL] Still generates 0%/5%/10% bulk tiers & 30 semi-templated meta tags
   ──► scripts/export-catalog-json.ts
         • Writes src/lib/data/products.json (13.32 MB, 7,796 SKUs, 0 weights, 37.9% OOS)
         • [BUG] Rounds decimal prices to integer ₹; fabricates 0/5/10% tiers
         • [BUG] Hardcodes disciplines=['candle-studio','resin-lab','soap-atelier'] on 93.3% (7,271/7,796)!
         • [STALE] Never updates catalog.lock.json (stuck at 2,229 on 2026-09-13!)
```

---

## 3. Smoking Gun #1 — Guardrails Were Overridden on ALL 4 Applied Crawl Runs

| CrawlRun ID | Date | Supplier / Mode | Guardrail Failures | Result |
| :--- | :--- | :--- | :--- | :--- |
| `27247324` | 2026-12-07 | `JINDEAL` / `STOCK_ONLY` | **Mass Price Shift: 28.22% (1,307/4,632)** vs `<= 2.0%` | **`APPLIED`** (`218` stock applied; `1,307` price changes left `PENDING`) |
| `8859d623` | 2026-12-07 | `MATIN_IMPEX` / `STOCK_ONLY` | **Mass Stock Flip: 62.08% (3,242/5,222)** vs `<= 5.0%` + Price Shift `2.53%` | **`APPLIED`** (**3,248 stock flips pushed live!**) |
| `db478cdb` | 2026-12-04 | `JINDEAL` / `FULL` | **Mass Price Shift: 79.91% (1,305/1,633)** + Stock Flip `6.92%` | **`APPLIED`** (**1,829 new products inserted!**) |
| `caa84b8b` | 2026-12-04 | `MATIN_IMPEX` / `FULL` | **Mass Stock Flip: 14.94% (780/5,222)** + Price Shift `2.32%` | **`APPLIED`** (`2,431` media updates) |
| 4 failed runs | Nov 21–Dec 1 | `MATIN_IMPEX` | **Wrong `targetUrl: https://jindeal.com/shop/`!!** | `FAILED` (`Unexpected token '<'`) |

---

## 4. Smoking Gun #2 — Artificial 49.4% Out-of-Stock Rate on Moulds
- `ekorabazaar/stock-verification/server/crawlerVault.ts:116,313-323,490-500`:
  `const flagMouldsOos = options.flagMouldsOutOfStock ?? supplierKey === 'MATIN_IMPEX';`
- Directly explains why **`3,269 / 5,222` linked `MATIN_IMPEX` rows** are `OUT_OF_STOCK`, **`2,441 / 4,195` (58.2%) published `SELLER` rows** are `stock=0`, and **`2,467 / 4,992` (49.4%) of ALL moulds in `products.json`** are unbuyable!

---

## 5. Smoking Gun #3 — Pending Staging Backlog (`StagingChange`)
| Supplier | Change Type | Status | Rows |
| :--- | :--- | :--- | :---: |
| `MATIN_IMPEX` | `MEDIA_UPDATED` | `PENDING` | 4,369 |
| `JINDEAL` | `PRICE_CHANGED` | `PENDING` | 3,919 |
| `JINDEAL` | `MEDIA_UPDATED` | `PENDING` | 1,424 |
| `MATIN_IMPEX` | `STOCK_CHANGED` | `PENDING` | 780 |
| `JINDEAL` | `STOCK_CHANGED` | `PENDING` | 331 |
| `MATIN_IMPEX` | `NEW` | `PENDING` | 290 |
| `MATIN_IMPEX` | `PRICE_CHANGED` | `PENDING` | 253 |
| `JINDEAL` | `NEW` | `PENDING` | 106 |

---

## 6. Schema & Structural Findings
1. **Orphaned `OrderItem` Product References:** `2` order items reference `1` deleted `Product` ID.
2. **Duplicate ID Generations:** `6,879` UUID IDs (mostly Aug–Dec 6 imports) coexist with `6,268` numeric IDs (Sep 12–Dec 19), creating duplicate rows of the exact same product (`"thank you sticker"` × **32** with both UUIDs and numeric IDs `7444–7459`).
3. **Orphaned Categories:** `6` published `EKORA_OFFICIAL` products (`2075`, `1454`, `1051`, `1057`, `1735`, `225`) have `categoryId = NULL`.
4. **External Hotlinked Media (86.7%):** `4,256` `cdn.shopify.com`, `2,586` `jindeal.com`, `87` `matinimpex.com` vs only `1,031` local `/images/...`. Notice `products.json` also has **0** `weightKg`, **3** `/og-image.jpg`, **1** empty image.
5. **Migration History Anomalies:** 7 migrations from Sep–Nov 2026 have `finished_at = 2026-12-04` and `applied_steps_count = 0` (baselined during Dec 4 migration cleanup — verify all indexes/constraints exist in live prod DB!).
6. **Stale Backup Files Inside Repo Tree:** `src/lib/data/products.json.bak` (11.1 MB), `products.json.pre-fo-update.bak` (11.1 MB), `products_before_remediation.json` (3.78 MB).
7. **Legacy `stock-verification` Standalone Repo:** Dead/broken; uses `../../src/lib/data/products.json` and `Number(productId)` SQL cast.
8. **`variant-price-add` Python Pipeline:** Unwired; substring title matching + compounds `+30%` markup on top of existing retail price when simple price is missing; forces `inStock = True`.
