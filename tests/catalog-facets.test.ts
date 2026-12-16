import { describe, it, expect } from "vitest";
import { computeCatalogFacets, filterAndSortCatalogProducts } from "@/lib/product-filters";
import { NAV_CATEGORIES } from "@/lib/nav-categories";
import { DISCIPLINE_HUBS } from "@/lib/taxonomy";

describe("catalog facets and moulds sorting", () => {
  const sampleProducts = [
    {
      id: "1",
      name: "Soap Bar Mould",
      category: "Soap & Bar Moulds",
      department: "Precision Studio Moulds",
      disciplines: ["soap-atelier"],
      price: 38,
      inStock: true,
    },
    {
      id: "2",
      name: "Candle Pillar Mould",
      category: "Candle & Pillar Moulds",
      department: "Precision Studio Moulds",
      disciplines: ["candle-studio"],
      price: 95,
      inStock: true,
    },
    {
      id: "3",
      name: "Lavender Fragrance Oil",
      category: "Fragrance Oils",
      department: "Scent & Flavor Lab",
      disciplines: ["candle-studio"],
      price: 109,
      inStock: true,
    },
    {
      id: "4",
      name: "Soy Wax 464",
      category: "Candle Waxes & Additives",
      department: "Casting Mediums & Raw Bases",
      disciplines: ["candle-studio"],
      price: 220,
      inStock: true,
    },
  ];

  it("keeps department counts populated even when filtered to another department or category", () => {
    const facets = computeCatalogFacets(sampleProducts, {
      department: "Precision Studio Moulds",
      category: "Candle & Pillar Moulds",
    });

    expect(facets.departments["Precision Studio Moulds"]).toBe(2);
    expect(facets.departments["Scent & Flavor Lab"]).toBe(1);
    expect(facets.departments["Casting Mediums & Raw Bases"]).toBe(1);
    expect(facets.categories["Soap & Bar Moulds"]).toBe(1);
  });

  it("returns all moulds across categories sorted low-to-high starting from ₹38", () => {
    const res = filterAndSortCatalogProducts(sampleProducts, {
      department: "Precision Studio Moulds",
      sort: "price_asc",
    });

    expect(res.total).toBe(2);
    expect(res.items[0].price).toBe(38);
    expect(res.items[1].price).toBe(95);
  });

  it("provides Vistaprint-style mega-menu columns under core categories", () => {
    const candles = NAV_CATEGORIES.find((c) => c.id === "candles");
    const soap = NAV_CATEGORIES.find((c) => c.id === "soap");
    const moulds = NAV_CATEGORIES.find((c) => c.id === "moulds");

    expect(candles?.hasMegaMenu).toBe(true);
    expect(candles?.columns?.some((col) => col.links.some((l) => l.label.includes("Candle Wax")))).toBe(true);
    expect(soap?.hasMegaMenu).toBe(true);
    expect(moulds?.href).toContain("Precision%20Studio%20Moulds");
    expect(moulds?.href).toContain("sort=price_asc");

    const perfumeBases = NAV_CATEGORIES.find((c) => c.id === "perfume-bases");
    expect(perfumeBases?.label).toBe("Perfume Bases");
    expect(perfumeBases?.hasMegaMenu).toBe(true);
    const baseLabels = perfumeBases?.columns?.flatMap((col) => col.links.map((l) => l.label)) || [];
    expect(baseLabels.some((l) => l.includes("Reed Base"))).toBe(true);
    expect(baseLabels.some((l) => l.includes("Car Freshener Base"))).toBe(true);
    expect(baseLabels.some((l) => l.includes("Pure Natural Attar Base"))).toBe(true);
    expect(baseLabels.some((l) => l.includes("Premium Alcohol Base"))).toBe(true);
    expect(baseLabels.some((l) => l.includes("DPG"))).toBe(true);
    expect(baseLabels.some((l) => l.includes("Perfumer's Base"))).toBe(true);
    expect(baseLabels.some((l) => l.includes("Ethanol"))).toBe(true);
    expect(baseLabels.some((l) => l.includes("Scented Reed Diffuser Bases"))).toBe(true);
    expect(baseLabels.some((l) => l.includes("Car Diffuser Bases"))).toBe(true);
    expect(baseLabels.some((l) => l.includes("Ready-to-Use Attars"))).toBe(true);
    expect(
      perfumeBases?.popularLinks?.some((l) => l.href.startsWith("https://wa.me/") && l.label.includes("Custom Formulation"))
    ).toBe(true);
  });

  it("keeps Craft Studio filter entries free of emojis", () => {
    for (const hub of DISCIPLINE_HUBS) {
      expect(hub.icon).toBe("");
    }
  });
});
