import { describe, expect, it } from "vitest";
import {
  SAMPLE_PACK_OFFERINGS,
  STUDIO_CLASSES,
  STUDIO_SUPPLY_KITS,
  findVirtualOfferingCatalogItem,
  formatSampleSelectionLabel,
  getEligibleSampleOils,
  isDigitalOfferingId,
} from "@/lib/studio-offerings";
import {
  buildCuratedBusinessKits,
  getWorkbenchScentQuestCatalog,
} from "@/lib/scent-quest-catalog";
import { computePricingQuote } from "@/lib/pricing/pricing-engine";
import { resolveItemHsnAndGst } from "@/lib/hsn-gst";

describe("Classes, Supply Kits, Business Kits & Fragrance Sample Packs", () => {
  it("keeps live class seats and physical supply kits strictly distinct with authoritative server pricing", () => {
    expect(STUDIO_CLASSES.length).toBe(4);
    expect(STUDIO_SUPPLY_KITS.length).toBe(4);

    for (const cls of STUDIO_CLASSES) {
      expect(cls.slots.length).toBeGreaterThanOrEqual(2);
      expect(isDigitalOfferingId(cls.id)).toBe(true);
      const item = findVirtualOfferingCatalogItem(cls.id);
      expect(item?.price).toBe(cls.priceINR);
      expect(item?.isDigital).toBe(true);
      expect(item?.weightKg).toBe(0);
    }

    for (const kit of STUDIO_SUPPLY_KITS) {
      expect(isDigitalOfferingId(kit.id)).toBe(false);
      const item = findVirtualOfferingCatalogItem(kit.id);
      expect(item?.price).toBe(kit.priceINR);
      expect(item?.isDigital).toBeUndefined();
      expect(Number(item?.weightKg)).toBeGreaterThan(1);
    }
  });

  it("charges ₹0 shipping for digital class seats alone and real shipping for physical kits/samples", () => {
    const classOnly = computePricingQuote({
      items: [
        {
          productId: "class-level-1-foundations",
          title: "Foundations / Beginner Candle Class",
          price: 1800,
          quantity: 1,
          weightKg: 0,
          isDigital: true,
        },
      ],
      country: "India",
      shippingMethod: "STANDARD",
    });
    expect(classOnly.shipping).toBe(0);
    expect(classOnly.eligibleSubtotal).toBe(1800);

    const samplePack = computePricingQuote({
      items: [
        {
          productId: SAMPLE_PACK_OFFERINGS[5].id,
          title: SAMPLE_PACK_OFFERINGS[5].title,
          price: 444,
          quantity: 1,
          weightKg: 0.25,
        },
      ],
      country: "India",
      shippingMethod: "STANDARD",
    });
    expect(samplePack.shipping).toBe(90);
    expect(samplePack.eligibleSubtotal).toBe(444);
  });

  it("enforces exact ₹444 (5 samples) and ₹840 (10 samples) bundle pricing with real ₹109 oils", () => {
    const five = findVirtualOfferingCatalogItem("sample-pack-5-fragrances");
    const ten = findVirtualOfferingCatalogItem("sample-pack-10-fragrances");
    expect(five?.price).toBe(444);
    expect(ten?.price).toBe(840);

    const oils = getEligibleSampleOils();
    expect(oils.length).toBeGreaterThanOrEqual(50);
    expect(oils.every((o) => o.priceINR === 109)).toBe(true);

    const label = formatSampleSelectionLabel(5, oils.slice(0, 5));
    expect(label.startsWith("5×15ml:")).toBe(true);
    expect(label.length).toBeLessThanOrEqual(460);
  });

  it("builds 3 real in-stock Scent Quest Business Kits with valid totals", () => {
    const catalog = getWorkbenchScentQuestCatalog();
    expect(catalog.bases.length).toBeGreaterThan(5);
    expect(catalog.oils.length).toBeGreaterThan(20);

    const kits = buildCuratedBusinessKits(catalog);
    expect(kits.length).toBe(3);
    for (const kit of kits) {
      expect(kit.items.length).toBeGreaterThanOrEqual(2);
      const sum = kit.items.reduce((acc, x) => acc + x.price, 0);
      expect(kit.totalPrice).toBe(sum);
      expect(kit.totalPrice).toBeGreaterThan(0);
    }
  });

  it("maps workshops and sample sets to proper SAC/HSN GST codes", () => {
    expect(resolveItemHsnAndGst("Foundations Candle Class", "Live Studio Classes").hsn).toBe("999293");
    expect(resolveItemHsnAndGst("Ekora 5 Fragrance Sample Set", "Fragrance Oils").hsn).toBe("3302");
  });
});
