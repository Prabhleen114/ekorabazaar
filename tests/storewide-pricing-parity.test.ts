import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

// Keep legacy SCRAPER fixture ID 2877 visible in this unit test even though it is
// deprecated in production as a duplicate of Ekora original 442.
vi.mock('@/lib/product-redirects', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/product-redirects')>();
  return { ...mod, isDeprecatedProductId: () => false };
});

// Mock stateful fixtures covering all 5 ProductSource values
const mockStore = vi.hoisted(() => ({
  products: new Map<string, any>(),
  cartItems: [] as any[],
  userRole: 'CUSTOMER' as 'CUSTOMER' | 'ADMIN' | 'GUEST',
  userId: 'cust-parity-1',
  razorpayOrders: [] as any[],
  createdOrders: [] as any[],
  ipSeq: 0,
}));

function resetFixtures() {
  mockStore.products.clear();
  mockStore.cartItems = [];
  mockStore.userRole = 'CUSTOMER';
  mockStore.userId = 'cust-parity-1';
  mockStore.razorpayOrders = [];
  mockStore.createdOrders = [];

  // 1. SCRAPER — Product 2877 (DB ₹2,378, wholesaleTiers: null; stale JSON has ₹2,000 + tiers)
  mockStore.products.set('2877', {
    id: '2877',
    title: 'PURE JASMINUM GRANDIFLORUM ESSENTIAL OIL (JASMINE) 100% PURE',
    source: 'SCRAPER',
    price: 2378,
    customerPrice: null,
    mrp: null,
    stock: 500,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    adminManaged: false,
    wholesaleTiers: null,
    category: 'Essential Oils',
    imageUrl: 'https://example.com/2877.jpg',
    images: [],
    sellerId: null,
    seller: null,
    categoryRef: { name: 'Essential Oils' },
  });

  // 1b. SCRAPER — DB-only product not in products.json, with explicit DB tiers
  mockStore.products.set('scraper-only-9991', {
    id: 'scraper-only-9991',
    title: 'SCRAPER DB ONLY WAX BLOCK',
    source: 'SCRAPER',
    price: 300,
    customerPrice: null,
    mrp: null,
    stock: 200,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    adminManaged: false,
    wholesaleTiers: [
      { minQty: 1, maxQty: 9, price: 300, discountPct: 0 },
      { minQty: 10, maxQty: 49, price: 270, discountPct: 10 },
      { minQty: 50, maxQty: null, price: 250, discountPct: 16.7 },
    ],
    category: 'Candle Waxes & Additives',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: null,
    seller: null,
    categoryRef: { name: 'Candle Waxes & Additives' },
  });

  // 2. ADMIN — Product 2418 (DB ₹240, wholesaleTiers: null; stale JSON has 50+ = ₹140)
  mockStore.products.set('2418', {
    id: '2418',
    title: 'LEMON SOAP BASE',
    source: 'ADMIN',
    price: 240,
    customerPrice: null,
    mrp: null,
    stock: 500,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    adminManaged: true,
    wholesaleTiers: null,
    category: 'Soap Bases',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: null,
    seller: null,
    categoryRef: { name: 'Soap Bases' },
  });

  // 3. CATALOG — Product 247 (DB 22800 paise = ₹228 + DB tiers; stale JSON has variants[0].price = 190)
  mockStore.products.set('247', {
    id: '247',
    title: 'Turmeric Root Essential Oil',
    source: 'CATALOG',
    price: 22800,
    customerPrice: 22800,
    mrp: null,
    stock: 500,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    adminManaged: false,
    wholesaleTiers: [
      { minQty: 1, maxQty: 9, price: 228, discountPct: 0 },
      { minQty: 10, maxQty: 49, price: 210, discountPct: 7.9 },
      { minQty: 50, maxQty: null, price: 204, discountPct: 10.5 },
    ],
    category: 'Essential Oils',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Essential Oils' },
  });

  // 4. SELLER — Active seller product with DB Rupee tiers (>= ₹100 base must NOT trigger /100 bug)
  mockStore.products.set('seller-tier-prod-1', {
    id: 'seller-tier-prod-1',
    title: 'Seller Bulk Soy Wax Pack',
    source: 'SELLER',
    price: 240,
    customerPrice: null,
    mrp: 300,
    stock: 500,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    adminManaged: false,
    wholesaleTiers: [
      { minQty: 1, maxQty: 9, price: 240, discountPct: 0 },
      { minQty: 10, maxQty: 49, price: 220, discountPct: 8.3 },
      { minQty: 50, maxQty: null, price: 200, discountPct: 16.7 },
    ],
    category: 'Candle Waxes & Additives',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'seller-1',
    seller: { id: 'seller-1', accountStatus: 'ACTIVE', brandName: 'Test Craft Seller' },
    categoryRef: { name: 'Candle Waxes & Additives' },
  });

  // 5a. EKORA_OFFICIAL — Product 13 (DB 13920 paise = ₹139.20, wholesaleTiers: null; JSON has 140)
  mockStore.products.set('13', {
    id: '13',
    title: '4 CAVITY CARTOON SILICON MOLD',
    source: 'EKORA_OFFICIAL',
    price: 13920,
    customerPrice: null,
    mrp: null,
    stock: 500,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    adminManaged: false,
    wholesaleTiers: null,
    category: 'Silicone & Baking Molds',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Silicone & Baking Molds' },
  });

  // 5b. EKORA_OFFICIAL — Product 790 (paise base + paise DB tiers at 1, 12, 52)
  mockStore.products.set('790', {
    id: '790',
    title: 'Ekora Official Fragrance Oil',
    source: 'EKORA_OFFICIAL',
    price: 35000,
    customerPrice: 35000,
    mrp: null,
    stock: 500,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    adminManaged: false,
    wholesaleTiers: [
      { minQty: 1, maxQty: 11, price: 35000, discountPct: 0 },
      { minQty: 12, maxQty: 51, price: 31500, discountPct: 10 },
      { minQty: 52, maxQty: null, price: 29750, discountPct: 15 },
    ],
    category: 'Fragrance Oils',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Fragrance Oils' },
  });
}

vi.mock('@/lib/db', () => {
  const prismaMock: any = {
    product: {
      findMany: vi.fn(async ({ where }: any = {}) => {
        let all = Array.from(mockStore.products.values());
        if (where?.id?.in) {
          const ids = new Set(where.id.in.map(String));
          all = all.filter((p) => ids.has(String(p.id)));
        }
        if (where?.status === 'PUBLISHED') {
          all = all.filter((p) => p.status === 'PUBLISHED');
        }
        if (where?.isActive === true) {
          all = all.filter((p) => p.isActive !== false);
        }
        if (Array.isArray(where?.OR)) {
          all = all.filter((p) =>
            where.OR.some((cond: any) => {
              if (cond?.status?.not !== undefined) return p.status !== cond.status.not;
              if (cond?.isActive !== undefined) return p.isActive === cond.isActive;
              return false;
            })
          );
        }
        return all;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        return mockStore.products.get(String(where.id)) || null;
      }),
      update: vi.fn(async ({ where }: any) => mockStore.products.get(String(where.id))),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const p = mockStore.products.get(String(where?.id));
        if (!p) return { count: 0 };
        if (where?.status && p.status !== where.status) return { count: 0 };
        if (where?.isActive !== undefined && (p.isActive !== false) !== where.isActive) return { count: 0 };
        const needed = Number(where?.stock?.gte ?? 0);
        if (Number(p.stock ?? 0) < needed) return { count: 0 };
        if (data?.stock?.decrement) {
          p.stock = Number(p.stock) - Number(data.stock.decrement);
        }
        return { count: 1 };
      }),
    },
    cart: {
      findUnique: vi.fn(async () => ({
        id: 'cart-1',
        userId: mockStore.userId,
        items: mockStore.cartItems.map((ci) => ({
          ...ci,
          product: mockStore.products.get(String(ci.productId)),
        })),
      })),
    },
    address: {
      findUnique: vi.fn(async ({ where }: any) => ({
        id: where.id,
        userId: mockStore.userId,
        name: 'Test Buyer',
        phone: '9999999999',
        line1: '123 Studio Rd',
        city: 'Delhi',
        state: 'Delhi',
        pincode: '110001',
      })),
    },
    user: {
      findUnique: vi.fn(async () => ({
        name: 'Test Buyer',
        email: 'buyer@example.com',
        phone: '9999999999',
      })),
      create: vi.fn(async ({ data }: any) => ({ id: data.id })),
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
    cartItem: { deleteMany: vi.fn(async () => ({ count: 0 })) },
    event: { create: vi.fn(async () => ({})) },
    order: {
      create: vi.fn(async ({ data }: any) => {
        const order = { id: `ord-${mockStore.createdOrders.length + 1}`, ...data };
        mockStore.createdOrders.push(order);
        return order;
      }),
    },
    orderStatusHistory: { create: vi.fn(async () => ({ id: 'hist-1' })) },
    payment: {
      create: vi.fn(async ({ data }: any) => ({ id: 'pay-1', ...data })),
    },
    orderAdjustment: { create: vi.fn(async () => ({})) },
    $transaction: vi.fn(async (cb: any) => cb(prismaMock)),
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
      create: vi.fn(async (options: any) => {
        mockStore.razorpayOrders.push(options);
        return { id: `rzp_order_${mockStore.razorpayOrders.length}`, ...options };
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
vi.mock('@/lib/server-ci', () => ({
  logPaymentAttempt: vi.fn(async () => {}),
  logApiError: vi.fn(async () => {}),
  logPurchase: vi.fn(async () => {}),
  logPaymentFail: vi.fn(async () => {}),
}));
vi.mock('@/lib/leads-server', () => ({
  upsertOrderLead: vi.fn(async () => {}),
  markCustomerLeadsConverted: vi.fn(async () => {}),
  captureAbandonedCheckoutLead: vi.fn(async () => {}),
}));

import {
  calculateItemPrice,
  normalizeProductBasePriceToINR,
  normalizeTierPriceToINR,
  resolveDbProductTiersToINR,
  STANDARD_SHIPPING_BASE_INR,
} from '@/lib/pricing';
import { getUnifiedCatalog, invalidateCatalogCache } from '@/lib/catalog';
import { handleGetCart, handleGuestCart } from '@/server/api/handlers/cart';
import { handleQuote, handleCreateOrder } from '@/server/api/handlers/checkout';

describe('Storewide Product Price Parity Suite (All 5 Sources + Product 2877)', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long!';
    resetFixtures();
    invalidateCatalogCache();
  });

  describe('Product 2877 (SCRAPER): Authoritative DB Price ₹2,378 Everywhere', () => {
    it('resolves DB base price ₹2,378 without stale JSON ₹2,000 tier override across qty 1, 10, 50', () => {
      const p2877 = mockStore.products.get('2877');
      expect(normalizeProductBasePriceToINR(p2877)).toBe(2378);

      const resolvedTiers = resolveDbProductTiersToINR(p2877);
      expect(resolvedTiers).toEqual([
        { minQty: 1, maxQty: null, price: 2378, discountPct: 0 },
      ]);

      expect(calculateItemPrice(p2877, 1)).toBe(2378);
      expect(calculateItemPrice(p2877, 10)).toBe(2378);
      expect(calculateItemPrice(p2877, 50)).toBe(2378);
    });

    it('matches Shop (getUnifiedCatalog), Guest Cart, Logged-in Cart, Quote, Checkout Order, and Razorpay at ₹2,378 (+ ₹90 base Standard shipping) for qty 1', async () => {
      // 1. Shop catalog
      const { catalog } = await getUnifiedCatalog();
      const shop2877 = catalog.find((item) => item.id === '2877');
      expect(shop2877).toBeDefined();
      expect(shop2877!.price).toBe(2378);
      expect((shop2877 as any).variants).toEqual([]);
      expect(shop2877!.tiers).toEqual([{ minQty: 1, maxQty: null, price: 2378, discountPct: 0 }]);
      expect(calculateItemPrice(shop2877, 1)).toBe(2378);

      // 2. Guest Cart API (ignoring tampered/stale price on client)
      const guestReq = new NextRequest('http://localhost/api/cart/guest', {
        method: 'POST',
        body: JSON.stringify({ items: [{ productId: '2877', quantity: 1, price: 2000 }] }),
      });
      const guestJson = await (await handleGuestCart(guestReq)).json();
      expect(guestJson.items[0].effectivePrice).toBe(2378);
      expect(guestJson.totalAmount).toBe(2378);

      // 3. Logged-in Cart API
      mockStore.cartItems = [{ id: 'ci-1', productId: '2877', quantity: 1 }];
      const cartJson = await (await handleGetCart(new NextRequest('http://localhost/api/cart'))).json();
      expect(cartJson.items[0].effectivePrice).toBe(2378);
      expect(cartJson.totalAmount).toBe(2378);

      // 4. Checkout Quote API (with stale client price 2000 ignored)
      const quoteReq = new Request('http://localhost/api/checkout/quote', {
        method: 'POST',
        body: JSON.stringify({ items: [{ productId: '2877', quantity: 1, price: 2000 }] }),
      });
      const quoteJson = await (await handleQuote(quoteReq)).json();
      expect(quoteJson.quote.items[0].price).toBe(2378);
      expect(quoteJson.quote.eligibleSubtotal).toBe(2378);
      expect(quoteJson.quote.shipping).toBe(STANDARD_SHIPPING_BASE_INR);
      expect(quoteJson.quote.grandTotal).toBe(2468);
      // Inclusive 18% GST inside ₹2,378 (not added on top of ₹2,468)
      expect(quoteJson.quote.tax).toBe(362.75);

      // 5. Checkout Create Order & Razorpay gateway amount
      const createReq = new Request('http://localhost/api/checkout/create-order', {
        method: 'POST',
        headers: { 'x-real-ip': '198.51.100.250' },
        body: JSON.stringify({
          items: [{ productId: '2877', quantity: 1 }],
          addressId: 'addr-1',
        }),
      });
      const createJson = await (await handleCreateOrder(createReq)).json();
      expect(createJson.success).toBe(true);
      expect(createJson.amount).toBe(246800);
      expect(mockStore.createdOrders[0].items.create[0].priceSnapshot).toBe(237800);
      expect(mockStore.createdOrders[0].subtotal).toBe(237800);
      expect(mockStore.createdOrders[0].shipping).toBe(9000);
      expect(mockStore.createdOrders[0].total).toBe(246800);
      expect(mockStore.razorpayOrders[0].amount).toBe(246800);
    });
  });

  describe('Storewide Parity Across All 5 Sources at Qty 1, 10, 50', () => {
    const cases = [
      { id: '2877', source: 'SCRAPER', qty: 1, expectedUnitINR: 2378 },
      { id: 'scraper-only-9991', source: 'SCRAPER', qty: 1, expectedUnitINR: 300 },
      { id: 'scraper-only-9991', source: 'SCRAPER', qty: 10, expectedUnitINR: 270 },
      { id: 'scraper-only-9991', source: 'SCRAPER', qty: 50, expectedUnitINR: 250 },
      { id: '2418', source: 'ADMIN', qty: 1, expectedUnitINR: 240 },
      { id: '2418', source: 'ADMIN', qty: 10, expectedUnitINR: 240 },
      { id: '2418', source: 'ADMIN', qty: 50, expectedUnitINR: 240 },
      { id: '247', source: 'CATALOG', qty: 1, expectedUnitINR: 228 },
      { id: '247', source: 'CATALOG', qty: 10, expectedUnitINR: 210 },
      { id: '247', source: 'CATALOG', qty: 50, expectedUnitINR: 204 },
      { id: 'seller-tier-prod-1', source: 'SELLER', qty: 1, expectedUnitINR: 240 },
      { id: 'seller-tier-prod-1', source: 'SELLER', qty: 10, expectedUnitINR: 220 },
      { id: 'seller-tier-prod-1', source: 'SELLER', qty: 50, expectedUnitINR: 200 },
      { id: '13', source: 'EKORA_OFFICIAL', qty: 1, expectedUnitINR: 139.2 },
      { id: '13', source: 'EKORA_OFFICIAL', qty: 10, expectedUnitINR: 139.2 },
      { id: '13', source: 'EKORA_OFFICIAL', qty: 50, expectedUnitINR: 139.2 },
      { id: '790', source: 'EKORA_OFFICIAL', qty: 1, expectedUnitINR: 350 },
      { id: '790', source: 'EKORA_OFFICIAL', qty: 10, expectedUnitINR: 350 },
      { id: '790', source: 'EKORA_OFFICIAL', qty: 50, expectedUnitINR: 315 },
    ];

    it.each(cases)(
      '$source product $id @ qty $qty agrees across Shop, Cart, Quote, Order, and Razorpay (₹$expectedUnitINR/unit)',
      async ({ id, qty, expectedUnitINR }) => {
        const dbProd = mockStore.products.get(id);
        expect(calculateItemPrice(dbProd, qty)).toBe(expectedUnitINR);

        // Shop catalog merges DB SCRAPER & removes stale variants/JSON tiers
        const { catalog } = await getUnifiedCatalog();
        const shopItem = catalog.find((c) => c.id === id);
        expect(shopItem).toBeDefined();
        expect(calculateItemPrice(shopItem, qty)).toBe(expectedUnitINR);

        // Guest cart & Logged-in cart
        const guestJson = await (
          await handleGuestCart(
            new NextRequest('http://localhost/api/cart/guest', {
              method: 'POST',
              body: JSON.stringify({ items: [{ productId: id, quantity: qty }] }),
            })
          )
        ).json();
        expect(guestJson.items[0].effectivePrice).toBe(expectedUnitINR);

        mockStore.cartItems = [{ id: `ci-${id}`, productId: id, quantity: qty }];
        const cartJson = await (
          await handleGetCart(new NextRequest('http://localhost/api/cart'))
        ).json();
        expect(cartJson.items[0].effectivePrice).toBe(expectedUnitINR);

        // Quote vs Order vs Razorpay
        const quoteJson = await (
          await handleQuote(
            new Request('http://localhost/api/checkout/quote', {
              method: 'POST',
              body: JSON.stringify({ items: [{ productId: id, quantity: qty }] }),
            })
          )
        ).json();
        expect(quoteJson.quote.items[0].price).toBe(expectedUnitINR);

        const ipOctet = ((++mockStore.ipSeq) % 240) + 1;
        const createJson = await (
          await handleCreateOrder(
            new Request('http://localhost/api/checkout/create-order', {
              method: 'POST',
              headers: { 'x-real-ip': `198.51.100.${ipOctet}` },
              body: JSON.stringify({
                items: [{ productId: id, quantity: qty }],
                addressId: 'addr-1',
              }),
            })
          )
        ).json();

        const createdOrder = mockStore.createdOrders[0];
        const expectedUnitPaise = Math.round(expectedUnitINR * 100);
        expect(createdOrder.items.create[0].priceSnapshot).toBe(expectedUnitPaise);
        expect(createdOrder.shipping).toBe(Math.round(quoteJson.quote.shipping * 100));
        expect(createJson.amount).toBe(Math.round(quoteJson.quote.grandTotal * 100));
        expect(mockStore.razorpayOrders[0].amount).toBe(createJson.amount);
      }
    );

    it('fixes normalizeTierPriceToINR for SELLER/Catalog basePrice >= ₹100 (never divides ₹200 tier by 100 to ₹2)', () => {
      const sellerProd = mockStore.products.get('seller-tier-prod-1');
      const baseINR = normalizeProductBasePriceToINR(sellerProd);
      expect(baseINR).toBe(240);
      expect(normalizeTierPriceToINR(200, baseINR)).toBe(200);
    });
  });

  describe('UI Component Safeguards', () => {
    it('MiniCartDrawer hydrates guest items via /api/cart/guest instead of stale localStorage basePrice', () => {
      const drawerSrc = fs.readFileSync(
        path.join(process.cwd(), 'src/components/MiniCartDrawer.tsx'),
        'utf8'
      );
      expect(drawerSrc).toContain('/api/cart/guest');
    });

    it('ProductCard converts bulk tier prices with normalizeTierPriceToINR (not normalizeTierPriceToRupees)', () => {
      const cardSrc = fs.readFileSync(
        path.join(process.cwd(), 'src/components/ProductCard.tsx'),
        'utf8'
      );
      expect(cardSrc).toContain('normalizeTierPriceToINR(rawTierPrice, rawEffective)');
      expect(cardSrc).not.toContain('normalizeTierPriceToRupees(rawTierPrice, rawEffective)');
    });

    it('Product page resolves DB tiers via resolveProductVariantsAndUnit (backed by resolveDbProductTiersToINR) without stale JSON tier/variant overrides', () => {
      const pdpSrc = fs.readFileSync(
        path.join(process.cwd(), 'src/app/products/[id]/page.tsx'),
        'utf8'
      );
      const variantsSrc = fs.readFileSync(
        path.join(process.cwd(), 'src/lib/variants.ts'),
        'utf8'
      );
      expect(pdpSrc).toContain('resolveProductVariantsAndUnit');
      expect(pdpSrc).not.toContain('catalogValidTiers');
      expect(variantsSrc).toContain('resolveDbProductTiersToINR');
    });
  });
});
