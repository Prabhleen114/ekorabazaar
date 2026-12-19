import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Keep legacy SCRAPER fixture ID 2877 visible in this unit test even though it is
// deprecated in production as a duplicate of Ekora original 442.
vi.mock('@/lib/product-redirects', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/lib/product-redirects')>();
  return { ...mod, isDeprecatedProductId: () => false };
});

type MockRecord = Record<string, unknown>;

const mockStore = vi.hoisted(() => ({
  userId: 'cust-variant-test',
  userRole: 'CUSTOMER' as 'CUSTOMER' | 'GUEST',
  products: new Map<string, MockRecord>(),
  cartItems: [] as MockRecord[],
  createdOrders: [] as Array<{ items: { create: Array<{ productId: string; priceSnapshot: number; productNameSnapshot: string }> }; subtotal: number; total: number }>,
  razorpayOrders: [] as Array<{ amount: number }>,
}));

function resetFixtures() {
  mockStore.userId = 'cust-variant-test';
  mockStore.userRole = 'CUSTOMER';
  mockStore.products.clear();
  mockStore.cartItems = [];
  mockStore.createdOrders = [];
  mockStore.razorpayOrders = [];

  // 1. CATALOG Multi-ml fragrance oil (Product 725 — DB base 15 ml = ₹109 / 10900 paise)
  mockStore.products.set('725', {
    id: '725',
    title: 'Sensual Amber Cosmetic Fragrance Oil (Skin & Candle Safe)',
    description: 'Concentrated IFRA-compliant aroma oils for luxury candle making.',
    source: 'CATALOG',
    price: 10900,
    customerPrice: 10900,
    mrp: null,
    stock: 200,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: null,
    category: 'Fragrance Oils',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Fragrance Oils' },
  });

  // 2. CATALOG Water-soluble extract with DB wholesaleTiers AND multiple ml/Litre sizes in JSON (904)
  mockStore.products.set('904', {
    id: '904',
    title: 'Sandalwood Natural Extracts Water Soluble 10 By',
    description: 'Steam-distilled botanical distillate.',
    source: 'CATALOG',
    price: 13000,
    customerPrice: 13000,
    mrp: null,
    stock: 200,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: [
      { minQty: 1, maxQty: 9, price: 130, discountPct: 0 },
      { minQty: 10, maxQty: 49, price: 115, discountPct: 11.5 },
      { minQty: 50, maxQty: null, price: 110, discountPct: 15.4 },
    ],
    category: 'Hydrosols & Floral Waters',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Hydrosols & Floral Waters' },
  });

  // 3. CATALOG Single-size product (2384 — only 1 Kg variant in JSON)
  mockStore.products.set('2384', {
    id: '2384',
    title: 'Transparent Gel Wax, Gel Wax for Candle Making Used As a Container Wax DIY Candle Making Gel Wax',
    description: 'High-clarity transparent gel candle wax.',
    source: 'CATALOG',
    price: 46000,
    customerPrice: 46000,
    mrp: null,
    stock: 50,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: null,
    category: 'Candle Waxes & Additives',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Candle Waxes & Additives' },
  });

  // 4. EKORA_OFFICIAL DB object-shaped wholesaleTiers { tiers, variants } (Product 45)
  mockStore.products.set('45', {
    id: '45',
    title: '3D FLOWER SILICONE MOLD FOR SOAP, CANDLE, RESIN — PEONY, CHAMOMILE & CAMELLIA',
    description: 'Detailed floral silicone mold.',
    source: 'EKORA_OFFICIAL',
    price: 37500,
    customerPrice: 37500,
    mrp: null,
    stock: 100,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: {
      tiers: [
        { minQty: 1, maxQty: 9, price: 375, discountPct: 0 },
        { minQty: 10, maxQty: null, price: 340, discountPct: 9.3 },
      ],
      variants: [
        { size: 'Peony (3380A)', price: 375, inStock: true },
        { size: 'Chamomile (J-5598)', price: 375, inStock: true },
        { size: 'Camellia (J-5599)', price: 375, inStock: true },
        { size: 'Complete Set (All 3 Flowers)', price: 1000, inStock: true },
      ],
    },
    category: 'Silicone & Baking Molds',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Silicone & Baking Molds' },
  });

  // 5. SELLER grouped parent (2969) + linked DRAFT child variant DB rows (e.g. 2969-1kg updated in admin)
  mockStore.products.set('2969', {
    id: '2969',
    title: 'LIGHT GREEN MICA POWDER',
    description: 'Cosmetic grade mica pigment.',
    source: 'SELLER',
    price: 140,
    customerPrice: 140,
    mrp: null,
    stock: 100,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: null,
    category: 'Pigments & Colorants',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'seller-pigment-1',
    seller: { id: 'seller-pigment-1', accountStatus: 'ACTIVE', brandName: 'Pigment Studio' },
    categoryRef: { name: 'Pigments & Colorants' },
  });

  mockStore.products.set('2969-1kg', {
    id: '2969-1kg',
    title: 'LIGHT GREEN MICA POWDER — 1 KG',
    description: 'Cosmetic grade mica pigment 1 Kg pack.',
    source: 'SELLER',
    price: 3600, // Admin/seller live DB override (vs ₹3,500 stale JSON)
    customerPrice: 3600,
    mrp: null,
    stock: 25,
    moq: 1,
    status: 'DRAFT', // Hidden from shop listing after 24a7793 merge
    isActive: true,
    wholesaleTiers: [
      { minQty: 1, maxQty: 4, price: 3600, discountPct: 0 },
      { minQty: 5, maxQty: null, price: 3250, discountPct: 9.7 },
    ],
    category: 'Pigments & Colorants',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'seller-pigment-1',
    seller: { id: 'seller-pigment-1', accountStatus: 'ACTIVE', brandName: 'Pigment Studio' },
    categoryRef: { name: 'Pigments & Colorants' },
  });

  // Out-of-stock DRAFT child variant
  mockStore.products.set('2969-500gm', {
    id: '2969-500gm',
    title: 'LIGHT GREEN MICA POWDER — 500 GM',
    source: 'SELLER',
    price: 1960,
    customerPrice: 1960,
    stock: 0,
    moq: 1,
    status: 'DRAFT',
    isActive: true,
    wholesaleTiers: null,
    sellerId: 'seller-pigment-1',
    seller: { id: 'seller-pigment-1', accountStatus: 'ACTIVE', brandName: 'Pigment Studio' },
  });

  // 6. SCRAPER unitless / non-variant authoritative DB price product (2877 must stay ₹2,378)
  mockStore.products.set('2877', {
    id: '2877',
    title: 'PURE JASMINUM GRANDIFLORUM ESSENTIAL OIL (JASMINE) 100% PURE , DISTILLED ESSENTIAL OILS ORIGIN INDIA',
    source: 'SCRAPER',
    price: 2378,
    customerPrice: 2378,
    weightKg: 0.5, // Shipping weight only — must NEVER be surfaced as packaging unit
    mrp: null,
    stock: 500,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: null,
    category: 'Essential Oils',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'seller-scraper-1',
    seller: { id: 'seller-scraper-1', accountStatus: 'ACTIVE', brandName: 'Scraper Supply' },
    categoryRef: { name: 'Essential Oils' },
  });

  // 7. SCRAPER single-unit from title (`1KG`) & plain unitless silicone mould (`3108`)
  mockStore.products.set('3104', {
    id: '3104',
    title: 'ECO CRAFT CASTING POWDER (OFF WHITE) | 3:1 CASTING POWDER 1KG',
    source: 'SCRAPER',
    price: 119,
    customerPrice: 119,
    stock: 300,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: null,
    category: 'Resin & Casting',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'seller-scraper-1',
    seller: { id: 'seller-scraper-1', accountStatus: 'ACTIVE', brandName: 'Scraper Supply' },
    categoryRef: { name: 'Resin & Casting' },
  });

  mockStore.products.set('3108', {
    id: '3108',
    title: 'JESUS CROSS SILICON MOLD (20-25GM)',
    source: 'ADMIN',
    price: 363,
    customerPrice: 363,
    weightKg: 0.2,
    stock: 100,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: null,
    category: 'Silicone & Baking Molds',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Silicone & Baking Molds' },
  });

  // 8. ADMIN custom product with explicit single packaging unit in title
  mockStore.products.set('admin-rose-hydrosol', {
    id: 'admin-rose-hydrosol',
    title: 'Damask Rose Pure Facial Hydrosol Mist 250ML',
    description: 'Steam-distilled pure botanical floral water.',
    source: 'ADMIN',
    price: 420,
    customerPrice: 420,
    stock: 80,
    moq: 1,
    status: 'PUBLISHED',
    isActive: true,
    wholesaleTiers: [
      { minQty: 1, maxQty: 9, price: 420, discountPct: 0 },
      { minQty: 10, maxQty: null, price: 380, discountPct: 9.5 },
    ],
    category: 'Hydrosols & Floral Waters',
    imageUrl: '/og-image.jpg',
    images: [],
    sellerId: 'EKO-OFFICIAL-01',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Bazaar' },
    categoryRef: { name: 'Hydrosols & Floral Waters' },
  });
}

interface WhereFilter {
  id?: string | { in?: string[] };
  cartId_productId?: { productId?: string };
  status?: string;
  isActive?: boolean;
  stock?: { gte?: number };
  OR?: Array<{ status?: { not?: string }; isActive?: boolean }>;
}

vi.mock('@/lib/db', () => {
  const prismaMock: Record<string, unknown> = {
    product: {
      findMany: vi.fn(async ({ where }: { where?: WhereFilter } = {}) => {
        let all = Array.from(mockStore.products.values());
        if (where?.id && typeof where.id === 'object' && Array.isArray(where.id.in)) {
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
            where.OR!.some((cond) => {
              if (cond?.status?.not !== undefined) return p.status !== cond.status.not;
              if (cond?.isActive !== undefined) return p.isActive === cond.isActive;
              return false;
            })
          );
        }
        return all;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return mockStore.products.get(String(where.id)) || null;
      }),
      update: vi.fn(async ({ where }: { where: { id: string } }) => mockStore.products.get(String(where.id))),
      updateMany: vi.fn(async ({ where, data }: { where?: WhereFilter; data?: { stock?: { decrement?: number } } }) => {
        const idKey = typeof where?.id === 'string' ? where.id : '';
        const p = mockStore.products.get(idKey);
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
      upsert: vi.fn(async () => ({ id: 'cart-1', userId: mockStore.userId })),
      findUnique: vi.fn(async () => ({
        id: 'cart-1',
        userId: mockStore.userId,
        items: mockStore.cartItems.map((ci) => ({
          ...ci,
          product: mockStore.products.get(String(ci.productId)),
        })),
      })),
    },
    cartItem: {
      findUnique: vi.fn(async ({ where }: { where?: WhereFilter }) => {
        const pid = where?.cartId_productId?.productId || (typeof where?.id === 'string' ? where.id : undefined);
        return (
          mockStore.cartItems.find((ci) =>
            typeof where?.id === 'string' ? ci.id === where.id : ci.productId === pid
          ) || null
        );
      }),
      upsert: vi.fn(async ({ where, create, update }: { where?: WhereFilter; create: MockRecord; update: { quantity: number } }) => {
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
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: { quantity: number } }) => {
        const found = mockStore.cartItems.find((ci) => ci.id === where.id);
        if (found) found.quantity = data.quantity;
        return found;
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        mockStore.cartItems = mockStore.cartItems.filter((ci) => ci.id !== where.id);
        return { id: where.id };
      }),
      deleteMany: vi.fn(async () => {
        mockStore.cartItems = [];
        return { count: 1 };
      }),
    },
    address: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => ({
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
      create: vi.fn(async ({ data }: { data: MockRecord }) => {
        const order = {
          id: `ord-${mockStore.createdOrders.length + 1}`,
          items: data.items as { create: Array<{ productId: string; priceSnapshot: number; productNameSnapshot: string }> },
          subtotal: Number(data.subtotal || 0),
          total: Number(data.total || 0),
        };
        mockStore.createdOrders.push(order);
        return order;
      }),
    },
    orderStatusHistory: { create: vi.fn(async () => ({ id: 'hist-1' })) },
    payment: {
      create: vi.fn(async ({ data }: { data: MockRecord }) => ({ id: 'pay-1', ...data })),
    },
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

import catalogProducts from '@/lib/data/products.json';
import { getUnifiedCatalog, invalidateCatalogCache } from '@/lib/catalog';
import {
  extractPackagingUnitFromProduct,
  isSingleVariantMeasurement,
  normalizePackagingUnitLabel,
  resolveLineItemPricing,
  resolveProductVariantsAndUnit,
} from '@/lib/variants';
import { CART_VARIANTS_COOKIE } from '@/lib/cart-variants-cookie';
import { handleGetCart, handleGuestCart, handlePostCart } from '@/server/api/handlers/cart';
import { handleCreateOrder, handleQuote } from '@/server/api/handlers/checkout';
import { STANDARD_SHIPPING_BASE_INR } from '@/lib/pricing';

function findJsonProduct(id: string): Record<string, unknown> | null {
  return (catalogProducts as unknown as Array<Record<string, unknown>>).find(
    (p) => String(p.id) === String(id)
  ) || null;
}

function getMockProduct(id: string): MockRecord {
  const row = mockStore.products.get(id);
  if (!row) throw new Error(`Missing mock product ${id}`);
  return row;
}

describe('Packaging Units & Variants Parity Suite (All 5 Sources)', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long!';
    resetFixtures();
    invalidateCatalogCache();
  });

  describe('Variant & Packaging Unit Resolution', () => {
    it('restores multi-ml & Litre variants with per-variant wholesale tiers on CATALOG oils (725 & 904)', () => {
      const p725 = getMockProduct('725');
      const res725 = resolveProductVariantsAndUnit({
        product: p725,
        catalogItem: findJsonProduct('725'),
      });
      expect(res725.variants.map((v) => v.size)).toEqual([
        '15 ml',
        '50 ml',
        '100 ml',
        '500 ml',
        '1 Litre',
      ]);
      expect(res725.variants.map((v) => v.price)).toEqual([109, 312, 480, 2258, 4300]);
      // Bulk quantity tiers removed: single flat tier at variant price
      expect(res725.variants[2].tiers.map((t) => [t.minQty, t.price])).toEqual([
        [1, 480],
      ]);

      const p904 = getMockProduct('904');
      const res904 = resolveProductVariantsAndUnit({
        product: p904,
        catalogItem: findJsonProduct('904'),
      });
      expect(res904.variants.map((v) => v.size)).toEqual([
        '100 ml',
        '300 ml',
        '500 ml',
        '1 Litre',
        '5 Litres',
      ]);
      expect(res904.variants.map((v) => v.price)).toEqual([130, 360, 550, 1050, 5000]);
      expect(res904.variants[0].tiers.map((t) => [t.minQty, t.price])).toEqual([
        [1, 130],
      ]);
    });

    it('preserves explicit multi-size variant prices without speculative proportional scaling (2969 & 904)', () => {
      const p2969DbSlightlyLower = {
        ...getMockProduct('2969'),
        price: 139,
        customerPrice: 139,
      };
      const legacy2969Fixture = {
        id: '2969',
        name: 'Light Green Mica Powder',
        price: 140,
        inStock: true,
        variants: [
          { id: '2969-25gm', size: '25 GM', price: 140, inStock: true },
          { id: '2969-50gm', size: '50 GM', price: 252, inStock: true },
          { id: '2969-100gm', size: '100 GM', price: 476, inStock: true },
          { id: '2969-250gm', size: '250 GM', price: 1050, inStock: true },
          { id: '2969-500gm', size: '500 GM', price: 1960, inStock: true },
          { id: '2969-1kg', size: '1 KG', price: 3500, inStock: true },
        ],
      };
      const resolved2969 = resolveProductVariantsAndUnit({
        product: p2969DbSlightlyLower,
        catalogItem: legacy2969Fixture,
      });
      // Explicit source prices remain authoritative (never scaled by 139/140)
      expect(resolved2969.variants.map((v) => v.size)).toEqual([
        '25 g',
        '50 g',
        '100 g',
        '250 g',
        '500 g',
        '1 Kg',
      ]);
      expect(resolved2969.variants.map((v) => v.price)).toEqual([
        140,
        252,
        476,
        1050,
        1960,
        3500,
      ]);
      // Base product without variantLabel keeps DB price ₹139
      const baseLine = resolveLineItemPricing({
        product: p2969DbSlightlyLower,
        catalogItem: legacy2969Fixture,
        quantity: 1,
      });
      expect(baseLine.unitPriceINR).toBe(139);
    });

    it('handles single-unit products cleanly without inventing multi-variant selectors (2384, 3104, ADMIN)', () => {
      // 2384: single JSON variant "1 Kg"
      const res2384 = resolveProductVariantsAndUnit({
        product: getMockProduct('2384'),
        catalogItem: findJsonProduct('2384'),
      });
      expect(res2384.variants).toHaveLength(1);
      expect(res2384.packagingUnit).toBe('1 Kg');
      expect(isSingleVariantMeasurement(res2384.packagingUnit)).toBe(true);

      // 3104: SCRAPER with "1KG" in title and no JSON variants
      const res3104 = resolveProductVariantsAndUnit({
        product: getMockProduct('3104'),
        catalogItem: findJsonProduct('3104'),
      });
      expect(res3104.variants).toHaveLength(0);
      expect(res3104.packagingUnit).toBe('1 Kg');

      // ADMIN product with "250ML" in title + DB tiers
      const resAdmin = resolveProductVariantsAndUnit({
        product: getMockProduct('admin-rose-hydrosol'),
        catalogItem: null,
      });
      expect(resAdmin.variants).toHaveLength(0);
      expect(resAdmin.packagingUnit).toBe('250 ml');
      expect(resAdmin.tiers.map((t) => t.price)).toEqual([420]);
    });

    it('supports EKORA_OFFICIAL DB object-shaped wholesaleTiers { tiers, variants } (Product 45)', () => {
      const res45 = resolveProductVariantsAndUnit({
        product: getMockProduct('45'),
        catalogItem: findJsonProduct('45'),
      });
      expect(res45.variants.map((v) => v.size)).toEqual([
        'Peony (3380A)',
        'Chamomile (J-5598)',
        'Camellia (J-5599)',
        'Complete Set (All 3 Flowers)',
      ]);
      expect(res45.variants[3].price).toBe(1000);
    });

    it('reads linked DRAFT child DB variant prices & stock for grouped SELLER products (2969)', () => {
      const variantDbMap = new Map<string, Record<string, unknown>>([
        ['2969-1kg', getMockProduct('2969-1kg')],
        ['2969-500gm', getMockProduct('2969-500gm')],
      ]);
      const legacy2969Fixture = {
        id: '2969',
        name: 'Light Green Mica Powder',
        price: 140,
        inStock: true,
        variants: [
          { id: '2969-25gm', size: '25 GM', price: 140, inStock: true },
          { id: '2969-50gm', size: '50 GM', price: 252, inStock: true },
          { id: '2969-100gm', size: '100 GM', price: 476, inStock: true },
          { id: '2969-250gm', size: '250 GM', price: 1050, inStock: true },
          { id: '2969-500gm', size: '500 GM', price: 1960, inStock: true },
          { id: '2969-1kg', size: '1 KG', price: 3500, inStock: true },
        ],
      };
      const res2969 = resolveProductVariantsAndUnit({
        product: getMockProduct('2969'),
        catalogItem: legacy2969Fixture,
        variantDbMap,
      });
      const v1kg = res2969.variants.find((v) => v.size === '1 Kg');
      const v500g = res2969.variants.find((v) => v.size === '500 g');
      expect(v1kg?.price).toBe(3600);
      expect(v1kg?.inStock).toBe(true);
      expect(v1kg?.tiers.map((t) => [t.minQty, t.price])).toEqual([
        [1, 3600],
      ]);
      expect(v500g?.inStock).toBe(false);
    });

    it('never invents packaging units for unitless products (2877 stays ₹2,378; mould weight ranges ignored)', () => {
      const res2877 = resolveProductVariantsAndUnit({
        product: getMockProduct('2877'),
        catalogItem: findJsonProduct('2877'),
      });
      expect(res2877.variants).toEqual([]);
      expect(res2877.packagingUnit).toBeNull();
      expect(res2877.tiers).toEqual([{ minQty: 1, maxQty: null, price: 2378, discountPct: 0 }]);

      // Silicone mould with casting cavity output weight "(20-25GM)" in title and shipping weightKg 0.2
      const unit3108 = extractPackagingUnitFromProduct(getMockProduct('3108'));
      expect(unit3108).toBeNull();
      expect(normalizePackagingUnitLabel('1L')).toBe('1 Litre');
      expect(normalizePackagingUnitLabel('500PC')).toBe('500 pcs');
      expect(normalizePackagingUnitLabel('25GM')).toBe('25 g');
    });
  });

  describe('End-to-End Flow Parity: Catalog -> Cart -> Quote -> CreateOrder -> Razorpay', () => {
    it('propagates variants & unit prices through Guest Cart, Quote, CreateOrder, and Razorpay across multi-ml oil, Litres, g/kg, EKORA_OFFICIAL & 2877', async () => {
      // 1. Unified Catalog includes packagingUnit + variants and keeps 2877 at ₹2,378
      const { catalog } = await getUnifiedCatalog();
      const cat725 = catalog.find((c) => c.id === '725');
      const cat2384 = catalog.find((c) => c.id === '2384');
      const cat2877 = catalog.find((c) => c.id === '2877');
      expect(cat725?.variants?.length).toBe(5);
      expect(cat2384?.packagingUnit).toBe('1 Kg');
      expect(cat2877?.price).toBe(2378);
      expect(cat2877?.packagingUnit).toBeNull();

      // 2. Guest Cart API with tampering attempt (client claims ₹1 for everything)
      mockStore.userRole = 'GUEST';
      const cartItemsPayload = [
        { productId: '725', variantLabel: '100 ml', quantity: 10, price: 1 }, // Flat ₹480 * 10 = ₹4,800 (bulk tiers removed)
        { productId: '904', variantLabel: '1 Litre', quantity: 1, price: 1 }, // Should be ₹1,050
        { productId: '2969', variantLabel: 'Light Green / 1 Kg', quantity: 1, price: 1 }, // Live linked DRAFT row ₹3,600
        { productId: '45', variantLabel: 'Complete Set (All 3 Flowers)', quantity: 1, price: 1 }, // DB variant ₹1,000
        { productId: '2877', quantity: 1, price: 2000 }, // Must remain ₹2,378!
      ];

      const guestCartRes = await handleGuestCart(
        new NextRequest('http://localhost/api/cart/guest', {
          method: 'POST',
          body: JSON.stringify({ items: cartItemsPayload }),
        })
      );
      const guestCartJson = await guestCartRes.json();
      expect(
        (guestCartJson.items as Array<Record<string, unknown>>).map((i) => [
          i.productId,
          i.variantLabel,
          i.packagingUnit,
          i.effectivePrice,
        ])
      ).toEqual([
        ['725', '100 ml', '100 ml', 480],
        ['904', '1 Litre', '1 Litre', 1050],
        ['2969', 'Light Green / 1 Kg', 'Light Green / 1 Kg', 3600],
        ['45', 'Complete Set (All 3 Flowers)', 'Complete Set (All 3 Flowers)', 1000],
        ['2877', undefined, undefined, 2378],
      ]);
      const expectedSubtotal = 4800 + 1050 + 3600 + 1000 + 2378; // ₹12,828
      expect(guestCartJson.totalAmount).toBe(expectedSubtotal);

      // 3. Checkout Quote API agrees 100% with Cart
      const quoteRes = await handleQuote(
        new Request('http://localhost/api/checkout/quote', {
          method: 'POST',
          body: JSON.stringify({ items: cartItemsPayload }),
        })
      );
      const quoteJson = await quoteRes.json();
      expect(quoteJson.quote.eligibleSubtotal).toBe(expectedSubtotal);

      // 4. Create Order & Razorpay match Quote grandTotal strictly
      const createRes = await handleCreateOrder(
        new Request('http://localhost/api/checkout/create-order', {
          method: 'POST',
          headers: { 'x-real-ip': '198.51.100.251' },
          body: JSON.stringify({
            items: cartItemsPayload,
            guestAddress: {
              name: 'Guest Buyer',
              phone: '9876543210',
              line1: '10 Studio Lane',
              city: 'Delhi',
              state: 'Delhi',
              pincode: '110001',
            },
          }),
        })
      );
      expect(createRes.status).toBe(200);
      expect(mockStore.razorpayOrders).toHaveLength(1);
      expect(mockStore.razorpayOrders[0].amount).toBe(Math.round(quoteJson.quote.grandTotal * 100));

      const orderItems = mockStore.createdOrders[0].items.create;
      expect(orderItems.map((oi) => [oi.productId, oi.priceSnapshot])).toEqual([
        ['725', 48000],
        ['904', 105000],
        ['2969', 360000],
        ['45', 100000],
        ['2877', 237800],
      ]);
      expect(orderItems[0].productNameSnapshot).toContain('100 ml');
      expect(orderItems[1].productNameSnapshot).toContain('1 Litre');
      expect(orderItems[2].productNameSnapshot).toContain('1 Kg');
      expect(orderItems[4].productNameSnapshot).not.toContain('—');
    });

    it('persists selected variant across logged-in POST /api/cart, GET /api/cart, and Quote/Order via cookie', async () => {
      mockStore.userRole = 'CUSTOMER';

      // Add Product 725 @ 500 ml (qty 1 = ₹2,258)
      const postRes = await handlePostCart(
        new NextRequest('http://localhost/api/cart', {
          method: 'POST',
          body: JSON.stringify({ productId: '725', quantity: 1, variantLabel: '500 ml' }),
        })
      );
      expect(postRes.status).toBe(200);
      const setCookie = postRes.cookies.get(CART_VARIANTS_COOKIE);
      expect(setCookie?.value).toBeTruthy();

      const cookieHeader = `${CART_VARIANTS_COOKIE}=${encodeURIComponent(setCookie!.value)}`;

      // Quantity increment with update:true without re-sending variantLabel keeps 500 ml!
      await handlePostCart(
        new NextRequest('http://localhost/api/cart', {
          method: 'POST',
          headers: { cookie: cookieHeader },
          body: JSON.stringify({ productId: '725', quantity: 2, update: true }),
        })
      );

      // GET /api/cart resolves 500 ml at ₹2,258/unit and qty 2 = ₹4,516
      const getRes = await handleGetCart(
        new NextRequest('http://localhost/api/cart', {
          headers: { cookie: cookieHeader },
        })
      );
      const getJson = await getRes.json();
      expect(getJson.items[0].variantLabel).toBe('500 ml');
      expect(getJson.items[0].packagingUnit).toBe('500 ml');
      expect(getJson.items[0].effectivePrice).toBe(2258);
      expect(getJson.totalAmount).toBe(4516);

      // Checkout order uses variant cookie cleanly even if caller omits variantLabel
      const orderRes = await handleCreateOrder(
        new Request('http://localhost/api/checkout/create-order', {
          method: 'POST',
          headers: { 'x-real-ip': '198.51.100.252', cookie: cookieHeader },
          body: JSON.stringify({
            items: [{ productId: '725', quantity: 2 }],
            addressId: 'addr-1',
          }),
        })
      );
      expect(orderRes.status).toBe(200);
      expect(mockStore.createdOrders[0].items.create[0].priceSnapshot).toBe(225800);
      expect(mockStore.createdOrders[0].subtotal).toBe(451600);
      // 2 x 500 ml = 1 kg -> ₹90 base Standard shipping
      expect(mockStore.createdOrders[0].total).toBe((4516 + STANDARD_SHIPPING_BASE_INR) * 100);
    });

    it('blocks out-of-stock linked child variant even when parent product has stock', async () => {
      mockStore.userRole = 'CUSTOMER';
      const postOut = await handlePostCart(
        new NextRequest('http://localhost/api/cart', {
          method: 'POST',
          body: JSON.stringify({ productId: '2969', quantity: 1, variantLabel: 'Light Green / 500g' }),
        })
      );
      expect(postOut.status).toBe(400);

      const linePricing = resolveLineItemPricing({
        product: getMockProduct('2969'),
        catalogItem: findJsonProduct('2969'),
        variantLabel: 'Light Green / 500g',
        quantity: 1,
        variantDbMap: new Map([['2969-500gm', getMockProduct('2969-500gm')]]),
      });
      expect(linePricing.matchedVariant?.inStock).toBe(false);
    });
  });
});
