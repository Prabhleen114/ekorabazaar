# 04 — Shipping & Delivery Forensic Audit

## 1. Shipping Rate Formulas (Source of Truth: `src/lib/shipping.ts:6-88, 435-477`)

- `DEFAULT_ITEM_WEIGHT_KG = 0.25`
- `GLASS_PACKAGING_WEIGHT_KG = 0.05` (50g per piece for glass items)
- `WEIGHT_SLAB_KG = 0.5` (`getBillableWeightKg(w) = max(1, ceil(round4(w) / 0.5 - 1e-9)) * 0.5`)
- **Domestic Standard (India):** `₹90` up to `1 kg`, `+₹25` per extra `500 g` slab (`1.5 kg → ₹115`, `2 kg → ₹140`, `5 kg → ₹290`, `10 kg → ₹540`, `11 kg → ₹590`).
- **Domestic Express (India):** `billableWeightKg × ₹200/kg`.
- **International (non-India):** `billableWeightKg × ₹2,000/kg` (customs payable by buyer).
- Note: `SHIPPING_RATES_PER_KG.STANDARD = 50` exists as a constant alongside `getStandardShippingChargeINR`; `STANDARD` uses the slab function.
- **Policy Consistency:** `shipping-policy/page.tsx`, `export/page.tsx`, `reselling/page.tsx`, and `llms.txt` match the formulas. **Contradiction:** `src/app/terms/page.tsx:158-163` STILL states *"flat delivery charge of ₹90"* and *"International shipping is not available"*. **`src/app/feeds/products.xml/route.ts:224`** hardcodes `<g:price>90.00 INR</g:price>` for every SKU regardless of weight.

---

## 2. Empirical Proof of Shipping Loss in Production DB

### 2.1 Catalog Weight & Dimension Coverage Gap
| Data Source | Total Rows | Missing `weightKg` | % Missing | Missing L/B/H Dims | % Missing |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **DB `Product` (`PUBLISHED`, `isActive=true`)** | `7,943` | **`7,417`** | **93.4%** | **`7,942`** | **99.99%** |
| — `SELLER` | `4,195` | `4,194` | 99.98% | `4,194` | 99.98% |
| — `SCRAPER` | `2,600` | `2,600` | 100.0% | `2,600` | 100.0% |
| — `CATALOG` | `453` | `453` | 100.0% | `453` | 100.0% |
| — `EKORA_OFFICIAL` | `688` | `163` | 23.7% | `688` | 100.0% |
| — `ADMIN` | `7` | `7` | 100.0% | `7` | 100.0% |
| **`src/lib/data/products.json`** | `7,796` | **`7,796`** | **100.0%** | **`7,796`** | **100.0%** |
| **`SupplierProduct.rawPayload`** (`JINDEAL` + `MATIN_IMPEX`) | `12,174` | **`12,174`** | **100.0%** | — | — |

Only `Fine Fragrances` (404), `Car Diffuser Bases` (21), `Ready-to-Use Attars` (21), `Scented Reed Diffuser Bases` (21), `Attar & Perfume Bottles` (41/74), `Perfume Bases` (4/16), `Candle Jars` (1/199), and 1 `SELLER` row have `weightKg` populated in PostgreSQL! Furthermore, **`products.json` has 0 top-level weights**, and **6,154 / 7,796 (78.9%)** have no parseable weight token in title or variants → silently fall back to `0.25 kg`.

### 2.2 Real Order Shipping Undercollection Proof
**Every single order placed since Oct 1, 2026 (22 / 22 consecutive orders in `.env` DB) was charged EXACTLY `9000` paise (₹90.00)!**

| Order ID | Date | Status / Courier | Items | Est. Actual Weight | Charged | Expected (Slab Formula) | Undercollection |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :---: |
| **`35704093-...`** | 2026-12-02 | `SHIPPED` (Delhivery) | **14 lines** (5× 1kg Soy Wax = 5kg, 4× 1kg Soap Bases = 4kg, Wooden Cutter Combo, 6× Fragrance Oils, Charcoal, 2× Moulds) | **~10.5–12.0 kg** | **₹90.00** | **₹565–₹640** | **-₹475 to -₹550** |
| **`07cb2e50-...`** | 2026-11-19 | `DELIVERED` | **10 heavy eco-resin/vase silicone moulds** (Lion, Radha Krishna, Tall Ribbed Vase, Flower Pot, Horse, etc.) | **~4.0–7.0 kg** | **₹90.00** | **₹240–₹390** | **-₹150 to -₹300** |
| **`39b99d2b-...`** | 2026-12-06 | `PAID` | **14 lines** (1 L Perfume Base Liquid = 1kg, 100ml Base, DPG, Distilled Water, 11× 15ml Fragrance Oils) | **~1.8–2.5 kg** | **₹90.00** | **₹140–₹165** | **-₹50 to -₹75** |

*Note: Order `35704093` items had `weightKg: null` on **14 / 14 lines** (even `Product 2450 "Soy Pillar Blended Wax – 1 kg"` and `2406/2407/2409/2421` 1 kg soap bases!). Because weight-parsing / `0.25 kg` defaults didn't reflect actual parcel weight, customers systematically underpaid.*

---

## 3. Specific Code Defects in `src/lib/shipping.ts`

1. **Glass Detection False Negatives (`shipping.ts:128-130`):**
   - **14 titles** in `products.json` match both `GLASS_ITEM_RE` and `NON_GLASS_MATERIAL_RE` (because they describe the *metal/plastic/aluminum cap or lid* on a glass jar/bottle), causing `isGlassItem()` to return **`false`**:
     - `d899df10-090d-4c35-b3ec-513b351719f3` / `5160`: `Glass Candle Jars 200 ml Glass Jar (B. Metal Cap) 6pcs` (loses **300g** glass buffer!)
     - `663217b4-4a36-46f5-ac32-f7aff45c6173` / `5161`: `Glass Candle Jars 200 ml Glass Jar 6pcs (G. Metal Cap)` (loses **300g**!)
     - `2638` / `12`: `Premium Frosted Glass Candle Jar with Metal Lid (120ml)` (loses **50g/pc**!)
     - `2752`: `Amber Glass Candle Jar – 100ml & 150ml Sizes | With Plastic or Aluminum Cap`
     - `364a1b99-a640-44ed-bb3f-9d303855eba1` / `6673` / `6871`: `Glass Perfume Spray Bottle with Metal Cap`
   - **Fix:** Check glass container noun (`glass\s+(?:candle\s+)?jar|glass\s+(?:perfume\s+)?(?:spray\s+)?bottle`) *before* excluding cap/lid materials.
2. **Pack Count Overridden by Volume Variant (`shipping.ts:226`):**
   - `bef01a38-2403-42ad-bdb6-0d91a8e9aab8`: `Blue Shot Glass (Pack of 6) - 90ml` → `packCount = 1` → **0.14 kg instead of 0.84 kg (6× under-weighed!)**.
   - `6515`: `Premium Acrylic Colour Set of 12 - 100ml` → `packCount = 1` → **0.10 kg instead of 1.20 kg (12× under-weighed!)**.
3. **Ambiguous Multi-Piece `dbWeight` Multiplication (`shipping.ts:399`):**
   - `fromVariant && packCount > 1 ? dbWeight * packCount : dbWeight` assumes `dbWeight` is single-piece; if an admin enters total pack weight on a variant, it multiplies by `packCount` a second time.
4. **No Double-Counting of Glass Buffer** confirmed in `checkout.ts`, `cart/page.tsx`, `checkout/page.tsx`, `seo.ts`, `PricingWidget.tsx` (good!).

---

## 4. Shiprocket Integration & Fulfillment Forensic Findings

- **Live Adoption:** **`0 / 35` orders** have `shiprocketOrderId` or `shipmentId` populated! All 12 `OrderShipment` rows were manually entered (DTDC 3, Professional Couriers 3, Shree Tirupati 2, ShreeTirupati 1, Amazon Shipping IN 1, Delhivery 1, Trackon 1 — note inconsistent spelling `"Shree Tirupati Courier"` vs `"ShreeTirupati Courier"`).
- **Bugs blocking safe API automation (`src/server/api/handlers/admin.ts:1005-1186`):**
  1. **Volumetric Box Height Explosion (`1026-1028`):** `totalHeight += itemHeightCm * item.quantity` with fallback `15 × 10 × 5 cm`. Ordering 100 units of a 5 cm jar sends **`15 × 10 × 500 cm` (5 meters tall!)** → volumetric weight `15 kg`!
  2. **Guest Email Bug (`1052`):** Sends `order.customer.email` (`guest_<uuid>@guest.ekorabazaar.local`) instead of `addressSnapshot.email`.
  3. **Declared Value Bug (`1055-1062`):** Sends undiscounted `selling_price` and `sub_total`, omitting `discount` and `shipping_charges`.
  4. **Fragile Variant Splitting (`1013-1015`):** Splits `productNameSnapshot` on `lastIndexOf(' — ')` because `OrderItem` has no `variantLabel` column; **560 / 7,796 (7.2%)** product titles already contain `' — '`!
  5. **Stuck `CREATED` Trap (`1092-1110`):** Locks `shippingStatus = CREATED` before calling Shiprocket; if the subsequent DB update fails, order is stranded with `null` Shiprocket IDs.
  6. **No International Guard (`1051`):** Allows pushing non-India orders to domestic Shiprocket API.
  7. **No `Order.shippingMethod` Column:** Admin cannot tell whether buyer paid `STANDARD`, `EXPRESS`, or `INTERNATIONAL`.
  8. **Shippable `CANCELLED`/`REFUNDED` Bug (`964`):** `handlePostAdminOrderShip` allows creating shipments for cancelled/refunded orders if `paymentStatus === 'CAPTURED'`.
  9. **`ASSIGN_AWB` (`1174-1186`):** `shipmentNumber = count + 1` (collision after deletions); omits `shippedAt`/`dispatchedAt`.
- **Shiprocket Webhook Bugs (`src/server/api/handlers/webhooks-cron.ts:288-420`):**
  - No idempotency/dedupe table.
  - Rejects `awb`-only tracking payloads with `400` (`shipment_id` required at line `309`).
  - `SHIPPED` webhook can revert `order.status` from `CANCELLED`/`REFUNDED` back to `SHIPPED` (only guards `shippingStatus === CANCELLED`).
  - `IN TRANSIT` updates `shippingStatus` only, not `order.status`.
  - `RTO`/`EXCEPTION`/`DESTROYED` triggers no admin alert or stock/refund flag.
  - Sends `dispatched_at` to CI without ever populating `dispatchedAt`.
- **Missing Shiprocket Env Keys locally:** `.env` lacks `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_TOKEN`.
- **Also Note:** `mcp/shiprocket-mcp/src/mcp/tools.ts:62` hardcodes fallback pickup postcode `"110092"` (Delhi, whereas headquarters in `llms.txt` is Muzaffarpur, Bihar `842001`!).
