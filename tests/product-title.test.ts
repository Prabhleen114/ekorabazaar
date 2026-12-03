import { describe, it, expect } from "vitest";
import { normalizeProductTitle } from "@/lib/product-title";

describe("normalizeProductTitle", () => {
  it("removes supplier codes and (own) markers from the screenshot examples", () => {
    expect(normalizeProductTitle("4 Cavity Balloon CFM298(own)")).toBe("4 Cavity Balloon");
    expect(
      normalizeProductTitle("Heart Gesture Mold | Small And Big Size | WCM790 | WCM791 (own) - Small / 1")
    ).toBe("Heart Gesture Mold | Small and Big Size - Small");
    expect(normalizeProductTitle("3D Puffy Heart Trinket Mold | ARM527 - 1 Pcs")).toBe(
      "3D Puffy Heart Trinket Mold"
    );
    expect(normalizeProductTitle("Round Tray Silicone Mold ARM392")).toBe(
      "Round Tray Silicone Mold"
    );
  });

  it("normalizes ALL CAPS and inconsistent casing into clean Title Case", () => {
    expect(normalizeProductTitle("JESUS CROSS SILICON MOLD")).toBe("Jesus Cross Silicon Mold");
    expect(normalizeProductTitle("starfish and mermaid tails silicone mold 6-cavity | SSM263")).toBe(
      "Starfish and Mermaid Tails Silicone Mold 6-Cavity"
    );
    expect(normalizeProductTitle("mini Floral Silicone Mold – Resin, Soap, Candle & DIY Craft | CFM443 (Own)")).toBe(
      "Mini Floral Silicone Mold – Resin, Soap, Candle & DIY Craft"
    );
    expect(
      normalizeProductTitle(
        "Amber Driftwood Fragrance Oil (Skin & Candle Safe)"
      )
    ).toBe("Amber Driftwood Fragrance Oil (Skin & Candle Safe)");
  });

  it("handles compound codes, code ranges, bare trailing prefixes, and typos", () => {
    expect(normalizeProductTitle("3D Hands Holding Diya Silicone Mold | MLD-ARM616[own]")).toBe(
      "3D Hands Holding Diya Silicone Mold"
    );
    expect(normalizeProductTitle("3D Hibiscus petals Flower Fondant Mould l CFM406(own)")).toBe(
      "3D Hibiscus Petals Flower Fondant Mould"
    );
    expect(normalizeProductTitle("Forever Us Family Mould (OWN) | WCM936 [own]")).toBe(
      "Forever Us Family Mould"
    );
    expect(normalizeProductTitle("Lakshmi Idol Silicone laxmi Mold own | MLD-ARM596 [own]")).toBe(
      "Lakshmi Idol Silicone Laxmi Mold"
    );
    expect(normalizeProductTitle("Candle Colors (Liquid),  LC001-LC017 - Petrol Blue / 500ml")).toBe(
      "Candle Colors (Liquid) - Petrol Blue / 500ml"
    );
    expect(normalizeProductTitle("Concrete Color 30 ml  SAC004 to SAC018 - CR. Mauve")).toBe(
      "Concrete Color 30 ml - CR. Mauve"
    );
    expect(normalizeProductTitle("4 Style Lotus Flower WCM761 (set of 4)[own]")).toBe(
      "4 Style Lotus Flower (Set of 4)"
    );
    expect(normalizeProductTitle("CHRISTMAS SNOWMAN CANDLE MOULDS WAX SNOWMAN MOLD NO WCM 181 /")).toBe(
      "Christmas Snowman Candle Moulds Wax Snowman Mold"
    );
    expect(normalizeProductTitle("GLOVES CANDLE MOLD,CHRISTMAS SOAP MOLD NO SCM")).toBe(
      "Gloves Candle Mold, Christmas Soap Mold"
    );
    expect(normalizeProductTitle("Green Box PM041 - 50 PCS")).toBe("Green Box - 50 pcs");
  });

  it("preserves real words, brand/model specs, and chemical/wax numbers", () => {
    expect(normalizeProductTitle("464 Soy Wax Natural Soy Wax Granule for Candle Making")).toBe(
      "464 Soy Wax Natural Soy Wax Granule for Candle Making"
    );
    expect(normalizeProductTitle("BTMS 50 Emulsifying Wax")).toBe("BTMS 50 Emulsifying Wax");
    expect(
      normalizeProductTitle("3D BEAR CANDLE MOLDS DIY PAINT YOUR OWN HEART BEAR CANDLE")
    ).toBe("3D Bear Candle Molds DIY Paint Your Own Heart Bear Candle");
    expect(
      normalizeProductTitle("PHILIPS HD4934/00 1300W INDUCTION COOKTOP WITH 4KW PROTECTION")
    ).toBe("Philips HD4934/00 1300W Induction Cooktop with 4kW Protection");
  });

  it("strips Rate artifacts and supplier brand mentions like Jindeal, Vedini, Matin", () => {
    expect(normalizeProductTitle("Pop Socket White Rate: 10/-Each Black - Black")).toBe(
      "Pop Socket White Black - Black"
    );
    expect(normalizeProductTitle("Pop Socket White rate-10rs")).toBe("Pop Socket White");
    expect(
      normalizeProductTitle("VEDINI14 Cavity of Different Fruit Chocolate Molds")
    ).toBe("14 Cavity of Different Fruit Chocolate Molds");
    expect(
      normalizeProductTitle("Perfume Solvents Matinol Perfume Base (Perfume Base)")
    ).toBe("Perfume Solvents Perfume Base (Perfume Base)");
  });

  it("is idempotent and handles empty inputs safely", () => {
    const inputs = [
      "4 Cavity Balloon CFM298(own)",
      "Heart Gesture Mold | Small And Big Size | WCM790 | WCM791 (own) - Small / 1",
      "Lakshmi Idol Silicone laxmi Mold own | MLD-ARM596 [own]",
      "WOMEN PREGNANCY CANDLE MOLD | MOTHERS’ DAY GIFT(WCM439 EXPECTING PARENTS))",
    ];
    for (const input of inputs) {
      const once = normalizeProductTitle(input);
      const twice = normalizeProductTitle(once);
      expect(twice).toBe(once);
    }
    expect(normalizeProductTitle("")).toBe("Untitled Product");
    expect(normalizeProductTitle(null)).toBe("Untitled Product");
    expect(normalizeProductTitle(undefined, "Fallback")).toBe("Fallback");
  });
});
