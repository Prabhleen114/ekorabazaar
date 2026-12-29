import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { getSession, signOrderAccessToken, verifyOrderAccessToken } from '@/lib/session';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { calculateItemPrice, inrToPaise, normalizeProductBasePriceToINR, normalizeProductMrpToINR } from '@/lib/pricing';
import { normalizeProductTitle } from '@/lib/product-title';
import { resolveLineItemPricing } from '@/lib/variants';
import {
  CART_VARIANTS_COOKIE,
  readCartVariantsCookie,
} from '@/lib/cart-variants-cookie';
import * as razorpayLib from '@/lib/razorpay';
import {
  PaymentType,
  PaymentStatus,
  OrderStatus,
  ProductStatus,
  SellerAccountStatus,
} from '@prisma/client';
import { findCatalogJsonProductById } from '@/lib/catalog-json';
import { findVirtualOfferingCatalogItem, isDigitalOfferingId, isVirtualOfferingId } from '@/lib/studio-offerings';
import { validateBody, CreateOrderSchema, InternationalQuoteSchema } from '@/lib/validation';
import { isIndiaCountry } from '@/lib/checkout-countries';
import { resolveItemUnitWeightKg, resolveShippingMethod } from '@/lib/shipping';
import { normalizeCouponCode, validateCouponEligibility } from '@/lib/coupons';
import { IS_CHECKOUT_PAUSED, CHECKOUT_PAUSED_MESSAGE } from '@/config/checkout-protection';
import { computePricingQuote, CartLineItem, CouponInput } from '@/lib/pricing/pricing-engine';
import { computeServerQuoteForCart } from '@/lib/pricing/server-quote';
import {
  CATEGORY_COMPANIONS,
  IMPULSE_MODEL_VERSION,
  MIN_IMPULSE_PRICE_INR,
  computeDynamicImpulseCeilingINR,
  scoreAndDiversifyImpulseRecs,
  type ImpulseProductCandidate,
} from '@/lib/recommendations/impulse-engine';
import { getActiveCheckoutTiers, getCheckoutConfig } from '@/lib/checkout-config';
import { logCheckoutEvent } from '@/lib/checkout-events';
import { InsufficientInventoryError, reserveInventoryForOrderInTx } from '@/lib/inventory-ledger';
import { logPaymentAttempt, logApiError, logPaymentFail } from '@/lib/server-ci';
import { upsertOrderLead, captureAbandonedCheckoutLead } from '@/lib/leads-server';
import { invalidateCatalogCache, revalidateCatalogProductPaths } from '@/lib/catalog';
import { getPublicOrigin } from '@/lib/redirect';
import {
  finalizeRazorpayPaymentTx,
  runPostOrderCaptureSideEffects,
  PaymentVerificationError,
} from '@/lib/checkout-finalizer';

class InsufficientStockError extends Error {
  status: number;
  constructor(message: string) {
    super(message);
    this.status = 409;
    this.name = 'InsufficientStockError';
  }
}

class CheckoutValidationError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'CheckoutValidationError';
  }
}

function findCheckoutCatalogItem(productId: string): Record<string, unknown> | null {
  return findCatalogJsonProductById(productId) || findVirtualOfferingCatalogItem(productId);
}

async function loadCheckoutVariantDbMap(
  productIds: string[],
  existingProducts: Array<Record<string, unknown> | null | undefined> = []
): Promise<Map<string, Record<string, unknown>>> {
  const map = new Map<string, Record<string, unknown>>();
  for (const p of existingProducts) {
    if (p && p.id) {
      map.set(String(p.id), p);
    }
  }
  const linkedIds = new Set<string>();
  for (const pId of productIds) {
    const cat = findCheckoutCatalogItem(pId);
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
      });
      for (const row of variantRows) {
        map.set(String(row.id), row as unknown as Record<string, unknown>);
      }
    } catch (err) {
      console.warn('Variant DB lookup fallback in checkout:', err);
    }
  }
  return map;
}

// ---------------------------------------------------------------------------
// 1. POST /api/checkout/quote
// ---------------------------------------------------------------------------
export async function handleQuote(req: Request) {
  try {
    let userId: string | null = null;
    try {
      const session = await requireAuth();
      userId = session.userId;
    } catch {
      // Guest quote
    }

    const body = await req.json();
    const {
      items = [],
      couponCode,
      pointsRequested = 0,
      sessionId,
      shippingMethod,
      country = 'India',
    } = body;
    const cookieVariants = readCartVariantsCookie(req);

    const quote = await computeServerQuoteForCart({
      items,
      userId,
      couponCode,
      pointsRequested,
      shippingMethod,
      country,
      cookieVariants,
    });

    // Log tier_evaluated only when a checkout session is active (never write DB telemetry on rapid cart drawer qty clicks)
    if (sessionId) {
      logCheckoutEvent({
        sessionId,
        userId,
        event: 'tier_evaluated',
        payload: {
          eligibleSubtotal: quote.eligibleSubtotal,
          tierId: quote.tierId,
          gapToNext: quote.progress.next?.gap || 0,
          unlockedCount: quote.progress.unlocked.length,
        },
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      quote,
    });
  } catch (error: any) {
    console.error('Checkout Quote Error:', error);
    return NextResponse.json({ error: 'Failed to calculate quote' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// 2. GET / POST /api/checkout/recommendations
// ---------------------------------------------------------------------------
type ImpulseVelocityMap = Map<
  string,
  { recentOrders: number; distinctBuyers: number; totalUnits: number }
>;

const globalForRecs = globalThis as unknown as {
  __ekoraRecsCache?: Map<string, { at: number; modelVersion: string; data: unknown[] }>;
  __ekoraImpulseVelocityCache?: { at: number; map: ImpulseVelocityMap };
};

async function getRecentImpulseVelocityMap(): Promise<ImpulseVelocityMap> {
  const cached = globalForRecs.__ekoraImpulseVelocityCache;
  if (cached && Date.now() - cached.at < 15 * 60_000) {
    return cached.map;
  }

  const map: ImpulseVelocityMap = new Map();
  if (typeof (prisma as any).$queryRaw === 'function' && !process.env.VITEST) {
    try {
      const rows = (await (prisma as any).$queryRaw`
        SELECT
          oi."productId" AS "productId",
          COUNT(DISTINCT o."id")::int AS "recentOrders",
          COUNT(DISTINCT o."customerId")::int AS "distinctBuyers",
          SUM(oi."quantity")::int AS "totalUnits"
        FROM "OrderItem" oi
        JOIN "Order" o ON o."id" = oi."orderId"
        WHERE o."isSynthetic" = false
          AND o."createdAt" >= NOW() - INTERVAL '90 days'
        GROUP BY oi."productId"
      `) as Array<{ productId: string; recentOrders: number; distinctBuyers: number; totalUnits: number }>;
      for (const r of rows || []) {
        map.set(String(r.productId), {
          recentOrders: Number(r.recentOrders || 0),
          distinctBuyers: Number(r.distinctBuyers || 0),
          totalUnits: Number(r.totalUnits || 0),
        });
      }
    } catch {
      // Fall back gracefully if aggregate view is unavailable
    }
  }
  globalForRecs.__ekoraImpulseVelocityCache = { at: Date.now(), map };
  return map;
}

export async function handleRecommendations(req: Request) {
  try {
    let userId: string | null = null;
    try {
      const session = await getSession();
      userId = session?.userId || null;
    } catch {
      userId = null;
    }

    // Handle lightweight telemetry tracking (`POST { action: 'track', ... }`) without blocking UX
    if (req.method === 'POST') {
      const body = await req.json().catch(() => null);
      if (body && body.action === 'track') {
        const eventName =
          body.event === 'rec_add_to_cart'
            ? 'rec_add_to_cart'
            : body.event === 'rec_impression'
            ? 'rec_impression'
            : null;
        if (eventName) {
          logCheckoutEvent({
            sessionId: typeof body.sessionId === 'string' ? body.sessionId.slice(0, 128) : null,
            userId,
            variant: typeof body.modelVersion === 'string' ? body.modelVersion : IMPULSE_MODEL_VERSION,
            event: eventName,
            payload: {
              productId: body.productId ? String(body.productId) : undefined,
              productIds: Array.isArray(body.productIds)
                ? body.productIds.slice(0, 15).map(String)
                : undefined,
              priceINR: Number(body.priceINR || 0) || undefined,
              cartSubtotal: Number(body.cartSubtotal || 0) || 0,
              gap: Number(body.gap || 0) || 0,
              position: typeof body.position === 'number' ? body.position : undefined,
            },
          }).catch(() => {});
        }
        return NextResponse.json({ success: true });
      }
    }

    const { searchParams } = new URL(req.url);
    const cartIdsRaw = searchParams.get('cartProductIds') || '';
    const gap = parseFloat(searchParams.get('gap') || '0');
    const explicitSubtotal = parseFloat(searchParams.get('cartSubtotal') || '0');
    const cartProductIds = Array.from(new Set(cartIdsRaw ? cartIdsRaw.split(',').filter(Boolean) : []));
    const subtotalBucket =
      explicitSubtotal <= 0
        ? 0
        : explicitSubtotal < 500
        ? 350
        : explicitSubtotal < 1500
        ? 1000
        : explicitSubtotal < 3500
        ? 2500
        : 5000;
    const gapBucket = gap <= 0 ? 0 : gap <= 500 ? 500 : gap <= 1500 ? 1500 : 5000;
    const userScope = userId ? `u:${userId.slice(0, 12)}` : 'guest';
    const cacheKey = `${userScope}::${[...cartProductIds].sort().join(',')}::${subtotalBucket}::${gapBucket}`;

    if (!globalForRecs.__ekoraRecsCache) {
      globalForRecs.__ekoraRecsCache = new Map();
    }
    const cached = globalForRecs.__ekoraRecsCache.get(cacheKey);
    if (cached && Date.now() - cached.at < 90_000) {
      return NextResponse.json(
        { success: true, modelVersion: cached.modelVersion, recommendations: cached.data },
        { headers: { 'Cache-Control': 'private, max-age=30' } }
      );
    }

    const productSelect = {
      id: true,
      title: true,
      price: true,
      customerPrice: true,
      mrp: true,
      stock: true,
      imageUrl: true,
      category: true,
      status: true,
      isActive: true,
      supplierAvailable: true,
      wholesaleTiers: true,
      source: true,
    } as const;

    // 1. Fetch active model version, cart product context, velocity stats, and personal history in parallel
    const [activeState, cartProducts, velocityByProduct, personalOrders] = await Promise.all([
      (prisma as any).recModelState?.findUnique?.({ where: { id: 1 } }).catch(() => null) ??
        Promise.resolve(null),
      cartProductIds.length > 0
        ? prisma.product
            .findMany({
              where: { id: { in: cartProductIds } },
              select: { id: true, category: true, price: true, customerPrice: true, wholesaleTiers: true, source: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
      getRecentImpulseVelocityMap(),
      userId
        ? prisma.order
            .findMany({
              where: { customerId: userId, isSynthetic: false },
              orderBy: { createdAt: 'desc' },
              take: 15,
              select: { items: { select: { productId: true } } },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const activeVersion = activeState?.activeVersion || IMPULSE_MODEL_VERSION;
    const cartCategories = Array.from(
      new Set(cartProducts.map((p: any) => String(p.category || '')).filter(Boolean))
    );
    const derivedSubtotalINR =
      explicitSubtotal > 0
        ? explicitSubtotal
        : cartProducts.reduce((sum: number, p: any) => sum + calculateItemPrice(p, 1), 0);

    const customerHistoryByProduct = new Map<string, number>();
    for (const o of personalOrders as Array<{ items: Array<{ productId: string }> }>) {
      for (const it of o.items || []) {
        const pid = String(it.productId);
        customerHistoryByProduct.set(pid, (customerHistoryByProduct.get(pid) || 0) + 1);
      }
    }

    // 2. Fetch product rules, category companion rules, and diverse global rules in 1 query
    const ruleScores = new Map<string, { lift: number; confidence: number; support: number }>();
    const categoryRuleScores = new Map<string, { lift: number; confidence: number; support: number }>();
    if (activeState?.activeVersion) {
      try {
        const ruleKeys = [
          ...cartProductIds,
          ...cartCategories.map((c) => `__CAT__:${c}`),
          '__DEFAULT_IMPULSE__',
        ];
        const rules = await (prisma as any).recRule.findMany({
          where: {
            modelVersion: activeState.activeVersion,
            antecedent: { hasSome: ruleKeys },
            NOT: cartProductIds.length > 0 ? { consequent: { in: cartProductIds } } : undefined,
          },
          orderBy: [{ lift: 'desc' }, { confidence: 'desc' }],
          take: 90,
        });

        for (const rule of rules || []) {
          const cons = String(rule.consequent);
          if (cartProductIds.includes(cons)) continue;
          const ant0 = Array.isArray(rule.antecedent) ? String(rule.antecedent[0] || '') : '';
          const stats = {
            lift: Number(rule.lift || 1),
            confidence: Number(rule.confidence || 0.2),
            support: Number(rule.support || 0.05),
          };
          if (ant0.startsWith('__CAT__:') || ant0 === '__DEFAULT_IMPULSE__') {
            const prev = categoryRuleScores.get(cons);
            if (!prev || stats.lift * stats.confidence > prev.lift * prev.confidence) {
              categoryRuleScores.set(cons, stats);
            }
          } else {
            const prev = ruleScores.get(cons);
            if (!prev || stats.lift * stats.confidence > prev.lift * prev.confidence) {
              ruleScores.set(cons, stats);
            }
          }
        }
      } catch {
        // Fallback to category-aware catalog candidates
      }
    }

    // 3. Load explicit rule consequents + complementary category impulse pool in parallel
    const dynamicCeilingINR = computeDynamicImpulseCeilingINR(derivedSubtotalINR, gap);
    const ruleProductIds = Array.from(
      new Set([...ruleScores.keys(), ...categoryRuleScores.keys()])
    ).filter((id) => !cartProductIds.includes(id));

    const companionCatNames = new Set<string>();
    for (const c of cartCategories) {
      const comps = CATEGORY_COMPANIONS[c];
      if (comps) {
        for (const targetCat of Object.keys(comps)) companionCatNames.add(targetCat);
      }
    }

    const [ruleMatchedDbProducts, companionDbCandidates, studioFallbackCandidates] = await Promise.all([
      ruleProductIds.length > 0
        ? prisma.product
            .findMany({
              where: {
                id: { in: ruleProductIds },
                status: 'PUBLISHED',
                isActive: true,
                supplierAvailable: true,
                stock: { gte: 2 },
              },
              select: productSelect,
            })
            .catch(() => [])
        : Promise.resolve([]),
      companionCatNames.size > 0
        ? prisma.product
            .findMany({
              where: {
                status: 'PUBLISHED',
                isActive: true,
                supplierAvailable: true,
                stock: { gte: 2 },
                category: { in: Array.from(companionCatNames) },
                price: { gte: MIN_IMPULSE_PRICE_INR * 100, lte: dynamicCeilingINR * 100 },
                id: cartProductIds.length > 0 ? { notIn: cartProductIds } : undefined,
                NOT: { imageUrl: '/og-image.jpg' },
              },
              take: 60,
              orderBy: [{ stock: 'desc' }, { updatedAt: 'desc' }],
              select: productSelect,
            })
            .catch(() => [])
        : Promise.resolve([]),
      prisma.product
        .findMany({
          where: {
            status: 'PUBLISHED',
            isActive: true,
            supplierAvailable: true,
            stock: { gte: 2 },
            price: { gte: MIN_IMPULSE_PRICE_INR * 100, lte: Math.min(dynamicCeilingINR, 450) * 100 },
            id: cartProductIds.length > 0 ? { notIn: cartProductIds } : undefined,
            NOT: { imageUrl: '/og-image.jpg' },
          },
          take: 60,
          orderBy: [{ price: 'asc' }, { stock: 'desc' }],
          select: productSelect,
        })
        .catch(() => []),
    ]);

    const mergedById = new Map<string, ImpulseProductCandidate>();
    for (const p of [...ruleMatchedDbProducts, ...companionDbCandidates, ...studioFallbackCandidates]) {
      const pid = String(p.id);
      if (!mergedById.has(pid)) {
        mergedById.set(pid, p as unknown as ImpulseProductCandidate);
      }
    }

    const scored = scoreAndDiversifyImpulseRecs(Array.from(mergedById.values()), {
      cartProductIds,
      cartCategories,
      cartSubtotalINR: derivedSubtotalINR,
      gapINR: Math.max(0, gap || 0),
      targetCount: 12,
      maxPerCategory: 2,
      maxPerSilhouette: 1,
      ruleScores,
      categoryRuleScores,
      velocityByProduct,
      customerHistoryByProduct,
    });

    const topRecs = scored.map(({ score: _s, silhouetteKey: _sk, ...rest }) => rest);

    if (globalForRecs.__ekoraRecsCache) {
      if (globalForRecs.__ekoraRecsCache.size >= 120) {
        const oldestKey = globalForRecs.__ekoraRecsCache.keys().next().value;
        if (oldestKey) globalForRecs.__ekoraRecsCache.delete(oldestKey);
      }
      globalForRecs.__ekoraRecsCache.set(cacheKey, {
        at: Date.now(),
        modelVersion: activeVersion,
        data: topRecs,
      });
    }

    return NextResponse.json(
      {
        success: true,
        modelVersion: activeVersion,
        recommendations: topRecs,
      },
      {
        headers: {
          'Cache-Control': 'private, max-age=30',
        },
      }
    );
  } catch (error: any) {
    console.error('Error generating checkout recommendations:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load recommendations', recommendations: [] },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// 3. POST /api/checkout/create-order
// ---------------------------------------------------------------------------
function getRazorpayHelper<T>(key: string): T | undefined {
  try {
    return (razorpayLib as Record<string, unknown>)[key] as T | undefined;
  } catch {
    return undefined;
  }
}

function getActiveRazorpay() {
  const getClient = getRazorpayHelper<() => typeof razorpayLib.razorpay>('getRazorpayClient');
  return typeof getClient === 'function' ? getClient() : razorpayLib.razorpay;
}

function getActiveRazorpayKeyId(): string | null {
  const getKeyId = getRazorpayHelper<() => string | null>('getRazorpayKeyId');
  return typeof getKeyId === 'function' ? getKeyId() : process.env.RAZORPAY_KEY_ID?.trim() || null;
}

function getActiveRazorpayMode(): string {
  const getMode = getRazorpayHelper<() => string>('getRazorpayMode');
  return typeof getMode === 'function' ? getMode() : 'unconfigured';
}

function getSafeRazorpayErrorInfo(error: any) {
  const extractor = getRazorpayHelper<(err: unknown) => {
    statusCode: number | null;
    code: string | null;
    description: string | null;
    reason: string | null;
    step: string | null;
    field: string | null;
  }>('extractRazorpayErrorInfo');
  if (typeof extractor === 'function') {
    return extractor(error);
  }
  return {
    statusCode: typeof error?.statusCode === 'number' ? error.statusCode : null,
    code: error?.error?.code || (typeof error?.code === 'string' ? error.code : null),
    description: typeof error?.error?.description === 'string' ? error.error.description : null,
    reason: typeof error?.error?.reason === 'string' ? error.error.reason : null,
    step: null,
    field: null,
  };
}

function getCorrelationId(req: Request): string {
  const headerId =
    req.headers.get('x-request-id')?.trim() ||
    req.headers.get('x-railway-request-id')?.trim();
  if (headerId && /^[A-Za-z0-9._-]{4,80}$/.test(headerId)) {
    return headerId;
  }
  return crypto.randomUUID();
}

export async function handleCreateOrder(req: Request) {
  const requestId = getCorrelationId(req);
  if (IS_CHECKOUT_PAUSED) {
    return NextResponse.json({ error: CHECKOUT_PAUSED_MESSAGE, requestId }, { status: 503 });
  }

  const startTime = Date.now();
  let userId: string | null = null;
  let stage: 'validation' | 'db_lookup' | 'razorpay_create_order' | 'db_order_transaction' = 'validation';
  let createdRzpOrderId: string | null = null;
  try {
    const ip = getClientIp(req);
    const limitResult = rateLimit(`create-order:${ip}`, { limit: 15, windowMs: 60000 });
    if (!limitResult.success) {
      return NextResponse.json(
        { error: `Too many checkout attempts. Please wait ${limitResult.reset} seconds.` },
        { status: 429, headers: { 'Retry-After': String(limitResult.reset) } }
      );
    }

    try {
      const session = await requireAuth();
      userId = session.userId;
    } catch {
      // Guest checkout flow
    }

    const rawBody = await req.json();
    const validation = validateBody(CreateOrderSchema, rawBody);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    const {
      items,
      addressId,
      guestAddress,
      customerEmail: requestedCustomerEmail,
      gstin,
      businessName,
      couponCode,
      pointsRequested = 0,
      checkoutSessionKey,
      shippingMethod,
      recAttributedProductIds,
    } = validation.data;

    const cleanGstin = typeof gstin === 'string' && gstin.trim() ? gstin.trim().toUpperCase().slice(0, 20) : '';
    const cleanBusinessName =
      typeof businessName === 'string' && businessName.trim() ? businessName.trim().slice(0, 150) : '';

    let addressSnapshot: any = null;
    let customerPhone = '';
    let customerName = 'Guest Customer';
    let customerEmail = '';

    const [address, customer] = await Promise.all([
      addressId && userId ? prisma.address.findUnique({ where: { id: addressId } }) : Promise.resolve(null),
      userId
        ? prisma.user.findUnique({
            where: { id: userId },
            select: { name: true, email: true, phone: true },
          })
        : Promise.resolve(null),
    ]);

    const explicitEmail =
      (requestedCustomerEmail && requestedCustomerEmail.trim().toLowerCase()) ||
      (guestAddress?.email && guestAddress.email.trim().toLowerCase()) ||
      '';

    if (addressId && userId) {
      if (!address || address.userId !== userId) {
        return NextResponse.json({ error: 'Invalid delivery address.' }, { status: 400 });
      }
      addressSnapshot = {
        ...address,
        ...(explicitEmail ? { email: explicitEmail } : customer?.email ? { email: customer.email } : {}),
        ...(cleanGstin ? { gstin: cleanGstin } : {}),
        ...(cleanBusinessName ? { businessName: cleanBusinessName } : {}),
      };
      customerPhone = address.phone || '';
      customerName = address.name || 'Customer';
    } else if (guestAddress) {
      addressSnapshot = {
        ...guestAddress,
        ...(explicitEmail ? { email: explicitEmail } : {}),
        ...(cleanGstin ? { gstin: cleanGstin } : {}),
        ...(cleanBusinessName ? { businessName: cleanBusinessName } : {}),
        id: `guest_addr_${crypto.randomUUID()}`,
      };
      customerPhone = guestAddress.phone;
      customerName = guestAddress.name || guestAddress.fullName || 'Guest Customer';
    } else {
      return NextResponse.json({ error: 'A delivery address is required.' }, { status: 400 });
    }

    if (customer) {
      customerEmail = explicitEmail || customer.email || '';
      customerPhone = customerPhone || customer.phone || '';
      customerName = customer.name || customerName;
    } else if (explicitEmail) {
      customerEmail = explicitEmail;
    }

    const destinationCountry = String(addressSnapshot?.country || 'India').trim() || 'India';
    const resolvedShippingMethod = resolveShippingMethod(shippingMethod, destinationCountry);

    const cookieVariants = readCartVariantsCookie(req);
    const normalizedRequestedItems = items.map((it) => ({
      productId: String(it.productId),
      quantity: it.quantity,
      variantLabel:
        typeof it.variantLabel === 'string' && it.variantLabel.trim()
          ? it.variantLabel.trim()
          : cookieVariants[String(it.productId)] || null,
    }));

    const qtyByProductId = new Map<string, number>();
    for (const item of normalizedRequestedItems) {
      qtyByProductId.set(item.productId, (qtyByProductId.get(item.productId) || 0) + item.quantity);
    }
    const sortedProductIds = Array.from(qtyByProductId.keys()).sort();

    let totalAmountPaise = 0;
    const validOrderItems: Array<{
      productId: string;
      sellerId: string | null;
      productNameSnapshot: string;
      priceSnapshot: number;
      quantity: number;
      subtotal: number;
      weightKg: number;
      selectedSize: string | null;
      selectedVariantId: string | null;
    }> = [];
    let materializedFromCatalog = false;

    stage = 'db_lookup';
    const existingDbProducts = await prisma.product.findMany({
      where: { id: { in: sortedProductIds } },
      include: { seller: true },
    });
    const dbProductMap = new Map(existingDbProducts.map((p) => [p.id, p]));
    const variantDbMap = await loadCheckoutVariantDbMap(
      sortedProductIds,
      existingDbProducts as unknown as Array<Record<string, unknown>>
    );

    for (const item of normalizedRequestedItems) {
      let product = dbProductMap.get(item.productId);
      const catalogItem = findCheckoutCatalogItem(item.productId);

      if (!product) {
        if (
          catalogItem &&
          !catalogItem.isQuoteOnly &&
          Number(catalogItem.price) > 0 &&
          catalogItem.inStock !== false
        ) {
          const officialUser = await prisma.user.upsert({
            where: { email: 'official@ekorabazaar.in' },
            update: {},
            create: { email: 'official@ekorabazaar.in', role: 'SELLER' },
          });
          const officialSeller = await prisma.seller.upsert({
            where: { id: 'EKO-OFFICIAL-01' },
            update: {},
            create: {
              id: 'EKO-OFFICIAL-01',
              userId: officialUser.id,
              brandName: 'Ekora Official Supplier',
              accountStatus: 'ACTIVE',
              applicationStatus: 'APPROVED',
            },
          });
          const rawPricePaise = Math.round(
            (typeof catalogItem.price === 'number'
              ? catalogItem.price
              : parseFloat(String(catalogItem.price || '0'))) * 100
          );
          product = await prisma.product.upsert({
            where: { id: String(catalogItem.id) },
            update: {},
            create: {
              id: String(catalogItem.id),
              title: normalizeProductTitle(String(catalogItem.name || 'Untitled Product')),
              description: String(catalogItem.description || ''),
              price: rawPricePaise,
              customerPrice: rawPricePaise,
              stock: 500,
              status: ProductStatus.PUBLISHED,
              sellerId: officialSeller.id,
              source: 'EKORA_OFFICIAL',
              category: String(catalogItem.category || 'General Silicone Moulds'),
              imageUrl: String(catalogItem.image || '/og-image.jpg'),
              wholesaleTiers: (Array.isArray(catalogItem.tiers) ? catalogItem.tiers : []).map(
                (t: Record<string, unknown>) => ({
                  ...t,
                  price: Math.round((Number(t.price) || 0) * 100),
                })
              ),
            },
            include: { seller: true },
          });
          dbProductMap.set(product.id, product);
          materializedFromCatalog = true;
        }
      }

      if (!product) {
        throw new CheckoutValidationError(404, 'Product not found.');
      }
      if (product.status !== ProductStatus.PUBLISHED || product.isActive === false) {
        throw new CheckoutValidationError(400, `Product "${product.title}" is no longer available.`);
      }
      if (product.seller && product.seller.accountStatus !== SellerAccountStatus.ACTIVE) {
        throw new CheckoutValidationError(400, `Seller for product "${product.title}" is currently inactive.`);
      }

      const requiredTotalQty = qtyByProductId.get(product.id) || item.quantity;
      if (product.stock < requiredTotalQty) {
        throw new InsufficientStockError(
          `Insufficient stock for "${product.title}". Only ${product.stock} available.`
        );
      }

      const pricing = resolveLineItemPricing({
        product: product as unknown as Record<string, unknown>,
        catalogItem,
        variantLabel: item.variantLabel,
        quantity: item.quantity,
        variantDbMap,
      });

      if (pricing.matchedVariant && pricing.matchedVariant.inStock === false) {
        throw new InsufficientStockError(
          `Selected option "${pricing.matchedVariant.size}" for "${product.title}" is currently out of stock.`
        );
      }

      const unitPriceINR = pricing.unitPriceINR;
      const baseSnapshotTitle = pricing.displayTitle || normalizeProductTitle(product.title);
      const snapshotTitle =
        isVirtualOfferingId(product.id) && item.variantLabel
          ? `${baseSnapshotTitle} — ${String(item.variantLabel).slice(0, 220)}`
          : baseSnapshotTitle;
      if (unitPriceINR <= 0) {
        throw new CheckoutValidationError(400, `Product "${product.title}" is quotation only.`);
      }
      const unitPricePaise = inrToPaise(unitPriceINR);
      const itemSubtotalPaise = unitPricePaise * item.quantity;

      totalAmountPaise += itemSubtotalPaise;

      const unitWeightKg = resolveItemUnitWeightKg({
        product: product as unknown as Record<string, unknown>,
        catalogItem,
        variantLabel: item.variantLabel,
        packagingUnit: pricing.packagingUnit,
        variantDbMap,
      });

      validOrderItems.push({
        productId: product.id,
        sellerId: product.sellerId || null,
        productNameSnapshot: snapshotTitle,
        selectedSize: pricing.matchedVariant?.size ?? null,
        selectedVariantId: pricing.matchedVariant?.id ?? null,
        priceSnapshot: unitPricePaise,
        quantity: item.quantity,
        subtotal: itemSubtotalPaise,
        weightKg: isDigitalOfferingId(product.id) ? 0 : unitWeightKg,
      });
    }

    if (materializedFromCatalog) {
      invalidateCatalogCache();
    }

    let appliedCoupon: any = null;
    let couponForQuote: CouponInput | null = null;

    if (couponCode && typeof couponCode === 'string' && couponCode.trim()) {
      const normCode = normalizeCouponCode(couponCode);
      const coupon = await prisma.coupon.findUnique({ where: { code: normCode } });
      if (!coupon) {
        return NextResponse.json({ error: 'Invalid coupon code.' }, { status: 400 });
      }

      const customerUsageFilters: any[] = [];
      if (userId) customerUsageFilters.push({ userId });
      if (customerEmail) customerUsageFilters.push({ customerEmail });
      if (customerPhone) customerUsageFilters.push({ customerPhone });

      const usageCountForCustomer =
        customerUsageFilters.length > 0
          ? await prisma.couponUsage.count({
              where: {
                couponId: coupon.id,
                OR: customerUsageFilters,
              },
            })
          : 0;

      const eligibility = validateCouponEligibility(coupon as any, {
        subtotalPaise: totalAmountPaise,
        usageCountForCustomer,
      });

      if (!eligibility.valid) {
        return NextResponse.json({ error: eligibility.error }, { status: 400 });
      }

      appliedCoupon = coupon;
      couponForQuote = {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue:
          coupon.discountType === 'PERCENTAGE'
            ? coupon.discountValue
            : coupon.discountValue / 100,
        maxDiscountAmount: coupon.maxDiscountAmount
          ? coupon.maxDiscountAmount / 100
          : null,
        minOrderAmount: coupon.minOrderAmount
          ? coupon.minOrderAmount / 100
          : 0,
      };
    }

    let userPointsBalance = 0;
    if (userId && pointsRequested > 0) {
      try {
        const ledgerRows = await prisma.ekoraPointsLedger.findMany({
          where: {
            userId,
            status: 'available',
            remaining: { gt: 0 },
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          select: { remaining: true },
        });
        userPointsBalance = ledgerRows.reduce((sum, r) => sum + (r.remaining || 0), 0);
      } catch {
        userPointsBalance = 0;
      }
    }

    const tiers = await getActiveCheckoutTiers();
    const checkoutConfig = await getCheckoutConfig();

    const itemsForQuote: CartLineItem[] = validOrderItems.map((vi) => ({
      productId: vi.productId,
      title: vi.productNameSnapshot,
      price: vi.priceSnapshot / 100,
      quantity: vi.quantity,
      weightKg: vi.weightKg,
      selectedSize: vi.selectedSize,
      selectedVariantId: vi.selectedVariantId,
      isDigital: isDigitalOfferingId(vi.productId),
    }));

    const pricingQuote = computePricingQuote({
      items: itemsForQuote,
      tiers,
      config: checkoutConfig,
      coupon: couponForQuote,
      pointsRequested: userId ? pointsRequested : 0,
      userPointsBalance,
      shippingMethod: resolvedShippingMethod,
      country: destinationCountry,
    });

    const dbOrderItems = validOrderItems.map(({ weightKg: _w, selectedSize: _s, selectedVariantId: _v, ...rest }) => rest);

    const finalAmountPaise = Math.round(pricingQuote.grandTotal * 100);
    const subtotalPaise = Math.round(pricingQuote.eligibleSubtotal * 100);
    const totalDiscountPaise = Math.round(
      (pricingQuote.tierDiscount + pricingQuote.couponDiscount + pricingQuote.points.pointsDiscount) * 100
    );
    const taxPaise = Math.round(pricingQuote.tax * 100);
    const shippingChargePaise = Math.round(pricingQuote.shipping * 100);

    if (finalAmountPaise < 100) {
      return NextResponse.json(
        { error: 'Payable total must be at least ₹1.00.' },
        { status: 400 }
      );
    }

    const activeRazorpay = getActiveRazorpay();
    const activeRazorpayKeyId = getActiveRazorpayKeyId();

    if (!activeRazorpay) {
      console.error(
        JSON.stringify({
          tag: 'CHECKOUT_CREATE_ORDER_ERROR',
          endpoint: '/api/checkout/create-order',
          requestId,
          httpStatus: 503,
          stage: 'razorpay_config',
          mode: getActiveRazorpayMode(),
        })
      );
      return NextResponse.json(
        { error: 'Payment gateway is temporarily unavailable. Please try again shortly.', requestId },
        { status: 503 }
      );
    }

    // Deterministic idempotency fingerprint for accidental double-click / retry dedupe
    const idempotencyKey = checkoutSessionKey
      ? crypto
          .createHash('sha256')
          .update(
            JSON.stringify({
              sessionKey: checkoutSessionKey,
              userId: userId || 'guest',
              pincode: String(addressSnapshot?.pincode || '').trim(),
              line1: String(addressSnapshot?.line1 || addressSnapshot?.addressLine1 || '').trim().toLowerCase(),
              shippingMethod: resolvedShippingMethod,
              couponCode: pricingQuote.couponApplied ? appliedCoupon?.code || null : null,
              pointsRequested: userId ? pointsRequested : 0,
              amountPaise: finalAmountPaise,
              items: validOrderItems
                .map((vi) => `${vi.productId}:${vi.selectedSize || ''}:${vi.quantity}:${vi.priceSnapshot}`)
                .sort(),
            })
          )
          .digest('hex')
      : null;

    if (idempotencyKey && typeof prisma.order?.findFirst === 'function') {
      try {
        const recentWindow = new Date(Date.now() - 10 * 60_000);
        const existingPendingOrder = await prisma.order.findFirst({
          where: {
            ...(userId ? { customerId: userId } : {}),
            status: OrderStatus.PAYMENT_PENDING,
            paymentStatus: PaymentStatus.PENDING,
            total: finalAmountPaise,
            razorpayOrderId: { not: null },
            createdAt: { gte: recentWindow },
            addressSnapshot: {
              path: ['idempotencyKey'],
              equals: idempotencyKey,
            },
          },
          orderBy: { createdAt: 'desc' },
          include: {
            payments: {
              where: { status: PaymentStatus.PENDING },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        });
        const existingPendingPayment = existingPendingOrder?.payments?.[0];
        if (existingPendingOrder?.razorpayOrderId && existingPendingPayment) {
          const orderAccessToken = await signOrderAccessToken(existingPendingOrder.id);
          return NextResponse.json({
            success: true,
            reused: true,
            requestId,
            orderId: existingPendingOrder.id,
            orderAccessToken,
            paymentId: existingPendingPayment.id,
            razorpayOrderId: existingPendingOrder.razorpayOrderId,
            ...(activeRazorpayKeyId ? { razorpayKeyId: activeRazorpayKeyId } : {}),
            currency: 'INR',
            amount: existingPendingOrder.total,
            discount: existingPendingOrder.discount,
            couponCode: existingPendingOrder.couponCode || null,
            customer: {
              name: (addressSnapshot as any)?.name || customer?.name || customerName,
              email: customerEmail || customer?.email || '',
              phone: (addressSnapshot as any)?.phone || customer?.phone || customerPhone,
            },
          });
        }
      } catch {
        // Non-fatal fallback: continue with normal order creation
      }
    }

    stage = 'razorpay_create_order';
    const receiptUserRef = (userId || 'guest').substring(0, 8);
    const rzpOrder = await activeRazorpay.orders.create({
      amount: finalAmountPaise,
      currency: 'INR',
      receipt: `order_${receiptUserRef}_${Date.now()}`,
    });
    const rzpOrderId = rzpOrder.id;
    createdRzpOrderId = rzpOrderId;

    const guestId = userId ? null : `guest_${crypto.randomUUID()}`;
    const finalUserId = userId || guestId!;

    stage = 'db_order_transaction';

    const [createdOrder, createdPayment] = await prisma.$transaction(async (tx) => {
      for (const productId of sortedProductIds) {
        const decQty = qtyByProductId.get(productId)!;
        const decResult = await tx.product.updateMany({
          where: {
            id: productId,
            status: ProductStatus.PUBLISHED,
            isActive: true,
            stock: { gte: decQty },
          },
          data: {
            stock: { decrement: decQty },
          },
        });
        if (decResult.count === 0) {
          throw new InsufficientStockError(
            'One or more items just went out of stock. Please review your cart and try again.'
          );
        }
      }

      if (pricingQuote.couponApplied && appliedCoupon) {
        const freshCoupon = await tx.coupon.findUnique({ where: { id: appliedCoupon.id } });
        if (
          !freshCoupon ||
          freshCoupon.status !== 'ACTIVE' ||
          (freshCoupon.maxUsageLimit && freshCoupon.usageCount >= freshCoupon.maxUsageLimit)
        ) {
          throw new CheckoutValidationError(400, 'This coupon is no longer available.');
        }
      }

      if (guestId) {
        await tx.user.create({
          data: {
            id: guestId,
            email: `${guestId}@guest.ekorabazaar.local`,
            name: customerName,
            // Preserve the User.phone unique index for verified accounts; guest order
            // phone numbers are stored on the order addressSnapshot.
            phone: null,
            role: 'CUSTOMER',
          },
        });
      }

      const appliedCouponId = pricingQuote.couponApplied ? appliedCoupon?.id || null : null;
      const appliedCouponCodeStr = pricingQuote.couponApplied ? pricingQuote.couponCode || null : null;

      const order = await tx.order.create({
        data: {
          customerId: finalUserId,
          total: finalAmountPaise,
          subtotal: subtotalPaise,
          discount: totalDiscountPaise,
          couponCode: appliedCouponCodeStr,
          couponId: appliedCouponId,
          eligibleSubtotal: pricingQuote.eligibleSubtotal,
          tierId: pricingQuote.tierId,
          tierDiscount: pricingQuote.tierDiscount,
          pointsRedeemed: pricingQuote.points.pointsRedeemed,
          pointsDiscount: pricingQuote.points.pointsDiscount,
          pricingSnapshot: JSON.parse(JSON.stringify(pricingQuote)),
          shipping: shippingChargePaise,
          tax: taxPaise,
          status: OrderStatus.PAYMENT_PENDING,
          razorpayOrderId: rzpOrderId,
          addressId: addressId && userId ? addressId : null,
          addressSnapshot: addressSnapshot
            ? {
                ...JSON.parse(JSON.stringify(addressSnapshot)),
                shippingMethod: resolvedShippingMethod,
                ...(idempotencyKey ? { idempotencyKey } : {}),
              }
            : {
                shippingMethod: resolvedShippingMethod,
                ...(idempotencyKey ? { idempotencyKey } : {}),
              },
          items: {
            create: dbOrderItems,
          },
          statusHistory: {
            create: {
              status: OrderStatus.PAYMENT_PENDING,
            },
          },
        },
      });

      await reserveInventoryForOrderInTx(tx, {
        orderId: order.id,
        items: validOrderItems.map((vi) => ({
          productId: vi.productId,
          quantity: vi.quantity,
          variantSize: vi.selectedSize ?? null,
        })),
        actorId: finalUserId,
      });

      if (pricingQuote.tierDiscount > 0) {
        await tx.orderAdjustment
          .create({
            data: {
              orderId: order.id,
              kind: 'tier_discount',
              tierId: pricingQuote.tierId,
              amount: pricingQuote.tierDiscount,
            },
          })
          .catch(() => {});
      }
      if (pricingQuote.gift.eligible && pricingQuote.gift.sku) {
        await tx.orderAdjustment
          .create({
            data: {
              orderId: order.id,
              kind: 'gift',
              tierId: pricingQuote.tierId,
              giftSku: pricingQuote.gift.sku,
              amount: 0,
            },
          })
          .catch(() => {});
      }

      const payment = await tx.payment.create({
        data: {
          userId: finalUserId,
          orderId: order.id,
          amount: finalAmountPaise,
          currency: 'INR',
          type: PaymentType.CUSTOMER_ORDER,
          status: PaymentStatus.PENDING,
          razorpayOrderId: rzpOrderId,
        },
      });

      return [order, payment];
    });

    if (sortedProductIds.length > 0) {
      invalidateCatalogCache();
      void revalidateCatalogProductPaths(sortedProductIds);
    }

    const orderAccessToken = await signOrderAccessToken(createdOrder.id);

    logPaymentAttempt({
      orderId: createdOrder.id,
      amount: finalAmountPaise,
      customerId: finalUserId,
    }).catch(() => {});

    logCheckoutEvent({
      event: 'checkout_order_created',
      orderId: createdOrder.id,
      userId: finalUserId,
      sessionId: checkoutSessionKey || null,
      payload: {
        amountPaise: finalAmountPaise,
        shippingMethod: resolvedShippingMethod,
        isGuest: Boolean(guestId),
      },
    }).catch(() => {});

    upsertOrderLead(createdOrder.id, { checkoutSessionKey: checkoutSessionKey || undefined }).catch(() => {});

    if (Array.isArray(recAttributedProductIds) && recAttributedProductIds.length > 0) {
      const attributedSet = new Set(recAttributedProductIds.map(String));
      const convertedItems = validOrderItems.filter((oi) => attributedSet.has(String(oi.productId)));
      if (convertedItems.length > 0) {
        const incrementalRevenueINR = Number(
          (convertedItems.reduce((s, oi) => s + oi.subtotal, 0) / 100).toFixed(2)
        );
        logCheckoutEvent({
          event: 'rec_order_converted',
          orderId: createdOrder.id,
          userId: finalUserId,
          sessionId: checkoutSessionKey || null,
          variant: IMPULSE_MODEL_VERSION,
          payload: {
            convertedProductIds: convertedItems.map((oi) => String(oi.productId)),
            itemCount: convertedItems.reduce((s, oi) => s + oi.quantity, 0),
            incrementalRevenueINR,
          },
        }).catch(() => {});
      }
    }

    return NextResponse.json({
      success: true,
      requestId,
      orderId: createdOrder.id,
      orderAccessToken,
      paymentId: createdPayment.id,
      razorpayOrderId: rzpOrderId,
      ...(activeRazorpayKeyId ? { razorpayKeyId: activeRazorpayKeyId } : {}),
      currency: 'INR',
      amount: finalAmountPaise,
      discount: totalDiscountPaise,
      couponCode: pricingQuote.couponApplied ? appliedCoupon?.code || null : null,
      customer: {
        name: (addressSnapshot as any)?.name || customer?.name || customerName,
        email: customerEmail || customer?.email || '',
        phone: (addressSnapshot as any)?.phone || customer?.phone || customerPhone,
      },
    });
  } catch (error: any) {
    if (error instanceof InsufficientStockError || error instanceof InsufficientInventoryError) {
      return NextResponse.json({ error: error.message, requestId }, { status: 409 });
    }
    if (error instanceof CheckoutValidationError) {
      return NextResponse.json({ error: error.message, requestId }, { status: error.status });
    }
    if (error?.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized', requestId }, { status: 401 });
    }

    const rzpErr = getSafeRazorpayErrorInfo(error);
    const prismaCode =
      typeof error?.code === 'string' && /^P\d{4}$/.test(error.code) ? error.code : null;
    const netCode =
      typeof error?.code === 'string' &&
      ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED'].includes(error.code)
        ? error.code
        : null;

    let httpStatus = 500;
    let clientMessage = 'Unable to initiate checkout. Please try again.';
    if (prismaCode === 'P2021' || prismaCode === 'P2022') {
      httpStatus = 503;
      clientMessage = 'Checkout is temporarily unavailable due to a service update. Please try again shortly.';
    } else if (stage === 'razorpay_create_order' && (rzpErr.statusCode === 401 || rzpErr.statusCode === 403)) {
      httpStatus = 502;
      clientMessage = 'Payment gateway authentication failed. Please try again shortly or contact support.';
    } else if (stage === 'razorpay_create_order' && rzpErr.statusCode === 400) {
      httpStatus = 502;
      clientMessage = 'Payment gateway rejected this order request. Please review your details and try again.';
    } else if (stage === 'razorpay_create_order' && ((rzpErr.statusCode && rzpErr.statusCode >= 500) || netCode)) {
      httpStatus = 503;
      clientMessage = 'Could not reach the payment gateway. Please try again in a moment.';
    }

    // Secret-safe structured diagnostic log (never logs API keys, secrets, passwords, or customer PII)
    console.error(
      JSON.stringify({
        tag: 'CHECKOUT_CREATE_ORDER_ERROR',
        endpoint: '/api/checkout/create-order',
        requestId,
        httpStatus,
        stage,
        orphanedRazorpayOrderId: createdRzpOrderId,
        prismaCode,
        netCode,
        razorpayStatusCode: rzpErr.statusCode,
        razorpayErrorCode: rzpErr.code,
        razorpayDescription: rzpErr.description,
        razorpayReason: rzpErr.reason,
        latencyMs: Date.now() - startTime,
      })
    );

    const safeErrorCode = prismaCode || rzpErr.code || netCode || 'ERR_500';
    const safeErrorDetail =
      rzpErr.description ||
      (prismaCode ? `Prisma ${prismaCode}` : netCode ? `Network ${netCode}` : error?.message || 'Internal Server Error');

    logCheckoutEvent({
      event: 'checkout_server_error',
      userId,
      payload: {
        route: '/api/checkout/create-order',
        requestId,
        stage,
        status: httpStatus,
        code: safeErrorCode,
        message: String(safeErrorDetail).slice(0, 300),
      },
    }).catch(() => {});

    logApiError({
      route: '/api/checkout/create-order',
      status: httpStatus,
      latencyMs: Date.now() - startTime,
      errorMessage: `${safeErrorCode}: ${String(safeErrorDetail).slice(0, 200)}`,
      customerId: userId,
    }).catch(() => {});

    return NextResponse.json(
      { error: clientMessage, requestId },
      { status: httpStatus }
    );
  }
}

// ---------------------------------------------------------------------------
// 4. POST /api/checkout/confirm-payment
// ---------------------------------------------------------------------------
export async function handleConfirmPayment(req: Request) {
  const requestId = getCorrelationId(req);
  try {
    let userId: string | null = null;
    try {
      const session = await requireAuth();
      userId = session.userId;
    } catch {
      // Guest payment confirmation
    }

    const body = await req.json();
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = body;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { error: 'Missing Razorpay payment parameters.', requestId },
        { status: 400 }
      );
    }

    const isValid = razorpayLib.verifyRazorpaySignature(
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    );

    if (!isValid) {
      console.warn(
        JSON.stringify({
          tag: 'CHECKOUT_CONFIRM_INVALID_SIGNATURE',
          endpoint: '/api/checkout/confirm-payment',
          requestId,
          httpStatus: 400,
          razorpayOrderId,
        })
      );
      return NextResponse.json({ error: 'Invalid payment signature.', requestId }, { status: 400 });
    }

    const result = await prisma.$transaction((tx) =>
      finalizeRazorpayPaymentTx(tx, {
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        expectedUserId: userId,
      })
    );

    if (!result.found) {
      return NextResponse.json({ error: 'Payment or Order record not found.', requestId }, { status: 404 });
    }

    await runPostOrderCaptureSideEffects({
      result,
      razorpayOrderId,
      razorpayPaymentId,
      source: 'website',
    });

    const orderAccessToken = result.orderId
      ? await signOrderAccessToken(result.orderId)
      : undefined;

    const res = NextResponse.json({
      success: true,
      requestId,
      message: 'Checkout payment verified.',
      orderId: result.orderId,
      orderAccessToken,
    });
    res.cookies.set(CART_VARIANTS_COOKIE, '{}', {
      path: '/',
      httpOnly: false,
      sameSite: 'lax',
      maxAge: 0,
    });
    return res;
  } catch (error: any) {
    if (
      error instanceof PaymentVerificationError ||
      error?.message === 'UNAUTHORIZED' ||
      error?.message === 'Unauthorized payment manipulation.'
    ) {
      const status = error instanceof PaymentVerificationError ? error.status : 401;
      console.warn(
        JSON.stringify({
          tag: 'CHECKOUT_CONFIRM_REJECTED',
          endpoint: '/api/checkout/confirm-payment',
          requestId,
          httpStatus: status,
          reason: error?.message || 'Unauthorized',
        })
      );
      return NextResponse.json({ error: error.message || 'Unauthorized', requestId }, { status });
    }
    console.error(
      JSON.stringify({
        tag: 'CHECKOUT_CONFIRM_ERROR',
        endpoint: '/api/checkout/confirm-payment',
        requestId,
        httpStatus: 500,
        prismaCode: typeof error?.code === 'string' && /^P\d{4}$/.test(error.code) ? error.code : null,
      })
    );
    logPaymentFail({
      errorCode: 'CONFIRM_PAYMENT_ERROR',
      customerId: null,
    }).catch(() => {});
    return NextResponse.json(
      { error: 'Unable to verify payment. Please contact support if amount was debited.', requestId },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// 5. POST /api/checkout/callback
// ---------------------------------------------------------------------------
export async function handleCallback(req: Request) {
  const origin = getPublicOrigin(req);
  try {
    const formData = await req.formData();
    const razorpayOrderId = formData.get('razorpay_order_id') as string;
    const razorpayPaymentId = formData.get('razorpay_payment_id') as string;
    const razorpaySignature = formData.get('razorpay_signature') as string;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.redirect(
        new URL('/checkout?error=Missing+payment+parameters', origin),
        303
      );
    }

    const isValid = razorpayLib.verifyRazorpaySignature(
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    );

    if (!isValid) {
      return NextResponse.redirect(
        new URL('/checkout?error=Invalid+payment+signature', origin),
        303
      );
    }

    const result = await prisma.$transaction((tx) =>
      finalizeRazorpayPaymentTx(tx, {
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      })
    );

    if (!result.found) {
      return NextResponse.redirect(
        new URL('/checkout?error=Payment+record+not+found', origin),
        303
      );
    }

    if (result.paymentType === PaymentType.SELLER_ONBOARDING) {
      return NextResponse.redirect(
        new URL('/start-selling?payment=success', origin),
        303
      );
    }

    await runPostOrderCaptureSideEffects({
      result,
      razorpayOrderId,
      razorpayPaymentId,
      source: 'checkout_callback',
    });

    const token = result.orderId ? await signOrderAccessToken(result.orderId) : '';
    const successUrl = new URL('/checkout/success', origin);
    if (result.orderId) successUrl.searchParams.set('orderId', result.orderId);
    if (token) successUrl.searchParams.set('token', token);

    return NextResponse.redirect(successUrl, 303);
  } catch (error: any) {
    console.error('Razorpay Callback Error:', error);
    return NextResponse.redirect(
      new URL('/checkout?error=Payment+verification+failed', origin),
      303
    );
  }
}

export const handleCheckoutCallback = handleCallback;

// ---------------------------------------------------------------------------
// 6. GET /api/checkout/order-summary
// ---------------------------------------------------------------------------
export async function handleGetOrderSummary(req: Request) {
  try {
    const url = new URL(req.url);
    const orderId = url.searchParams.get('orderId');
    const accessToken = url.searchParams.get('token');
    if (!orderId) {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const session = await getSession();
    const isOwnerOrAdmin =
      Boolean(session?.userId) &&
      (session!.userId === order.customerId || session!.role === 'ADMIN');
    const hasValidToken = accessToken
      ? (await verifyOrderAccessToken(accessToken, order.id)) === order.id
      : false;

    if (!isOwnerOrAdmin && !hasValidToken) {
      return NextResponse.json(
        { error: 'Unauthorized to view this order summary' },
        { status: 401 }
      );
    }

    const snapshot = (order.pricingSnapshot as Record<string, any> | null) || null;
    const tierDiscountPaise = Math.round((Number(order.tierDiscount ?? snapshot?.tierDiscount ?? 0) || 0) * 100);
    const pointsDiscountPaise = Math.round((Number(order.pointsDiscount ?? snapshot?.points?.pointsDiscount ?? 0) || 0) * 100);
    const rawCouponDiscountPaise =
      typeof snapshot?.couponDiscount === 'number'
        ? Math.round(snapshot.couponDiscount * 100)
        : Math.max(0, order.discount - tierDiscountPaise - pointsDiscountPaise);

    const serializedOrder = {
      id: order.id,
      total: order.total,
      subtotal: order.subtotal,
      shipping: order.shipping,
      discount: order.discount,
      couponCode: order.couponCode || null,
      tierDiscount: tierDiscountPaise,
      couponDiscount: Math.max(0, rawCouponDiscountPaise),
      pointsDiscount: pointsDiscountPaise,
      pointsRedeemed: Number(order.pointsRedeemed || 0),
      giftSku: snapshot?.gift?.eligible ? snapshot?.gift?.sku || null : null,
      createdAt: order.createdAt.toISOString(),
      status: order.status,
      paymentStatus: order.paymentStatus,
      addressSnapshot: order.addressSnapshot as any,
        items: order.items.map((item) => ({
          id: item.id,
          productNameSnapshot: item.productNameSnapshot,
          quantity: item.quantity,
          priceSnapshot: item.priceSnapshot,
          subtotal: item.subtotal,
        })),
    };
    return NextResponse.json({ order: serializedOrder });
  } catch (err: any) {
    console.error('Order summary error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// 7. POST /api/checkout/abandon
// ---------------------------------------------------------------------------
export async function handleCheckoutAbandon(req: Request) {
  try {
    const ip = getClientIp(req);
    const limitResult = rateLimit(`abandon:${ip}`, { limit: 20, windowMs: 60000 });
    if (!limitResult.success) {
      return NextResponse.json({ success: false, skipped: true }, { status: 429 });
    }

    let userId: string | null = null;
    try {
      const session = await requireAuth();
      userId = session.userId;
    } catch {
      // Guest checkout abandon
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: true, skipped: true });
    }
    const sessionKey = typeof body.sessionKey === 'string' ? body.sessionKey.trim().slice(0, 128) : '';
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : undefined;
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 254) : undefined;
    const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim().slice(0, 20) : undefined;
    const items = Array.isArray(body.items) ? body.items : [];
    const totalINR = Number(body.totalINR) || 0;
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 250) : undefined;

    if (items.length === 0) {
      return NextResponse.json({ success: true, skipped: true });
    }

    // Prevent unauthenticated callers from colliding with or overwriting another user's lead key
    const safeSessionKey = userId
      ? `user_${userId}`
      : sessionKey && !/^(user|phone)_/i.test(sessionKey)
        ? `anon_${sessionKey}`
        : customerPhone
          ? `anon_phone_${crypto.createHash('sha256').update(customerPhone).digest('hex').slice(0, 24)}`
          : '';

    if (!safeSessionKey) {
      return NextResponse.json({ success: true, skipped: true });
    }

    let userRecord: { name: string | null; email: string; phone: string | null } | null = null;
    if (userId) {
      userRecord = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true, phone: true },
      });
    }

    // Resolve authoritative unit prices from DB / catalog JSON instead of trusting client-supplied prices
    const abandonIds: string[] = Array.from(
      new Set<string>(
        items
          .slice(0, 50)
          .map((it: any) => String(it?.productId || it?.id || '').trim())
          .filter(Boolean)
      )
    );
    const abandonDbRows =
      abandonIds.length > 0
        ? await prisma.product
            .findMany({
              where: { id: { in: abandonIds } },
              select: { id: true, title: true, price: true, customerPrice: true, source: true, wholesaleTiers: true },
            })
            .catch(() => [])
        : [];
    const abandonDbMap = new Map(abandonDbRows.map((p) => [p.id, p]));

    const resolvedItems = items.slice(0, 50).map((it: any) => {
      const pid = String(it.productId || it.id || '').slice(0, 100);
      const qty = Math.max(1, Math.min(500, Math.floor(Number(it.quantity) || 1)));
      const dbProd = abandonDbMap.get(pid);
      const catProd = findCatalogJsonProductById(pid);
      const unitINR = dbProd
        ? normalizeProductBasePriceToINR(dbProd)
        : catProd
          ? Math.max(0, Number(catProd.price ?? 0))
          : Math.max(0, Number(it.price ?? it.effectivePrice ?? 0));
      const unitPaise = Math.round(unitINR * 100);
      return {
        productId: pid,
        productName: String(dbProd?.title || catProd?.name || it.title || it.productName || 'Product').slice(0, 200),
        quantity: qty,
        unitPricePaise: unitPaise,
        subtotalPaise: unitPaise * qty,
      };
    });

    const computedTotalPaise = resolvedItems.reduce((sum: number, i: any) => sum + i.subtotalPaise, 0);

    await captureAbandonedCheckoutLead({
      sessionKey: safeSessionKey,
      customerId: userId,
      customerName: customerName || userRecord?.name || null,
      customerEmail: customerEmail || userRecord?.email || null,
      customerPhone: customerPhone || userRecord?.phone || null,
      items: resolvedItems,
      orderValuePaise: computedTotalPaise,
      reason,
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Checkout abandon capture error:', err);
    return NextResponse.json({ success: false }, { status: 200 });
  }
}

// ---------------------------------------------------------------------------
// 8. POST /api/checkout/international-quote
// ---------------------------------------------------------------------------
export async function handleInternationalQuote(req: Request) {
  try {
    const ip = getClientIp(req);
    const limitResult = rateLimit(`intl-quote:${ip}`, { limit: 15, windowMs: 60000 });
    if (!limitResult.success) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${limitResult.reset} seconds.` },
        { status: 429, headers: { 'Retry-After': String(limitResult.reset) } }
      );
    }

    let userId: string | null = null;
    try {
      const session = await requireAuth();
      userId = session.userId;
    } catch {
      // Guest export quote flow allowed
    }

    const rawBody = await req.json().catch(() => null);
    const validation = validateBody(InternationalQuoteSchema, rawBody);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { sessionKey, customerEmail, customerPhone, address, items, totalINR } = validation.data;
    if (isIndiaCountry(address.country)) {
      return NextResponse.json(
        { error: 'Please select an international destination country for export freight quotes.' },
        { status: 400 }
      );
    }

    // Resolve authoritative unit prices from DB / catalog JSON instead of trusting client-supplied prices
    const intlIds = Array.from(new Set(items.slice(0, 50).map((it) => String(it.productId || '').trim()).filter(Boolean)));
    const intlDbRows =
      intlIds.length > 0
        ? await prisma.product
            .findMany({
              where: { id: { in: intlIds } },
              select: { id: true, title: true, price: true, customerPrice: true, source: true, wholesaleTiers: true },
            })
            .catch(() => [])
        : [];
    const intlDbMap = new Map(intlDbRows.map((p) => [p.id, p]));

    const resolvedItems = items.slice(0, 50).map((it) => {
      const pid = it.productId.slice(0, 100);
      const dbProd = intlDbMap.get(pid);
      const catProd = findCatalogJsonProductById(pid);
      const unitINR = dbProd
        ? normalizeProductBasePriceToINR(dbProd)
        : catProd
          ? Math.max(0, Number(catProd.price ?? 0))
          : Math.max(0, Number(it.price ?? 0));
      const unitPaise = Math.round(unitINR * 100);
      return {
        productId: pid,
        productName: `${String(dbProd?.title || catProd?.name || it.title || 'Product')}${it.variantLabel ? ` (${it.variantLabel})` : ''}`.slice(0, 200),
        quantity: it.quantity,
        unitPricePaise: unitPaise,
        subtotalPaise: unitPaise * it.quantity,
      };
    });

    const computedTotalPaise = resolvedItems.reduce((sum, i) => sum + i.subtotalPaise, 0);

    const safeSessionKey = `intl_${sessionKey || crypto.randomUUID()}`;
    const addressSummary = `${address.line1}${address.line2 ? `, ${address.line2}` : ''}, ${address.city}, ${address.state} ${address.pincode}, ${address.country}`;
    const reason = `International Export Quote (${address.country}) — Ship to: ${addressSummary} — Air freight quoted by weight (~₹2,000/kg benchmark); destination customs/duties payable by buyer`;

    const lead = await captureAbandonedCheckoutLead({
      sessionKey: safeSessionKey,
      customerId: userId,
      customerName: address.name || address.fullName || 'International Buyer',
      customerEmail,
      customerPhone,
      items: resolvedItems,
      orderValuePaise: computedTotalPaise,
      reason: reason.slice(0, 600),
    });

    return NextResponse.json({
      success: true,
      referenceId: lead?.id ? `EXP-${lead.id.slice(0, 8).toUpperCase()}` : `EXP-${Date.now().toString(36).toUpperCase()}`,
    });
  } catch (err: any) {
    console.error('International quote error:', err);
    return NextResponse.json({ error: 'Unable to submit export quote request.' }, { status: 500 });
  }
}


