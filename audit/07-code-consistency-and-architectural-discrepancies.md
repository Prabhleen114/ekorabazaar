# 07 — Code Consistency & Architectural Discrepancies

## 1. Conflicting Implementations Across the Codebase

| Domain | Implementation A | Implementation B | Implementation C | Impact |
| :--- | :--- | :--- | :--- | :--- |
| **Product Price Units** | `CATALOG`/`EKORA_OFFICIAL` = **paise** (`pricing.ts:75-76,85-87`) | `SELLER`/`SCRAPER`/`ADMIN`/`products.json` = **rupees** (`pricing.ts:79`) | `diffEngine.ts:399,416` assumes **ALL** DB prices are rupees (`* 100`) | Live `₹1.09` oils, live `₹12,000` perfume base, 100× diff errors |
| **Order Table Units** | `Order.{subtotal,discount,tax,shipping,total}` = **paise** | `Order.{eligibleSubtotal,tierDiscount,pointsDiscount}` & `pricingSnapshot` = **rupees** | `CouponUsage.discountApplied` stores combined `tier+coupon+points` | Accounting bugs & UI mislabeling |
| **Variant Price Scale** | `variants.ts:274` uses `firstVarRaw >= dbBaseInr * 50` | `pricing.ts:174` uses `rawTierPrice > basePriceINR * 1.5` | `pricing.ts:215-230` (dead) uses `>= 100` | Live 100× overpricing on `/products/790` |
| **Supplier Markup** | `ekorabazaar/stock-verification/server/diffEngine.ts:82`: **`cost * 1.40` (₹1 round)** | `variant-price-add/src/pricing_engine.py:15-23`: **`cost * 1.30` (₹10 round)** | `variant-price-add/src/sync_catalog.py:96`: re-applies `+30%` on retail! | Inconsistent retail prices & margin |
| **Bulk Quantity Tiers** | `src/lib/pricing.ts:121,191,236`: *"removed platform-wide"* | `export-catalog-json.ts:82-88`, `diffEngine.ts:113-117`, `applyEngine.ts:14-20`, `pricing_engine.py:25-39`: **still fabricate 0/5/10% tiers!** | — | Re-introduces dead tiers on every export/ingest |
| **Catalog Dedupe & Counts** | `catalog.ts:173-180` dedupes `products.json` by `normalizeProductCore()` | `sitemap.ts:225-233` dedupes by `titleKey\|\|imgKey\|\|sellerKey` | `catalog.ts:192-194` double-counts `"Skin Safe Fragrances"` inside `"Fragrance Oils"` (`buildMergedCatalogSnapshot` doesn't) | Divergent counts between `/shop`, `/wholesale`, and `products.xml` |
| **Stock / Availability Schema** | `seo.ts:178` (`Product`): `hasExplicitStock ? stock > 0 : inStock !== false` | `seo.ts:343` (`ProductGroup`): `(stock ?? 0) > 0 \|\| inStock !== false` | `wholesale/[category]/page.tsx`: hardcodes `InStock` when `!isQuoteOnly` | OOS DB products marked **`InStock`** in `ProductGroup` |
| **Org Logo URL** | `layout.tsx:118`, `seo.ts:457`, `formulations/[slug]/page.tsx:92`: `/images/rectangle%20logo%20ekora%20bazaar.jpeg` | `guides/[slug]/page.tsx:131,150`: `/images/2.png` | `SEO_NOTES.md`: `/apple-touch-icon.png` | Inconsistent entity graph |
| **Contact Email** | Legal / `llms.txt`: `ekorabazaar@gmail.com` | `src/lib/email.ts`: `salesekora@gmail.com` | `misc.ts` (`/api/apply`): `ekoratech@gmail.com` | Fragmented support & compliance routing |
| **Shipping Policy** | `shipping-policy`, `export`, `reselling`, `llms.txt`: weight slabs (`₹90 + ₹25/500g`, `₹200/kg`, `₹2,000/kg`) | `src/app/terms/page.tsx:158-163`: *"flat ₹90, no international"* | `feeds/products.xml:224`: hardcoded `90.00 INR` | Legal & Merchant Center mismatch |
| **Session Cookie Domain** | Login/Signup (`session.ts:55`): host-only cookie | Google OAuth (`auth.ts:572-575`): `domain: '.ekorabazaar.in'` | `ci-tracker.ts:60-64`: client cookies missing `Secure` | Dual-cookie desync between apex and `www.` |
| **Category Taxonomy** | DB `Category`: 44 rows (e.g. `Dry Flowers and Clays`) | `classifier.ts:15-17,250,483-538`: emits 3 legacy redirected names | Fallback default: `'General Silicone Moulds'` even for non-moulds | Misclassified ingests & null `categoryId` |
| **Discontinued / Deleted Products** | `products/[id]/page.tsx:226` checks `getDeletedProductIds()` | `sitemap.ts` does NOT check `getDeletedProductIds()` | `OrderItem` has `2` rows referencing `1` deleted product | Deleted SKUs may linger in sitemap |
| **Scent Quest Module** | Commit `2ca1a03`: *"remove Scent Quest extracted to standalone repo"* | Uncommitted working tree adds back `src/components/ScentQuest.tsx` & `src/lib/scent-quest.ts` | Standalone `scent-quest` repo exists | Forked duplicate code |
| **Pickup Pincode** | `llms.txt`: Muzaffarpur, Bihar **`842001`** | `mcp/shiprocket-mcp/src/mcp/tools.ts:62`: hardcoded `"110092"` (Delhi) | — | Wrong shipping origin / rate estimation |
| **Coupon Code Naming** | `EKORA10` in DB = **`5%` off** (min ₹999, cap ₹100) | `EKORA11` = `7%` (min ₹4,999, cap ₹500) | `EKORAFAMILY` = `10%` (min ₹4,999, cap ₹150) | Misleading coupon name |

---

## 2. Uncommitted Working-Tree Changes Audit (`git diff --stat`)

8 modified + 5 untracked files exist in `ekorabazaar` right now (not deployed):
- `src/server/api/handlers/checkout.ts` (+206/-?):
  - **Defect 1 (Line 453):** Compares raw `p.mrp` (paise for `CATALOG`/`EKORA_OFFICIAL`) against `priceINR` (rupees) without `normalizeProductMrpToINR(p)`.
  - **Defect 2 (Lines 405-417):** Fallback retry drops `isActive: true`, leaking deactivated products into recommendations.
- `src/components/checkout/RecommendationShelf.tsx`, `MiniCartDrawer.tsx`, `QuickAddButton.tsx`, `BrandLogo.tsx`, `src/app/classes/page.tsx`, `src/app/formulations/[slug]/page.tsx`, `public/og-image.jpg`.
- Untracked: `src/components/ScentQuest.tsx`, `src/lib/scent-quest.ts`, `src/lib/formulation-products.ts`, `EKORA BAZAAR CATALOGUES/*.{xlsx,pdf}`.

---

## 3. Stale Docs & Superseded Claims
- `docs/SYSTEM_WIDE_PRICING_INCIDENT.md` (Nov 20): Claimed `SELLER` is stored in **paise** (now **rupees** in live DB & `pricing.ts:79`) and marked pricing "RESOLVED" (contradicted by live ₹1.09 oils & ₹12,000 perfume base).
- `SEO_NOTES.md`: Claims `/start-selling` is disallowed in `robots.ts` (no `robots.ts` exists; `public/robots.txt` does NOT disallow `/start-selling`), claims 5 sitemaps (now 7), claims flat ₹90 shipping.
- `docs/CATALOG_QUALITY_PROFILE.md`: Records `2,255` SKUs and `20` Shopify URLs (now `7,796` SKUs and `4,255` Shopify URLs!).
- `src/lib/data/catalog.lock.json`: Stuck at `2,229` SKUs (`2026-09-13`).
- `SUPABASE_EGRESS_FORENSIC_AUDIT.md` / `PRODUCTION_ROLLOUT.md`: Supabase Storage is **still actively used** for admin/seller uploads (Dec 8 & Dec 16 live URLs confirmed!).
- Dead packages in `package.json`: `groq-sdk`, `@vercel/analytics` (0 imports in `src/`).
- Dead files in `src/lib/data/`: `products.json.bak` (11.1 MB), `products.json.pre-fo-update.bak` (11.1 MB), `products_before_remediation.json` (3.78 MB).
- Duplicate asset files in `public/`: **4 versions** of favicons, apple-touch-icons, and android-chrome PNGs (`base`, `-v2`, `-v3`, `-v4` — identical byte sizes!).
- Duplicate `src/lib/pricing-rounding.ts` (unused by cart/checkout runtime) and `src/lib/pricing.ts:215-230` (unused/broken threshold helpers).
