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

    // 11 owner-approved quarantined junk/finished-soap SKUs + 51 deleted tombstones + 1 test fixture removed (7785 -> 7733)
    expect(products.length).toBe(7733);
    const deletedIds = [
      "04dfeabc-ddc9-465b-9a8e-c3561473b499",
      "8a4f30fd-9338-4700-aa03-69f41646c867",
      "b0714648-a208-4ccf-82d4-2d873b9ddf54",
      "a6d9d50e-21c4-4905-bbd4-f8fd0fa83f5f",
      "b45e9009-da38-4ae8-b847-a815c20e1660",
      "e9c926c6-3fd8-4669-ad9b-aab9640dadba",
      "ae441fd2-0503-47f0-a728-8e5436d6eb10",
      "35454e47-310d-434b-b7e5-9ddcac35f987",
      "373",
      "3032",
      "2744",
    ];
    for (const id of deletedIds) {
      expect(products.some((p) => p.id === id)).toBe(false);
    }

    const byId = new Map(products.map((p) => [p.id, p]));
    const mustNotBeMoulds: Array<[string, string]> = [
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

    // Owner-flagged products fixed accurately
    const chocoRose = byId.get("d3d57820-c5b1-4417-a621-4180a5bf3f41");
    expect(chocoRose?.name).toBe("Choco Rose Petal Confectionery Silicone Mould (CFM009)");
    expect(chocoRose?.department).toBe("Precision Studio Moulds");
    expect(chocoRose?.category).toBe("Culinary & Fondant Moulds");

    const wcm342 = byId.get("f41a806f-67a3-4d8d-8a7a-214aeba6f73a");
    expect(wcm342?.department).toBe("Precision Studio Moulds");
    expect(wcm342?.category).toBe("Candle & Pillar Moulds");

    // ZERO real mould/cavity products remain outside Precision Studio Moulds
    const outsideMoulds = products.filter(
      (p) =>
        p.department !== "Precision Studio Moulds" &&
        /\b(mo[u]?lds?|cavit(?:y|ies)|fondant\s*cutter|cookie\s*cutter|baking\s*(?:pan|tray|mo[u]?ld))\b/i.test(p.name) &&
        !/\b(mo[u]?ld\s*release|release\s*spray|mo[u]?ld\s*cleaner|anti[- ]?mo[u]?ld|silicone\s*rubber|making\s*mo[u]?lds?|for\s*mo[u]?ld\s*making|metal\s*urli|lotus\s*urli|kamal\s*urli|PVC\s*Box|Candle\s*Box)\b/i.test(p.name)
    );
    expect(outsideMoulds.length).toBe(0);
  });
});
