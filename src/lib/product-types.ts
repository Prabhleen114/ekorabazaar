export type SortKey =
  | "recommended"
  | "price_asc"
  | "price_desc"
  | "discount_desc"
  | "newest";

export interface NormalizedProduct {
  id: string;
  name: string;
  category: string;
  department?: string;
  disciplines?: string[];
  auditDomain?: string;
  auditSubdomain?: string;
  discoveryCues?: string[];
  price: number; // In Rupees
  mrp?: number | null; // Optional MRP in Rupees
  image: string;
  inStock: boolean;
  bulkDiscountAvailable: boolean;
  maxDiscount: number;
  description?: string;
  tags?: string[];
  packagingUnit?: string | null;
  tiers?: Array<{ minQty?: number; maxQty?: number | null; price: number | string; discountPct?: number; [key: string]: unknown }>;
  variants?: Array<{ id?: string; size?: string; price: number; tiers?: unknown[]; inStock?: boolean; image?: string; [key: string]: unknown }>;
  isQuoteOnly?: boolean;
  displayAlias?: string | null;
  availabilityStatus?: string | null;
  availabilityReason?: string | null;
}

/**
 * Normalizes legacy and variant sort query parameters into a canonical SortKey.
 */
export function normalizeSortKey(rawSort?: string | null): SortKey {
  if (!rawSort) return "recommended";
  const s = rawSort.toLowerCase().trim();
  if (s === "new" || s === "latest" || s === "newest") return "newest";
  if (s === "price-asc" || s === "low_to_high" || s === "price_low" || s === "price_asc") return "price_asc";
  if (s === "price-desc" || s === "high_to_low" || s === "price_high" || s === "price_desc") return "price_desc";
  if (s === "discount" || s === "discount_high" || s === "discount_desc") return "discount_desc";
  if (s === "featured" || s === "recommended" || s === "relevance" || s === "default") return "recommended";
  return "recommended";
}
