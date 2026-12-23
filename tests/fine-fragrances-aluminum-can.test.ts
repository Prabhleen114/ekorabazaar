import { beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';

const mockStore = vi.hoisted(() => ({
  userId: 'cust-ff-test',
  userRole: 'CUSTOMER' as 'CUSTOMER' | 'GUEST',
  products: new Map<string, Record<string, unknown>>(),
  cartItems: [] as Array<Record<string, unknown>>,
  createdOrders: [] as Array<{
    items: { create: Array<{ productId: string; priceSnapshot: number; productNameSnapshot: string }> };
    pricingSnapshot?: { items?: Array<{ selectedSize?: string | null }> };
    subtotal: number;
    total: number;
  }>,
  razorpayOrders: [] as Array<{ amount: number }>,
}));

function resetFixtures() {
  mockStore.userId = 'cust-ff-test';
  mockStore.userRole = 'CUSTOMER';
  mockStore.products.clear();
  mockStore.cartItems = [];
  mockStore.createdOrders = [];
  mockStore.razorpayOrders = [];

  mockStore.products.set('8115', {
    id: '8115',
    title: 'Acqua Di Gio — Fine Fragrance Oil (Inspired)',
    description: 'Concentrated Fine Fragrance Oil.',
    source: 'EKORA_OFFICIAL',
    price: 65000,
    customerPrice: 65000,
    mrp: null,
    stock: 500,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: {
      tiers: [],
      variants: [
        { size: '100 g / Standard Bottle', price: 65000, tiers: [], inStock: true, weightKg: 0.1 },
        { size: '100 g / Aluminum Can', price: 75000, tiers: [], inStock: true, weightKg: 0.1 },
        { size: '1 Kg / Standard Bottle', price: 580000, tiers: [], inStock: true, weightKg: 1 },
        { size: '1 Kg / Aluminum Can', price: 590000, tiers: [], inStock: true, weightKg: 1 },
      ],
    },
    category: 'Fine Fragrances',
    imageUrl: '/images/products/fine-fragrances/acqua-di-gio.webp',
    images: ['/images/products/fine-fragrances/acqua-di-gio.webp'],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Fine Fragrances' },
  });
}

vi.mock('@/lib/db', () => {
  const prismaMock: Record<string, unknown> = {
    product: {
      findMany: vi.fn(async ({ where }: { where?: { id?: { in?: string[] } } } = {}) => {
        let all = Array.from(mockStore.products.values());
        if (where?.id && Array.isArray(where.id.in)) {
          const ids = new Set(where.id.in.map(String));
          all = all.filter((p) => ids.has(String(p.id)));
        }
        return all;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => mockStore.products.get(String(where.id)) || null),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    cart: {
      upsert: vi.fn(async () => ({ id: 'cart-ff-1', userId: mockStore.userId })),
      findUnique: vi.fn(async () => ({
        id: 'cart-ff-1',
        userId: mockStore.userId,
        items: mockStore.cartItems.map((ci) => ({
          ...ci,
          product: mockStore.products.get(String(ci.productId)),
        })),
      })),
    },
    cartItem: {
      findUnique: vi.fn(async ({ where }: { where?: { cartId_productId?: { productId?: string } } }) => {
        const pid = where?.cartId_productId?.productId;
        return mockStore.cartItems.find((ci) => ci.productId === pid) || null;
      }),
      upsert: vi.fn(async ({ where, create, update }: { where?: { cartId_productId?: { productId?: string } }; create: Record<string, unknown>; update: { quantity: number } }) => {
        const pid = where?.cartId_productId?.productId;
        const idx = mockStore.cartItems.findIndex((ci) => ci.productId === pid);
        if (idx >= 0) {
          mockStore.cartItems[idx].quantity = update.quantity;
          return mockStore.cartItems[idx];
        }
        const created = { id: `ci-${mockStore.cartItems.length + 1}`, ...create };
        mockStore.cartItems.push(created);
        return created;
      }),
    },
    address: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        userId: mockStore.userId,
        name: 'Perfumer Buyer',
        phone: '9999999999',
        line1: '12 Fragrance Street',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400001',
      })),
    },
    user: {
      findUnique: vi.fn(async () => ({ name: 'Perfumer Buyer', email: 'buyer@example.com', phone: '9999999999' })),
      create: vi.fn(async ({ data }: { data: { id: string } }) => ({ id: data.id })),
    },
    coupon: { findUnique: vi.fn(async () => null) },
    couponUsage: { count: vi.fn(async () => 0), create: vi.fn(async () => ({})) },
    ekoraPointsLedger: {
      findMany: vi.fn(async () => []),
      findUnique: vi.fn(async () => null),
      create: vi.fn(async () => ({})),
      update: vi.fn(async () => ({})),
    },
    ekoraRedemptionAllocation: { create: vi.fn(async () => ({})) },
    giftClaim: { findFirst: vi.fn(async () => null), create: vi.fn(async () => ({})) },
    event: { create: vi.fn(async () => ({})) },
    order: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const order = {
          id: `ord-ff-${mockStore.createdOrders.length + 1}`,
          items: data.items as {
            create: Array<{ productId: string; priceSnapshot: number; productNameSnapshot: string }>;
          },
          pricingSnapshot: data.pricingSnapshot as { items?: Array<{ selectedSize?: string | null }> } | undefined,
          subtotal: Number(data.subtotal || 0),
          total: Number(data.total || 0),
        };
        mockStore.createdOrders.push(order);
        return order;
      }),
    },
    orderStatusHistory: { create: vi.fn(async () => ({ id: 'hist-1' })) },
    payment: { create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'pay-1', ...data })) },
    orderAdjustment: { create: vi.fn(async () => ({})) },
    $transaction: vi.fn(async (cb: (tx: Record<string, unknown>) => Promise<unknown>) => cb(prismaMock)),
  };
  return { default: prismaMock };
});

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn(async () => {
    if (mockStore.userRole === 'GUEST') throw new Error('UNAUTHORIZED');
    return { userId: mockStore.userId, role: mockStore.userRole, sellerId: null };
  }),
  requireCustomer: vi.fn(async () => {
    if (mockStore.userRole !== 'CUSTOMER') throw new Error('UNAUTHORIZED');
    return { userId: mockStore.userId, role: 'CUSTOMER', sellerId: null };
  }),
}));

vi.mock('@/lib/razorpay', () => ({
  razorpay: {
    orders: {
      create: vi.fn(async (options: { amount: number }) => {
        mockStore.razorpayOrders.push(options);
        return { id: `rzp_ff_${mockStore.razorpayOrders.length}`, ...options };
      }),
    },
  },
  verifyRazorpaySignature: vi.fn(() => true),
}));

vi.mock('@/lib/checkout-config', async (importOriginal) => {
  const orig = await importOriginal<typeof import('@/lib/checkout-config')>();
  return {
    ...orig,
    getActiveCheckoutTiers: vi.fn(async () => orig.FALLBACK_TIERS),
    getCheckoutConfig: vi.fn(async () => orig.FALLBACK_CONFIG),
  };
});

vi.mock('@/lib/checkout-events', () => ({ logCheckoutEvent: vi.fn(async () => {}) }));

vi.mock('@/lib/deleted-products', () => ({
  getDeletedProductIds: vi.fn(async () => new Set<string>()),
  getDeletedProductCount: vi.fn(async () => 0),
  isProductDeleted: vi.fn(async () => false),
}));

vi.mock('@/lib/leads-server', () => ({
  upsertOrderLead: vi.fn(async () => {}),
  captureAbandonedCheckoutLead: vi.fn(async () => {}),
}));

vi.mock('@/lib/server-ci', () => ({
  logPaymentAttempt: vi.fn(async () => {}),
  logApiError: vi.fn(async () => {}),
  logPaymentFail: vi.fn(async () => {}),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock('@next/third-parties/google', () => ({
  sendGAEvent: vi.fn(),
}));

import { getCatalogJsonProducts, findCatalogJsonProductById } from '@/lib/catalog-json';
import { resolveProductVariantsAndUnit, resolveLineItemPricing } from '@/lib/variants';
import { resolveItemUnitWeightKg, STANDARD_SHIPPING_BASE_INR } from '@/lib/shipping';
import { generateProductGroupSchema } from '@/lib/seo';
import { handleGuestCart, handlePostCart, handleGetCart } from '@/server/api/handlers/cart';
import { handleQuote, handleCreateOrder } from '@/server/api/handlers/checkout';
import { CART_VARIANTS_COOKIE } from '@/lib/cart-variants-cookie';
import PricingWidget from '@/components/PricingWidget';

describe('Fine Fragrances weight-scaled pricing (+₹100/100g, +₹1,000/1Kg) and Aluminum Can (+₹100) variants', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long!';
    resetFixtures();
  });

  it('configures all 404 Fine Fragrances in products.json with 4 clean size/container variants and +₹100 Aluminum Can surcharge', () => {
    const all = getCatalogJsonProducts();
    const fineFragrances = all.filter((p) => p.category === 'Fine Fragrances');
    expect(fineFragrances).toHaveLength(404);

    for (const p of fineFragrances) {
      const vars = p.variants as Array<{ size: string; price: number; inStock?: boolean; weightKg?: number }>;
      expect(Array.isArray(vars), `Missing variants on ${p.id}`).toBe(true);
      expect(vars.map((v) => v.size)).toEqual([
        '100 g / Standard Bottle',
        '100 g / Aluminum Can',
        '1 Kg / Standard Bottle',
        '1 Kg / Aluminum Can',
      ]);
      expect(p.price).toBe(vars[0].price);
      expect(vars[1].price).toBe(vars[0].price + 100);
      expect(vars[3].price).toBe(vars[2].price + 100);
      expect(vars[0].price).toBeGreaterThanOrEqual(500);
      expect(vars[2].price).toBeGreaterThanOrEqual(4200);
      expect(vars.map((v) => v.weightKg)).toEqual([0.1, 0.1, 1, 1]);
      expect(vars.every((v) => v.inStock === true)).toBe(true);
    }

    const amberOudh = findCatalogJsonProductById('8114') as { price: number; variants: Array<{ price: number }> };
    expect(amberOudh.price).toBe(1900);
    expect(amberOudh.variants.map((v) => v.price)).toEqual([1900, 2000, 17000, 17100]);

    const acqua = findCatalogJsonProductById('8115') as { price: number; variants: Array<{ price: number }> };
    expect(acqua.price).toBe(650);
    expect(acqua.variants.map((v) => v.price)).toEqual([650, 750, 5800, 5900]);
  });

  it('resolves DB paise variants, shipping weight (no glass padding), and ProductGroup schema accurately', () => {
    const dbProd = mockStore.products.get('8115')!;
    const jsonProd = findCatalogJsonProductById('8115');

    const resolvedDb = resolveProductVariantsAndUnit({ product: dbProd, catalogItem: jsonProd });
    const resolvedJson = resolveProductVariantsAndUnit({ product: null, catalogItem: jsonProd });

    expect(resolvedDb.variants.map((v) => [v.size, v.price])).toEqual([
      ['100 g / Standard Bottle', 650],
      ['100 g / Aluminum Can', 750],
      ['1 Kg / Standard Bottle', 5800],
      ['1 Kg / Aluminum Can', 5900],
    ]);
    expect(resolvedJson.variants.map((v) => [v.size, v.price])).toEqual(
      resolvedDb.variants.map((v) => [v.size, v.price])
    );

    expect(
      resolveItemUnitWeightKg({
        product: dbProd,
        catalogItem: jsonProd,
        variantLabel: '100 g / Aluminum Can',
      })
    ).toBe(0.1);
    expect(
      resolveItemUnitWeightKg({
        product: dbProd,
        catalogItem: jsonProd,
        variantLabel: '1 Kg / Aluminum Can',
      })
    ).toBe(1);

    const schema = generateProductGroupSchema(
      dbProd as unknown as Parameters<typeof generateProductGroupSchema>[0],
      resolvedDb.variants
    );
    const hasVariant = schema?.hasVariant as Array<{ offers?: { price?: number } }> | undefined;
    expect(hasVariant).toHaveLength(4);
    expect(hasVariant?.map((v) => v?.offers?.price)).toEqual([650, 750, 5800, 5900]);
  });

  it('renders PricingWidget with two-row Size and Container selectors and +₹100 badge for Aluminum Can', () => {
    const jsonProd = findCatalogJsonProductById('8115')!;
    const resolved = resolveProductVariantsAndUnit({ product: null, catalogItem: jsonProd });

    const html = renderToStaticMarkup(
      React.createElement(PricingWidget, {
        productId: '8115',
        productName: String(jsonProd.name),
        basePrice: Number(jsonProd.price),
        tiers: [],
        variants: resolved.variants,
        category: 'Fine Fragrances',
        inStock: true,
      })
    );

    expect(html).toContain('Select Weight / Size (2 Options)');
    expect(html).toContain('Select Container (2 Options)');
    expect(html).toContain('Standard Bottle');
    expect(html).toContain('Included');
    expect(html).toContain('Aluminum Can');
    expect(html).toContain('+₹100');
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-pressed="true"');
  });

  it('enforces server-authoritative Aluminum Can pricing across Cart, Quote, Checkout Order, and Razorpay', async () => {
    mockStore.userRole = 'GUEST';
    const guestPayload = [
      { productId: '8115', variantLabel: '100 g / Aluminum Can', quantity: 2, price: 1 },
    ];

    const guestRes = await handleGuestCart(
      new NextRequest('http://localhost/api/cart/guest', {
        method: 'POST',
        body: JSON.stringify({ items: guestPayload }),
      })
    );
    const guestJson = await guestRes.json();
    expect(guestJson.items[0].variantLabel).toBe('100 g / Aluminum Can');
    expect(guestJson.items[0].effectivePrice).toBe(750);
    expect(guestJson.totalAmount).toBe(1500);

    const quoteRes = await handleQuote(
      new Request('http://localhost/api/checkout/quote', {
        method: 'POST',
        body: JSON.stringify({ items: [{ productId: '8115', variantLabel: '1 Kg / Aluminum Can', quantity: 1, price: 1 }] }),
      })
    );
    const quoteJson = await quoteRes.json();
    expect(quoteJson.quote.eligibleSubtotal).toBe(5900);

    mockStore.userRole = 'CUSTOMER';
    const postCartRes = await handlePostCart(
      new NextRequest('http://localhost/api/cart', {
        method: 'POST',
        body: JSON.stringify({ productId: '8115', quantity: 1, variantLabel: '1 Kg / Aluminum Can' }),
      })
    );
    expect(postCartRes.status).toBe(200);
    const setCookie = postCartRes.cookies.get(CART_VARIANTS_COOKIE);
    const cookieHeader = `${CART_VARIANTS_COOKIE}=${encodeURIComponent(setCookie!.value)}`;

    const getCartRes = await handleGetCart(
      new NextRequest('http://localhost/api/cart', { headers: { cookie: cookieHeader } })
    );
    const getCartJson = await getCartRes.json();
    expect(getCartJson.items[0].variantLabel).toBe('1 Kg / Aluminum Can');
    expect(getCartJson.items[0].effectivePrice).toBe(5900);

    const orderRes = await handleCreateOrder(
      new Request('http://localhost/api/checkout/create-order', {
        method: 'POST',
        headers: { 'x-real-ip': '198.51.100.253', cookie: cookieHeader },
        body: JSON.stringify({
          items: [{ productId: '8115', quantity: 1 }],
          addressId: 'addr-1',
        }),
      })
    );
    expect(orderRes.status).toBe(200);
    expect(mockStore.createdOrders[0].subtotal).toBe(590000);
    expect(mockStore.createdOrders[0].items.create[0].priceSnapshot).toBe(590000);
    expect(mockStore.createdOrders[0].items.create[0].productNameSnapshot).toContain('1 Kg / Aluminum Can');
    expect(mockStore.createdOrders[0].pricingSnapshot?.items?.[0]?.selectedSize).toBe('1 Kg / Aluminum Can');
    expect(mockStore.razorpayOrders[0].amount).toBe(Math.round(quoteJson.quote.grandTotal * 100));
    expect(mockStore.razorpayOrders[0].amount).toBe(mockStore.createdOrders[0].total);

    const line = resolveLineItemPricing({
      product: mockStore.products.get('8115')!,
      catalogItem: findCatalogJsonProductById('8115'),
      variantLabel: '100 g / Aluminum Can',
      quantity: 1,
    });
    expect(line.unitPriceINR).toBe(750);
    expect(line.displayTitle).toContain('100 g / Aluminum Can');
    void STANDARD_SHIPPING_BASE_INR;
  });
});
