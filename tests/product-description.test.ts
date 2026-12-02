import { describe, it, expect } from "vitest";
import productsRaw from "@/lib/data/products.json";
import { generateProductMetadata, generateProductSchema } from "@/lib/seo";
import { isMoldProduct, isWrongMoldBoilerplate, resolveCleanProductDescription } from "@/lib/product-description";

describe("Product Description Boilerplate Guard & Catalog Hygiene", () => {
  it("strips wrong silicone-mold boilerplate from non-mold products across metadata, schema, and resolved copy", () => {
    const samples = [
      {
        id: "2617",
        title: "Concrete Acrylic Gloss Sealer Protective Coating for Concrete Decor",
        category: "Resin & Concrete Craft",
        price: 7700,
        description:
          "Premium food-grade silicone mold designed for baking, DIY crafting, resin art, and creative confectionery projects. Easy release and heat-resistant.",
      },
      {
        id: "3997",
        title: "Brass Lotus 3 Inches Metal Urli",
        category: "Candle Jars & Containers",
        price: 13600,
        description:
          "Premium food-grade silicone mold designed for baking, DIY crafting, resin art, and creative confectionery projects. Easy release and heat-resistant.",
      },
      {
        id: "5584",
        title: "Keychain Rings Silver-Golden {set of 12 Pc} - Golden",
        category: "Resin & Concrete Craft",
        price: 11600,
        description:
          "Premium multi-specification jewelry silicone mold with high mirror finish for creating resin earrings, pendants, charms, keychains, and fashion accessories using epoxy resin and UV resin.",
      },
      {
        id: "2581",
        title: "White Window Gift Box with Ribbon",
        category: "Candle & Soap Making",
        price: 11100,
        description:
          "Premium food-grade silicone mold designed for baking, DIY crafting, resin art, and creative confectionery projects. Easy release and heat-resistant.",
      },
    ];

    for (const p of samples) {
      expect(isWrongMoldBoilerplate(p.description, p.title, p.category)).toBe(true);
      const cleanDesc = resolveCleanProductDescription(p);
      expect(cleanDesc.toLowerCase()).not.toContain("silicone mold");

      const meta = generateProductMetadata(p);
      expect(String(meta.description).toLowerCase()).not.toContain("silicone mold");

      const schema = generateProductSchema(p);
      expect(String(schema.description).toLowerCase()).not.toContain("silicone mold");
      expect(schema.description).not.toContain("Lab-tested");
    }
  });

  it("preserves legitimate silicone mold descriptions", () => {
    const mold = {
      id: "2611",
      title: "Concrete Star Hut Candle Holder Base Silicone Mold",
      category: "Resin & Concrete Craft",
      price: 44700,
      description:
        "Premium food-grade silicone mold designed for baking, DIY crafting, resin art, and creative confectionery projects. Easy release and heat-resistant.",
    };
    expect(isMoldProduct(mold.title, mold.category)).toBe(true);
    expect(isWrongMoldBoilerplate(mold.description, mold.title, mold.category)).toBe(false);
    expect(resolveCleanProductDescription(mold)).toContain("silicone mold");
  });

  it("ensures products.json has zero non-mold items with silicone mold boilerplate", () => {
    const products = productsRaw as any[];
    const bad = products.filter((p) =>
      isWrongMoldBoilerplate(p.description, p.name || p.title, p.category)
    );
    expect(bad).toHaveLength(0);
  });
});
