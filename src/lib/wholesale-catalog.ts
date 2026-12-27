import { normalizeProductBasePriceToINR, normalizeProductMrpToINR } from "@/lib/pricing";
import { extractPackagingUnitFromProduct, resolveProductVariantsAndUnit } from "@/lib/variants";
import { normalizeProductTitle } from "@/lib/product-title";

export interface WholesaleCategoryFilterSpec {
  id: string;
  label: string;
  includeCategories?: string[];
  titleMatchPatterns?: string[];
  auditDomain?: string;
  auditSubdomain?: string;
}

export interface ReconciledWholesaleProduct {
  id: string;
  title: string;
  category: string | null;
  price: number;
  customerPrice?: number | null;
  mrp?: number | null;
  source?: string | null;
  imageUrl?: string | null;
  wholesaleTiers?: any;
  variants?: any[];
  packagingUnit?: string | null;
  isQuoteOnly?: boolean;
  _isINR?: boolean;
  currency?: string;
}

export function normalizeWholesaleCategoryKey(cat: string | null | undefined): string {
  if (!cat) return "";
  return cat.trim().toLowerCase();
}

/**
 * Reconciles eligible published DB rows with eligible static catalog JSON items for a
 * wholesale collection, ensuring partial DB coverage never hides verified static listings
 * while respecting DB suppressions (unpublished/inactive/inactive-seller/recategorized rows),
 * deprecated IDs, and deleted tombstones.
 */
export function reconcileWholesaleCategoryProducts(params: {
  categoryObj: WholesaleCategoryFilterSpec;
  eligibleDbRows: any[];
  suppressedOrMovedDbIds: Set<string>;
  catalogJsonProducts: any[];
  catalogJsonById: Map<string, any>;
  deletedIds: Set<string>;
  isDeprecatedId: (id: string) => boolean;
  getAuditMeta?: (id: string) => { domain: string; subdomain: string } | null;
  searchQuery?: string;
  page?: number;
  pageSize?: number;
}): {
  items: ReconciledWholesaleProduct[];
  total: number;
  page: number;
  totalPages: number;
} {
  const {
    categoryObj,
    eligibleDbRows,
    suppressedOrMovedDbIds,
    catalogJsonProducts,
    catalogJsonById,
    deletedIds,
    isDeprecatedId,
    getAuditMeta,
    searchQuery,
    page = 1,
    pageSize = 36,
  } = params;

  const isAuditScoped = Boolean(categoryObj.auditDomain || categoryObj.auditSubdomain);
  const matchesAuditScope = (pid: string): boolean => {
    if (!isAuditScoped) return true;
    if (!getAuditMeta) return false;
    const meta = getAuditMeta(pid);
    if (!meta) return false;
    if (categoryObj.auditDomain && meta.domain.toLowerCase() !== categoryObj.auditDomain.toLowerCase()) {
      return false;
    }
    if (categoryObj.auditSubdomain && meta.subdomain.toLowerCase() !== categoryObj.auditSubdomain.toLowerCase()) {
      return false;
    }
    return true;
  };

  const canonicalCategory = normalizeWholesaleCategoryKey(categoryObj.id);
  const categoryList =
    categoryObj.includeCategories && categoryObj.includeCategories.length > 0
      ? categoryObj.includeCategories
      : [categoryObj.id];
  const categorySetLower = new Set(categoryList.map((c) => c.toLowerCase()));
  const patterns = (categoryObj.titleMatchPatterns || []).map((p) => p.toLowerCase());
  const normalizedQuery = searchQuery ? String(searchQuery).trim().toLowerCase() : "";
  const requestedPage = Math.max(1, Number(page) || 1);

  const dbSeenIds = new Set<string>();
  const combined: Array<{ item: ReconciledWholesaleProduct; rawHay: string; inStockPriced: boolean }> = [];

  for (const p of eligibleDbRows) {
    const pid = String(p.id);
    if (isDeprecatedId(pid) || deletedIds.has(pid) || dbSeenIds.has(pid)) continue;
    if (!matchesAuditScope(pid)) continue;
    dbSeenIds.add(pid);

    const effectivePrice = p.customerPrice ?? p.price;
    const isQuoteOnly = p.stock <= 0 || effectivePrice <= 0;
    const catItem = catalogJsonById.get(pid) || null;
    const { tiers, variants, packagingUnit } = resolveProductVariantsAndUnit({
      product: p as unknown as Record<string, unknown>,
      catalogItem: catItem as unknown as Record<string, unknown> | null,
    });
    const resolvedTitle = normalizeProductTitle(p.title);
    const hay = `${p.title || ""} ${resolvedTitle} ${p.category || ""}`.toLowerCase();

    if (normalizedQuery && !hay.includes(normalizedQuery)) continue;

    combined.push({
      item: {
        id: pid,
        title: resolvedTitle,
        category: p.category,
        price: normalizeProductBasePriceToINR(p),
        customerPrice: null,
        mrp: normalizeProductMrpToINR(p),
        source: p.source,
        imageUrl: p.imageUrl || catItem?.image || "/og-image.jpg",
        wholesaleTiers: tiers,
        variants,
        packagingUnit,
        isQuoteOnly,
        _isINR: true,
        currency: "INR",
      },
      rawHay: hay,
      inStockPriced: !isQuoteOnly,
    });
  }

  for (const p of catalogJsonProducts) {
    const pid = String(p.id);
    if (
      isDeprecatedId(pid) ||
      deletedIds.has(pid) ||
      dbSeenIds.has(pid) ||
      suppressedOrMovedDbIds.has(pid)
    ) {
      continue;
    }

    const pCat = normalizeWholesaleCategoryKey(p.category);
    if (isAuditScoped) {
      if (!matchesAuditScope(pid)) continue;
    } else if (!categorySetLower.has(pCat) && pCat !== canonicalCategory && p.category !== categoryObj.label) {
      continue;
    }

    const resolvedTitle = normalizeProductTitle(p.name || p.title);
    const hay = `${p.name || p.title || ""} ${resolvedTitle} ${p.category || ""}`.toLowerCase();
    if (normalizedQuery && !hay.includes(normalizedQuery)) continue;

    const rawPrice = typeof p.price === "number" ? p.price : parseFloat(p.price || "0");
    const isQuoteOnly = p.isQuoteOnly === true || isNaN(rawPrice) || rawPrice <= 0 || p.inStock === false;
    const validTiers = (Array.isArray(p.tiers) ? p.tiers : [])
      .filter((t: any) => t && Number(t.price) > 0)
      .map((t: any) => ({
        ...t,
        price: Math.round(Number(t.price) * 100),
      }));

    combined.push({
      item: {
        id: pid,
        title: resolvedTitle,
        category: p.category,
        price: isQuoteOnly ? 0 : Math.round(rawPrice * 100),
        source: "CATALOG",
        imageUrl: p.image || p.imageUrl || "/og-image.jpg",
        wholesaleTiers: validTiers,
        variants: p.variants || [],
        packagingUnit: extractPackagingUnitFromProduct(
          null,
          p,
          Array.isArray(p.variants) ? p.variants : []
        ),
        isQuoteOnly,
      },
      rawHay: hay,
      inStockPriced: !isQuoteOnly,
    });
  }

  let ordered: ReconciledWholesaleProduct[];
  if (patterns.length > 0) {
    ordered = combined
      .map((entry) => {
        const matchScore = patterns.reduce((acc, pat) => (entry.rawHay.includes(pat) ? acc + 1 : acc), 0);
        const primaryBoost =
          entry.item.category &&
          categoryList[0] &&
          entry.item.category.toLowerCase() === categoryList[0].toLowerCase()
            ? 2
            : 0;
        const stockBoost = entry.inStockPriced ? 5 : 0;
        return {
          item: entry.item,
          score: matchScore + primaryBoost + stockBoost,
        };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.item);
  } else {
    ordered = combined
      .sort((a, b) => Number(b.inStockPriced) - Number(a.inStockPriced))
      .map((x) => x.item);
  }

  const total = ordered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: ordered.slice(start, start + pageSize),
    total,
    page: safePage,
    totalPages,
  };
}
