import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import productsRaw from "@/lib/data/products.json";
import { formatPricePerStandardUnit } from "@/lib/variants";
import { expandQueryTokens } from "@/lib/search";
import { normalizeCategoryName } from "@/lib/categories";
import { getDepartmentForCategory } from "@/lib/taxonomy";
import { NAV_CATEGORIES } from "@/lib/nav-categories";
import { resolveWholesaleCategoryBySlug } from "@/lib/fragrance-collections";
import { CATEGORY_COMPANIONS } from "@/lib/recommendations/impulse-engine";

describe("Final SKU Audit & B2B Marketplace Architecture Verification", () => {
  it("eliminates legacy catch-all category pollution and aligns Decor & DIY categories", () => {
    const products = productsRaw as Array<Record<string, any>>;
    const legacyCatchAlls = products.filter(
      (p) => p.category === "Candle & Soap Making" || p.category === "Dried Botanicals & Additives"
    );
    expect(legacyCatchAlls).toHaveLength(0);

    const decorItems = products.filter((p) => p.category === "Decor & Accessories");
    expect(decorItems.length).toBeGreaterThanOrEqual(140);

    const diyItems = products.filter((p) => p.category === "DIY & Starter Kits");
    expect(diyItems.length).toBeGreaterThanOrEqual(15);

    expect(normalizeCategoryName("decor & accessories")).toBe("Decor & Accessories");
    expect(normalizeCategoryName("diy & starter kits")).toBe("DIY & Starter Kits");
    expect(getDepartmentForCategory("Decor & Accessories")).toBe("Tools & Studio Equipment");
    expect(getDepartmentForCategory("DIY & Starter Kits")).toBe("Tools & Studio Equipment");
  });

  it("ensures all 22 verify/confirm titles & boilerplate copies are sanitized cleanly", () => {
    const products = productsRaw as Array<Record<string, any>>;
    const verifyBracketTitles = products.filter((p) => /\((?:verify|confirm|todo)\b/i.test(String(p.name || "")));
    expect(verifyBracketTitles).toHaveLength(0);

    const literalBoilerplate = products.filter((p) =>
      String(p.description || "").toLowerCase().includes("sourced directly for creators")
    );
    expect(literalBoilerplate).toHaveLength(0);

    const trackerPath = path.join(process.cwd(), "docs/audit/ekora-sku-audit-reconciliation-tracker.json");
    expect(fs.existsSync(trackerPath)).toBe(true);
    const tracker = JSON.parse(fs.readFileSync(trackerPath, "utf8"));
    expect(tracker.totals?.evaluated).toBe(6234);
  });

  it("keeps legacy wholesale URLs non-thin and cleanly exposes new B2B collections", () => {
    for (const slug of [
      "candle-soap-making",
      "dried-botanicals-additives",
      "decor-accessories",
      "diy-starter-kits",
      "cosmetic-formulation-actives",
      "colour-surface-design",
      "candle-making-supplies",
      "perfumery-raw-materials",
    ]) {
      const def = resolveWholesaleCategoryBySlug(slug);
      expect(def, `Expected wholesale slug '${slug}' to resolve`).toBeDefined();
    }
    expect(NAV_CATEGORIES.length).toBe(8);
  });

  it("computes price-per-standard-unit accurately without inventing missing measurements", () => {
    expect(formatPricePerStandardUnit(280, "1 Kg")).toBe("₹280/Kg");
    expect(formatPricePerStandardUnit(160, "500 g")).toBe("₹32/100 g");
    expect(formatPricePerStandardUnit(240, "100 ml")).toBe("₹240/100 ml");
    expect(formatPricePerStandardUnit(400, "50 pcs")).toBe("₹8/pc");
    expect(formatPricePerStandardUnit(150, "1 mould")).toBeNull();
    expect(formatPricePerStandardUnit(0, "1 Kg")).toBeNull();
    expect(formatPricePerStandardUnit(150, null)).toBeNull();
  });

  it("expands audited B2B search synonyms and attribute-driven companion rules", () => {
    expect(expandQueryTokens("aretha")).toContain("reetha");
    expect(expandQueryTokens("jesmonite")).toContain("casting");
    expect(expandQueryTokens("jesmonite")).toContain("gypsum");
    expect(expandQueryTokens("urli")).toContain("diya");
    expect(expandQueryTokens("niacinamide")).toContain("vitamin");
    expect(expandQueryTokens("niacinamide")).toContain("b3");

    expect(CATEGORY_COMPANIONS["Candle Waxes & Additives"]["Wick Systems & Hardware"]).toBeGreaterThan(0.9);
    expect(CATEGORY_COMPANIONS["Raw Butters & Carrier Oils"]["Cosmetic Preservatives & Chemicals"]).toBeGreaterThan(0.85);
    expect(CATEGORY_COMPANIONS["Decor & Accessories"]["Candle Waxes & Additives"]).toBeGreaterThan(0.8);
  });
});
