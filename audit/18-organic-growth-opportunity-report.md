# 18 — Organic Growth Opportunity Report & Traffic Scenarios

## 1. Current Verified Daily Baseline (`2026-12-21`)
- **Tracked `ci_sessions` (Nov 6–22, 2026):** ~`37` sessions/day average (`629` total over 17 days), rising to **`81–97` sessions/day** by Nov 28–Dec 2 (`ci_events_daterange`).
- **Channel mix (`ci_sessions`):** Direct `64.4%`, **`chatgpt.com` `34.8%` (~13–23 mobile sessions/day!)**, Instagram `0.5%`, Perplexity `0.3%`, **Google organic: `0` attributed** *(needs GSC + GA4 confirmation immediately — likely under-attributed or very early stage!)*.
- **Captured orders (inspected DB up to Dec 6):** `19` orders / ₹20,252.59 (~₹1,066 AOV).

---

## 2. Prioritized Organic Growth Opportunities (No Mass Deindexing!)

| Rank | Opportunity | Commercial Relevance | Traffic Potential | Effort | Confidence | Action |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| **1** | **Fix LIVE `₹1.09` `/wholesale/*` & `₹12,000` `/products/790` bugs + Merchant Center free listings** | **Extreme** | High (Shopping + Free Listings + CTR) | **Low (1–2h)** | **High** | Fix `wholesale/[category]/page.tsx:187` & `variants.ts:274` + accurate weight-based `<g:shipping>` in `feeds/products.xml`. Submit verified feed to Google Merchant Center free listings. |
| **2** | **Remove artificial `flagMouldsOutOfStock` on `MATIN_IMPEX`** | **Extreme** | High (2,467 moulds back `InStock`!) | **Low (verify real supplier stock first!)** | **High** | Audit real supplier stock on `MATIN_IMPEX`, disable blind OOS override in `crawlerVault.ts:116` so buyable moulds convert organic traffic instead of showing `OutOfStock`. |
| **3** | **Paginate `/wholesale/[category]` (remove 36-item hard cap)** | **High** | High (unlocks 1,000+ orphaned mould SKUs) | **Medium (1–2d)** | **High** | Add SSR `?page=N` crawlable pagination (`rel="prev"/"next"`) just like `/shop`, reducing crawl depth for 5,000+ SKUs! |
| **4** | **Attribute-first enrichment of top 500 commercial SKUs (scent notes, IFRA, dimensions, weight, pack qty, compatibility)** | **Extreme** | High (long-tail commercial + India queries) | **Medium (1–2w)** | **High** | Fix `crawler.ts:602` + normalize attributes → unlock queries like *"100ml amber glass dropper bottle wholesale India"*, *"464 soy wax melt temperature India"*, *"cold process safe lavender fragrance oil"*. |
| **5** | **Fix `/products/[id]` TTFB (1.55s → <150ms via ISR) + Mobile 390px overflow** | **High** | Medium–High (crawl budget + mobile UX) | **Low–Medium (1–2d)** | **High** | Enable ISR + fix header/banner overflow + gate Clarity/GA4 behind consent. |
| **6** | **Double down on existing AI-search (`chatgpt.com` = 34.8%!) traction** | **High** | Medium–High (compounding!) | **Low (1–2d)** | **High** | Keep `/llms.txt` v2.1 updated with accurate INR prices & categories; fix truncated titles & fabricated specs (`ProductKeySpecs.tsx`, `formulations`); make `/api/docs` honestly say *"Request COA via WhatsApp"* instead of fake 404 PDF links. |
| **7** | **Internal linking: Connect 127 blog posts, 21 formulations & 3 calculators ↔ exact wholesale SKUs** | **High** | Medium–High (authority flow + conversion) | **Medium (3–5d)** | **High** | Link `"Soy Wax"` / `"DPG"` / `"Goat Milk Soap Base"` directly to canonical category & flagship PDPs. |
| **8** | **Activate Verified Product Reviews (`Review` = 0 rows today!)** | **High** | Medium (rich star snippets + CTR) | **Low (ops + email)** | **High** | Your verified review system (`reviews-server.ts`) is already built! Send automated review-token links 5 days post-delivery → earn genuine `AggregateRating` stars in Google SERPs. |
| **9** | **Fix Google Images opportunity (86.7% hotlinked images)** | **Medium** | Medium (visual craft/mould queries!) | **High (2–3w)** | **Medium** | Mirror top-category images to owned CDN with descriptive filenames (`3d-rose-pillar-candle-silicone-mould.webp`) and clean white/studio backgrounds (remove Redmi watermark!). |
| **10** | **Seasonal India B2B landing cohorts** (Diwali urli/diya moulds, Rakhi resin, Wedding hampers, Winter lip balm/body butter bases) | **High** | High (seasonal peaks) | **Medium** | **Medium** | Build curated collections linking existing canonical SKUs (no thin duplicate pages). |
| **11** | **Problem/compatibility long-tail content upgrades** (existing 127 blog posts + 6 guides) | **Medium** | Medium | **Medium** | **Medium** | Once GSC shows positions 4–20, rewrite titles/intros/tables to match actual query intent & trim `/blog` directory to 24/page. |

---

## 3. Realistic Organic Growth Scenarios (No Guarantees / No Invented Timelines)

*Assumptions explicitly modeled: typical India B2B/craft CTR ~2.0%–3.5% across mixed non-branded long-tail + commercial head terms; baseline must be confirmed via GSC first.*

| Daily Organic Users | Est. Daily Impressions Needed | Assumed Avg CTR | Required Catalogue & Content State | Technical & Infra Dependencies | Cost / Risk Profile |
| :---: | :---: | :---: | :--- | :--- | :--- |
| **100 / day** (~3k/mo) | ~3,000–5,000 / day | 2.0%–3.3% | Fix P0 price/mobile/404-COA bugs; index clean top 500 flagship SKUs + 127 blog posts + 21 formulations; Merchant Center free listings live | ISR PDPs, `/wholesale/*` pagination, accurate `products.xml` feed, working GSC/GA4 | Low cost (existing Railway plan); highest confidence once bugs fixed |
| **500 / day** (~15k/mo) | ~16,000–25,000 / day | 2.0%–3.1% | 2,000+ SKUs with unique attribute-backed copy & verified stock (remove Matin Impex false OOS); 50+ genuine customer reviews; strong blog↔SKU internal links | Owned media CDN (R2/S3) removing hotlink failures; clean category taxonomy; automated review requests | Moderate eng effort + small CDN/email cost (~$10–$30/mo); risk: supplier stock volatility |
| **1,000 / day** (~30k/mo) | ~33,000–50,000 / day | 2.0%–3.0% | 4,000+ differentiated SKUs + complete attribute filters (size, material, IFRA %, wax type); digital PR/backlinks from Indian craft educators & YouTube makers; strong brand searches | Eliminate `products.json` runtime trace; Redis/PG shared rate-limit/cache; DB read performance tuning | Moderate ops + content/PR budget; risk: Google core/helpful-content updates against thin SKUs |
| **5,000 / day** (~150k/mo) | ~165,000–250,000 / day | 2.0%–3.0% | Market-leading India sourcing hub: real COA/TDS/IFRA PDFs uploaded by suppliers, video pour/burn demos, seasonal campaign hubs, community reviews & UGC, expanding into adjacent categories | Multi-replica Railway/Node + Postgres tuning, CDN caching, dedicated media pipeline, full monitoring & SLA | Meaningful content/supply-ops investment; risk: competitor pricing & fulfilment SLA |
| **10,000 / day** (~300k/mo) | ~330,000–500,000 / day | 2.0%–3.0% | Category authority across candles, soap, perfumery, resin, cosmetics, baking & packaging pan-India + export; recurring B2B brand/direct share + AI search citations | Full search engine (Typesense/Meilisearch), automated warehouse inventory/Shiprocket, dedicated SRE & merchandising team | Major B2B marketplace scale; requires real supply exclusivity & logistics reliability |

**Measurement Methodology:** Track weekly non-branded clicks, impressions, indexed count by cohort, AI referral sessions (`chatgpt.com`, `perplexity.ai`), **organic-to-cart rate**, **organic checkout conversion**, and **contribution margin after shipping** (not vanity SEO scores!).
