import { describe, it, expect } from "vitest";
import { computeCatalogFacets, filterAndSortCatalogProducts } from "@/lib/product-filters";
import { NAV_CATEGORIES } from "@/lib/nav-categories";
import { DISCIPLINE_HUBS } from "@/lib/taxonomy";
import { normalizeProductCore } from "@/lib/catalog";
import catalogProducts from "@/lib/data/products.json";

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

    const allProductsNav = NAV_CATEGORIES.find((c) => c.id === "all");
    const allTier1Hrefs = (allProductsNav?.columns || []).flatMap((col) => col.links.map((l) => l.href));
    const allTier1Categories = new Set(
      allTier1Hrefs
        .map((href) => href.match(/[?&]category=([^&]+)/)?.[1])
        .filter((val): val is string => Boolean(val))
        .map((val) => decodeURIComponent(val))
    );
    const populatedCategories = new Set(
      (catalogProducts as Array<{ category?: string }>)
        .map((p) => p.category)
        .filter((c): c is string => Boolean(c))
    );
    for (const cat of populatedCategories) {
      expect(allTier1Categories.has(cat), `Missing Tier-1 All products link for "${cat}"`).toBe(true);
    }

    const allTier1Labels = (allProductsNav?.columns || []).flatMap((col) => col.links.map((l) => l.label));
    expect(allTier1Labels).toContain("Food-Grade Flavor Oils");
    expect(allTier1Labels).toContain("Essential Oils");
    expect(allTier1Labels).toContain("Hydrosols & Floral Waters");
    expect(allTier1Labels).toContain("Perfume & Diffuser Bases");
    expect(allTier1Labels).toContain("General Silicone Moulds");
    expect(allTier1Labels).toContain("Cake & Chocolate Decorating");
    expect(allTier1Labels).toContain("Silicone & Baking Molds");

    const perfume = NAV_CATEGORIES.find((c) => c.id === "perfume");
    expect(perfume?.hasMegaMenu).toBe(true);
    // Perfume Bases is unified inside Perfume & oils instead of crowding the top bar
    expect(NAV_CATEGORIES.find((c) => c.id === "perfume-bases")).toBeUndefined();

    const perfumeTier1Labels = (perfume?.columns || []).flatMap((col) => col.links.map((l) => l.label));
    expect(perfumeTier1Labels).toContain("Food-Grade Flavor Oils");
    expect(perfumeTier1Labels).toContain("Reed Diffuser Bases");
    expect(perfumeTier1Labels).toContain("Car Diffuser Bases");
    expect(perfumeTier1Labels).toContain("Attar Bases");
    expect(perfumeTier1Labels).toContain("Alcohol Base & Solvents");

    const collectNestedLabels = (item?: typeof perfume) =>
      (item?.columns || []).flatMap((col) =>
        col.links.flatMap((l) => [
          l.label,
          ...(l.subgroups || []).flatMap((g) => g.links.map((leaf) => leaf.label)),
        ])
      );

    const perfumeAllLabels = collectNestedLabels(perfume);
    for (const required of [
      "Fine Fragrances",
      "Masculine",
      "Feminine",
      "Unisex",
      "Designer Inspired",
      "Oriental & Oud",
      "Spring",
      "Summer",
      "Autumn",
      "Winter",
      "Unscented Reed Base",
      "Scented Reed Diffuser Bases",
      "Unscented Car Freshener Base",
      "Ready-to-Use Car Diffuser Bases",
      "Pure Natural Attar Base",
      "Ready-to-Use Attars",
      "Premium Alcohol Base (Fixatives)",
      "DPG (Dipropylene Glycol)",
      "Perfumer's Base",
      "Ethanol (Perfumer's Alcohol)",
      "Food-Grade Flavor Oils",
    ]) {
      expect(perfumeAllLabels).toContain(required);
    }

    const ffLink = perfume?.columns?.[0]?.links.find((l) => l.label === "Fine Fragrances");
    expect(ffLink?.subgroups?.length).toBeGreaterThanOrEqual(3);
    expect(
      perfume?.popularLinks?.some((l) => l.href.startsWith("https://wa.me/") && l.label.includes("Custom Formulation"))
    ).toBe(true);
  });

  it("groups scented and unscented bases together by application with format filtering", () => {
    const baseSample = [
      {
        id: "8048",
        name: "YK Naturals Reed Diffuser Base (Just Add Fragrance Oil) - 1 Litre",
        category: "Perfume Bases",
        department: "Scent & Flavor Lab",
        price: 600,
        inStock: true,
      },
      {
        id: "8051",
        name: "Jodhpur Sunsets — Scented Reed Diffuser Base (Ready to Use)",
        category: "Scented Reed Diffuser Bases",
        department: "Scent & Flavor Lab",
        price: 300,
        inStock: true,
      },
      {
        id: "8049",
        name: "Car Freshener Base (Just Add Fragrance Oil) - 1 Litre",
        category: "Perfume Bases",
        department: "Scent & Flavor Lab",
        price: 700,
        inStock: true,
      },
      {
        id: "8072",
        name: "Jodhpur Sunsets — Car Diffuser Base (Ready to Use)",
        category: "Car Diffuser Bases",
        department: "Scent & Flavor Lab",
        price: 200,
        inStock: true,
      },
      {
        id: "8047",
        name: "Pure Natural Attar Base (Just Add Fragrance Oil)",
        category: "Perfume Bases",
        department: "Scent & Flavor Lab",
        price: 149,
        inStock: true,
      },
      {
        id: "8093",
        name: "Jodhpur Sunsets — Ready-to-Use Attar",
        category: "Ready-to-Use Attars",
        department: "Scent & Flavor Lab",
        price: 250,
        inStock: true,
      },
      {
        id: "2667",
        name: "Diffuser Base for Small Areas & Car | Alcohol-Free & Phthalate-Free | Long Lasting Reed Diffuser Liquid",
        category: "Perfume Bases",
        department: "Scent & Flavor Lab",
        price: 279,
        inStock: true,
      },
      {
        id: "8050",
        name: "Premium Alcohol Base with Fixatives Added - 1 Litre",
        category: "Perfume Bases",
        department: "Scent & Flavor Lab",
        price: 650,
        inStock: true,
      },
      {
        id: "617",
        name: "Dipropylene Glycol High Purity Solvent for Fragrance Oil",
        category: "Perfume Bases",
        department: "Scent & Flavor Lab",
        price: 109,
        inStock: true,
      },
    ];

    expect(filterAndSortCatalogProducts(baseSample, { category: "Perfume & Diffuser Bases" }).total).toBe(9);
    expect(filterAndSortCatalogProducts(baseSample, { category: "Perfume & Diffuser Bases", baseType: "reed" }).total).toBe(3);
    expect(filterAndSortCatalogProducts(baseSample, { category: "Perfume & Diffuser Bases", baseType: "reed", scentFormat: "unscented" }).total).toBe(2);
    expect(filterAndSortCatalogProducts(baseSample, { category: "Perfume & Diffuser Bases", baseType: "reed", scentFormat: "scented" }).total).toBe(1);
    expect(filterAndSortCatalogProducts(baseSample, { category: "Perfume & Diffuser Bases", baseType: "car" }).total).toBe(3);
    expect(filterAndSortCatalogProducts(baseSample, { category: "Perfume & Diffuser Bases", baseType: "attar" }).total).toBe(2);
    // Alcohol-Free diffuser base (2667) must NOT leak into solvents
    const solvents = filterAndSortCatalogProducts(baseSample, { category: "Perfume & Diffuser Bases", baseType: "solvents" });
    expect(solvents.items.map((x) => x.id).sort()).toEqual(["617", "8050"]);
  });

  it("keeps category nav labels and badges free of prices and hardcoded counts", () => {
    const priceOrCountPattern = /₹|\(\d+\)|\b\d+\+\b|\b404\b|\b\d+\s*(?:SKUs?|blends?|items?)\b/i;
    for (const item of NAV_CATEGORIES) {
      expect(item.label).not.toMatch(priceOrCountPattern);
      if (item.startingBadge) expect(item.startingBadge).not.toMatch(priceOrCountPattern);
      if (item.tagline) expect(item.tagline).not.toMatch(priceOrCountPattern);
      for (const col of item.columns || []) {
        expect(col.heading).not.toMatch(priceOrCountPattern);
        for (const link of col.links) {
          expect(link.label).not.toMatch(priceOrCountPattern);
          if (link.badge) expect(link.badge).not.toMatch(priceOrCountPattern);
          for (const grp of link.subgroups || []) {
            if (grp.heading) expect(grp.heading).not.toMatch(priceOrCountPattern);
            for (const leaf of grp.links) {
              expect(leaf.label).not.toMatch(priceOrCountPattern);
              if (leaf.badge) expect(leaf.badge).not.toMatch(priceOrCountPattern);
            }
          }
        }
      }
    }
  });

  it("preserves distinct products separated by em-dash or en-dash during catalog deduplication", () => {
    const reed = normalizeProductCore("Jodhpur Sunsets — Scented Reed Diffuser Base (Ready to Use)");
    const car = normalizeProductCore("Jodhpur Sunsets — Car Diffuser Base (Ready to Use)");
    const attar = normalizeProductCore("Jodhpur Sunsets — Ready-to-Use Attar");
    expect(new Set([reed, car, attar]).size).toBe(3);

    const ffStrawberry = normalizeProductCore("Strawberry — Fine Fragrance Oil");
    const mouldStrawberry = normalizeProductCore("Strawberry");
    expect(ffStrawberry).not.toBe(mouldStrawberry);

    const stickerA = normalizeProductCore("UV Transfer Sticker Sheet – Bhai Love Crown Stickers");
    const stickerB = normalizeProductCore("UV Transfer Sticker Sheet – Pink Heart Stickers for Craft & Gift Decor");
    expect(stickerA).not.toBe(stickerB);
  });

  it("filters Fine Fragrances cleanly by overlapping audience, season, and collection tags", () => {
    const ffSample = [
      {
        id: "8175",
        name: "Aventus — Fine Fragrance Oil (Inspired)",
        category: "Fine Fragrances",
        department: "Scent & Flavor Lab",
        disciplines: ["perfumery-attar"],
        tags: ["fine fragrances", "masculine", "spring", "summer", "autumn", "designer"],
        price: 576,
        inStock: true,
      },
      {
        id: "8135",
        name: "Alien — Fine Fragrance Oil (Inspired)",
        category: "Fine Fragrances",
        department: "Scent & Flavor Lab",
        disciplines: ["perfumery-attar"],
        tags: ["fine fragrances", "feminine", "autumn", "winter", "designer"],
        price: 1024,
        inStock: true,
      },
      {
        id: "8114",
        name: "Amber Oudh — Fine Fragrance Oil",
        category: "Fine Fragrances",
        department: "Scent & Flavor Lab",
        disciplines: ["perfumery-attar"],
        tags: ["fine fragrances", "unisex", "autumn", "winter", "oriental"],
        price: 1760,
        inStock: true,
      },
    ];

    expect(filterAndSortCatalogProducts(ffSample, { category: "Fine Fragrances", audience: "Masculine" }).total).toBe(1);
    expect(filterAndSortCatalogProducts(ffSample, { category: "Fine Fragrances", audience: "Feminine", season: "Winter" }).items[0].id).toBe("8135");
    expect(filterAndSortCatalogProducts(ffSample, { category: "Fine Fragrances", style: "Oriental" }).items[0].id).toBe("8114");
    expect(filterAndSortCatalogProducts(ffSample, { category: "Fine Fragrances", season: "Autumn", style: "Designer" }).total).toBe(2);
  });

  it("keeps Craft Studio filter entries free of emojis", () => {
    for (const hub of DISCIPLINE_HUBS) {
      expect(hub.icon).toBe("");
    }
  });
});
