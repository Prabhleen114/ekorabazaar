import { getProductApplicationSubtext } from "./catalog-subtext";
import { normalizeProductTitle } from "./product-title";

const MOLD_TERM_RE = /\bmoulds?|\bmolds?/i;
const MOLD_BOILERPLATE_RE =
  /silicone mold designed for baking|multi-specification jewelry silicone mold|silicone mold/i;
const GENERIC_CREATOR_BOILERPLATE_RE =
  /sourced directly for creators|perfect for your next creative project/i;
const CULINARY_PRODUCT_RE =
  /culinary|fondant|baking|chocolate|candy|cake|food|flavor|flavour|edible|mousse|dessert|jelly|gummy|lollipop|macaron|pastry|bread|cookie/i;

/**
 * Returns true if the product title or category legitimately represents a mould/mold product.
 */
export function isMoldProduct(title?: string | null, category?: string | null): boolean {
  return MOLD_TERM_RE.test(`${title || ""} ${category || ""}`);
}

/**
 * Returns true if the product legitimately represents a culinary / food-contact item.
 */
export function isCulinaryProduct(title?: string | null, category?: string | null): boolean {
  return CULINARY_PRODUCT_RE.test(`${title || ""} ${category || ""}`);
}

/**
 * Detects recycled Shopify silicone-mold boilerplate copy attached to non-mold products.
 */
export function isWrongMoldBoilerplate(
  description?: string | null,
  title?: string | null,
  category?: string | null
): boolean {
  const clean = String(description || "").trim();
  if (!clean) return false;
  if (!MOLD_BOILERPLATE_RE.test(clean)) return false;
  return !isMoldProduct(title, category);
}

/**
 * Detects repetitive template/boilerplate descriptions that lack product-specific value.
 */
export function isGenericBoilerplateDescription(
  description?: string | null,
  title?: string | null,
  category?: string | null
): boolean {
  const clean = String(description || "").trim();
  if (!clean) return true;
  if (GENERIC_CREATOR_BOILERPLATE_RE.test(clean)) return true;
  if (/^premium food-grade silicone mold designed for baking, diy crafting, resin art/i.test(clean)) {
    return true;
  }
  if (/^high-durability silicone mold for eco-resin, jesmonite, concrete, and plaster casting\.?$/i.test(clean)) {
    return true;
  }
  return isWrongMoldBoilerplate(clean, title, category);
}

/**
 * Strips unsupported "food-grade" claims from non-culinary product descriptions.
 */
export function sanitizeUnsupportedClaims(
  description: string,
  title?: string | null,
  category?: string | null
): string {
  if (!description) return "";
  if (isCulinaryProduct(title, category)) return description;
  return description
    .replace(/\bfood[- ]?grade\s+silicone\b/gi, "flexible silicone")
    .replace(/\bfood[- ]?grade\b/gi, "studio-grade")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Resolves an accurate, category-appropriate product description by stripping
 * mismatched silicone-mold boilerplate and unsupported food-grade claims,
 * falling back to truthful commercial copy when empty or generic.
 */
export function resolveCleanProductDescription(product: {
  title?: string | null;
  name?: string | null;
  category?: string | null;
  department?: string | null;
  description?: string | null;
}): string {
  const cleanTitle = normalizeProductTitle(
    String(product.title || product.name || "Wholesale Craft Supply"),
    "Wholesale Craft Supply"
  );
  const category = String(product.category || "").trim();
  const rawDesc = String(product.description || "")
    .replace(/\b(?:VEDINI|JINDEAL|MATINIMPEX|MATINOL|MATIN)(?=\d|\b)\s*/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (
    rawDesc &&
    rawDesc.length >= 20 &&
    !isWrongMoldBoilerplate(rawDesc, cleanTitle, category) &&
    !GENERIC_CREATOR_BOILERPLATE_RE.test(rawDesc)
  ) {
    return sanitizeUnsupportedClaims(rawDesc, cleanTitle, category);
  }

  const subtext = getProductApplicationSubtext(category || undefined, product.department || undefined);
  const catPrefix = category ? `${category}: ` : "";
  return `${catPrefix}${cleanTitle} — ${subtext}. Available in trial packs and wholesale quantities across India with GST invoicing on Ekora Bazaar.`;
}
