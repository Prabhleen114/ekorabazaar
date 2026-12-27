/**
 * Single Source of Truth for truthful customer-facing availability states across
 * product cards, product pages, search results, cart, checkout, and JSON-LD schema.
 *
 * Strictly distinguishes:
 *  - IN_STOCK: verified released stock > 0, purchasable now
 *  - MADE_TO_ORDER: active studio/formulation item blended or packed per order (not false OOS)
 *  - TEMPORARILY_UNAVAILABLE: physical lot exists but held pending QC / recount / packaging verification
 *  - QUOTE_ONLY: unresolved pack size or price requiring quotation
 *  - OUT_OF_STOCK: genuinely zero stock with no physical lot, formulation, or quote flow
 */

export type AvailabilityStatus =
  | "IN_STOCK"
  | "MADE_TO_ORDER"
  | "TEMPORARILY_UNAVAILABLE"
  | "QUOTE_ONLY"
  | "OUT_OF_STOCK";

export interface AvailabilityInput {
  id?: string | number | null;
  category?: string | null;
  stock?: number | null;
  inStock?: boolean | null;
  supplierAvailable?: boolean | null;
  isQuoteOnly?: boolean | null;
  price?: number | null;
  hasPhysicalLotHold?: boolean;
  hasApprovedFormulation?: boolean;
  availabilityStatus?: AvailabilityStatus | string | null;
  availabilityReason?: string | null;
}

export interface AvailabilityMeta {
  status: AvailabilityStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
  schemaAvailability: string;
  isPurchasable: boolean;
  isQuoteFlow: boolean;
  reason: string;
}

export const READYMAD_BASE_CATEGORIES = new Set<string>([
  "car diffuser bases",
  "scented reed diffuser bases",
  "ready-to-use attars",
]);

export function isReadymadeBaseCategory(category?: string | null): boolean {
  if (!category) return false;
  return READYMAD_BASE_CATEGORIES.has(category.trim().toLowerCase());
}

export function resolveAvailabilityMeta(input: AvailabilityInput): AvailabilityMeta {
  const explicit = input.availabilityStatus as AvailabilityStatus | undefined;
  const price = Number(input.price ?? 0);
  const stockNum = input.stock === null || input.stock === undefined ? null : Number(input.stock);
  const hasPositiveStock =
    input.inStock === true ||
    (input.inStock !== false && input.supplierAvailable !== false && (stockNum === null || stockNum > 0));

  // 1. Respect explicit non-contradictory statuses from DB/JSON export
  if (explicit === "IN_STOCK" && hasPositiveStock && price > 0 && !input.isQuoteOnly) {
    return {
      status: "IN_STOCK",
      label: "In Stock",
      shortLabel: "In Stock",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      schemaAvailability: "https://schema.org/InStock",
      isPurchasable: true,
      isQuoteFlow: false,
      reason: input.availabilityReason || "Verified stock ready for dispatch",
    };
  }

  if (explicit === "TEMPORARILY_UNAVAILABLE") {
    return {
      status: "TEMPORARILY_UNAVAILABLE",
      label: "Temporarily Unavailable · QC Hold",
      shortLabel: "QC Hold",
      badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
      schemaAvailability: "https://schema.org/OutOfStock",
      isPurchasable: false,
      isQuoteFlow: true,
      reason: input.availabilityReason || "Physical batch logged — awaiting QC release and packaging verification",
    };
  }

  if (explicit === "MADE_TO_ORDER") {
    return {
      status: "MADE_TO_ORDER",
      label: "Made to Order",
      shortLabel: "Made to Order",
      badgeClass: "bg-sky-50 text-sky-900 border-sky-200",
      schemaAvailability: "https://schema.org/BackOrder",
      isPurchasable: false,
      isQuoteFlow: true,
      reason: input.availabilityReason || "Blended to order upon confirmation and lead time check",
    };
  }

  if (explicit === "QUOTE_ONLY") {
    return {
      status: "QUOTE_ONLY",
      label: "Available on Quotation",
      shortLabel: "On Quotation",
      badgeClass: "bg-stone-100 text-stone-800 border-stone-300",
      schemaAvailability: "https://schema.org/OutOfStock",
      isPurchasable: false,
      isQuoteFlow: true,
      reason: input.availabilityReason || "Pack size or bulk pricing confirmed on quotation",
    };
  }

  // 2. Priced & in-stock items are purchasable immediately
  if (hasPositiveStock && price > 0 && !input.isQuoteOnly) {
    return {
      status: "IN_STOCK",
      label: "In Stock",
      shortLabel: "In Stock",
      badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
      schemaAvailability: "https://schema.org/InStock",
      isPurchasable: true,
      isQuoteFlow: false,
      reason: input.availabilityReason || "Ready to ship",
    };
  }

  // 3. Zero-price or explicit quote-only items -> Available on Quotation (never red "Out of Stock")
  if (price <= 0 || input.isQuoteOnly === true) {
    if (input.hasPhysicalLotHold || isReadymadeBaseCategory(input.category)) {
      return {
        status: "TEMPORARILY_UNAVAILABLE",
        label: "Temporarily Unavailable · QC Hold",
        shortLabel: "QC Hold",
        badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
        schemaAvailability: "https://schema.org/OutOfStock",
        isPurchasable: false,
        isQuoteFlow: true,
        reason:
          input.availabilityReason ||
          "Batch logged in House of Ekora studio — awaiting QC release & packaging count before dispatch",
      };
    }
    return {
      status: "QUOTE_ONLY",
      label: "Available on Quotation",
      shortLabel: "On Quotation",
      badgeClass: "bg-stone-100 text-stone-800 border-stone-300",
      schemaAvailability: "https://schema.org/OutOfStock",
      isPurchasable: false,
      isQuoteFlow: true,
      reason: input.availabilityReason || "Contact us on WhatsApp for current pack size & quote",
    };
  }

  // 4. Priced readymade bases with 0 released stock -> QC Hold / Temporarily Unavailable
  if (input.hasPhysicalLotHold || isReadymadeBaseCategory(input.category)) {
    return {
      status: "TEMPORARILY_UNAVAILABLE",
      label: "Temporarily Unavailable · QC Hold",
      shortLabel: "QC Hold",
      badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
      schemaAvailability: "https://schema.org/OutOfStock",
      isPurchasable: false,
      isQuoteFlow: true,
      reason:
        input.availabilityReason ||
        "Physical batch logged — awaiting QC release and packaging verification",
    };
  }

  if (input.hasApprovedFormulation) {
    return {
      status: "MADE_TO_ORDER",
      label: "Made to Order",
      shortLabel: "Made to Order",
      badgeClass: "bg-sky-50 text-sky-900 border-sky-200",
      schemaAvailability: "https://schema.org/BackOrder",
      isPurchasable: false,
      isQuoteFlow: true,
      reason: input.availabilityReason || "Formulated to order — request lead time via WhatsApp",
    };
  }

  // 5. Genuinely out of stock
  return {
    status: "OUT_OF_STOCK",
    label: "Out of Stock",
    shortLabel: "Out of Stock",
    badgeClass: "bg-red-600 text-white border-red-700",
    schemaAvailability: "https://schema.org/OutOfStock",
    isPurchasable: false,
    isQuoteFlow: false,
    reason: input.availabilityReason || "Currently out of stock",
  };
}
