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
  calculateWeightBasedShipping,
  resolveItemUnitWeightKg,
  resolveShippingMethod,
} from "@/lib/shipping";
import { computePricingQuote } from "@/lib/pricing/pricing-engine";

describe("Weight-based shipping, international checkout, 10-digit phone cap, and conversion safeguards", () => {
  const root = process.cwd();

  it("calculates Domestic Standard (₹100/kg), Express (₹200/kg), and International (₹2,000/kg) accurately", () => {
    // 1. Floating-point precision: 10 x 0.1kg = 1.0kg exact -> 1kg billable = ₹100
    const exact1kg = calculateWeightBasedShipping({
      items: [{ weightKg: 0.1, quantity: 10 }],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(exact1kg.totalWeightKg).toBe(1);
    expect(exact1kg.billableWeightKg).toBe(1);
    expect(exact1kg.shippingChargeINR).toBe(100);
    expect(exact1kg.customsPayableByBuyer).toBe(false);

    // 2. Express domestic: 1.2kg -> 2kg billable x ₹200 = ₹400
    const express2kg = calculateWeightBasedShipping({
      items: [{ weightKg: 0.6, quantity: 2 }],
      shippingMethod: "EXPRESS",
      country: "India",
    });
    expect(express2kg.billableWeightKg).toBe(2);
    expect(express2kg.ratePerKg).toBe(200);
    expect(express2kg.shippingChargeINR).toBe(400);

    // 3. International forces ₹2,000/kg and customsPayableByBuyer even if caller passes STANDARD
    const intl = calculateWeightBasedShipping({
      items: [{ weightKg: 0.6, quantity: 2 }],
      shippingMethod: "STANDARD",
      country: "United States",
    });
    expect(intl.method).toBe("INTERNATIONAL");
    expect(intl.billableWeightKg).toBe(2);
    expect(intl.ratePerKg).toBe(2000);
    expect(intl.shippingChargeINR).toBe(4000);
    expect(intl.customsPayableByBuyer).toBe(true);
    expect(resolveShippingMethod("EXPRESS", "Singapore")).toBe("INTERNATIONAL");

    // 4. Pricing engine uses computed weight-based shipping
    const quote = computePricingQuote({
      items: [{ productId: "790", title: "Soy Wax 1Kg", price: 350, quantity: 3, weightKg: 1 }],
      shippingMethod: "STANDARD",
      country: "India",
    });
    expect(quote.shipping).toBe(300);
    expect(quote.grandTotal).toBe(1350);
  });

  it("resolves product weight from DB weightKg, linked variants, variant labels, and title safely", () => {
    // Explicit variant label overrides base weight
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Soy Wax", weightKg: 0.5 },
        variantLabel: "5 Kg",
      })
    ).toBe(5);

    // DB weightKg used when variant is non-weight (color)
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Mica Powder", weightKg: 0.15 },
        variantLabel: "Ruby Red",
      })
    ).toBe(0.15);

    // Ignores mould casting cavity weight ranges like "(20-25GM)"
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Peony Silicone Mould (20-25GM)" },
      })
    ).toBe(0.25);

    // Linked variant DB row weightKg wins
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

  it("wires weight-based shipping, strict 10-digit cap, and country selector in checkout & eradicates flat ₹90", () => {
    const checkoutPageSrc = fs.readFileSync(
      path.join(root, "src", "app", "checkout", "page.tsx"),
      "utf8"
    );
    expect(checkoutPageSrc).toContain("maxLength={10}");
    expect(checkoutPageSrc).toContain("Phone country code");
    expect(checkoutPageSrc).toContain("Country / Destination");
    expect(checkoutPageSrc).toContain("STANDARD_SHIPPING_RATE_PER_KG");
    expect(checkoutPageSrc).toContain("EXPRESS_SHIPPING_RATE_PER_KG");
    expect(checkoutPageSrc).toContain("INTERNATIONAL_SHIPPING_RATE_PER_KG");
    expect(checkoutPageSrc).not.toContain("TEMP_FLAT_SHIPPING_CHARGE");
    expect(checkoutPageSrc).not.toContain("₹90");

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
    expect(widgetSrc).not.toContain("₹90");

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
    expect(shippingSrc).toContain("₹100 per kg");
    expect(shippingSrc).toContain("₹200 per kg");
    expect(shippingSrc).toContain("₹2,000 per kg");
    expect(shippingSrc).toContain("customs duties");
    expect(shippingSrc).not.toContain("₹90");

    const exportPageSrc = fs.readFileSync(
      path.join(root, "src", "app", "export", "page.tsx"),
      "utf8"
    );
    expect(exportPageSrc).toContain("Export-Ready Compliance Pack");
    expect(exportPageSrc).toContain("₹2,000");
    expect(exportPageSrc).toContain("customs duties");
  });
});
