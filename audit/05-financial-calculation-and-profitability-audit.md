# 05 — Financial Calculation & Profitability Forensic Audit

## 1. Two Active Live 100× Pricing Disasters (Verified in Production Screenshots & HTML)

### 1.1 LIVE 1/100th Underpricing Across `/wholesale/[category]` (P0)
- **Classification:** Critical financial issue / Confirmed functional defect
- **Files & Lines:** `src/app/wholesale/[category]/page.tsx:183-196` → `src/components/ProductCard.tsx:46` → `src/lib/pricing.ts:24-80`
- **5-Level Trace:**
  1. **Symptom:** Live category pages show **`From ₹1.09`** for all Fragrance Oils, **`₹0.70–₹7.50`** for Candle Waxes, **`₹1.32–₹4.44`** for Essential Oils, and mixed **`₹2.40` beside `₹240`** for Artisan Soap Bases (screenshot `category_fragrance_desktop.png`).
  2. **Immediate technical cause:** `getWholesaleProducts()` line `187` converts `price` to INR via `normalizeProductBasePriceToINR(p)` (e.g., `10900 → 109`), while still passing `source: p.source` (`"CATALOG"` / `"EKORA_OFFICIAL"`) and **omitting `_isINR: true` / `currency: "INR"`**. `ProductCard.tsx:46` then calls `calculateItemPrice(product, 1)` which invokes `normalizeProductBasePriceToINR()` a **second time**, dividing `109 / 100 = ₹1.09`!
  3. **Business logic:** Double conversion destroys perceived value, confuses Google/Merchant Center/buyers, and creates immediate cart-price shock (`₹1.09` on category → `₹109` on PDP).
  4. **Architectural root cause:** Dual-unit `Product.price` column (`CATALOG`/`EKORA_OFFICIAL` = paise; `SELLER`/`SCRAPER`/`ADMIN`/`products.json` = rupees) with implicit normalization rather than explicit typed `MoneyINR` / `MoneyPaise` or universal integer paise.
  5. **Downstream impact:** Affects **all 1,141 published `CATALOG` + `EKORA_OFFICIAL` SKUs** (14.4% of DB catalog; **nearly 100% of core flagship categories**!).
- **Live Verified Blast Radius (2026-12-21):**
  - `/wholesale/fragrance-oils`: **ALL displayed `From ₹1.09`**
  - `/wholesale/skin-safe-fragrances`: **ALL displayed `From ₹1.09`**
  - `/wholesale/essential-oils`: `From ₹2.16`, `₹2.28`, `₹3.36`, `₹1.80`, `₹1.56`, `₹4.44`, `₹2.04`, `₹1.32`
  - `/wholesale/candle-waxes-additives`: `From ₹0.70`, `₹1.60`, `₹2.80`, `₹2.40`, `₹0.80`, `₹3`, `₹1.70`, `₹7.50`
  - `/wholesale/artisan-soap-bases`: `From ₹2.40`, `₹2.60`, `₹2.70`, `₹4.80`, `₹2` alongside `₹240`, `₹265`, `₹270`

### 1.2 LIVE 100× Overpricing on `#1` Trending Product `/products/790` (P0)
- **Classification:** Critical financial issue / Confirmed functional defect
- **Files & Lines:** `src/lib/variants.ts:273-274, 280`
- **Code:**
  ```ts
  const firstVarRaw = Number(dbObjVariants[0]?.price || 0);
  const objVariantsInPaise = dbBaseInr > 0 && firstVarRaw >= dbBaseInr * 50;
  ```
- **5-Level Trace:**
  1. **Symptom:** `#1` trending product `Perfume Base Liquid` (`/products/790`, bottle label literally reads **`1 KG — 400 Rs/kg`**) displays **`100 ml → ₹12,000`**, **`500 ml → ₹25,000`**, **`1 Litre → ₹35,000`** (and emits those exact numbers in JSON-LD `ProductGroup`!).
  2. **Immediate technical cause:** `dbBaseInr = 350` (from `35000` paise). Live DB `wholesaleTiers.variants` stores `[12000, 25000, 35000]` paise. `12000 >= 350 * 50 (17500)` evaluates **`false`** → `objVariantsInPaise = false` → paise rendered directly as rupees!
  3. **Business logic:** Any `CATALOG`/`EKORA_OFFICIAL` product whose smallest trial variant is **< 50% of its base price** gets overpriced **100×**!
  4. **Architectural root cause:** Heuristic magnitude guessing (`* 50`) instead of storing unit metadata (`priceUnit: 'INR' | 'PAISE'`) or migrating all DB monetary fields to integer paise.
  5. **Downstream impact:** Instant cart abandonment on #1 trending SKU, poisoned Google Rich Results (`₹12,000` offers), potential massive Razorpay charge if anyone checks out. *(Note: On Dec 6, order `39b99d2b` correctly paid ₹120 and ₹350 for `790`, proving this regressed when `wholesaleTiers` was populated in the live prod DB between Dec 6 and Dec 21.)*

---

## 2. Historical Order & Payment Reconciliation (Inspected `.env` DB, 35 Orders)

| Status / PaymentStatus | Count | Subtotal (₹) | Discount (₹) | Tax (₹) | Shipping (₹) | Total (₹) | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `CANCELLED` / `PENDING` | 13 | ₹6,539.46 | ₹0 | ₹167.04 | ₹450.00 | ₹6,989.46 | Failed payments |
| `DELIVERED` / `CAPTURED` | 8 | ₹8,198.84 | ₹0 | ₹687.00 | ₹630.00 | ₹8,828.84 | 6 have `shippingStatus=NOT_CREATED` |
| `SHIPPED` / `CAPTURED` | 3 | ₹7,432.00 | ₹266.25 | ₹1,093.08 | ₹270.00 | ₹7,435.75 | Includes ₹5,148.75 order `35704093` |
| `PAID` / `CAPTURED` | 2 | ₹1,884.00 | ₹0 | ₹287.39 | ₹180.00 | ₹2,064.00 | Unshipped since Dec 6 |
| `PROCESSING` / `CAPTURED` | 1 | ₹218.00 | ₹0 | ₹33.25 | ₹90.00 | ₹308.00 | Unshipped since Dec 5 |
| `REFUNDED` / `CAPTURED` | **2** | ₹738.00 | ₹0 | ₹0 | ₹90.00 | ₹828.00 | **State mismatch!** `paymentStatus` still `CAPTURED` (`a63e2121`, `6d78dc2b`) |
| `REFUNDED` / `REFUNDED` | 1 | ₹500.00 | ₹0 | ₹76.27 | ₹90.00 | ₹590.00 | `7e73d408` |
| `PAYMENT_PENDING` / `PENDING` | 3 | ₹1,387.00 | ₹0 | ₹211.58 | ₹270.00 | ₹1,657.00 | Stuck since Dec 2–6 (never expired!) |
| `DELIVERED` / `PENDING` | **2** | ₹198.00 | ₹0 | ₹0 | ₹0 | ₹198.00 | **State mismatch!** Both have `CAPTURED:9900` payment rows (`e928a8f0`, `4b67122f`) |

**Confirmed Anomalies in Historical Orders:**
- **₹0 Item Orders:** `6d78dc2b` (`2026-11-10`, `REFUNDED`/`CAPTURED`) captured **₹90 shipping** for 50 units of **₹0** zipper pouches (`1058`); `db0e1c14` failed for same ₹0 item; `202a3c78` (`DELIVERED`/`CAPTURED`) contained `2231` at `priceSnapshot: 0`!
- **₹2.63 Order:** `de4b232a` (`2026-09-21`, `CANCELLED`/`FAILED`) recorded `subtotal: 263` (₹2.63 — legacy paise/rupee bug).
- **Nov 20 Confirmed Undercollection Loss (`7e61f3b0`):** Verified `subtotal: 38344` (₹383.44) + `shipping: 9000` (₹90) = `₹473.44` captured (per `docs/SYSTEM_WIDE_PRICING_INCIDENT.md`, ~₹2,236.56 undercollected due to 1/100th `SCRAPER` bug at the time).
- **Webhook Gap:** **`WebhookEvent` table = 0 rows**; **`0 / 19`** captured payments have `webhookEventId`; only **`2 / 19`** store `razorpaySignature`.
- **GST Calculation Verification:** All orders since Nov 7 extract **18% GST inclusively on `(subtotal - discount)`** (`round((subtotal - discount) * 18 / 118)`), e.g., `35704093`: `(532500 - 26625) * 18 / 118 = 77167` paise. **0 GST is extracted from shipping** (verify with CA whether GST should apply on freight recovered from customers under Indian GST composite supply rules!).

---

## 3. Additional Critical Financial & Margin Leaks

1. **Below-Cost / Variant-Mismatch Linking (`Product` vs `SupplierProduct`):**
   - `SELLER`: **1,027 / 5,359** linked rows appear priced below `costPaise / 100` (e.g., `ff206878` Nag Champa ₹6,999 linked to 30-litre variant costing ₹1,36,477!).
   - `SCRAPER`: **830 / 1,577** below `costPaise / 100`; **33** rows stored in paise (`3074` etc.).
   - `CATALOG`: **32 / 199** below `costPaise` (e.g., `2394` Beeswax 1kg ₹280 linked to 25kg variant costing ₹10,599).
2. **Ekora Points Double-Spend & Missing Expiry (P0):**
   - `checkout.ts:830-845` reads balance outside `$transaction` without reserving; `checkout-finalizer.ts:346-426` decrements with no `remaining >= take` check; earned points written `status: 'available', expires_at: null` (verified on DB row #1!).
   - UI completely drops `pointsRequested` between `MiniCartDrawer` and `checkout/page.tsx:816-831`.
3. **Signed-In Double-Add Recommendation Bug (P0):**
   - `MiniCartDrawer.tsx:288-308` & `cart/page.tsx:314-336` add to `localStorage` even when signed in → next `/cart` load syncs and **doubles qty=2**.
4. **Coupon Unit Corruption & Race (P0):**
   - `EKORA10` gives **5%** (not 10%!), `EKORA11` gives 7%, `EKORAFAMILY` gives 10%.
   - `admin.ts:308-326`: Switching `discountType` without passing `discountValue` turns `FIXED_AMOUNT 10000` (₹100) into **`PERCENTAGE 10000%`**.
   - `checkout-finalizer.ts:338-341`: Non-atomic `usageCount` increment; `discountApplied` stores combined `tier + coupon + points` instead of coupon-only discount.
5. **Refunds/Cancellations Never Reverse Incentives or Enforce State Transitions (P0):**
   - Partial `refund.processed` marks full `REFUNDED` (`webhooks-cron.ts:212`); never reverses coupons, points, gifts, or refund stock; concurrent admin cancel can **double-restore stock** (`admin.ts:849`).
6. **Mixed-Unit Columns Inside `Order` Table:**
   - `subtotal`, `discount`, `tax`, `shipping`, `total` are **paise** (`Int`); `eligibleSubtotal`, `tierDiscount`, `pointsDiscount`, `pricingSnapshot`, `OrderAdjustment.amount`, `GiftClaim.giftMrp` are **rupees** (`Decimal`/`Json`).
7. **Uncommitted `checkout.ts:453` `p.mrp` Bug:**
   - Compares raw paise `p.mrp` directly against Rupee `priceINR` without `normalizeProductMrpToINR(p)`. Currently **0 published rows** have `mrp > 0` in `.env` DB (dormant), but will instantly display `"99% OFF"` struck-through prices the moment any `CATALOG`/`EKORA_OFFICIAL` product sets `mrp`.
8. **Silent `pricing.ts:215-230` Dead Helper & Rounding Drift:**
   - `normalizeTierPriceToPaise`/`ToRupees` divides any rupee price `>= 100` by 100.
   - `checkout.ts:871-877` independently rounds `total`/`subtotal`/`discount`/`tax`/`shipping` (possible ±1 paise drift).
9. **30-Minute vs 15-Minute Stock Hold Lie:** `StockReservationTimer.tsx:12` shows a cosmetic 15-min `sessionStorage` timer while server reservation expires at 30 min.
