import { describe, it, expect } from "vitest";
import { getCategoryFaqs, getWholesaleCategoryFaqs, getFormulationFaqs } from "@/lib/faqs";
import { getAllWholesaleDefinitions } from "@/lib/fragrance-collections";

describe("Category & Product FAQ Routing Accuracy", () => {
  it("never assigns candle wax FAQs to jars, moulds, or candle fragrance oils", () => {
    const nonWaxCandleCategories = [
      "Candle Jars & Containers",
      "Candle & Pillar Moulds",
      "Candle Fragrance Oils",
      "Candle & Soap Making",
    ];

    for (const label of nonWaxCandleCategories) {
      const faqs = getWholesaleCategoryFaqs(label);
      const joined = faqs.map((f) => `${f.question} ${f.answer}`).join(" ").toLowerCase();
      expect(joined, `${label} received candle wax FAQs`).not.toContain("25kg bulk wax");
      expect(joined, `${label} received soy wax melting FAQs`).not.toContain("container soy wax and pillar soy wax");
    }
  });

  it("never assigns melt-and-pour soap base FAQs to soap moulds, tools, or soap fragrance oils", () => {
    const nonBaseSoapCategories = [
      "Soap & Bar Moulds",
      "Soap Making Tools",
      "Soap Making Fragrance Oils",
      "Skincare & Body Bases",
      "Haircare & Wash Bases",
    ];

    for (const label of nonBaseSoapCategories) {
      const faqs = getWholesaleCategoryFaqs(label);
      const joined = faqs.map((f) => `${f.question} ${f.answer}`).join(" ").toLowerCase();
      expect(joined, `${label} received soap base FAQs`).not.toContain("melt-and-pour bases");
      expect(joined, `${label} received soap base sweat FAQs`).not.toContain("soap bases sweat");
    }
  });

  it("assigns accurate product-level FAQs for essential oils, moulds, jars, and tools", () => {
    const eoFaqs = getCategoryFaqs("Turmeric Root Essential Oil", "Essential Oils");
    expect(eoFaqs.some((f) => /dermal dilution|essential oil/i.test(f.question + f.answer))).toBe(true);
    expect(eoFaqs.some((f) => /cold-pressed carrier oils/i.test(f.answer))).toBe(false);

    const jarFaqs = getCategoryFaqs("Frosted Candle Jar 200ml", "Candle Jars & Containers");
    expect(jarFaqs.some((f) => /melting point|25kg/i.test(f.question + f.answer))).toBe(false);

    const waxMoldFaqs = getCategoryFaqs("Wax Melt Silicone Mold 6 Cavity", "Candle & Pillar Moulds");
    expect(waxMoldFaqs.some((f) => /silicone mould/i.test(f.question))).toBe(true);
    expect(waxMoldFaqs.some((f) => /25kg/i.test(f.question))).toBe(false);
  });

  it("produces non-empty FAQs for all 42 wholesale categories and removes ASES leaks from formulation FAQs", () => {
    for (const def of getAllWholesaleDefinitions()) {
      const faqs = getWholesaleCategoryFaqs(def.label);
      expect(faqs.length).toBeGreaterThanOrEqual(3);
    }

    const formFaqs = getFormulationFaqs("Vitamin C Serum", "Serum");
    expect(JSON.stringify(formFaqs)).not.toMatch(/ases/i);
  });
});
