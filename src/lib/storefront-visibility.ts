const NON_PUBLIC_SELLER_IDS = new Set([
  "EKO-SELL-000001",
]);

const NON_PUBLIC_NAME_RE = /\b(development|dev\s*store|test\s*seller|test\s*store|sandbox|staging|dummy)\b/i;

export interface StorefrontVisibilityInput {
  sellerId: string;
  brandName?: string | null;
  businessName?: string | null;
  accountStatus?: string | null;
  publishedProductCount: number;
}

/**
 * Returns true when a seller record is an internal development, test, or staging account
 * that must never be indexed or linked as a public storefront.
 */
export function isNonPublicDevSeller(
  input: Pick<StorefrontVisibilityInput, "sellerId" | "brandName" | "businessName">,
): boolean {
  const id = input.sellerId.trim();
  if (NON_PUBLIC_SELLER_IDS.has(id)) return true;
  if (/^EKO-TEST-/i.test(id)) return true;

  const combined = `${input.brandName ?? ""} ${input.businessName ?? ""}`.trim();
  if (!combined) return false;
  return NON_PUBLIC_NAME_RE.test(combined);
}

/**
 * Determines whether a seller storefront should appear in sitemaps and carry indexable robots metadata.
 */
export function isIndexableStorefront(input: StorefrontVisibilityInput): boolean {
  if (isNonPublicDevSeller(input)) return false;
  if (input.accountStatus !== "ACTIVE") return false;
  return input.publishedProductCount >= 3;
}
