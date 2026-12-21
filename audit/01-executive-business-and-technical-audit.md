# 01 â€” Executive Business & Technical Forensic Audit: Ekora Bazaar

> **Audit Mode:** Strict Read-Only Forensic Investigation (zero repository edits, zero database mutations, zero production changes)
> **Live Production Domain:** `https://ekorabazaar.in` (Railway edge `sin1`, Cloudflare redirect from `www.`)
> **Primary Repository:** `C:\Users\prabh\Documents\code projects\ekorabazaar` (HEAD `4dafc49`, 412 commits, plus uncommitted working-tree edits)
> **Connected Database Inspected (Read-Only):** Railway PostgreSQL 18.7 (`junction.proxy.rlwy.net:42738/railway`, 133 MB, 47 tables)
> **Date:** 2026-12-21 (IST)

---

## 1. Executive Verdict

Ekora Bazaar is a real, revenue-generating B2B creator-commerce marketplace (19 captured Razorpay orders totaling **â‚¹20,252.59** in the inspected DB, ~37â€“97 daily sessions including substantial **ChatGPT referral traffic**, 7,943 published DB products, 7,796 `products.json` SKUs, 127 blog posts, 21 formulations, 6 guides, 44 categories).

However, **four active P0 systemic emergencies** are simultaneously destroying customer trust, distorting prices by **100Ã— in BOTH directions**, leaking shipping margin on heavy orders, and silently diverging databases:

| ID | Classification | Finding | Verified Evidence |
| :--- | :--- | :--- | :--- |
| **P0-A** | **Critical financial issue / Confirmed functional defect** | **Live 1/100th underpricing on ALL `/wholesale/[category]` pages for `CATALOG` & `EKORA_OFFICIAL` products** | `src/app/wholesale/[category]/page.tsx:187` normalizes `price` to INR while keeping `source: p.source` without `_isINR: true`; `ProductCard.tsx:46` calls `calculateItemPrice()` and divides by 100 a **second time**. Live verified: **all 36 Fragrance Oils display `From â‚¹1.09`**, Essential Oils `From â‚¹1.32â€“â‚¹4.44`, Candle Waxes `From â‚¹0.70â€“â‚¹7.50`, Soap Bases mixed `â‚¹2.40` beside `â‚¹240`. |
| **P0-B** | **Critical financial issue / Confirmed functional defect** | **Live 100Ã— overpricing on `#1` trending product `/products/790` (Perfume Base Liquid)** | `src/lib/variants.ts:273-274` uses heuristic `firstVarRaw >= dbBaseInr * 50`. For `790` (`dbBaseInr = 350`, `100 ml` variant = `12000` paise), `12000 >= 17500` is `false`. Live screenshot + JSON-LD show **`100 ml â†’ â‚¹12,000`**, **`500 ml â†’ â‚¹25,000`**, **`1 Litre â†’ â‚¹35,000`** (bottle label reads `400 Rs/kg`; Dec 6 order `39b99d2b` paid â‚¹120/â‚¹350). |
| **P0-C** | **Systemic architectural problem / Data integrity** | **Split-brain PostgreSQL databases + active residual Supabase uploads** | Local `.env` DB (`junction.proxy.rlwy.net:42738/railway`) has **0 Orders, 0 Events, 0 Users, 0 Leads after `2026-12-06T06:55Z`**, **0 Supabase images**, `790.wholesaleTiers = null`, `3074` as `SCRAPER/10900`, and `877bd063` as `PUBLISHED`. Yet **live `ekorabazaar.in`** returns `HTTP 404` for `877bd063`, `â‚¹109` for `3074`, paise `wholesaleTiers` for `790`, and **3 Supabase Storage screenshots uploaded Dec 8 & Dec 16, 2026** (`admin-products.ts:1854`, `seller.ts:433`). |
| **P0-D** | **Critical security / Compliance** | **Broken consent enforcement, plaintext seller PII/passwords/bank details in `localStorage`, and unauthenticated Firebase KYC uploads** | `ProductionAnalytics.tsx` loads GA4 + Microsoft Clarity unconditionally regardless of cookie banner; `ci-tracker.ts:147` checks `!== "false"` (always `true`); `server-ci.ts` hardcodes `consent_granted: true`; `OnboardingContext.tsx` saves bank account/IFSC/UPI/PAN/Aadhaar/password to `localStorage`; `StepIdentity`/`StepGST` upload unauthenticated to Firebase Storage. |
| **P0-E** | **Critical financial / Operations** | **93.4% of published products lack shipping weights; 100% of orders since Oct 1 charged flat â‚¹90** | `7,417 / 7,943` published DB products (`100%` of `products.json`) lack `weightKg`; `7,942 / 7,943` lack L/B/H dimensions. Dec 2 shipped order `35704093` (~10+ kg: 5Ã—1 kg wax + 4Ã—1 kg soap bases + tools + oils) paid **â‚¹90** instead of ~â‚¹540â€“â‚¹590. `0 / 35` orders have `shiprocketOrderId`. |
| **P0-F** | **Customer experience / SEO / Brand** | **Site-wide mobile horizontal overflow (390px) + `/shop` #1 item is a â‚¹3 surgical mask** | Verified via headless Chrome screenshots: announcement bar, `ACCOUNT` icon, cart, menu, hero copy, and cookie `"Accept All"` button are all clipped off-screen at 390px width. `/shop` Featured sort puts `"3 Ply Disposable Surgical Face Mask"` (`â‚¹3`, tagged `Silicone & Baking Molds`) in slot #1. |

---

## 2. Reconstructed Business Model & End-to-End Health

Ekora Bazaar operates as a **hybrid supplier-aggregator + private-label B2B sourcing marketplace**:

1. **Supply Channels:**
   - **Jindeal (`jindeal.com`, WooCommerce HTML)** â€” scraped via `ekorabazaar/stock-verification/server/crawlerVault.ts` (5,809 `SupplierProduct` rows in DB).
   - **Matin Impex (`matinimpex.com`, Shopify JSON)** â€” scraped via `crawlerVault.ts` (6,365 `SupplierProduct` rows in DB; **`flagMouldsOutOfStock` defaults to `true`**, forcibly marking moulds OOS!).
   - **Ekora Official / Catalog (`EKORA_OFFICIAL`, `CATALOG`)** â€” 1,141 published DB SKUs (404 Fine Fragrances, Fragrance Oils, Essential Oils, Wax, Soap Bases, Perfume Bases, Hydrosols, Attars).
   - **Third-Party Sellers (`SELLER`)** â€” 3 approved seller accounts (`EKO-OFFICIAL-01`, `EKO-SELL-000001`, and test account `EKO-TEST-1787201312739`!). Most DB `source='SELLER'` rows (4,195 published) are actually **bulk-imported supplier SKUs**, not independent seller uploads.
   - **Admin Manual (`ADMIN`)** â€” 7 published rows.
2. **Revenue & Order Reality (Inspected DB Snapshot up to `2026-12-06`):**
   - Total orders: **35** (`19` CAPTURED payments totaling **â‚¹20,252.59**; `13` FAILED totaling â‚¹6,989.46; `3` PENDING totaling â‚¹1,657.00).
   - Real AOV on captured orders: **â‚¹1,065.93** (largest shipped order `35704093`: **â‚¹5,148.75** with â‚¹266.25 tier discount).
   - Webhook reliability: **`WebhookEvent` table has 0 rows**; **0 / 19** captured payments have `webhookEventId`; only **2 / 19** have `razorpaySignature` stored.
   - Leads table: **60 leads** (`38` abandoned checkout, `9` incomplete checkout, `13` cancelled orders; `11` converted, `49` still `NEW`).
   - Reviews: **0 rows** in `Review`; **1** `ReviewToken`.
   - Coupons: **3 active** (`EKORA10` misleadingly gives **5%**, `EKORA11` gives 7%, `EKORAFAMILY` gives 10%); **0 `CouponUsage` rows**.
3. **Traffic & Discovery Reality (`ci_sessions` Nov 6â€“22; `ci_events` Nov 6â€“Dec 4):**
   - Tracked daily sessions grew from ~11/day (Nov 6) to **81â€“97/day** (Nov 28â€“Dec 2).
   - Source split in `ci_sessions` (629 sessions): **Direct 64.4% (405)**, **`chatgpt.com` 34.8% (219!)**, Instagram 0.5% (3), Perplexity 0.3% (2), **Google organic: 0 attributed sessions** (needs GSC & referrer-parser verification).
   - **Data pipeline halted:** `ci_sessions` stopped updating on **Nov 22, 2026**; `ci_events` stopped on **Dec 4, 2026** (around CI decoupling).

---

## 3. Cross-Cutting Root Causes (Why Symptoms Keep Repeating)

1. **No Single Source of Truth for Price Units:** `Product.price`, `Product.customerPrice`, `Product.mrp`, and `wholesaleTiers` mix **paise** (`CATALOG`, `EKORA_OFFICIAL`) and **rupees** (`SELLER`, `SCRAPER`, `ADMIN`, `products.json`), while `Order` mixes paise (`subtotal`, `discount`, `tax`, `shipping`, `total`) with decimal rupees (`eligibleSubtotal`, `tierDiscount`, `pointsDiscount`, `pricingSnapshot`). Every new helper invents another heuristic (`* 50`, `* 2.5`, `* 1.5`, `>= 100`, `>= 1000`) â€” inevitably producing 100Ã— bugs.
2. **No Variant Entity in PostgreSQL:** `Product` lacks child variant rows, pack size, SKU, and per-variant stock/weight. Multi-size supplier items collapse onto one row during matching, causing false price-shift alerts (28â€“80%!), 1,027+ apparent below-cost `SELLER` SKUs, `CartItem` variant overwriting, and fragile `' â€” '` string splitting in Shiprocket payloads.
3. **Dual Catalog Architecture (`PostgreSQL` + `src/lib/data/products.json`):** A 13.32 MB JSON file (7,796 SKUs, 0 weights, 37.9% OOS) is traced into serverless bundles alongside PostgreSQL (7,943 published SKUs + 5,204 drafts), with divergent dedupe, category-count, and pricing logic.
4. **Guardrail Bypass & Uncontrolled Batch Ingestion:** All 4 applied `CrawlRun` records in Dec 2026 **failed circuit-breaker guardrails** (`62.08%` mass stock flips, `79.91%` mass price shifts) and were **applied anyway**.
5. **Unverified Historical Claims vs. Reality:** Previous audit docs declared pricing incidents, Supabase removal, and bulk-tier removal "resolved", yet live production still serves â‚¹1.09 oils, â‚¹12,000 perfume alcohol, Dec 16 Supabase URLs, and 0%/5%/10% fabricated tiers in export scripts.

---

## 4. Index to All 22 Forensic Reports

| # | Report | Focus |
| :--- | :--- | :--- |
| 01 | This document | Executive Business & Technical Audit |
| 02 | [02-system-architecture-and-dependency-map.md](./02-system-architecture-and-dependency-map.md) | Full topology, split-brain DB, dependency graphs |
| 03 | [03-feature-by-feature-functional-audit.md](./03-feature-by-feature-functional-audit.md) | Customer, seller, admin, cron & webhook paths |
| 04 | [04-shipping-and-delivery-forensic-audit.md](./04-shipping-and-delivery-forensic-audit.md) | Slabs, weights, glass detection, Shiprocket bugs |
| 05 | [05-financial-calculation-and-profitability-audit.md](./05-financial-calculation-and-profitability-audit.md) | 100Ã— bugs, orders reconciliation, coupons, points, GST |
| 06 | [06-database-and-scraper-data-flow-audit.md](./06-database-and-scraper-data-flow-audit.md) | All 4 repos, Vault pipeline, guardrails, data loss |
| 07 | [07-code-consistency-and-architectural-discrepancies.md](./07-code-consistency-and-architectural-discrepancies.md) | Duplicate logic, stale docs, dead code, diffs |
| 08 | [08-security-vulnerability-assessment.md](./08-security-vulnerability-assessment.md) | RBAC, uploads, OAuth, cookies, CSP, Host header |
| 09 | [09-historical-data-exposure-and-incident-assessment.md](./09-historical-data-exposure-and-incident-assessment.md) | Git history, backups, Shiprocket config, past incidents |
| 10 | [10-verified-personal-data-inventory.md](./10-verified-personal-data-inventory.md) | Field-by-field PII/SPDI map across storage & processors |
| 11 | [11-privacy-policy-and-compliance-gap-analysis.md](./11-privacy-policy-and-compliance-gap-analysis.md) | DPDP Act 2023 gaps + complete rewritten policy draft |
| 12 | [12-ui-ux-and-design-audit-with-screenshots.md](./12-ui-ux-and-design-audit-with-screenshots.md) | 7 live desktop/mobile screenshots + concrete defects |
| 13 | [13-technology-stack-and-scalability-assessment.md](./13-technology-stack-and-scalability-assessment.md) | Next 16, Railway, in-memory limits, 178 MB repo images |
| 14 | [14-performance-and-core-web-vitals-report.md](./14-performance-and-core-web-vitals-report.md) | Measured TTFBs, HTML sizes, feed latency, Sharp caps |
| 15 | [15-existing-google-indexing-intelligence-report.md](./15-existing-google-indexing-intelligence-report.md) | URL inventory, sitemaps, GSC gap, AI referral signal |
| 16 | [16-indexed-vs-non-indexed-product-comparison.md](./16-indexed-vs-non-indexed-product-comparison.md) | Cohort framework, proxy structural comparison |
| 17 | [17-product-metadata-duplication-analysis.md](./17-product-metadata-duplication-analysis.md) | Exact duplication rates, tags, templates, fixes |
| 18 | [18-organic-growth-opportunity-report.md](./18-organic-growth-opportunity-report.md) | Ranked growth plays + 100â†’10,000 daily organic scenarios |
| 19 | [19-seo-equity-preservation-and-expansion-strategy.md](./19-seo-equity-preservation-and-expansion-strategy.md) | URL immutability, cohort experimentation, rollback |
| 20 | [20-prioritized-implementation-roadmap.md](./20-prioritized-implementation-roadmap.md) | Classified fixes, effort, risk, dependencies, rollback |
| 21 | [21-regression-testing-and-verification-plan.md](./21-regression-testing-and-verification-plan.md) | Exact missing unit/integration/E2E tests & gates |
| 22 | [22-investigation-coverage-and-unresolved-questions.md](./22-investigation-coverage-and-unresolved-questions.md) | Coverage matrix, self-review, exact access needed |
