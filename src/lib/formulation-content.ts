import * as cheerio from "cheerio";

const COLLECTION_ROUTE_MAP: Record<string, string | null> = {
  "personal-care": "/shop?department=Personal%20Care%20%26%20Cosmetic%20Studio",
  "personal-care/body-butters": "/wholesale/raw-butters-carrier-oils",
  "emollients": "/wholesale/raw-butters-carrier-oils",
  "colour-cosmetics": "/wholesale/micas-pigments",
  "colours": "/wholesale/micas-pigments",
  "colours-powder-water-soluble": "/wholesale/micas-pigments",
  "colours-liquid-water-soluble-low-viscocity": "/wholesale/micas-pigments",
  "colours-food-oil-dispersible": "/wholesale/micas-pigments",
  "pigments-inorganic": "/wholesale/micas-pigments",
  "colours-plant-origin": "/wholesale/micas-pigments",
  "colours-water-soluble-industrial": "/wholesale/micas-pigments",
  "cosmetic-actives": "/wholesale/cosmetic-preservatives-chemicals",
  "just-chemicals": "/wholesale/cosmetic-preservatives-chemicals",
  "cosmetic-thickeners": "/wholesale/cosmetic-preservatives-chemicals",
  "surfactants": "/wholesale/cosmetic-preservatives-chemicals",
  "solubilizers": "/wholesale/cosmetic-preservatives-chemicals",
  "cosmetic-preservatives": "/wholesale/cosmetic-preservatives-chemicals",
  "proteins": "/wholesale/cosmetic-preservatives-chemicals",
  "proteins-and-vitamins": "/wholesale/cosmetic-preservatives-chemicals",
  "cosmetic-waxes": "/wholesale/candle-waxes-additives",
  "cosmetic-clays": "/wholesale/body-facial-scrubs",
  "cosmetic-beads": "/wholesale/body-facial-scrubs",
  "soap-base": "/wholesale/artisan-soap-bases",
  "hair-care": "/wholesale/haircare-wash-bases",
  "flavours-and-fragrances": "/wholesale/food-grade-flavor-oils",
  // Non-catalog legacy Shopify collections: unwrap to plain text
  "nail-polish-ingredients": null,
  "detergent": null,
  "cleaning-chemicals": null,
  "cleaning-formulations": null,
  "laundary-chemicals": null,
  "amino-acids": null,
  "food-antioxidants": null,
  "food-colours": null,
  "food-chemicals": null,
  "flavour-enhancer": null,
  "food-emulsifiers": null,
  "health-minerals": null,
  "food-presrvatives": null,
  "food-proteins": null,
  "food-thickeners": null,
  "herbal-fruit-and-vegetable-powders-natural": null,
  "neutraceutical-ingredients": null,
};

const LEGACY_PRODUCT_SLUG_MAP: Record<string, string | null> = {
  "arbutin": "/products/2800",
  "distilled-water": "/products/2808",
  "sodium-benzoate": "/products/2898",
  "potassium-sorbate": "/products/2898",
  "polysorbate-80": "/products/2802",
  "allantoin": "/products/2779",
  "glycerine-99-5": "/products/3015",
  "vegetable-glycerine": "/wholesale/raw-butters-carrier-oils",
  "green-tea-extract-liquid-distillate-10-1-alcohol-free": "/products/2879",
  "decyl-glucoside": "/products/2722",
  "cocobetaine": "/products/2910",
  "xanthan-gum": "/products/2801",
  "oil-bergamot": "/products/2827",
  "btms-50": "/products/2780",
  "polyquaternium-7": "/products/6493",
  "stearic-acid": "/products/2928",
  "niacinamide": "/products/2783",
  "rose-water-natural": "/wholesale/hydrosols-floral-waters",
  "fragrance-vanilla": "/wholesale/skin-safe-fragrances",
};

/**
 * Normalizes formulation HTML from legacy catalog imports:
 * - Rewrites legacy Shopify /collections/* and /products/<slug> links to valid Ekora routes or plain text
 * - Scrubs third-party brand leaks (ASES Chemical Works, legacy emails, @ekora_bazaar)
 * - Ensures all embedded images carry descriptive alt attributes
 */
export function cleanFormulationHtml(rawHtml: string, formulationTitle: string): string {
  if (!rawHtml) return "";

  let html = rawHtml
    // Brand & contact normalization
    .replace(/ecom@ekorabazaar\.in/gi, "ekorabazaar@gmail.com")
    .replace(/@ekora_bazaar\b/gi, "@ekorabazaar")
    .replace(/#ases\b/gi, "#ekorabazaar")
    .replace(/\bAses Preserve PHEHG\b/gi, "Broad-Spectrum Phenoxyethanol & Ethylhexylglycerin (PHEHG)")
    .replace(/\bAses Preserve 9010\b/gi, "Phenoxyethanol & Ethylhexylglycerin (9010)")
    .replace(/\bASES Chemical Works,\s*Jodhpur\s*—\s*one of India's oldest chemical and cosmetic raw material suppliers,\s*established in 1942\./gi, "Ekora Bazaar.")
    .replace(/\bfrom ASES Chemical Works\b/gi, "on Ekora Bazaar")
    .replace(/\bASES Chemical Works supplies\b/gi, "Ekora Bazaar supplies")
    .replace(/\bASES Chemical Works stocks\b/gi, "Ekora Bazaar stocks")
    .replace(/\bASES Chemical Works\b/gi, "Ekora Bazaar")
    .replace(/\bAll ASES melt and pour soap bases\b/gi, "Our melt and pour soap bases")
    .replace(/\bThe ASES soap base range\b/gi, "The Ekora Bazaar soap base range")
    .replace(/\bin the ASES range\b/gi, "in our soap base range")
    .replace(/\ball six ASES bases\b/gi, "all six soap bases")
    .replace(/\bAre ASES soap bases\b/gi, "Are Ekora Bazaar soap bases")
    .replace(/\bASES\b/g, "Ekora Bazaar")
    .replace(/\bour\s+<a([^>]*)>Shopify store<\/a>/gi, "<a$1>Ekora Bazaar store</a>")
    .replace(/\bShopify store\b/gi, "Ekora Bazaar store");

  const $ = cheerio.load(html, null, false);

  // Remove legacy "About ASES Chemical Works" / "About Ekora Bazaar" boilerplate bio block from soap base guide
  $("h2").each((_, el) => {
    const text = $(el).text().trim();
    if (/^About (?:ASES Chemical Works|Ekora Bazaar)$/i.test(text)) {
      const nextP = $(el).next("p");
      if (nextP.length && /4th-generation chemical|established in 1942/i.test(nextP.text())) {
        nextP.remove();
        $(el).remove();
      }
    }
  });

  // Rewrite or unwrap legacy links
  $("a[href]").each((_, el) => {
    const rawHref = ($(el).attr("href") || "").trim();
    if (!rawHref) {
      $(el).replaceWith($(el).html() || $(el).text());
      return;
    }

    let pathname = "";
    try {
      const parsed = rawHref.startsWith("http")
        ? new URL(rawHref)
        : new URL(rawHref, "https://ekorabazaar.in");
      if (parsed.hostname !== "ekorabazaar.in" && parsed.hostname !== "www.ekorabazaar.in") {
        // Unwrap any leaked external Shopify domain links
        if (/ases|myshopify/i.test(parsed.hostname)) {
          $(el).replaceWith($(el).text());
        }
        return;
      }
      pathname = parsed.pathname.replace(/\/+$/, "");
    } catch {
      $(el).replaceWith($(el).text());
      return;
    }

    if (pathname.startsWith("/collections/")) {
      const key = pathname.slice("/collections/".length).toLowerCase();
      const mapped = COLLECTION_ROUTE_MAP[key];
      if (mapped) {
        $(el).attr("href", mapped);
      } else {
        $(el).replaceWith($(el).text());
      }
      return;
    }

    if (pathname.startsWith("/pages/")) {
      $(el).replaceWith($(el).text());
      return;
    }

    if (pathname.startsWith("/products/")) {
      const seg = pathname.slice("/products/".length);
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg);
      const isNumeric = /^\d+$/.test(seg);
      if (!isUuid && !isNumeric) {
        const mapped = LEGACY_PRODUCT_SLUG_MAP[seg.toLowerCase()];
        if (mapped) {
          $(el).attr("href", mapped);
        } else {
          $(el).replaceWith($(el).text());
        }
      } else {
        $(el).attr("href", `/products/${seg}`);
      }
      return;
    }

    if (rawHref === "https://ekorabazaar.in" || rawHref === "https://ekorabazaar.in/") {
      $(el).attr("href", "/shop");
    }
  });

  // Ensure every image inside formulation content has a non-empty descriptive alt
  let imgIdx = 0;
  $("img").each((_, el) => {
    imgIdx++;
    const currentAlt = ($(el).attr("alt") || "").trim();
    if (!currentAlt) {
      $(el).attr("alt", `${formulationTitle} — formulation process step ${imgIdx}`);
    }
    if (!$(el).attr("loading")) {
      $(el).attr("loading", "lazy");
    }
  });

  return $.html();
}
