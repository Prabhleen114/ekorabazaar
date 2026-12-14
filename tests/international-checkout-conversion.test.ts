import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AddressSchema, CreateOrderSchema, InternationalQuoteSchema } from "@/lib/validation";
import {
  formatPhoneWithCountryCode,
  getDialCodeForCountry,
  isIndiaCountry,
  splitPhoneCountryCode,
} from "@/lib/checkout-countries";
import {
  SHIPPING_WEIGHT_MATRIX,
  calculateWeightBasedShipping,
  isGlassItem,
  resolveItemUnitWeightKg,
  resolvePackPieceCount,
  resolveShippingMethod,
} from "@/lib/shipping";
import { computePricingQuote } from "@/lib/pricing/pricing-engine";
import { findCatalogJsonProductById } from "@/lib/catalog-json";

describe("Weight-based shipping, international checkout, 10-digit phone cap, and conversion safeguards", () => {
  const root = process.cwd();

  it("calculates Standard (₹90 up to 1kg + ₹25/500g), Express (₹200/kg), and International (₹2,000/kg) accurately", () => {
    // 1. Standard weight matrix thresholds & 500 g slab boundaries
    const cases: Array<[number, number, number]> = [
      [0.1, 0.5, 90],    // 100 g -> ₹90
      [0.5, 0.5, 90],    // 500 g -> ₹90
      [1.0, 1.0, 90],    // 1 kg -> ₹90
      [1.0001, 1.5, 115], // boundary just above 1 kg -> ₹115
      [1.1, 1.5, 115],   // 1.1 kg -> ₹115
      [1.5, 1.5, 115],   // 1.5 kg -> ₹115
      [1.5001, 2.0, 140], // boundary just above 1.5 kg -> ₹140
      [1.6, 2.0, 140],   // 1.6 kg -> ₹140
      [2.0, 2.0, 140],   // 2 kg -> ₹140
      [2.0001, 2.5, 165], // boundary just above 2 kg -> ₹165
      [2.1, 2.5, 165],   // 2.1 kg -> ₹165
      [2.5, 2.5, 165],   // 2.5 kg -> ₹165
      [2.5001, 3.0, 190], // boundary just above 2.5 kg -> ₹190
      [3.0, 3.0, 190],   // 3 kg -> ₹190
      [3.0001, 3.5, 215], // boundary just above 3 kg -> ₹215
      [3.5, 3.5, 215],   // 3.5 kg -> ₹215
      [3.5001, 4.0, 240], // boundary just above 3.5 kg -> ₹240
      [4.0, 4.0, 240],   // 4 kg -> ₹240
    ];
    for (const [weightKg, expectedSlab, expectedINR] of cases) {
      const res = calculateWeightBasedShipping({
        items: [{ weightKg, quantity: 1 }],
        shippingMethod: "STANDARD",
        country: "India",
      });
      expect(res.totalWeightKg).toBe(weightKg);
      expect(res.billableWeightKg).toBe(expectedSlab);
      expect(res.shippingChargeINR).toBe(expectedINR);
      expect(res.customsPayableByBuyer).toBe(false);
    }

    // Floating-point precision: 10 x 0.1kg (10 x 100 ml) = 1.0kg exact -> ₹90
    const exact1kg = calculateWeightBasedShipping({
      items: [{ weightKg: 0.1, quantity: 10 }],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(exact1kg.totalWeightKg).toBe(1);
    expect(exact1kg.billableWeightKg).toBe(1);
    expect(exact1kg.shippingChargeINR).toBe(90);

    // 2. Express domestic: 1.2kg -> 1.5kg slab x ₹200 = ₹300
    const expressSlab = calculateWeightBasedShipping({
      items: [{ weightKg: 0.6, quantity: 2 }],
      shippingMethod: "EXPRESS",
      country: "India",
    });
    expect(expressSlab.billableWeightKg).toBe(1.5);
    expect(expressSlab.ratePerKg).toBe(200);
    expect(expressSlab.shippingChargeINR).toBe(300);

    // 3. International forces ₹2,000/kg and customsPayableByBuyer even if caller passes STANDARD
    const intl = calculateWeightBasedShipping({
      items: [{ weightKg: 0.6, quantity: 2 }],
      shippingMethod: "STANDARD",
      country: "United States",
    });
    expect(intl.method).toBe("INTERNATIONAL");
    expect(intl.billableWeightKg).toBe(1.5);
    expect(intl.ratePerKg).toBe(2000);
    expect(intl.shippingChargeINR).toBe(3000);
    expect(intl.customsPayableByBuyer).toBe(true);
    expect(resolveShippingMethod("EXPRESS", "Singapore")).toBe("INTERNATIONAL");

    // 4. Pricing engine uses computed weight-matrix shipping (3 kg Standard = ₹190)
    const quote = computePricingQuote({
      items: [{ productId: "790", title: "Soy Wax 1Kg", price: 350, quantity: 3, weightKg: 1 }],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(quote.shipping).toBe(190);
    expect(quote.grandTotal).toBe(1240);

    // 5. Weight matrix table reflects ₹90 base + ₹25 per additional 500 g slab
    expect(SHIPPING_WEIGHT_MATRIX).toEqual([
      { maxWeightKg: 0.5, label: "Up to 500 g", standardINR: 90, expressINR: 100, internationalINR: 1000 },
      { maxWeightKg: 1, label: "501 g – 1 kg", standardINR: 90, expressINR: 200, internationalINR: 2000 },
      { maxWeightKg: 1.5, label: "1.01 kg – 1.5 kg", standardINR: 115, expressINR: 300, internationalINR: 3000 },
      { maxWeightKg: 2, label: "1.51 kg – 2 kg", standardINR: 140, expressINR: 400, internationalINR: 4000 },
      { maxWeightKg: 2.5, label: "2.01 kg – 2.5 kg", standardINR: 165, expressINR: 500, internationalINR: 5000 },
      { maxWeightKg: 3, label: "2.51 kg – 3 kg", standardINR: 190, expressINR: 600, internationalINR: 6000 },
      { maxWeightKg: 3.5, label: "3.01 kg – 3.5 kg", standardINR: 215, expressINR: 700, internationalINR: 7000 },
      { maxWeightKg: 4, label: "3.51 kg – 4 kg", standardINR: 240, expressINR: 800, internationalINR: 8000 },
    ]);
  });

  it("adds +50 g (0.05 kg) per glass item, excludes gifts, and avoids double-counting", () => {
    // Glass detection excludes silicone moulds mentioning shot-glass shape
    expect(isGlassItem({ product: { title: "200ml Frosted Glass Candle Jar", category: "Candle Jars & Containers" } })).toBe(true);
    expect(isGlassItem({ product: { title: "500ml Wooden Lid Borosil Jars" } })).toBe(true);
    expect(isGlassItem({ product: { title: "6 Cavity Cookie Shot Glass Mold | Round Silicone Mold" } })).toBe(false);

    // 1 kg normal product + 2 glass jars (+100 g additional) -> 1.1 kg actual -> 1.5 kg slab -> ₹115 Standard
    const mixedGlass = calculateWeightBasedShipping({
      items: [
        { weightKg: 1, quantity: 1 },
        { weightKg: 0, quantity: 2, isGlass: true },
      ],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(mixedGlass.totalWeightKg).toBe(1.1);
    expect(mixedGlass.billableWeightKg).toBe(1.5);
    expect(mixedGlass.shippingChargeINR).toBe(115);

    // Multiple glass items via resolveItemUnitWeightKg passed into calculateWeightBasedShipping (no double-add)
    const jar100mlKg = resolveItemUnitWeightKg({
      product: { title: "100ml Clear Glass Candle Jar", category: "Candle Jars & Containers" },
    });
    expect(jar100mlKg).toBe(0.15); // 0.1 kg (100 ml) + 0.05 kg glass

    const bottle500mlKg = resolveItemUnitWeightKg({
      product: { title: "500ml Amber Glass Bottle", weightKg: 0.5 },
    });
    expect(bottle500mlKg).toBe(0.55); // 0.5 kg + 0.05 kg glass regardless of stored weightKg

    // 2 x 0.15 (0.3) + 5 x 0.55 (2.75) = 3.05 kg -> 3.5 kg slab -> ₹90 + 5*₹25 = ₹215
    const multiGlass = calculateWeightBasedShipping({
      items: [
        { weightKg: jar100mlKg, quantity: 2 },
        { weightKg: bottle500mlKg, quantity: 5 },
        { weightKg: 2, quantity: 3, isGift: true }, // gifts contribute 0 weight
      ],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(multiGlass.totalWeightKg).toBe(3.05);
    expect(multiGlass.billableWeightKg).toBe(3.5);
    expect(multiGlass.shippingChargeINR).toBe(215);

    // Gift items only contribute zero weight
    const giftOnly = calculateWeightBasedShipping({
      items: [{ weightKg: 1.5, quantity: 2, isGift: true, isGlass: true }],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(giftOnly.totalWeightKg).toBe(0);
    expect(giftOnly.billableWeightKg).toBe(0);
    expect(giftOnly.shippingChargeINR).toBe(0);
  });

  it("resolves multi-piece pack variants (10 PCS, 50 PCS, 100 PCS) and catalog glass SKUs 5344 & da0e7904 accurately", () => {
    const sku5344 = findCatalogJsonProductById("5344");
    const skuDa0 = findCatalogJsonProductById("da0e7904-c360-4844-a8fd-526efbc2841e");
    expect(sku5344).toBeTruthy();
    expect(skuDa0).toBeTruthy();

    // Bug 2: Both 5344 and da0e7904... are identified as glass items
    expect(isGlassItem({ catalogItem: sku5344 })).toBe(true);
    expect(isGlassItem({ catalogItem: skuDa0 })).toBe(true);

    // Non-glass items (moulds, polycarbonate, jute, wax, granules, kits) must NOT be tagged as glass
    expect(isGlassItem({ catalogItem: findCatalogJsonProductById("5356") })).toBe(false); // Making Kit
    expect(isGlassItem({ catalogItem: findCatalogJsonProductById("6489") })).toBe(false); // Polycarbonate T-Light
    expect(isGlassItem({ catalogItem: findCatalogJsonProductById("7030") })).toBe(false); // Glass Granuals
    expect(isGlassItem({ catalogItem: findCatalogJsonProductById("330119ad-cad3-4dbf-8216-4924d993a84b") })).toBe(false); // Jute Potli Bag
    expect(isGlassItem({ catalogItem: findCatalogJsonProductById("8db97c6c-a538-4bb1-b42d-96736476023a") })).toBe(false); // Silicone Fondant Mold
    expect(isGlassItem({ catalogItem: findCatalogJsonProductById("2395") })).toBe(false); // Soy Wax

    // Bug 1: 5344 (10ml bottle) across 10 PCS, 50 PCS, 100 PCS variants
    // 10 PCS: 10 x (0.01 kg + 0.05 kg glass) = 0.60 kg
    expect(resolvePackPieceCount({ catalogItem: sku5344, variantLabel: "10 PCS" })).toEqual({ packCount: 10, fromVariant: true });
    expect(resolveItemUnitWeightKg({ catalogItem: sku5344, variantLabel: "10 PCS" })).toBe(0.6);
    // 50 PCS: 50 x (0.01 kg + 0.05 kg glass) = 3.00 kg
    expect(resolveItemUnitWeightKg({ catalogItem: sku5344, variantLabel: "50 PCS" })).toBe(3);
    // 100 PCS: 100 x (0.01 kg + 0.05 kg glass) = 6.00 kg
    expect(resolveItemUnitWeightKg({ catalogItem: sku5344, variantLabel: "100 PCS" })).toBe(6);

    // da0e7904... (5ml frosted glass bottle) across 10 PCS, 50 PCS, 100 PCS
    expect(resolveItemUnitWeightKg({ catalogItem: skuDa0, variantLabel: "10 PCS" })).toBe(0.55);
    expect(resolveItemUnitWeightKg({ catalogItem: skuDa0, variantLabel: "50 PCS" })).toBe(2.75);
    expect(resolveItemUnitWeightKg({ catalogItem: skuDa0, variantLabel: "100 PCS" })).toBe(5.5);

    // Pack quantity x order quantity stays separate (qty 2 of 50 PCS = 100 bottles = 6.0 kg)
    const twoPacksOf50 = calculateWeightBasedShipping({
      items: [{ weightKg: resolveItemUnitWeightKg({ catalogItem: sku5344, variantLabel: "50 PCS" }), quantity: 2 }],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(twoPacksOf50.totalWeightKg).toBe(6);
    expect(twoPacksOf50.shippingChargeINR).toBe(340);

    // Full E2E order: Soy Wax 5 kg + Paraffin Wax 4 kg + 50 PCS Glass Hanging Bottles (qty 1)
    const soyKg = resolveItemUnitWeightKg({ catalogItem: findCatalogJsonProductById("2395"), variantLabel: "5 Kg" });
    const paraffinKg = resolveItemUnitWeightKg({ catalogItem: findCatalogJsonProductById("945"), variantLabel: "1 Kg" });
    const order5344 = calculateWeightBasedShipping({
      items: [
        { weightKg: soyKg, quantity: 1 },
        { weightKg: paraffinKg, quantity: 4 },
        { weightKg: resolveItemUnitWeightKg({ catalogItem: sku5344, variantLabel: "50 PCS" }), quantity: 1 },
      ],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(order5344.totalWeightKg).toBe(12);
    expect(order5344.billableWeightKg).toBe(12);
    expect(order5344.shippingChargeINR).toBe(640);

    const orderDa0 = calculateWeightBasedShipping({
      items: [
        { weightKg: soyKg, quantity: 1 },
        { weightKg: paraffinKg, quantity: 4 },
        { weightKg: resolveItemUnitWeightKg({ catalogItem: skuDa0, variantLabel: "50 PCS" }), quantity: 1 },
      ],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(orderDa0.totalWeightKg).toBe(11.75);
    expect(orderDa0.billableWeightKg).toBe(12);
    expect(orderDa0.shippingChargeINR).toBe(640);

    // Bare number "500" on a weight-variant SKU (Tulsi 100g/500/1Kg) must NOT be treated as 500 pieces
    expect(
      resolvePackPieceCount({
        catalogItem: findCatalogJsonProductById("d23dc107-5c5e-4515-99f5-2f18bf110c23"),
        variantLabel: "500",
      }).packCount
    ).toBe(1);

    // Single-SKU pack with explicit stored pack weightKg must NOT multiply DB weightKg by packCount
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Luxury Glass Perfume Bottle (Set of 4)", weightKg: 1.2 },
      })
    ).toBe(1.4); // 1.2 kg stored pack weight + 4 x 0.05 kg glass
  });

  it("treats 100 ml == 100 gm, overrides stale product.weightKg, and ignores mould/vessel capacities", () => {
    // Explicit variant label overrides base weight (100 ml == 100 gm = 0.1 kg)
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Soy Wax", weightKg: 0.5 },
        variantLabel: "5 Kg",
      })
    ).toBe(5);

    expect(
      resolveItemUnitWeightKg({
        product: { title: "Fragrance Oil", weightKg: 1 },
        variantLabel: "100 ml",
      })
    ).toBe(0.1);

    // Stale/mismatched product.weightKg is overridden by explicit 100 ml packagingUnit or title
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Damask Rose Hydrosol 100ml", weightKg: 1 },
        packagingUnit: "100 ml",
      })
    ).toBe(0.1);

    expect(
      resolveItemUnitWeightKg({
        product: { title: "Pure Essential Oil 100 ml", weightKg: 0.5 },
      })
    ).toBe(0.1);

    // Stale linked variant row weightKg is overridden when wildly mismatched with 100 ml
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Essential Oil", weightKg: 1 },
        catalogItem: { variants: [{ id: "var-100ml", size: "100 ml", price: 320 }] },
        variantLabel: "100ml",
        variantDbMap: new Map([["var-100ml", { id: "var-100ml", weightKg: 1 }]]),
      })
    ).toBe(0.1);

    // DB weightKg used when variant is non-weight (color)
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Mica Powder", weightKg: 0.15 },
        variantLabel: "Ruby Red",
      })
    ).toBe(0.15);

    // Ignores mould casting cavity weight ranges and vessel capacities
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Peony Silicone Mould (20-25GM)" },
      })
    ).toBe(0.25);

    expect(
      resolveItemUnitWeightKg({
        product: { title: "3000ml Silicone Loaf Mold" },
      })
    ).toBe(0.25);

    expect(
      resolveItemUnitWeightKg({
        product: { title: "Stainless Steel Melter 16 Ltr" },
      })
    ).toBe(0.25);

    // Linked variant DB row weightKg wins when compatible with variant size (e.g. gross tare weight)
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Wax Pack", weightKg: 1 },
        catalogItem: { variants: [{ id: "var-5kg", size: "5 Kg", price: 1200 }] },
        variantLabel: "5 Kg",
        variantDbMap: new Map([["var-5kg", { id: "var-5kg", weightKg: 5.2 }]]),
      })
    ).toBe(5.2);
  });

  it("validates India vs international postal codes and strictly forbids >10-digit phone numbers", () => {
    const validIndia = AddressSchema.safeParse({
      name: "Aarav",
      phone: "+91 9876543210",
      line1: "12 MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      country: "India",
    });
    expect(validIndia.success).toBe(true);

    // >10 digits rejected for both India and International
    const over10India = AddressSchema.safeParse({
      name: "Aarav",
      phone: "+91 98765432101",
      line1: "12 MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      country: "India",
    });
    expect(over10India.success).toBe(false);

    const over10Intl = AddressSchema.safeParse({
      name: "Maya",
      phone: "+1 41555501999",
      line1: "500 Market St",
      city: "San Francisco",
      state: "California",
      pincode: "94105",
      country: "United States",
    });
    expect(over10Intl.success).toBe(false);

    const invalidIndiaPin = AddressSchema.safeParse({
      name: "Aarav",
      phone: "9876543210",
      line1: "12 MG Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "SW1A 1AA",
      country: "India",
    });
    expect(invalidIndiaPin.success).toBe(false);

    const validUK = AddressSchema.safeParse({
      name: "Oliver",
      phone: "+44 7911123456",
      line1: "221B Baker Street",
      city: "London",
      state: "Greater London",
      pincode: "NW1 6XE",
      country: "United Kingdom",
    });
    expect(validUK.success).toBe(true);

    const orderSchemaValid = CreateOrderSchema.safeParse({
      items: [{ productId: "790", quantity: 2 }],
      addressId: "addr-1",
      shippingMethod: "EXPRESS",
    });
    expect(orderSchemaValid.success).toBe(true);
  });

  it("validates InternationalQuoteSchema and phone country-code helpers", () => {
    expect(isIndiaCountry("India")).toBe(true);
    expect(isIndiaCountry("United Arab Emirates")).toBe(false);
    expect(getDialCodeForCountry("Singapore")).toBe("+65");
    expect(formatPhoneWithCountryCode("+971", "501234567")).toBe("+971 501234567");
    expect(splitPhoneCountryCode("+44 7911123456")).toEqual({
      dialCode: "+44",
      localNumber: "7911123456",
    });

    const parsed = InternationalQuoteSchema.safeParse({
      customerEmail: "buyer@studio.co.uk",
      customerPhone: "+44 7911123456",
      address: {
        name: "Oliver",
        phone: "+44 7911123456",
        line1: "10 Downing St",
        city: "London",
        state: "London",
        pincode: "SW1A 2AA",
        country: "United Kingdom",
      },
      items: [{ productId: "790", title: "Soy Wax", price: 240, quantity: 5 }],
      totalINR: 1200,
    });
    expect(parsed.success).toBe(true);
  });

  it("wires weight-based shipping, strict 10-digit cap, and country selector in checkout", () => {
    const checkoutPageSrc = fs.readFileSync(
      path.join(root, "src", "app", "checkout", "page.tsx"),
      "utf8"
    );
    expect(checkoutPageSrc).toContain("maxLength={10}");
    expect(checkoutPageSrc).toContain("Phone country code");
    expect(checkoutPageSrc).toContain("Country / Destination");
    expect(checkoutPageSrc).toContain("STANDARD_SHIPPING_BASE_INR");
    expect(checkoutPageSrc).toContain("STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G");
    expect(checkoutPageSrc).toContain("EXPRESS_SHIPPING_RATE_PER_KG");
    expect(checkoutPageSrc).toContain("INTERNATIONAL_SHIPPING_RATE_PER_KG");
    expect(checkoutPageSrc).not.toContain("TEMP_FLAT_SHIPPING_CHARGE");

    const checkoutHandlerSrc = fs.readFileSync(
      path.join(root, "src", "server", "api", "handlers", "checkout.ts"),
      "utf8"
    );
    expect(checkoutHandlerSrc).toContain("resolveShippingMethod");
    expect(checkoutHandlerSrc).toContain("resolveItemUnitWeightKg");
    expect(checkoutHandlerSrc).toContain("handleInternationalQuote");
  });

  it("removes duplicate window.gtag pushes in tracking.ts and adds purchase event to OrderSuccessClient", () => {
    const trackingSrc = fs.readFileSync(path.join(root, "src", "lib", "tracking.ts"), "utf8");
    expect(trackingSrc).not.toContain("(window as any).gtag");

    const successSrc = fs.readFileSync(
      path.join(root, "src", "app", "checkout", "success", "OrderSuccessClient.tsx"),
      "utf8"
    );
    expect(successSrc).toContain("sendGAEvent('event', 'purchase'");
    expect(successSrc).toContain("48 hours of delivery");
  });

  it("unifies 48h claim window, positive risk-reversal, and weight-based international export messaging", () => {
    const widgetSrc = fs.readFileSync(
      path.join(root, "src", "components", "PricingWidget.tsx"),
      "utf8"
    );
    expect(widgetSrc).toContain("Leak-Proof Packaging Guarantee");
    expect(widgetSrc).toContain("Shipping Outside India?");
    expect(widgetSrc).toContain("48h");
    expect(widgetSrc).not.toContain("within 24h");

    const pdpSrc = fs.readFileSync(
      path.join(root, "src", "app", "products", "[id]", "page.tsx"),
      "utf8"
    );
    expect(pdpSrc).toContain("within 48 hours of delivery");
    expect(pdpSrc).not.toContain("within 24 hours of delivery");

    const shippingSrc = fs.readFileSync(
      path.join(root, "src", "app", "shipping-policy", "page.tsx"),
      "utf8"
    );
    expect(shippingSrc).toContain("₹90 up to 1 kg, +₹25 per additional 500g");
    expect(shippingSrc).toContain("₹200 per kg");
    expect(shippingSrc).toContain("₹2,000 per kg");
    expect(shippingSrc).toContain("customs duties");

    const exportPageSrc = fs.readFileSync(
      path.join(root, "src", "app", "export", "page.tsx"),
      "utf8"
    );
    expect(exportPageSrc).toContain("Export-Ready Compliance Pack");
    expect(exportPageSrc).toContain("₹2,000");
    expect(exportPageSrc).toContain("customs duties");
  });
});
