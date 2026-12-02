import { describe, it, expect } from "vitest";
import * as cheerio from "cheerio";
import formulationsRaw from "@/lib/data/formulations.json";
import { cleanFormulationHtml } from "@/lib/formulation-content";

type Formulation = {
  title: string;
  url: string;
  imageUrl: string;
  excerpt: string;
  content: string;
};

describe("Formulations Content & Link Integrity", () => {
  const formulations = formulationsRaw as Formulation[];

  it("contains no dead /collections/, /pages/, or legacy non-ID /products/<slug> links", () => {
    for (const f of formulations) {
      const html = cleanFormulationHtml(f.content, f.title);
      const $ = cheerio.load(html);
      $("a[href]").each((_, el) => {
        const href = $(el).attr("href") || "";
        expect(href, `Dead /collections/ link in ${f.url}`).not.toContain("/collections/");
        expect(href, `Dead /pages/ link in ${f.url}`).not.toContain("/pages/");
        if (href.includes("/products/")) {
          const slug = href.split("/products/")[1].split(/[?#]/)[0];
          const isValidId =
            /^\d+$/.test(slug) ||
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
          expect(isValidId, `Invalid product slug link ${href} in ${f.url}`).toBe(true);
        }
      });
    }
  });

  it("contains no third-party ASES leaks, legacy Shopify store references, or wrong Instagram handle", () => {
    for (const f of formulations) {
      const cleaned = cleanFormulationHtml(f.content, f.title);
      expect(cleaned, `ASES leak in ${f.url}`).not.toMatch(/\bases\b/i);
      expect(cleaned, `Wrong IG handle in ${f.url}`).not.toContain("@ekora_bazaar");
      expect(cleaned, `Legacy email in ${f.url}`).not.toContain("ecom@ekorabazaar.in");
      expect(cleaned, `Shopify store leak in ${f.url}`).not.toMatch(/shopify store/i);
    }
  });

  it("ensures every embedded formulation image has a non-empty alt attribute", () => {
    for (const f of formulations) {
      const cleaned = cleanFormulationHtml(f.content, f.title);
      const $ = cheerio.load(cleaned);
      $("img").each((_, el) => {
        const alt = ($(el).attr("alt") || "").trim();
        expect(alt.length, `Missing/empty alt on image in ${f.url}`).toBeGreaterThan(0);
      });
    }
  });
});
