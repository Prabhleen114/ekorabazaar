import { describe, expect, it } from "vitest";
import { NAV_CATEGORIES, type NavLeafLink } from "@/lib/nav-categories";
import { resolveResellerCrossSellKits } from "@/lib/cross-sell";
import {
  formatSampleSelectionLabel,
  getEligibleSampleOils,
} from "@/lib/studio-offerings";
import products from "@/lib/data/products.json";

function collectNavLinks(items: typeof NAV_CATEGORIES): NavLeafLink[] {
  const collected: NavLeafLink[] = [];
  for (const item of items) {
    collected.push({ label: item.label, href: item.href });
    for (const col of item.columns || []) {
      for (const link of col.links) {
        collected.push(link);
        for (const sub of link.subgroups || []) {
          collected.push(...sub.links);
        }
      }
    }
    for (const pop of item.popularLinks || []) {
      collected.push(pop);
    }
  }
  return collected;
}

describe("Navbar Purpose Categories, Reseller Cross-Sells & Sample Pack Scale", () => {
  it("keeps navbar completely free of rupee symbols and surfaces purpose categories + all 15 expansion priorities", () => {
    const allLinks = collectNavLinks(NAV_CATEGORIES);
    for (const link of allLinks) {
      expect(link.label).not.toContain("₹");
      if (link.badge) {
        expect(link.badge).not.toContain("₹");
        expect(link.badge.toLowerCase()).not.toContain("yk naturals");
      }
    }

    const joinedLabels = allLinks.map((l) => l.label.toLowerCase()).join(" | ");
    expect(joinedLabels).toContain("fine fragrances");
    expect(joinedLabels).toContain("classic fragrance oils");
    expect(joinedLabels).toContain("candle fragrance oils");
    expect(joinedLabels).toContain("soap fragrance oils");
    expect(joinedLabels).toContain("cosmetic fragrance oils");
    expect(joinedLabels).toContain("ready-made attars");
    expect(joinedLabels).toContain("perfume bases");

    // Expansion Priorities 1..15
    for (const domain of [
      "1. attar making",
      "2. body butter making",
      "3. shampoo making",
      "4. conditioner making",
      "5. body scrub making",
      "6. hair mask making",
      "7. clay mask making",
      "8. shower gel making",
      "9. room fragrance",
      "10. bakhoor",
      "11. solid perfume",
      "12. bath salts",
      "13. perfumery chemicals",
      "14. cosmetic formulation",
      "15. lip care",
    ]) {
      expect(joinedLabels).toContain(domain);
    }
  });

  it("triggers dedicated cross-sell kits for Attar Bottles, Cosmetic Jars, and Car Hanging Diffusers", () => {
    const attarKits = resolveResellerCrossSellKits([
      { category: "Attar & Perfume Bottles", name: "10 ml Roll-on Attar Bottle" },
    ]);
    expect(attarKits.map((k) => k.key)).toEqual(["attar-bottles"]);
    expect(attarKits[0].items.map((i) => i.tag)).toEqual(
      expect.arrayContaining(["Ready-to-Use Attar", "Attar Carrier", "Fine Fragrance", "Labels", "Gift Boxes", "Reseller Sets"])
    );

    const jarKits = resolveResellerCrossSellKits([
      { category: "Cosmetic Jars & Bottles", name: "100g Frosted Cream Jar" },
    ]);
    expect(jarKits.map((k) => k.key)).toEqual(["cosmetic-jars"]);
    expect(jarKits[0].items.map((i) => i.tag)).toEqual(
      expect.arrayContaining(["Body Butter & Cream Base", "Scrub Base", "Cream Bases", "Compatible Ingredients", "Labels & Seals"])
    );

    const carKits = resolveResellerCrossSellKits([
      { category: "Car Hanging Diffusers", name: "Square Car Hanging Diffuser Bottle 8ml" },
    ]);
    expect(carKits.map((k) => k.key)).toEqual(["car-hanging-diffusers"]);
    expect(carKits[0].items.map((i) => i.tag)).toEqual(
      expect.arrayContaining(["Car Fragrance Refill", "Unscented Car Base", "Matching Packaging", "5-Fragrance Assortment"])
    );
  });

  it("surfaces classification badges, project volume label, and exact Fun Loving 527 sample-to-bulk pricing tiers", () => {
    const p527 = (products as any[]).find((p) => String(p.id) === "527");
    expect(p527).toBeDefined();
    expect(p527.variants.find((v: any) => v.size === "15 ml")?.price).toBe(109);
    expect(p527.variants.find((v: any) => v.size === "50 ml")?.price).toBe(170);
    expect(p527.variants.find((v: any) => v.size === "100 ml")?.price).toBe(260);

    const oils = getEligibleSampleOils();
    expect(oils.length).toBeGreaterThan(20);
    const funLoving = oils.find((o) => o.id === "527");
    expect(funLoving).toBeDefined();
    expect(funLoving?.scaleTiers).toEqual(
      expect.arrayContaining([
        { size: "15 ml", price: 109 },
        { size: "50 ml", price: 170 },
        { size: "100 ml", price: 260 },
      ])
    );
    for (const o of oils.slice(0, 10)) {
      expect(["Concentrate", "Ready-to-Fill", "Carrier"]).toContain(o.gradeType);
      expect(o.id).toBeTruthy();
    }

    const label = formatSampleSelectionLabel(
      5,
      oils.slice(0, 5),
      { application: "Ready-to-Fill Attars", monthlyVolume: "Pilot (50–250 units/mo)" }
    );
    expect(label).toContain("5×15ml:");
    expect(label).toContain("Ready-to-Fill Attars");
    expect(label.length).toBeLessThanOrEqual(460);
  });
});
