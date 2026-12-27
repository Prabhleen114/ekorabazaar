import fs from "fs";
import path from "path";

export type CompactProductSeoEntry = [string, string, string]; // [seoTitle, seoDescription, imageAlt]

const globalForSeoMeta = globalThis as unknown as {
  __ekoraProductSeoMeta?: Record<string, CompactProductSeoEntry> | null;
};

function loadProductSeoMap(): Record<string, CompactProductSeoEntry> {
  if (globalForSeoMeta.__ekoraProductSeoMeta) {
    return globalForSeoMeta.__ekoraProductSeoMeta;
  }
  try {
    const filePath = path.join(/*turbopackIgnore: true*/ process.cwd(), "src", "lib", "data", "product-seo-metadata.json");
    if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
      globalForSeoMeta.__ekoraProductSeoMeta = {};
      return globalForSeoMeta.__ekoraProductSeoMeta;
    }
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    globalForSeoMeta.__ekoraProductSeoMeta = parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    globalForSeoMeta.__ekoraProductSeoMeta = {};
  }
  return globalForSeoMeta.__ekoraProductSeoMeta!;
}

/**
 * Lazy server-only lookup for persisted catalogue SEO metadata ([title, description, imageAlt]).
 * Zero runtime AI calls and zero client bundle footprint.
 */
export function getPersistedProductSeoMeta(
  productId: string | number | null | undefined
): { title: string; description: string; imageAlt: string } | null {
  if (productId === null || productId === undefined) return null;
  const entry = loadProductSeoMap()[String(productId)];
  if (!Array.isArray(entry) || entry.length < 3) return null;
  return {
    title: String(entry[0] || ""),
    description: String(entry[1] || ""),
    imageAlt: String(entry[2] || ""),
  };
}

export function resetProductSeoMetaCache() {
  globalForSeoMeta.__ekoraProductSeoMeta = null;
}
