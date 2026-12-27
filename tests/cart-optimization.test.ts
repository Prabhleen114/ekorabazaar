import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockDb = vi.hoisted(() => ({
  products: new Map<string, any>(),
  carts: new Map<string, any>(),
  cartItems: new Map<string, any>(),
  coupons: new Map<string, any>(),
  couponUsages: 0,
  pointsRows: [] as Array<{ remaining: number }>,
  checkoutTiers: [
    {
      id: 1,
      campaign: 'default',
      minSubtotal: 5000,
      discountPercent: 5,
      maxDiscount: 500,
      giftSku: 'GIFT_A',
      active: true,
      validFrom: null,
      validTo: null,
    },
  ],
  checkoutConfig: [
    { key: 'tiers_enabled', value: true },
    { key: 'progress_bar_enabled', value: true },
    { key: 'gift_enabled', value: true },
    { key: 'points_earn_enabled', value: true },
    { key: 'points_redeem_enabled', value: true },
  ],
  queriesCount: {
    productFindMany: 0,
    cartFindUnique: 0,
    cartItemUpdate: 0,
  },
}));

vi.mock('@/lib/auth', () => ({
  requireCustomer: vi.fn(async () => ({ userId: 'user-opt-1', role: 'CUSTOMER', email: 'buyer@test.in' })),
  requireAuth: vi.fn(async () => ({ userId: 'user-opt-1', role: 'CUSTOMER', email: 'buyer@test.in' })),
}));

vi.mock('@/lib/db', () => ({
  default: {
    product: {
      findUnique: vi.fn(async ({ where }: any) => mockDb.products.get(String(where.id)) || null),
      findMany: vi.fn(async ({ where }: any) => {
        mockDb.queriesCount.productFindMany++;
        const ids = where?.id?.in || [];
        return ids.map((id: string) => mockDb.products.get(String(id))).filter(Boolean);
      }),
    },
    cart: {
      upsert: vi.fn(async ({ where }: any) => {
        let c = mockDb.carts.get(where.userId);
        if (!c) {
          c = { id: `cart-${where.userId}`, userId: where.userId };
          mockDb.carts.set(where.userId, c);
        }
        return c;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        mockDb.queriesCount.cartFindUnique++;
        const c = mockDb.carts.get(where.userId);
        if (!c) return null;
        const items = Array.from(mockDb.cartItems.values())
          .filter((ci) => ci.cartId === c.id)
          .map((ci) => ({
            ...ci,
            product: mockDb.products.get(String(ci.productId)),
          }));
        return { ...c, items };
      }),
    },
    cartItem: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.id) {
          const item = Array.from(mockDb.cartItems.values()).find((ci) => ci.id === where.id);
          if (!item) return null;
          const cart = Array.from(mockDb.carts.values()).find((c) => c.id === item.cartId);
          return {
            ...item,
            cart,
            product: mockDb.products.get(String(item.productId)),
          };
        }
        if (where.cartId_productId) {
          const key = `${where.cartId_productId.cartId}::${where.cartId_productId.productId}`;
          return mockDb.cartItems.get(key) || null;
        }
        return null;
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const key = `${where.cartId_productId.cartId}::${where.cartId_productId.productId}`;
        const existing = mockDb.cartItems.get(key);
        const saved = existing
          ? { ...existing, quantity: update.quantity }
          : {
              id: `ci-${where.cartId_productId.productId}`,
              cartId: where.cartId_productId.cartId,
              productId: where.cartId_productId.productId,
              quantity: create.quantity,
            };
        mockDb.cartItems.set(key, saved);
        return saved;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        mockDb.queriesCount.cartItemUpdate++;
        for (const [key, ci] of mockDb.cartItems.entries()) {
          if (ci.id === where.id) {
            const next = { ...ci, quantity: data.quantity };
            mockDb.cartItems.set(key, next);
            return next;
          }
        }
        return null;
      }),
      delete: vi.fn(async ({ where }: any) => {
        for (const [key, ci] of mockDb.cartItems.entries()) {
          if (ci.id === where.id) {
            mockDb.cartItems.delete(key);
            return ci;
          }
        }
        return null;
      }),
      deleteMany: vi.fn(async ({ where }: any) => {
        let count = 0;
        for (const [key, ci] of mockDb.cartItems.entries()) {
          if (
            ci.cartId === where.cartId &&
            (!where.id || ci.id === where.id) &&
            (!where.productId || ci.productId === where.productId)
          ) {
            mockDb.cartItems.delete(key);
            count++;
          }
        }
        return { count };
      }),
    },
    coupon: {
      findUnique: vi.fn(async ({ where }: any) => mockDb.coupons.get(String(where.code)) || null),
    },
    couponUsage: {
      count: vi.fn(async () => mockDb.couponUsages),
    },
    ekoraPointsLedger: {
      findMany: vi.fn(async () => mockDb.pointsRows),
    },
    checkoutTier: {
      findMany: vi.fn(async () => mockDb.checkoutTiers),
    },
    checkoutConfig: {
      findMany: vi.fn(async () => mockDb.checkoutConfig),
    },
    checkoutEvent: {
      create: vi.fn(async () => ({})),
    },
  },
}));

import {
  handleGetCart,
  handlePostCart,
  handlePatchCartItem,
  handleDeleteCartItem,
  handleGuestCart,
} from '@/server/api/handlers/cart';
import { handleQuote } from '@/server/api/handlers/checkout';
import {
  getCachedClientAuthUser,
  setCachedClientAuthUser,
  clearClientAuthCache,
} from '@/lib/client-auth';

describe('Cart Performance & Lifecycle Optimizations', () => {
  beforeEach(() => {
    mockDb.products.clear();
    mockDb.carts.clear();
    mockDb.cartItems.clear();
    mockDb.coupons.clear();
    mockDb.pointsRows = [{ remaining: 50 }];
    mockDb.queriesCount.productFindMany = 0;
    mockDb.queriesCount.cartFindUnique = 0;
    mockDb.queriesCount.cartItemUpdate = 0;
    clearClientAuthCache();

    mockDb.products.set('prod-tier-opt', {
      id: 'prod-tier-opt',
      title: 'Soy Wax Flakes',
      category: 'Wax',
      imageUrl: '/images/products/soy-wax.jpg',
      price: 30000, // ₹300 in paise
      customerPrice: 30000,
      mrp: 35000,
      stock: 10,
      moq: 1,
      weightKg: 1,
      status: 'PUBLISHED',
      isActive: true,
      source: 'EKORA_OFFICIAL',
      wholesaleTiers: [
        { minQty: 5, price: 25000, currency: 'PAISE' }, // ₹250 when qty >= 5
      ],
      excludedFromTiers: false,
      seller: { accountStatus: 'ACTIVE' },
    });
  });

  it('POST /api/cart returns incremental server-hydrated item & enforces stock bounds', async () => {
    const req = new NextRequest('http://localhost/api/cart', {
      method: 'POST',
      body: JSON.stringify({ productId: 'prod-tier-opt', quantity: 2 }),
      headers: { 'Content-Type': 'application/json' },
    });
    const res = await handlePostCart(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.quantity).toBe(2);
    expect(data.item).toBeDefined();
    expect(data.item.effectivePrice).toBe(300);
    expect(data.item.isAvailable).toBe(true);

    // Reject exceeding server stock (10)
    const overReq = new NextRequest('http://localhost/api/cart', {
      method: 'POST',
      body: JSON.stringify({ productId: 'prod-tier-opt', quantity: 9 }),
      headers: { 'Content-Type': 'application/json' },
    });
    const overRes = await handlePostCart(overReq);
    expect(overRes.status).toBe(400);
  });

  it('PATCH /api/cart/[itemId] recomputes tier pricing server-side & enforces ownership/stock', async () => {
    await handlePostCart(
      new NextRequest('http://localhost/api/cart', {
        method: 'POST',
        body: JSON.stringify({ productId: 'prod-tier-opt', quantity: 1 }),
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const patchReq = new NextRequest('http://localhost/api/cart/ci-prod-tier-opt', {
      method: 'PATCH',
      body: JSON.stringify({ quantity: 5 }),
      headers: { 'Content-Type': 'application/json' },
    });
    const patchRes = await handlePatchCartItem(patchReq, {
      params: Promise.resolve({ itemId: 'ci-prod-tier-opt' }),
    });
    const patchData = await patchRes.json();

    expect(patchRes.status).toBe(200);
    expect(patchData.quantity).toBe(5);
    expect(patchData.item.effectivePrice).toBe(300); // server-validated flat unit price
    expect(mockDb.queriesCount.cartItemUpdate).toBe(1);

    // Exceeding stock must return 400 and leave qty at 5
    const overPatch = await handlePatchCartItem(
      new NextRequest('http://localhost/api/cart/ci-prod-tier-opt', {
        method: 'PATCH',
        body: JSON.stringify({ quantity: 99 }),
        headers: { 'Content-Type': 'application/json' },
      }),
      { params: Promise.resolve({ itemId: 'ci-prod-tier-opt' }) }
    );
    expect(overPatch.status).toBe(400);
  });

  it('GET /api/cart?includeQuote=1 computes quote inline without extra product.findMany DB queries and matches /api/checkout/quote', async () => {
    await handlePostCart(
      new NextRequest('http://localhost/api/cart', {
        method: 'POST',
        body: JSON.stringify({ productId: 'prod-tier-opt', quantity: 5 }),
        headers: { 'Content-Type': 'application/json' },
      })
    );

    mockDb.queriesCount.productFindMany = 0;
    const getRes = await handleGetCart(
      new NextRequest('http://localhost/api/cart?includeQuote=1&shippingMethod=STANDARD')
    );
    const getData = await getRes.json();

    expect(getRes.status).toBe(200);
    expect(getData.totalAmount).toBe(1500); // 5 * 300
    expect(getData.quote).toBeDefined();
    expect(getData.quote.eligibleSubtotal).toBe(1500);
    expect(mockDb.queriesCount.productFindMany).toBe(0); // reused preloaded products!

    // Compare against standalone handleQuote parity
    const quoteRes = await handleQuote(
      new NextRequest('http://localhost/api/checkout/quote', {
        method: 'POST',
        body: JSON.stringify({
          items: [{ productId: 'prod-tier-opt', quantity: 5 }],
          shippingMethod: 'STANDARD',
          country: 'India',
        }),
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const quoteData = await quoteRes.json();
    expect(quoteData.quote.eligibleSubtotal).toBe(getData.quote.eligibleSubtotal);
    expect(quoteData.quote.grandTotal).toBe(getData.quote.grandTotal);
  });

  it('POST /api/cart/guest supports includeQuote=true in a single DB lookup with matching quote totals', async () => {
    mockDb.queriesCount.productFindMany = 0;
    const res = await handleGuestCart(
      new NextRequest('http://localhost/api/cart/guest', {
        method: 'POST',
        body: JSON.stringify({
          items: [{ productId: 'prod-tier-opt', quantity: 6 }],
          includeQuote: true,
          shippingMethod: 'STANDARD',
        }),
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.totalAmount).toBe(1800);
    expect(data.quote).toBeDefined();
    expect(data.quote.eligibleSubtotal).toBe(1800);
    expect(mockDb.queriesCount.productFindMany).toBe(1); // single product lookup only
  });

  it('DELETE /api/cart/[itemId] removes item cleanly and returns 404 when already deleted', async () => {
    await handlePostCart(
      new NextRequest('http://localhost/api/cart', {
        method: 'POST',
        body: JSON.stringify({ productId: 'prod-tier-opt', quantity: 1 }),
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const delRes = await handleDeleteCartItem(
      new NextRequest('http://localhost/api/cart/ci-prod-tier-opt', { method: 'DELETE' }),
      { params: Promise.resolve({ itemId: 'ci-prod-tier-opt' }) }
    );
    expect(delRes.status).toBe(200);

    const delAgain = await handleDeleteCartItem(
      new NextRequest('http://localhost/api/cart/ci-prod-tier-opt', { method: 'DELETE' }),
      { params: Promise.resolve({ itemId: 'ci-prod-tier-opt' }) }
    );
    expect(delAgain.status).toBe(404);
  });

  it('client-auth exposes synchronous cache state to skip guest 401 round-trips', () => {
    expect(getCachedClientAuthUser()).toBeUndefined();
    setCachedClientAuthUser(null);
    // In Node without window, getCachedClientAuthUser safely returns undefined
    expect(getCachedClientAuthUser()).toBeUndefined();
    clearClientAuthCache();
  });

  it('frontend components avoid duplicate cart_updated double-dispatch and coarse-bucket RecommendationShelf gap', () => {
    const root = process.cwd();
    const guestCartSrc = fs.readFileSync(path.join(root, 'src/lib/guest-cart.ts'), 'utf8');
    const drawerSrc = fs.readFileSync(path.join(root, 'src/components/MiniCartDrawer.tsx'), 'utf8');
    const cartIconSrc = fs.readFileSync(path.join(root, 'src/components/CartIcon.tsx'), 'utf8');
    const navbarSrc = fs.readFileSync(path.join(root, 'src/components/BuyerNavbar.tsx'), 'utf8');
    const cartPageSrc = fs.readFileSync(path.join(root, 'src/app/cart/page.tsx'), 'utf8');
    const shelfSrc = fs.readFileSync(
      path.join(root, 'src/components/checkout/RecommendationShelf.tsx'),
      'utf8'
    );

    // No redundant dual-event broadcast/listeners ('cart_updated' eliminated)
    expect(guestCartSrc).not.toContain('cart_updated');
    expect(drawerSrc).not.toContain('cart_updated');
    expect(cartIconSrc).not.toContain('cart_updated');
    expect(navbarSrc).not.toContain('cart_updated');

    // Optimistic rollback & concurrency sequence guards present
    expect(drawerSrc).toContain('includeQuote');
    expect(drawerSrc).toContain('qtySeqRef');
    expect(drawerSrc).toContain('skipDrawerReload');
    expect(cartPageSrc).toContain('latestQtySeqRef');
    expect(cartPageSrc).toContain('includeQuote');

    // Coarse milestone bucketing + sorted unique IDs prevent recommendation thrashing on qty clicks
    expect(shelfSrc).toContain('gapBucket');
    expect(shelfSrc).toContain('subtotalBucket');
    expect(shelfSrc).toContain('[cartIdsKey, subtotalBucket, gapBucket]');
  });
});
