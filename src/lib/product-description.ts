import { getProductApplicationSubtext } from "@/lib/catalog-subtext";
import { normalizeProductTitle } from "@/lib/product-title";

const MOLD_TERM_RE = /\bmoulds?|\bmolds?/i;
const MOLD_BOILERPLATE_RE =
  /silicone mold designed for baking|multi-specification jewelry silicone mold|silicone mold/i;

/**
 * Returns true if the product title or category legitimately represents a mould/mold product.
 */
export function isMoldProduct(title?: string | null, category?: string | null): boolean {
  return MOLD_TERM_RE.test(`${title || ""} ${category || ""}`);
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
 * Resolves an accurate, category-appropriate product description by stripping
 * mismatched silicone-mold boilerplate from non-mold products and falling back
 * to truthful commercial copy when empty.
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

  if (rawDesc && rawDesc.length >= 20 && !isWrongMoldBoilerplate(rawDesc, cleanTitle, category)) {
    return rawDesc;
  }

  const subtext = getProductApplicationSubtext(category || undefined, product.department || undefined);
  const catPrefix = category ? `${category}: ` : "";
  return `${catPrefix}${cleanTitle} — ${subtext}. Available in trial packs and wholesale quantities across India with GST invoicing on Ekora Bazaar.`;
}
