import prisma from '@/lib/db';
import { computePricingQuote, CartLineItem, CouponInput, PricingQuote } from '@/lib/pricing/pricing-engine';
import { getActiveCheckoutTiers, getCheckoutConfig } from '@/lib/checkout-config';
import { normalizeCouponCode } from '@/lib/coupons';
import { resolveLineItemPricing } from '@/lib/variants';
import { resolveItemUnitWeightKg, resolveShippingMethod } from '@/lib/shipping';
import { findCatalogJsonProductById } from '@/lib/catalog-json';
import { findVirtualOfferingCatalogItem, isDigitalOfferingId, isVirtualOfferingId } from '@/lib/studio-offerings';

export type CatalogLookupFn = (productId: string) => Record<string, unknown> | null;

export function defaultFindCatalogItem(productId: string): Record<string, unknown> | null {
  return findCatalogJsonProductById(productId) || findVirtualOfferingCatalogItem(productId);
}

/**
 * Loads linked sub-variant Product rows from DB only when catalog variant IDs are
 * missing from `existingProducts`. Zero extra queries when all variants are in memory.
 */
export async function loadLinkedVariantDbMap(
  productIds: string[],
  existingProducts: Array<Record<string, unknown> | null | undefined> = [],
  findCatalogItem: CatalogLookupFn = defaultFindCatalogItem
): Promise<Map<string, Record<string, unknown>>> {
  const map = new Map<string, Record<string, unknown>>();
  for (const p of existingProducts) {
    if (p && p.id) {
      map.set(String(p.id), p);
    }
  }

  const linkedIds = new Set<string>();
  for (const pId of productIds) {
    const cat = findCatalogItem(pId);
    if (cat && Array.isArray(cat.variants)) {
      for (const v of cat.variants as Array<Record<string, unknown>>) {
        if (v?.id) {
          const vid = String(v.id);
          if (!map.has(vid)) {
            linkedIds.add(vid);
          }
        }
      }
    }
  }

  if (linkedIds.size > 0) {
    try {
      const variantRows = await prisma.product.findMany({
        where: { id: { in: Array.from(linkedIds) } },
        select: {
          id: true,
          title: true,
          category: true,
          imageUrl: true,
          price: true,
          customerPrice: true,
          mrp: true,
          stock: true,
          moq: true,
          weightKg: true,
          status: true,
          isActive: true,
          source: true,
          wholesaleTiers: true,
          excludedFromTiers: true,
          seller: { select: { accountStatus: true } },
        },
      });
      for (const row of variantRows) {
        map.set(String(row.id), row as unknown as Record<string, unknown>);
      }
    } catch (err) {
      console.warn('Variant DB lookup fallback in quote:', err);
    }
  }

  return map;
}

export interface ServerQuoteRequestItem {
  productId?: string;
  id?: string;
  quantity?: number;
  variantLabel?: string | null;
  title?: string;
  price?: number;
}

export interface ComputeServerQuoteParams {
  items: ServerQuoteRequestItem[];
  userId: string | null;
  couponCode?: string | null;
  pointsRequested?: number;
  shippingMethod?: unknown;
  country?: string | null;
  cookieVariants?: Record<string, string>;
  preloadedProducts?: Array<Record<string, unknown>>;
  preloadedVariantDbMap?: Map<string, Record<string, unknown>>;
  findCatalogItem?: CatalogLookupFn;
}

/**
 * Shared server-validated quote builder. Reuses preloaded DB products when called inline from
 * `/api/cart?includeQuote=1` or `/api/cart/guest`, eliminating duplicate Product DB lookups.
 */
export async function computeServerQuoteForCart(
  params: ComputeServerQuoteParams
): Promise<PricingQuote> {
  const {
    items = [],
    userId,
    couponCode,
    pointsRequested = 0,
    shippingMethod,
    country = 'India',
    cookieVariants = {},
    preloadedProducts,
    preloadedVariantDbMap,
    findCatalogItem = defaultFindCatalogItem,
  } = params;

  const productIds = Array.from(
    new Set(items.map((i) => String(i.productId || i.id || '')).filter(Boolean))
  );

  const hasCoupon = Boolean(couponCode && typeof couponCode === 'string' && couponCode.trim());
  const useAggregatePoints =
    Boolean(userId) &&
    typeof (prisma as any).ekoraPointsLedger?.aggregate === 'function' &&
    !process.env.VITEST;

  const [tiers, config, dbProducts, couponRow, pointsResult] = await Promise.all([
    getActiveCheckoutTiers(),
    getCheckoutConfig(),
    preloadedProducts
      ? Promise.resolve(preloadedProducts)
      : productIds.length > 0
      ? prisma.product
          .findMany({ where: { id: { in: productIds } } })
          .catch((err) => {
            console.warn('DB product lookup error during quote:', err);
            return [] as Array<Record<string, unknown>>;
          })
      : Promise.resolve([] as Array<Record<string, unknown>>),
    hasCoupon
      ? prisma.coupon
          .findUnique({ where: { code: normalizeCouponCode(String(couponCode)) } })
          .catch((couponErr) => {
            console.warn('Coupon lookup error during quote:', couponErr);
            return null;
          })
      : Promise.resolve(null),
    !userId
      ? Promise.resolve(0)
      : useAggregatePoints
      ? (prisma as any).ekoraPointsLedger
          .aggregate({
            where: {
              userId,
              status: 'available',
              remaining: { gt: 0 },
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
            _sum: { remaining: true },
          })
          .then((agg: any) => Number(agg?._sum?.remaining || 0))
          .catch((pointsErr: unknown) => {
            console.warn('Points aggregate lookup error:', pointsErr);
            return 0;
          })
      : (prisma as any).ekoraPointsLedger
          .findMany({
            where: {
              userId,
              status: 'available',
              remaining: { gt: 0 },
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
            select: { remaining: true },
          })
          .then((rows: any[]) =>
            Array.isArray(rows) ? rows.reduce((sum: number, r: any) => sum + (r.remaining || 0), 0) : 0
          )
          .catch((pointsErr: unknown) => {
            console.warn('Points balance lookup error:', pointsErr);
            return 0;
          }),
  ]);

  const productById = new Map<string, Record<string, unknown>>();
  for (const p of dbProducts as Array<Record<string, unknown>>) {
    if (p && p.id) {
      productById.set(String(p.id), p);
    }
  }

  const variantDbMap =
    preloadedVariantDbMap ??
    (await loadLinkedVariantDbMap(productIds, dbProducts as Array<Record<string, unknown>>, findCatalogItem));

  const resolvedItems: CartLineItem[] = [];
  for (const item of items) {
    const pId = String(item.productId || item.id || '');
    if (!pId) continue;
    const qty = Math.max(1, Number(item.quantity) || 1);
    const isGift = false;
    const variantLabel =
      typeof item.variantLabel === 'string' && item.variantLabel.trim()
        ? item.variantLabel.trim()
        : cookieVariants[pId] || null;

    const product = productById.get(pId) || null;
    const catalogItem = findCatalogItem(pId);

    if (product) {
      const pricing = resolveLineItemPricing({
        product,
        catalogItem,
        variantLabel,
        quantity: qty,
        variantDbMap,
      });
      const unitWeightKg = resolveItemUnitWeightKg({
        product,
        catalogItem,
        variantLabel,
        packagingUnit: pricing.packagingUnit,
        variantDbMap,
      });
      resolvedItems.push({
        productId: pId,
        title:
          isVirtualOfferingId(pId) && variantLabel
            ? `${pricing.displayTitle || String(product.title || product.name || 'Item')} — ${String(variantLabel).slice(0, 220)}`
            : pricing.displayTitle || String(product.title || product.name || 'Item'),
        price: pricing.unitPriceINR,
        quantity: qty,
        weightKg: isDigitalOfferingId(pId) ? 0 : unitWeightKg,
        image: String(product.imageUrl || product.image || ''),
        isGift,
        isDigital: isDigitalOfferingId(pId),
        excludedFromTiers: Boolean(product.excludedFromTiers),
      });
    } else if (catalogItem) {
      const pricing = resolveLineItemPricing({
        product: null,
        catalogItem,
        variantLabel,
        quantity: qty,
        variantDbMap,
      });
      if (pricing.unitPriceINR > 0) {
        const unitWeightKg = resolveItemUnitWeightKg({
          product: null,
          catalogItem,
          variantLabel,
          packagingUnit: pricing.packagingUnit,
          variantDbMap,
        });
        resolvedItems.push({
          productId: pId,
          title:
            isVirtualOfferingId(pId) && variantLabel
              ? `${pricing.displayTitle || String(catalogItem.name || catalogItem.title || 'Item')} — ${String(variantLabel).slice(0, 220)}`
              : pricing.displayTitle || String(catalogItem.name || catalogItem.title || 'Item'),
          price: pricing.unitPriceINR,
          quantity: qty,
          weightKg: isDigitalOfferingId(pId) ? 0 : unitWeightKg,
          image: String(catalogItem.image || catalogItem.imageUrl || ''),
          isGift,
          isDigital: isDigitalOfferingId(pId),
          excludedFromTiers: false,
        });
      }
    }
  }

  let couponInput: CouponInput | null = null;
  const now = new Date();
  const customerCouponUsageCount =
    userId && couponRow && couponRow.perCustomerLimit
      ? await prisma.couponUsage
          .count({ where: { couponId: couponRow.id, userId } })
          .catch(() => 0)
      : 0;
  const couponWindowValid =
    Boolean(couponRow) &&
    couponRow!.status === 'ACTIVE' &&
    (!couponRow!.startDate || couponRow!.startDate <= now) &&
    (!couponRow!.expiryDate || couponRow!.expiryDate >= now) &&
    (!couponRow!.maxUsageLimit || couponRow!.usageCount < couponRow!.maxUsageLimit) &&
    (!userId || !couponRow!.perCustomerLimit || customerCouponUsageCount < couponRow!.perCustomerLimit);

  if (couponRow && couponWindowValid) {
    couponInput = {
      code: couponRow.code,
      discountType: couponRow.discountType,
      discountValue:
        couponRow.discountType === 'PERCENTAGE'
          ? couponRow.discountValue
          : couponRow.discountValue / 100,
      maxDiscountAmount: couponRow.maxDiscountAmount ? couponRow.maxDiscountAmount / 100 : null,
      minOrderAmount: couponRow.minOrderAmount ? couponRow.minOrderAmount / 100 : 0,
    };
  }

  const destCountry = typeof country === 'string' && country.trim() ? country.trim() : 'India';
  const resolvedMethod = resolveShippingMethod(
    typeof shippingMethod === 'string' ? shippingMethod : undefined,
    destCountry
  );

  return computePricingQuote({
    items: resolvedItems,
    tiers,
    config,
    coupon: couponInput,
    pointsRequested: Number(pointsRequested) || 0,
    userPointsBalance: Number(pointsResult) || 0,
    shippingMethod: resolvedMethod,
    country: destCountry,
  });
}
