# 21 — Regression Testing & Verification Plan

## 1. Existing Test Gaps Identified
The repo has 46 Vitest files (`vitest run`), yet **ALL 12 highest-severity bugs discovered today bypassed existing tests** because tests mock away cross-boundary flows (e.g., `wholesale/[category]` → `ProductCard`, DB paise `wholesaleTiers` → `variants.ts`, concurrency, webhooks, mobile layout).

## 2. Mandatory New Unit & Integration Tests (Add Alongside Fixes)

| Test Suite | Exact Assertions Required | Prevents Regression Of |
| :--- | :--- | :--- |
| **`pricing-display-parity.test.ts`** | Render `ProductCard` with output of `getWholesaleProducts()` for `CATALOG`, `EKORA_OFFICIAL`, `SELLER`, `SCRAPER`, `ADMIN` — assert `₹109` (never `₹1.09` or `₹10,900`!) | **P0-A** (`₹1.09` oils) |
| **`variants-paise-boundary.test.ts`** | `resolveProductVariantsAndUnit()` for `EKORA_OFFICIAL` `790` (`base=35000p`, variants `[12000, 25000, 35000]p`) — assert **`[120, 250, 350]`** (NOT `[12000, 25000, 35000]`!) | **P0-B** (`₹12,000` alcohol) |
| **`recommendations-mrp.test.ts`** | `handleRecommendations()` with `CATALOG`/`EKORA_OFFICIAL` `p.mrp = 30000` (paise) and `priceINR = 240` — assert `originalPrice = 300` (never `30000`!) + retry query keeps `isActive: true` | Uncommitted `checkout.ts:405,453` |
| **`shipping-glass-and-packs.test.ts`** | `isGlassItem()` true for all 14 metal/plastic/aluminum-cap glass jars/bottles (`5160`, `5161`, `2638`, `12`, `2752`, `6673`, `6871`); `resolvePackPieceCount()` = `6` for `bef01a38` (`Pack of 6 - 90ml`), `12` for `6515` (`Set of 12 - 100ml`); order `35704093` (10+ kg) >= `₹540` | Shipping losses (Report 04) |
| **`points-concurrency.test.ts`** | 5 parallel `handleCreateOrder` / `finalizeRazorpayPaymentTx` calls against `500` pt balance → max `1` succeeds or total debited ≤ `500`; earned points written with `status='pending'` & `expiresAt = +6 months` | **P0** double-spend & expiry |
| **`coupons-edge-cases.test.ts`** | `PATCH` changing `FIXED_AMOUNT 10000` → `PERCENTAGE` without `discountValue` returns `400`; `handleQuote` rejects expired/maxed coupons; concurrent captures never exceed `maxUsageLimit`; `CouponUsage.discountApplied` equals coupon-only discount | Coupon corruption & races |
| **`cart-auth-and-variants.test.ts`** | Signed-in `handleAddRecommendation` does **NOT** call `addGuestCartItem`; `handleSyncCart` with `1× Var A + 1× Var B` of same `productId` preserves **both** variants separately | Double-add qty=2 & variant loss |
| **`refund-webhook-matrix.test.ts`** | Partial `refund.processed` sets partial/note (NOT full `REFUNDED`); `refund.created` does NOT prematurely flip `CAPTURED`; invalid HMAC returns 401; `PaymentVerificationError` does NOT commit `processed: true`; concurrent admin cancels restore stock **exactly once**; shipping `CANCELLED`/`REFUNDED` returns `400` | Refund & webhook bugs |
| **`gstin-persistence.test.ts`** | `POST /api/checkout/create-order` with `gstin` + `businessName` persists both fields to `Order` and renders them on summary/invoice | Lost B2B GSTIN |
| **`shiprocket-payload.test.ts`** | 100× 5cm jars do NOT produce `500cm` height; guest order uses `addressSnapshot.email`; `sub_total` reflects discounts; non-India order rejected; em-dash product title preserved; `SHIPPED` webhook cannot revert `CANCELLED` | Shiprocket bugs |
| **`seller-rbac-security.test.ts`** | Seller `POST /api/seller/products` creates `PENDING_APPROVAL` (not `PUBLISHED`); editing `REJECTED` stays `PENDING_APPROVAL`; approved seller calling `POST /api/seller-application` does NOT reset to `DRAFT`; `POST /api/checkout/abandon` with `sessionKey: "user_<victim>"` returns `403`/ignores; `StepBank`/`OnboardingContext` never writes `password`/`accountNumber`/`ifscCode`/`pan`/`aadhaar` to `localStorage` | Security vulnerabilities |
| **`consent-gating.test.ts`** | Setting cookie consent to `"essential"` prevents GA4 `<script>`, Clarity `<script>`, and `ci-tracker` beacons from firing; `server-ci` sends `consent_granted: false` | DPDP consent violation |
| **`seo-schema-consistency.test.ts`** | OOS product emits `OutOfStock` in **BOTH** `Product` and `ProductGroup` schema; `seo.ts:92` strips supplier brand names; `/api/docs/[id]/coa` returns valid PDF OR PDP button is hidden/WhatsApp; `/wholesale/fragrance-oils?page=2` renders HTTP 200 with unique products & `rel="prev"/"next"` | SEO & schema bugs |
| **`crawler-guardrail-gate.test.ts`** | `applyEngine` throws when `run.status === 'HALTED_GUARDRAIL'`; `classifier.ts` never outputs redirected legacy category names; `aiCategorizer` failure flags `NEEDS_REVIEW` instead of writing silicone-mould boilerplate | Scraper corruption |

## 3. Live Post-Deploy Verification Checklist (Playwright / Headless Chrome)
1. **Viewport sweep at `390×844` (mobile) and `1440×900` (desktop):** assert `document.documentElement.scrollWidth <= window.innerWidth` on `/`, `/shop`, `/wholesale/fragrance-oils`, `/products/790`, `/products/904`, `/cart`, `/checkout`, `/privacy`.
2. **Price sanity gate:** Crawl top 50 `/wholesale/*` cards & top 20 trending PDPs — assert **0** oils `< ₹50`, **0** 100ml perfume bases `> ₹2,000`, **0** `₹0` or `₹1` craft items.
3. **Consent verification:** Click `"Essential Only"` in fresh incognito context → verify **0** network requests to `google-analytics.com`, `googletagmanager.com`, `clarity.ms`, or CI ingest endpoint.
4. **Webhook synthetic test:** Trigger Razorpay test-mode webhook → confirm `WebhookEvent` row count increments from `0` to `1` (`processed: true`).
5. **Performance gate:** Verify `/products/790` TTFB `< 300ms` (warm ISR HIT), `/blog` HTML `< 120 KB`, `/feeds/products.xml` `< 1s`.
6. **GSC post-deploy watch:** Monitor *"Submitted URLs"*, *"Merchant listings"*, *"Core Web Vitals"*, *"Mobile usability"*, and *"404 Not Found"* daily for 14 days.
