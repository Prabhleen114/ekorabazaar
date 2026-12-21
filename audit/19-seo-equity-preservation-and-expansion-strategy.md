# 19 — SEO Equity Preservation & Expansion Strategy

## 1. Golden Rules (Zero Unauthorized Equity Destruction)
1. **NO indiscriminate deindexing, noindex tags, robots blocks, deletions, or homepage canonicals** on existing indexed product/category URLs.
2. **NO URL changes** during database cleanup, scraper separation, variant normalization, or `products.json` removal.
3. **Security override:** Private/admin/account/API resources and sensitive customer data remain strictly protected (`noindex` + auth + `robots.txt`).
4. **Explicit approval gate:** Any redirect/consolidation of an indexed SKU requires GSC click/impression proof + impact assessment + owner approval.

## 2. Pre-Change SEO Equity Snapshot Protocol
Before executing ANY Phase 1–3 code or DB change, capture and archive:
- Full list of live `<loc>` URLs from all 7 sub-sitemaps (`6,400` URLs captured in Report 15).
- Current HTTP status, `<title>`, `meta description`, `canonical`, `robots`, JSON-LD `Product`/`ProductGroup` snapshot for top 100 commercial SKUs + all 44 `/wholesale/*` pages.
- Current `src/lib/product-redirects.ts` (1,436 lines) + `next.config.ts` redirects (`11` permanent rules).
- Current GSC Performance (90–180d) & Coverage CSVs (once exported).
- Backlink targets (external referring URLs — preserve exact landing URLs!).

## 3. Permanent Public URL Identity Architecture
**Problem today:** `Product.id` mixes numeric IDs (`1–8600`) and UUIDs created during bulk scraper imports (`6,879` UUIDs vs `6,268` numeric), coupling public SEO URLs (`/products/<id>`) directly to internal ingestion runs!
**Solution (Non-Breaking & Backward-Compatible):**
1. Add immutable `publicSlug` (or keep existing `Product.id` permanently) + dedicated `ProductRedirect(oldId PK, canonicalId, reason, createdAt)` DB table replacing the 1,436-line hardcoded TypeScript array.
2. Introduce `ProductVariant(id, productId, label, sku, pricePaise, weightKg, dims, stock, supplierProductId)` so supplier syncs update **variants**, NEVER deleting/replacing the parent `Product.id` URL!
3. Add `SupplierProduct.productId` strictly as an FK to the stable parent/variant — scraper re-runs, deduplication, or switching suppliers (`JINDEAL` ↔ `MATIN_IMPEX`) **never alter the public URL**.
4. For the 3 confirmed non-craft trash SKUs (`2744` *"Only Shipping Charge"*, `3032` *"3 Ply Surgical Mask"*, `6505` *"Pop Socket"*), check GSC clicks/backlinks first before removal/410/redirect (with owner approval).

## 4. Controlled Organic Growth Experimentation System
Do **NOT** rewrite 6,000+ pages simultaneously! Run **cohort-based controlled tests**:

| Cohort | Sample Size | Treatment | Control | Primary Metrics (28–56 day window) | Rollback Trigger |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **A. High-performing indexed flagship SKUs** | 20% holdout / 80% protect | Fix **only** broken `₹1.09`/`₹12,000` prices, 404 COA links, `ProductGroup` stock schema | Unchanged copy | CTR, impressions, organic orders | >10% impression drop vs control (seasonality-adjusted) |
| **B. Indexed, low-traffic SKUs (pos 4–20)** | 50 treatment / 50 control | Attribute-enriched copy + clean title (no `...` cut) + related guide links | Current template | Avg position, clicks, CTR | Position drop >3 places for 14 days |
| **C. Crawled – not indexed (boilerplate moulds)** | 100 treatment / 100 control | Replace `aiCategorizer` boilerplate with verified shape/size/cavity/use specs + clean local WebP | Current boilerplate | Indexing transition rate | Zero gain after 56 days (re-evaluate content depth) |
| **D. Discovered – not indexed (deep categories)** | 2 large categories | Add `/wholesale/[category]?page=N` crawlable pagination + ISR PDP caching | Remaining categories | Crawl rate & discovery rate | 5xx/TTFB regression |
| **E. Newly published SKUs** | All post-fix ingests | Enforce attribute-first ingestion + strict guardrail gate (block `HALTED_GUARDRAIL`) | Pre-fix cohorts | % indexed within 30 days | Reject batch if boilerplate >5% |

**Rollback Capability:** Store previous `{title, description, metaTitle, metaDescription}` snapshot in `AuditLog` / version table before applying any cohort treatment so one SQL command reverts instantaneously.
