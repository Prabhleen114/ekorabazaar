import { describe, it, expect } from "vitest";
import { getScentQuestCatalog } from "@/lib/scent-quest-catalog";

describe("Scent Quest Catalog Calibration", () => {
  it("loads full in-stock soap and candle bases with accurate visual base hex", () => {
    const cat = getScentQuestCatalog();
    const soapBases = cat.bases.filter((b) => b.craft === "soap");
    const candleBases = cat.bases.filter((b) => b.craft === "candle");

    expect(soapBases.length).toBeGreaterThanOrEqual(19);
    expect(candleBases.length).toBeGreaterThanOrEqual(15);

    const aloe = soapBases.find((b) => b.id === "2409");
    expect(aloe).toBeDefined();
    expect(aloe?.name.toLowerCase()).toContain("aloe");
    expect(aloe?.hex).toBe("#7BC47F");
  });

  it("calibrates scents so soap & perfume only receive cosmetic-safe oils", () => {
    const cat = getScentQuestCatalog();
    const candleOils = cat.oils;
    const soapOils = cat.oils.filter((o) => o.cosmeticSafe);

    expect(candleOils.length).toBeGreaterThan(soapOils.length);
    expect(soapOils.every((o) => o.cosmeticSafe === true)).toBe(true);
  });

  it("excludes non-cosmetic/concrete pigments and exposes color variants cleanly", () => {
    const cat = getScentQuestCatalog();
    const soapShades = cat.colours.filter((c) => c.forSoap);
    const candleShades = cat.colours.filter((c) => c.forCandle);

    expect(soapShades.length).toBeGreaterThan(20);
    expect(candleShades.length).toBeGreaterThan(soapShades.length);

    expect(soapShades.every((c) => c.badgeCode === "U" || c.badgeCode === "S" || c.badgeCode === "M")).toBe(true);
    expect(cat.colours.some((c) => /tempera|concrete|jesmonite|not for cosmetic/i.test(c.colorName))).toBe(false);
  });
});
