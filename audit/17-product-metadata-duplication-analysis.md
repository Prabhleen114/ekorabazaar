# 17 — Product Metadata Duplication Analysis

*Measured empirically against **live Railway DB (`7,943` published active `Product` rows)**, **`src/lib/data/products.json` (`7,796` SKUs)**, and **live rendered HTML (`13` sampled URLs)** on `2026-12-21`.*

## 1. Exact Duplication & Quality Scorecard

| Metric | Live DB (`7,943` Published Active) | `products.json` (`7,796` SKUs) | Root Cause File & Line |
| :--- | :---: | :---: | :--- |
| **Duplicate / Non-Unique Descriptions** | **`2,519 / 7,943` (`31.7%`)** *(5,424 distinct MD5s)* | `1,825` across just **22 duplicate strings** (`23.4%`) | `aiCategorizer.ts:68` + `product-description.ts:57` |
| **Single Identical Silicone-Mould Boilerplate** | **`2,433 / 7,943` (`30.6%`)** exact prefix match! | **`1,769 / 7,796` (`22.7%`)** exact match! | `aiCategorizer.ts:68`: `"Premium food-grade silicone mold designed for baking, DIY crafting, resin art, and creative confectionery projects. Easy release and heat-resistant."` |
| **Generic Ekora Fallback Description** | Seen live on `/products/2`, `/products/904`, `/api/trending`! | **`661 / 7,796` (`8.5%`)** | `product-description.ts:57`: `"Premium quality <title> sourced directly for creators. Perfect for your next creative project with batch-tested reliability."` |
| **Empty / Missing Descriptions** | `72` empty (`0.9%`); `~520` short `< 80` chars | `0` empty (masked by fallback!) | `EKORA_OFFICIAL` (71 empty) + `SELLER` (1 empty) |
| **Duplicate Titles** | **`1,478` extra rows (`18.6%`)** *(6,465 distinct titles)* | **`1,791` extra rows (`23.0%`)** | `product-title.ts:10-59,230-261` strips SKU codes without keeping shape/design qualifiers |
| **Worst Duplicate Title Cluster** | **`"thank you sticker"` × 32 rows** (`7444–7459` + 16 UUIDs) | **`"thank you sticker"` × 32 rows** | Same supplier SKU stripping |
| **Truncated / Broken Scraper Titles** | `"Sandalwood Natural Extracts Water Soluble 10 By"`, `"Ylang Ylang Hydrosol Water by Organic"`, `"Chamomile ... 5.1 Ratio By"`, `"10ml Roll on Bottle ... Body By"` | Present in catalog | Brand-stripping regex leaves dangling `"by"` / `"by Organic"` |
| **Repeated Identical `<meta name="keywords">`** | **8 / 13 live sampled pages** emit **exact same 233-char keywords string**! | Up to 30 templated tags injected per PDP (`helpers.ts:812-1155`) | `layout.tsx` default keywords + `seo.ts:125` |
| **Mass-Fabricated Boilerplate Product Tags** | `"platinum cured flexible silicone"`: **`3,334` (42.0%)**, `"tear resistant silicone cavity"`: **`3,292`**, `"easy release non stick mold"`: **`3,286`**, `"heat resistant -40c to 230c"`: **`3,263`**, `"reusable precision casting mold"`: **`3,225`** | **`1,372` (`17.6%`)** have only 1 tag (= category name); **`7,271` (`93.3%`)** hardcoded identical `disciplines` | `helpers.ts:812-1155` + `export-catalog-json.ts:162` |
| **Missing Real Technical Attributes** | `weightKg`: **93.4% missing**; L/B/H dims: **99.99% missing** | `fragranceNotes`: **99.2% missing** (63); `usageLevels`: **94.0% missing** (471); `dims in desc`: **98.0% missing** (153); `IFRA`: **99.4% missing** (46); `melting point`: **99.97% missing** (2) | `crawler.ts:602` skips Woo detail fetch; `crawlerVault.ts` drops attributes |
| **Generic Fallback Meta Descriptions** | Confirmed live on `/products/2`, `/products/904`, `/wholesale/candle-waxes-additives`, `/wholesale/candle-pillar-moulds` | — | `seo.ts:110` (`"Source wholesale X for small businesses..."`) |
| **Title Truncation (`57 + "..."`)** | Verified live on `/products/2`, `/products/790` (`"... - Pr... \| Ekora Bazaar"`) | — | `seo.ts:56-89` hard `slice(0,57)+'...'` + `+16` char template suffix = 76 chars |
| **Unstripped Supplier Brands in Meta Desc** | `seo.ts:92` reads raw `product.description` instead of `resolveCleanProductDescription()` | — | `src/lib/seo.ts:92` |

## 2. Consumer Misrepresentation Risk in Auto-Tags
Stamping **`"platinum cured flexible silicone"`**, **`"food grade chocolate cavity mold"`**, and **`"heat resistant -40c to 230c"`** onto **3,200+ products** regardless of actual verified supplier specs — AND rendering **`"Shelf Life: 24 Months"`** on silicone moulds/jars (`ProductKeySpecs.tsx:31-243`) and **`"Target pH: 5.0–5.5"`** on anhydrous formulations (`formulations/[slug]/page.tsx:141-149`) — risks **misleading buyers, product returns, and Consumer Protection Act liability**.

## 3. Product-Aware Metadata Design (Attribute-First, Zero Fabrication)
1. **Fix Scraper Extraction FIRST** (`crawler.ts:602` — always fetch detail HTML once per new/changed item; extract `weight`, `dimensions`, `cavityCount`, `capacityMl`, `material`, `neckSize`, `color`, `packSize`, `descriptionHtml` sanitized).
2. **Stop Using `<meta name="keywords">`** as an SEO strategy (ignored by Google since 2009; clutters HTML and leaks templates).
3. **Structured Title Formula (no blind mid-word truncation):**
   - Moulds: `[Shape/Subject] [Cavity/Size] Silicone Mould ([Use if verified]) | Ekora Bazaar`
   - Fragrance Oils: `[Scent Name] Fragrance Oil ([Grade: Candle/Skin Safe], [Smallest–Largest Pack]) | Ekora Bazaar`
   - Packaging/Bottles: `[Capacity] [Material] [Color] [Bottle/Jar] [Neck/Cap] ([Pack Qty]) | Ekora Bazaar`
   - Disambiguate duplicates with **real attributes** (design/dimensions/pack/color), **NOT** `(#7448)`.
4. **Fix `seo.ts:92`** to always call `resolveCleanProductDescription()`.
5. **Remove Fabricated Fallbacks:** Never output `platinum cured`, `-40°C to 230°C`, `24 Months` shelf life, `4.5/5 Strong`, or `pH 5.0–5.5` unless backed by a verified supplier attribute field!
