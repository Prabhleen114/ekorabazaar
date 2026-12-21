# 16 — Indexed vs. Non-Indexed Product Comparison

> **Data Limitation Statement:** Without Google Search Console (GSC) URL Inspection / Performance exports, we **cannot** truthfully label individual SKUs as *"Google-indexed"* vs *"not indexed"*. Instead, this report establishes (A) the **verified structural divide** between **high-quality, differentiated SKUs** and **thin/boilerplate/suppressed SKUs** across the live catalogue (hypothesized indexing drivers, clearly labeled as **correlation hypotheses** pending GSC verification), and (B) the **exact cohort comparison protocol** to run immediately once GSC CSVs are provided.

---

## 1. Verified Structural Tiers in Current Catalogue (`7,943` Published DB / `7,796` `products.json`)

| Characteristic | Tier A: Differentiated Flagship SKUs (`EKORA_OFFICIAL` / `CATALOG`, ~1,141) | Tier B: Bulk-Imported / Scraped Moulds & Supplies (`SELLER` / `SCRAPER`, ~6,795) | Tier C: Trash / Broken SKUs (Confirmed Live Examples) |
| :--- | :--- | :--- | :--- |
| **Examples** | `790` Perfume Base, `8410` Oudh Soofi, `904` Sandalwood Hydrosol, `516` Green Tea FO, `2450` Soy Wax | `1729` Buddha Mold, `7444..7459` Thank You Sticker (×32), `4585` Couple Mold | `2744` Only Shipping Charge, `3032` Surgical Mask, `6505` Pop Socket, `877bd063` ₹1 Body Butter |
| **Hosted Media** | Mostly local studio WebP/JPG (`1,031` total, 13.0%) | **86.7% hotlinked** (`4,256` Shopify, `2,586` Jindeal, `87` Matin Impex) | External supplier URLs (some shipping-label graphics) |
| **Description Quality** | Unique product copy (except hydrosols w/ boilerplate `"Premium quality X sourced directly..."`) | **`2,433` published DB rows (30.6%)** share **ONE identical silicone-mould sentence**! | Short/empty/nonsense |
| **Title Uniqueness** | Mostly unique (except truncated `"by"`/`"by Organic"` hydrosol titles!) | **`1,478` duplicate-title DB rows (18.6%)** — e.g., **32× `"Thank You Sticker"`** | Non-craft or stripped titles |
| **Availability (`inStock`)** | Mostly in stock (`CATALOG`: 96.5%, `EKORA_OFFICIAL`: 95.1%) | **`SELLER`: 58.2% OOS (`2,441 / 4,195`)** due to `flagMouldsOutOfStock`! | `2744`: OOS; `3032` & `6505`: **InStock!** |
| **Weight / Shipping Data** | `526` rows have `weightKg` (mainly `Fine Fragrances` + bases) | **`0` / `6,795` (`0.0%`)** have `weightKg` | `NULL` |
| **Crawl Depth / Discovery** | Featured on Homepage, `/api/trending`, `/wholesale/*` (top 36), `/blog` links | **Buried beyond 36-item `/wholesale/*` cap** — reachable only via `/shop?page=N` or sitemap | In `/sitemap/products.xml` AND slot #1 of `/shop` (`3032`)! |
| **Live Price Accuracy** | **BROKEN on `/wholesale/*` (`₹1.09`!)** & **`790` (`₹12,000`!)** | Mostly correct ₹ display (except mixed units / below-cost variant mismatches) | `₹1`, `₹3`, `₹15` |
| **Tags / Attributes** | Richer (`fragranceNotes`: 63, `usageLevels`: 471 in JSON) | **3,334 rows** stuffed w/ `"platinum cured flexible silicone"`, `"heat resistant -40c to 230c"` | Misclassified (`Silicone & Baking Molds`) |

---

## 2. Causation vs. Correlation Analysis (Pending GSC Data)
Once GSC exports arrive, test these **specific hypotheses** comparing **Indexed & Click-Receiving** vs **Crawled – Not Indexed** vs **Discovered – Not Indexed**:
1. **Unique description length & cosine similarity** (do `aiCategorizer` boilerplate moulds suffer disproportionate *"Crawled – currently not indexed"*?).
2. **Stock status (`inStock` vs `OutOfStock` due to `flagMouldsOutOfStock`)** (are artificially OOS Matin Impex moulds demoted or dropped?).
3. **Internal link in-degree & crawl depth** (are products inside `/wholesale/*` top 36 indexed at a dramatically higher rate than products only reachable at `/shop?page=40+`?).
4. **External hotlinked image availability & load speed** (do `cdn.shopify.com` / `jindeal.com` timeouts correlate with non-indexing?).
5. **Product age & URL age** (Aug–Sep 2026 numeric IDs vs Dec 6 UUIDs added in bulk wave of 1,829!).
6. **Duplicate title clusters** (e.g., 32 `"Thank You Sticker"` URLs cannibalizing one another — does Google pick 1 and ignore 31?).
7. **Server TTFB** (dynamic 1.55s PDPs vs cached pages).
8. **AI referral landing pages (`chatgpt.com` = 219 sessions)** — compare which pages ChatGPT already cites vs which pages Google indexes!

## 3. Ready-to-Run GSC Cohort Comparison SQL Query
Run this after importing GSC export (`gsc_pages(url, clicks, impressions, position, status)`) into a read-only analytics table:
```sql
SELECT
  g.status,
  count(*) AS urls,
  round(avg(length(coalesce(p.description,'')))) AS avg_desc_len,
  round(avg(CASE WHEN p.stock > 0 THEN 1.0 ELSE 0.0 END)*100, 1) AS pct_in_stock,
  round(avg(CASE WHEN p."imageUrl" LIKE '/images/%' THEN 1.0 ELSE 0.0 END)*100, 1) AS pct_local_img,
  round(avg(CASE WHEN p.id ~ '^[0-9]+$' THEN 1.0 ELSE 0.0 END)*100, 1) AS pct_numeric_id,
  round(avg(EXTRACT(epoch FROM (now() - p."createdAt"))/86400)) AS avg_age_days,
  round(avg(CASE WHEN p."weightKg" > 0 THEN 1.0 ELSE 0.0 END)*100, 1) AS pct_has_weight
FROM gsc_pages g
JOIN "Product" p ON g.url = 'https://ekorabazaar.in/products/' || p.id
GROUP BY g.status
ORDER BY urls DESC;
```
