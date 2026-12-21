import * as cheerio from "cheerio";
import { getCatalogJsonProducts } from "@/lib/catalog-json";
import { normalizeProductTitle } from "@/lib/product-title";
import { extractPackagingUnitFromProduct } from "@/lib/variants";

export interface FormulationIngredientRule {
  /** Display label shown on the buyable card chip */
  label: string;
  /** Verified product ID in src/lib/data/products.json */
  productId: string;
  /** Case-insensitive whole-word/phrase patterns (longest-first matching applied automatically) */
  patterns: string[];
}

export interface FormulationMatchedProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  image: string;
  inStock: boolean;
  packagingUnit: string | null;
  variants: Array<{ size?: string; price?: number }>;
  matchedLabel: string;
}

/**
 * Curated registry of verified, in-stock, priced ingredients from products.json.
 * Zero false positives (e.g., no matching "sci" to scissors or "sugar" to fragrance oils).
 */
export const FORMULATION_INGREDIENT_RULES: FormulationIngredientRule[] = [
  // Soap & Wash Bases
  { label: "Transparent Soap Base", productId: "7545", patterns: ["transparent soap base", "transparent glycerine soap base", "transparent glycerin soap base", "clear glycerin soap base"] },
  { label: "Goat Milk Soap Base", productId: "ecfd6c96-2776-459e-8d5d-bd6e170faa09", patterns: ["goat milk soap base"] },
  { label: "Shea Butter Soap Base", productId: "4980b879-c657-4312-9331-eebaecab8461", patterns: ["shea butter soap base"] },
  { label: "Charcoal Soap Base", productId: "5aef4dfe-24f6-4378-88b5-c88c144d367b", patterns: ["charcoal soap base", "activated charcoal soap base"] },
  { label: "Aloe Vera Soap Base", productId: "086e314a-02dc-4d6d-8a70-c55065e235fa", patterns: ["aloe vera soap base"] },
  { label: "Honey Soap Base", productId: "96d38259-e1f8-49e4-ad37-99e7dc8a5dc1", patterns: ["honey soap base"] },
  { label: "Coconut Milk Soap Base", productId: "3fdd24d4-151b-4259-ad3a-08b1883bd998", patterns: ["coconut milk soap base"] },
  { label: "Ubtan Soap Base", productId: "2411", patterns: ["ubtan soap base"] },
  { label: "Sulfate-Free Shampoo Base", productId: "15c8c988-2db3-4d79-a266-86b7a0c7065e", patterns: ["shampoo base"] },
  { label: "Sulfate-Free Face Wash Base", productId: "947", patterns: ["face wash base", "facewash base"] },
  { label: "Plain Lotion Base", productId: "64c3dfc8-d68b-4ab3-9ae9-3f794b10637e", patterns: ["lotion base"] },
  { label: "Foaming Gel Scrub Base", productId: "bdf9cee4-d9b6-489a-a86e-01efb3a45d71", patterns: ["scrub base", "gel scrub base"] },
  { label: "Papaya Gel Base", productId: "4211d544-b92f-42e8-8641-3c14517193d6", patterns: ["papaya gel base", "papaya enzyme"] },

  // Actives & Vitamins
  { label: "Alpha Arbutin", productId: "2800", patterns: ["alpha arbutin", "alpha-arbutin"] },
  { label: "Ethyl Ascorbic Acid", productId: "4937", patterns: ["ethyl ascorbic acid", "3-o-ethyl ascorbic acid", "vitamin c"] },
  { label: "L-Ascorbic Acid", productId: "5609", patterns: ["l-ascorbic acid", "ascorbic acid"] },
  { label: "Niacinamide", productId: "6151", patterns: ["niacinamide"] },
  { label: "Hyaluronic Acid", productId: "5498", patterns: ["hyaluronic acid", "sodium hyaluronate"] },
  { label: "D-Panthenol (Pro-Vitamin B5)", productId: "2807", patterns: ["d-panthenol", "dl-panthenol", "panthenol", "pro vitamin b5", "pro-vitamin b5"] },
  { label: "Allantoin Powder", productId: "2779", patterns: ["allantoin"] },
  { label: "Vitamin E Oil", productId: "164ff45e-9b9d-4359-a948-5814fe1e6ec2", patterns: ["vitamin e oil", "vitamin e", "tocopherol"] },
  { label: "Olive Squalane", productId: "2798", patterns: ["olive squalane", "squalane"] },

  // Surfactants, Emulsifiers & Conditioning Agents
  { label: "Sodium Cocoyl Isethionate (SCI)", productId: "2747", patterns: ["sodium cocoyl isethionate", "sci powder", "sci noodles"] },
  { label: "Decyl Glucoside", productId: "4737", patterns: ["decyl glucoside"] },
  { label: "Cocamidopropyl Betaine (CAPB)", productId: "4501", patterns: ["cocamidopropyl betaine", "coco betaine", "cocobetaine", "capb"] },
  { label: "BTMS-50", productId: "4042", patterns: ["btms-50", "btms 50", "behentrimonium methosulfate"] },
  { label: "Polyquaternium-7", productId: "6493", patterns: ["polyquaternium-7", "polyquaternium 7"] },
  { label: "Olivem 1000 Emulsifier", productId: "f39658db-466a-488a-9e26-83e6461de218", patterns: ["olivem 1000", "olivem-1000"] },
  { label: "Polysorbate 80", productId: "2802", patterns: ["polysorbate 80", "polysorbate-80"] },
  { label: "Polysorbate 20", productId: "72fcf694-3e84-4900-a92d-c0ea29a47a48", patterns: ["polysorbate 20", "polysorbate-20"] },
  { label: "Stearic Acid", productId: "2928", patterns: ["stearic acid"] },
  { label: "Cetyl Alcohol", productId: "2820", patterns: ["cetyl alcohol"] },

  // Thickeners, Humectants, Solvents & pH Adjusters
  { label: "Xanthan Gum", productId: "2801", patterns: ["xanthan gum"] },
  { label: "Carbopol 940", productId: "2803", patterns: ["carbopol 940", "carbomer"] },
  { label: "Glycerin", productId: "5188", patterns: ["vegetable glycerine", "vegetable glycerin", "glycerine", "glycerin"] },
  { label: "Propylene Glycol", productId: "6600", patterns: ["propylene glycol"] },
  { label: "Citric Acid", productId: "4ec5b58a-2f91-44cc-b150-e98da5543e49", patterns: ["citric acid"] },
  { label: "Distilled Water", productId: "2808", patterns: ["distilled water", "dm water", "deionized water"] },

  // Preservatives
  { label: "Phenoxyethanol", productId: "535d50ad-6341-487c-95b3-ef2a2b7039f0", patterns: ["phenoxyethanol"] },
  { label: "Geogard ECT Preservative", productId: "20097ccc-0271-4b24-9f53-91decdb6d75b", patterns: ["geogard ect", "geogard"] },
  { label: "Sodium Benzoate", productId: "0ebc86d9-512b-4acb-8124-45a2b5c7b885", patterns: ["sodium benzoate"] },
  { label: "Potassium Sorbate", productId: "28774800-ba0c-482f-a5b0-bba879ee822f", patterns: ["potassium sorbate"] },

  // Botanical Oils, Butters, Hydrosols & Clays
  { label: "Shea Butter (Refined)", productId: "7005", patterns: ["shea butter"] },
  { label: "Cocoa Butter", productId: "2402", patterns: ["cocoa butter"] },
  { label: "Mango Butter", productId: "375", patterns: ["mango butter"] },
  { label: "Jojoba Carrier Oil", productId: "5557", patterns: ["jojoba oil", "jojoba"] },
  { label: "Sweet Almond Oil", productId: "7367", patterns: ["sweet almond oil", "almond oil"] },
  { label: "Extra Virgin Coconut Oil", productId: "3042", patterns: ["coconut oil"] },
  { label: "Castor Oil (Cold Pressed)", productId: "45c98e4a-eee4-46ec-8a09-4e4c8a01cf92", patterns: ["castor oil"] },
  { label: "Aloe Vera Gel", productId: "ee444a7c-c908-4016-a69d-ea2fa35c2441", patterns: ["aloe vera gel", "aloe vera juice"] },
  { label: "Rose Water (Hydrosol)", productId: "ce9db8df-6eca-443c-8456-eb1798a407d6", patterns: ["rose hydrosol", "rose water"] },
  { label: "Kaolin Clay", productId: "5577", patterns: ["kaolin clay"] },
  { label: "Bentonite Clay", productId: "3857", patterns: ["bentonite clay"] },
  { label: "Beetroot Powder", productId: "2952", patterns: ["beetroot powder", "beetroot extract"] },

  // Essential & Flavour Oils
  { label: "Natural Lemon Essential Oil", productId: "485", patterns: ["lemon essential oil", "lemon oil"] },
  { label: "Lemongrass Essential Oil", productId: "486", patterns: ["lemongrass essential oil"] },
  { label: "Lavender Essential Oil", productId: "487", patterns: ["lavender essential oil"] },
  { label: "Tea Tree Essential Oil", productId: "488", patterns: ["tea tree essential oil"] },
  { label: "Rosemary Essential Oil", productId: "489", patterns: ["rosemary essential oil"] },
  { label: "Peppermint Essential Oil", productId: "490", patterns: ["peppermint essential oil"] },
  { label: "Sandalwood Fragrance Oil", productId: "635", patterns: ["sandalwood essential oil", "sandalwood fragrance oil", "sandalwood oil"] },
  { label: "Bergamot Fragrance Oil", productId: "8004", patterns: ["bergamot essential oil", "bergamot oil"] },
  { label: "Blueberry Flavour Oil", productId: "aad8bf61-6e4e-4885-b89a-6b0806587820", patterns: ["blueberry extract", "blueberry fragrance", "blueberry oil"] },
  { label: "Sodium Hydroxide (Lye)", productId: "59df726d-474e-448d-bf9a-3c56b984ebc0", patterns: ["sodium hydroxide", "naoh", "lye"] },
];

type ExpandedPattern = {
  pattern: string;
  regex: RegExp;
  rule: FormulationIngredientRule;
};

let _compiledPatterns: ExpandedPattern[] | null = null;
function getCompiledPatterns(): ExpandedPattern[] {
  if (_compiledPatterns) return _compiledPatterns;
  const rows: ExpandedPattern[] = [];
  for (const rule of FORMULATION_INGREDIENT_RULES) {
    for (const pat of rule.patterns) {
      const escaped = pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // Match whole words/phrases cleanly so "glycerin" doesn't match mid-word
      const regex = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i");
      rows.push({ pattern: pat, regex, rule });
    }
  }
  // Longest phrases first so "shea butter soap base" wins over "shea butter"
  rows.sort((a, b) => b.pattern.length - a.pattern.length);
  _compiledPatterns = rows;
  return rows;
}

type RawCatalogRecord = {
  id?: string | number;
  name?: string;
  title?: string;
  category?: string;
  price?: number | string;
  image?: string;
  imageUrl?: string;
  inStock?: boolean;
  isQuoteOnly?: boolean;
  variants?: Array<{ size?: string; price?: number }>;
  packagingUnit?: string | null;
};

let _catalogById: Map<string, RawCatalogRecord> | null = null;
function getBuyableCatalogById(): Map<string, RawCatalogRecord> {
  if (_catalogById) return _catalogById;
  const map = new Map<string, RawCatalogRecord>();
  for (const raw of getCatalogJsonProducts() as RawCatalogRecord[]) {
    const id = String(raw.id ?? "").trim();
    const price = typeof raw.price === "number" ? raw.price : parseFloat(String(raw.price || "0"));
    if (!id || Number.isNaN(price) || price <= 0 || raw.isQuoteOnly === true || raw.inStock === false) {
      continue;
    }
    map.set(id, raw);
  }
  _catalogById = map;
  return map;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Turns the first mention of verified buyable ingredients inside formulation prose
 * into real `/products/<id>` links without touching existing anchors, headings, or code.
 */
export function injectBuyableLinksIntoHtml(
  cleanedHtml: string,
  maxLinks: number = 14
): string {
  if (!cleanedHtml) return "";
  const catalogMap = getBuyableCatalogById();
  const patterns = getCompiledPatterns().filter((p) => catalogMap.has(p.rule.productId));
  if (patterns.length === 0) return cleanedHtml;

  const $ = cheerio.load(cleanedHtml, null, false);
  const linkedProductIds = new Set<string>();
  let linksAdded = 0;

  const SKIP_TAGS = new Set(["a", "h1", "h2", "h3", "h4", "script", "style", "code", "pre", "button"]);

  type WalkableNode = {
    type?: string;
    name?: string;
    data?: string;
    children?: WalkableNode[];
  };

  const walk = (node: WalkableNode) => {
    if (linksAdded >= maxLinks) return;
    if (node.type === "tag") {
      if (SKIP_TAGS.has(String(node.name || "").toLowerCase())) return;
      const children = [...(node.children || [])];
      for (const child of children) {
        walk(child);
        if (linksAdded >= maxLinks) return;
      }
      return;
    }
    if (node.type !== "text") return;

    const text = String(node.data || "");
    if (!text.trim() || text.trim().length < 3) return;

    for (const entry of patterns) {
      if (linksAdded >= maxLinks) break;
      if (linkedProductIds.has(entry.rule.productId)) continue;

      const match = entry.regex.exec(text);
      if (!match) continue;

      const idx = match.index;
      const matchedText = match[0];
      const before = text.slice(0, idx);
      const after = text.slice(idx + matchedText.length);
      const href = `/products/${encodeURIComponent(entry.rule.productId)}`;
      const titleAttr = escapeHtml(`Buy ${entry.rule.label} on Ekora Bazaar`);

      $(node as never).replaceWith(
        `${escapeHtml(before)}<a href="${href}" title="${titleAttr}" class="buyable-ingredient-link">${escapeHtml(matchedText)}</a>${escapeHtml(after)}`
      );
      linkedProductIds.add(entry.rule.productId);
      linksAdded++;
      return;
    }
  };

  const roots = [...($.root().contents().toArray())] as unknown as WalkableNode[];
  for (const rootNode of roots) {
    walk(rootNode);
    if (linksAdded >= maxLinks) break;
  }

  return $.html();
}

/**
 * Returns real, buyable catalog products matching ingredients mentioned in a formulation.
 */
export function getMatchedFormulationProducts(
  formulation: { title: string; excerpt?: string; content: string },
  limit: number = 8
): FormulationMatchedProduct[] {
  const catalogMap = getBuyableCatalogById();
  const textOnly = cheerio
    .load(`${formulation.title} ${formulation.excerpt || ""} ${formulation.content}`, null, false)
    .text();

  const seenIds = new Set<string>();
  const results: FormulationMatchedProduct[] = [];

  for (const entry of getCompiledPatterns()) {
    if (results.length >= limit) break;
    const pid = entry.rule.productId;
    if (seenIds.has(pid)) continue;
    const raw = catalogMap.get(pid);
    if (!raw) continue;
    if (!entry.regex.test(textOnly)) continue;

    const price = typeof raw.price === "number" ? raw.price : parseFloat(String(raw.price || "0"));
    const variants = Array.isArray(raw.variants) ? raw.variants : [];
    const img = raw.image || raw.imageUrl || "/og-image.jpg";

    seenIds.add(pid);
    results.push({
      id: pid,
      name: normalizeProductTitle(raw.name || raw.title || entry.rule.label),
      category: raw.category || "Cosmetic Raw Materials",
      price,
      image: img,
      inStock: raw.inStock !== false,
      packagingUnit: extractPackagingUnitFromProduct(null, raw as Record<string, unknown>, undefined),
      variants,
      matchedLabel: entry.rule.label,
    });
  }

  return results;
}
