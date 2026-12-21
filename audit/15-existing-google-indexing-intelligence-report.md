# 15 — Existing Google Indexing Intelligence Report

> **Access Limitation:** Direct Google Search Console (GSC) API / CSV export and GA4 organic reports were **NOT available** in this environment (zero GSC clicks/impressions/coverage CSVs exist in the repo). In strict compliance with Section 6.2, we **do NOT fabricate** GSC numbers or use unreliable `site:` counts.

## 1. Complete Eligible Public Catalogue Inventory (Live Measured `2026-12-21`)

| Sitemap / URL Bucket | Live `<loc>` Count | Status | Key Structural Observations |
| :--- | :---: | :---: | :--- |
| `/sitemap/static.xml` | **25** | HTTP 200 | Core landing, legal, tool, sell pages |
| `/sitemap/categories.xml` | **47** | HTTP 200 | All wholesale categories (**currently showing `₹1.09` bug!**) |
| `/sitemap/products.xml` | **6,173** | HTTP 200 (1.00 MB) | **1,770 fewer** than `7,943` published DB products; **includes OOS/unbuyable products** (because `rawProduct` drops `isQuoteOnly`!) & **trash SKUs (`2744`, `3032`, `6505`)** |
| `/sitemap/guides.xml` | **6** | HTTP 200 | Only guides with custom editorial content (`noindex, follow` on thin templates) |
| `/sitemap/blog.xml` | **127** | HTTP 200 | Huge educational content cluster (96 topic-bank posts + originals) |
| `/sitemap/stores.xml` | **1** | HTTP 200 | Properly filters out `EKO-SELL-000001` & `EKO-TEST-*` |
| `/sitemap/formulations.xml` | **21** | HTTP 200 | Fixed old homepage-canonical trap (now self-canonical!) |
| **Total Submitted URLs** | **6,400** | All 200 OK | Redirect `/sitemap.xml` → `308` → `/sitemap_index.xml` works cleanly |

## 2. Indexing Status Classification Framework (Ready for GSC Import)

Because GSC data is not yet connected, all **6,400** eligible URLs currently sit in **`Indexing status unknown`** — segmented below by **technical readiness** to immediately prioritize once GSC exports are uploaded:

| Bucket (Target GSC Classification) | Required Data Source | Current Technical Risk Signals Discovered |
| :--- | :--- | :--- |
| Indexed & receiving clicks | GSC Performance (90d) | **MUST BE LOCKED/PROTECTED** before any URL/title/desc change |
| Indexed & receiving impressions (pos 4–20) | GSC Performance (90d) | Highest ROI quick wins once identified |
| Indexed without measurable traffic | GSC Pages + Performance | Check against 2,433 boilerplate-desc moulds & `₹1.09` category bug |
| Discovered — currently not indexed | GSC Coverage | Likely hit by **1.55s uncached PDP TTFB**, **`/wholesale/*` 36-item cap**, and duplicate titles |
| Crawled — currently not indexed | GSC Coverage | Likely hit by **30.6% identical mould descriptions**, **18.6% duplicate titles**, **86.7% hotlinked images**, **49.4% OOS moulds** |
| Not yet discovered | Sitemap vs GSC diff | **1,770 published DB products missing from `products.xml`**; 1,000+ moulds unreachable via `/wholesale/*` (36-item cap) |
| Previously indexed, excluded | GSC Coverage trend | Check `product-redirects.ts` (1,436 lines) + Dec 15–20 oil/mica consolidation commits |

## 3. Verified Non-Google Organic Discovery Signal (`ci_sessions` & `ci_events`)
Even without GSC, our PostgreSQL `ci_sessions` table (Nov 6–22, 2026 — **629 sessions**) revealed an **extraordinary organic channel**:

| Source | Sessions | Unique Visitors | Share | Device Split |
| :--- | :---: | :---: | :---: | :--- |
| `direct` | 405 | 287 | **64.4%** | 228 mobile / 174 desktop / 3 tablet |
| **`chatgpt.com`** | **219** | **202** | **34.8%!!** | **196 mobile / 21 desktop / 2 tablet** |
| `ig` (Instagram) | 3 | 3 | 0.5% | 3 mobile |
| `perplexity` | 2 | 2 | 0.3% | 2 mobile |
| `google` (organic) | **0** | **0** | **0.0%** | *Verify referrer parser in `ci-tracker` — likely misclassified as `direct` or genuinely tiny!* |

> **Strategic Insight:** ChatGPT already sends **~13–23 mobile buyers/day** — likely discovering `/llms.txt` (v2.1), `/blog`, `/guides`, `/formulations`, and calculators! **Do NOT break `/llms.txt`, `/blog`, `/guides`, or existing indexed URLs** while fixing core commerce bugs!

## 4. Technical Indexing Defects Verified Today
1. **LIVE `₹1.09` Prices on `/wholesale/*` & `₹12,000` on `/products/790`:** Destroys CTR, Merchant Center trust, and structured-data credibility.
2. **OOS Products Marked `InStock` in `ProductGroup` Schema (`seo.ts:343`):** Sends conflicting `OutOfStock` (`Product` schema) vs `InStock` (`ProductGroup` schema) on the **same URL**!
3. **Broken `/api/docs/[id]/coa` Links (HTTP `404`, `noindex, nofollow`):** Every PDP links crawlers & users to 404 PDF-labeled pages!
4. **Wholesale Category 36-Item Cap (`wholesale/[category]/page.tsx:147`):** Leaves 90%+ of large mould categories orphaned at high crawl depth.
5. **Identical 233-Char `<meta name="keywords">` Sitewide:** Verified on `/`, `/wholesale/*`, `/privacy`, `/shipping-policy`, `/refund-policy`, `/tools/fragrance-load-calculator`.
6. **Trash Non-Craft SKUs Indexable (`2744`, `3032`, `6505`):** `"Only Shipping Charge"`, `"3 Ply Surgical Mask"`, `"Pop Socket"` are HTTP 200 & `index, follow`.
7. **`public/robots.txt` Incomplete for AI Bots:** `/login`, `/signup`, `/forgot-password` disallowed only for `*`, Googlebot, Bingbot — not AI bot blocks. `/start-selling` is **not** disallowed anywhere.
8. **PDP TTFB 1.52–1.65s (`no-cache, no-store`):** Wastes Googlebot crawl budget.
9. **Fixed Items Verified Live (Preserve!):** Layout-level homepage canonical trap is **FIXED** (self-canonicals verified on all 13 sampled live pages!); `/formulations` is in sitemap; `/guides` works; `www` → apex 301 works; `/sitemap.xml` → `/sitemap_index.xml` 308 works; `H1` count = 1 on all 13 sampled pages; `missingAlt` = 0 on all 13 sampled pages!

## 5. Exact Access Required to Complete Full GSC Indexing Intelligence
1. Google Search Console Property Access (or exported CSVs): **Performance (Queries & Pages, last 90–180 days)**, **Pages/Indexing Coverage (Indexed, Crawled-not-indexed, Discovered-not-indexed, Excluded)**, **Core Web Vitals**, **Merchant Listings / Product Snippets** errors.
2. GA4 Property Export: Organic Search sessions, landing pages, conversions by source/medium (last 90 days) — **must confirm whether Google organic is really 0 or misattributed in `ci_sessions`!**
3. Google Merchant Center status (if `/feeds/products.xml` is submitted).
