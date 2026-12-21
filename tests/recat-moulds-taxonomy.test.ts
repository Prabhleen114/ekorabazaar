import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { getDepartmentForCategory } from "@/lib/taxonomy";
import { normalizeCategoryName } from "@/lib/categories";
import { getProductApplicationSubtext } from "@/lib/catalog-subtext";

type CatalogProduct = {
  id: string;
  name: string;
  department: string;
  category: string;
};

describe("Precision Studio Moulds recategorization & Resin Art taxonomy", () => {
  it("registers Resin Art & Casting Moulds cleanly under Precision Studio Moulds", () => {
    expect(getDepartmentForCategory("Resin Art & Casting Moulds")).toBe("Precision Studio Moulds");
    expect(getDepartmentForCategory("Eco-Resin & Stone Moulds")).toBe("Precision Studio Moulds");
    expect(normalizeCategoryName("resin moulds")).toBe("Resin Art & Casting Moulds");
    expect(normalizeCategoryName("epoxy resin moulds")).toBe("Resin Art & Casting Moulds");
    expect(normalizeCategoryName("jesmonite moulds")).toBe("Eco-Resin & Stone Moulds");
    expect(getProductApplicationSubtext("Resin Art & Casting Moulds")).toMatch(/epoxy resin/i);
  });

  it("preserves total catalog product count and moves verified raw-material misfits out of Precision Studio Moulds", () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), "src/lib/data/products.json"), "utf8");
    const products = JSON.parse(raw) as CatalogProduct[];

    // Zero product URLs deleted!
    expect(products.length).toBe(7796);

    const byId = new Map(products.map((p) => [p.id, p]));
    const mustNotBeMoulds: Array<[string, string]> = [
      ["877bd063", "Skincare & Body Bases"],
      ["2075", "Micas & Pigments"],
      ["2737", "Cosmetic Preservatives & Chemicals"],
      ["2835", "Cosmetic Preservatives & Chemicals"],
      ["2977", "Dry Flowers and Clays"],
      ["2979", "Dry Flowers and Clays"],
      ["9aa2ca05", "Cosmetic Preservatives & Chemicals"],
      ["27befb2d", "Fragrance Oils"],
      ["d9248af9", "Dry Flowers and Clays"],
      ["c763ed01", "Skincare & Body Bases"],
      ["4211d544", "Skincare & Body Bases"],
      ["4796", "Studio Equipment"],
      ["6508", "Studio Equipment"],
      ["3805", "Studio Equipment"],
      ["70c3d12a", "Wick Systems & Hardware"],
      ["aa86cb04", "Candle Jars & Containers"],
      ["7392", "Artisan Soap Bases"],
    ];

    for (const [prefix, expectedCategory] of mustNotBeMoulds) {
      const hit =
        byId.get(prefix) ?? products.find((p) => p.id.startsWith(prefix));
      expect(hit, `Expected product ${prefix} to remain in catalog`).toBeDefined();
      expect(hit?.department).not.toBe("Precision Studio Moulds");
      expect(hit?.category).toBe(expectedCategory);
    }

    // Verified cross-domain candle molds moved cleanly out of Culinary & Fondant Moulds
    for (const prefix of ["2975cc80", "060f1406", "7e5a480a"]) {
      const hit = products.find((p) => p.id.startsWith(prefix));
      expect(hit?.category).toBe("Candle & Pillar Moulds");
    }

    // Ensure ambiguous edge cases were NOT mis-auto-moved to Culinary
    const jellyfish = products.find((p) => p.id.startsWith("2aae70e1"));
    expect(jellyfish?.category).not.toBe("Culinary & Fondant Moulds");
    const loaf = products.find((p) => p.id.startsWith("b568e2be"));
    expect(loaf?.category).not.toBe("Culinary & Fondant Moulds");
  });
});
