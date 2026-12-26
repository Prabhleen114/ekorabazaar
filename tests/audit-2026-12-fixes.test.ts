import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import productsRaw from "@/lib/data/products.json";
import { getDepartmentForCategory } from "@/lib/taxonomy";
import { reconcileWholesaleCategoryProducts } from "@/lib/wholesale-catalog";
import { resolveItemUnitWeightKg, roundWeightKg } from "@/lib/shipping";
import { generateProductMetadata, generateProductSchema } from "@/lib/seo";
import { getCanonicalProductId, isDeprecatedProductId } from "@/lib/product-redirects";

const MOULD_CATEGORIES = new Set([
  "Candle & Pillar Moulds",
  "Soap & Bar Moulds",
  "Festive & Holiday Molds",
  "Storage & Trays",
  "Eco-Resin & Stone Moulds",
  "Resin Art & Casting Moulds",
  "Culinary & Fondant Moulds",
  "Cake & Chocolate Decorating",
  "Silicone & Baking Molds",
  "General Silicone Moulds",
]);

describe("Ekora December 2026 Audit & Mould Hygiene Fixes", () => {
  it("ensures every item in Precision Studio Moulds includes 'Mould'/'Mold' in its name and removes verified non-moulds", () => {
    const products = productsRaw as Array<Record<string, any>>;
    const byId = new Map(products.map((p) => [String(p.id), p]));

    // Test fixture removed
    expect(byId.has("d0daad6b-a5ea-4902-a2db-d54ed4d01f83")).toBe(false);

    // Every single item remaining in a Mould category MUST have Mould/Mold in its title
    const missingMouldWord = products.filter(
      (p) => MOULD_CATEGORIES.has(p.category) && !/\bmo[u]?lds?\b/i.test(String(p.name || ""))
    );
    expect(missingMouldWord).toHaveLength(0);

    // Spot-check formerly misclassified stamps & unnamed moulds (resolving consolidated duplicate IDs)
    const heartStamp = byId.get(getCanonicalProductId("c253bee9-1540-4be0-9564-d95ad1a48922"));
    expect(heartStamp?.category).toBe("Culinary & Fondant Moulds");
    expect(heartStamp?.name).toMatch(/mould/i);

    const leafStamp = byId.get(getCanonicalProductId("2aeaa087-9845-4d46-b91c-fd7b53ad23a7"));
    expect(leafStamp?.category).toBe("Culinary & Fondant Moulds");
    expect(leafStamp?.name).toMatch(/mould/i);

    expect(byId.get("5839")?.name).toMatch(/mould/i);
    expect(byId.get("13e0fdf0-7ee8-479d-a4c8-2c8eac972f57")?.name).toBe(
      "Rabbit with Bouquet Silicone Mould - 10.2*6.8*6 cm"
    );

    // Non-moulds removed from Precision Studio Moulds and placed in their real departments/categories
    const expectedNonMouldMoves: Array<[string, string]> = [
      ["24c6f2de-15e5-4fa6-ac88-a0f82cd12728", "Skincare & Body Bases"],
      ["0ade3423-7c25-4adc-808a-3ae1c6162f76", "Fragrance Oils"],
      ["2685", "Haircare & Wash Bases"],
      ["6545", "Resin & Concrete Craft"],
      ["6405", "Resin & Concrete Craft"],
      ["7", "Resin & Concrete Craft"],
      ["7477", "Metal Containers & Tins"],
      ["3d3ea78c-dbda-47e6-935c-9f067919cfc0", "Packaging Boxes & Mailers"],
      ["6481", "Candle Jars & Containers"],
      ["7035", "Candle Jars & Containers"],
      ["7254", "Studio Equipment"],
      ["4909", "Studio Equipment"],
      ["2746", "Skincare & Body Bases"],
      ["6f59da08-a32e-42e8-bd15-46c7565db6c9", "Resin & Concrete Craft"],
      ["2668", "Resin & Concrete Craft"],
    ];

    for (const [id, expectedCat] of expectedNonMouldMoves) {
      const p = byId.get(id);
      expect(p?.category, `Product ${id} should be moved to ${expectedCat}`).toBe(expectedCat);
      expect(p?.department).toBe(getDepartmentForCategory(expectedCat));
    }

    // Ekora-Category-Review.csv spot checks
    expect(byId.get("4274")?.category).toBe("Stickers & Labels");
    expect(byId.get("3089")?.category).toBe("Food-Grade Flavor Oils");
    expect(byId.get("3068")?.category).toBe("Artisan Soap Bases");
    expect(byId.get("2876")?.category).toBe("Studio Equipment");
    expect(byId.get("4283")?.category).toBe("Wick Systems & Hardware");

    // Image shift fixes preserved (local studio renders untouched + shifted URLs corrected)
    expect(byId.get("2584")?.image).toBe("/images/products/car-hanging-kitty-bow-diffuser-13ml.webp");
    expect(byId.get("2472")?.image).toContain("9cm-9cm-8cm");
    expect(byId.get("2488")?.image).toContain("2-Ladoo-Transparent-PVC-Gift-Box");
    expect(byId.get("2505")?.image).toContain("3D-Koi-Fish-Silicone");
    expect(byId.get("2582")?.image).toContain("100ml-amber-jar-with-cork");
    expect(byId.get("2583")?.image).toContain("O1CN01ZEJWmM25ghjTm5W3g");
    expect(byId.get("2614")?.image).toContain("deep-2");
    expect(byId.get("2617")?.image).toContain("d32a69a2");
  });

  it("reconciles partial DB coverage with verified static catalog items on wholesale pages without leaking suppressed items", () => {
    const dbRows = [
      { id: "1051", title: "Attar Bottle 10ml DB", category: "Attar & Perfume Bottles", price: 5000, stock: 20 },
    ];
    const jsonItems = [
      { id: "1051", name: "Attar Bottle 10ml JSON", category: "Attar & Perfume Bottles", price: 45, inStock: true },
      { id: "1057", name: "Crystal Roll-On 6ml", category: "Attar & Perfume Bottles", price: 80, inStock: true },
      { id: "9999-deleted", name: "Deleted Bottle", category: "Attar & Perfume Bottles", price: 50, inStock: true },
      { id: "9998-inactive", name: "Inactive Seller Bottle", category: "Attar & Perfume Bottles", price: 60, inStock: true },
    ];
    const result = reconcileWholesaleCategoryProducts({
      categoryObj: { id: "Attar & Perfume Bottles", label: "Attar & Perfume Bottles" },
      eligibleDbRows: dbRows,
      suppressedOrMovedDbIds: new Set(["9998-inactive"]),
      catalogJsonProducts: jsonItems,
      catalogJsonById: new Map(jsonItems.map((x) => [x.id, x])),
      deletedIds: new Set(["9999-deleted"]),
      isDeprecatedId: () => false,
      page: 1,
      pageSize: 36,
    });

    expect(result.total).toBe(2);
    expect(result.items.map((x) => x.id).sort()).toEqual(["1051", "1057"]);
    expect(result.items.find((x) => x.id === "1051")?.title).toBe("Attar Bottle 10ml Db");
  });

  it("does not treat melter/vessel litre capacity in packagingUnit as weight and preserves sub-50mg precision", () => {
    expect(roundWeightKg(0.00001)).toBe(0.00001);
    expect(roundWeightKg(0.0000001)).toBe(0.000001);

    // #2876 Wax Melter 10 Ltr Capacity must NOT parse "10 Litres" packaging capacity as 10 kg
    expect(
      resolveItemUnitWeightKg({
        product: { title: "Wax Melter 10 Ltr Capacity (Candle Making)" },
        packagingUnit: "10 Litres",
      })
    ).toBe(0.25);

    // Real catalog melter #2718 with "16 Litres" capacity must not resolve to 16 kg
    const melter2718 = (productsRaw as any[]).find((p) => String(p.id) === "2718");
    expect(
      resolveItemUnitWeightKg({
        catalogItem: melter2718,
        packagingUnit: "16 Litres",
      })
    ).toBeLessThan(16);
  });

  it("produces unique generated SEO titles across all canonical catalog products and aligns delivery schema transit time (4-7 days)", () => {
    const products = productsRaw as Array<Record<string, any>>;
    const titles = new Map<string, string[]>();
    for (const p of products) {
      if (isDeprecatedProductId(String(p.id))) continue;
      const m = generateProductMetadata(p);
      const t = String(m.title || "").toLowerCase();
      titles.set(t, [...(titles.get(t) || []), String(p.id)]);
    }
    const duplicates = [...titles.entries()].filter(([, ids]) => ids.length > 1);
    expect(duplicates).toHaveLength(0);

    const schema = generateProductSchema({ id: "8114", title: "Amber Oudh", price: 1800, stock: 10 });
    expect(schema.offers.shippingDetails.deliveryTime.transitTime).toMatchObject({
      minValue: 4,
      maxValue: 7,
      unitCode: "DAY",
    });
  });

  it("contains updated policy delivery window copy on PricingWidget", () => {
    const widget = fs.readFileSync(path.resolve("src/components/PricingWidget.tsx"), "utf8");
    expect(widget).toContain("4–7 business days delivery");
  });
});
