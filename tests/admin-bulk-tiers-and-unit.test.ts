import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { ProductStatus } from '@prisma/client';

const state = vi.hoisted(() => ({
  products: new Map<string, Record<string, unknown>>(),
  auditLogs: [] as Array<{ action: string; targetId: string; details?: unknown }>,
  categories: [
    { id: 'cat-soap', name: 'Artisan Soap Bases', slug: 'artisan-soap-bases' },
  ],
}));

vi.mock('@/lib/auth', () => ({
  requireAdmin: vi.fn().mockResolvedValue({ userId: 'admin-1', role: 'ADMIN' }),
}));

vi.mock('@/lib/audit', () => ({
  logAudit: vi.fn().mockImplementation(async (_adminId: string, action: string, targetId: string, details: unknown) => {
    state.auditLogs.push({ action, targetId, details });
  }),
}));

vi.mock('@/lib/catalog', () => ({
  invalidateCatalogCache: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  default: {
    category: {
      findMany: vi.fn().mockImplementation(async () => state.categories),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where?: { name?: { equals?: string } } }) => {
        const target = where?.name?.equals?.toLowerCase();
        return state.categories.find((c) => c.name.toLowerCase() === target) || null;
      }),
      upsert: vi.fn().mockImplementation(async ({ where, create }: { where: { name: string }; create: { name: string; slug: string } }) => {
        const existing = state.categories.find((c) => c.name.toLowerCase() === where.name.toLowerCase());
        if (existing) return existing;
        const created = { id: `cat-${state.categories.length + 1}`, name: create.name, slug: create.slug };
        state.categories.push(created);
        return created;
      }),
    },
    product: {
      findMany: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> } = {}) => {
        let rows = Array.from(state.products.values());
        if (where?.id && typeof where.id === 'object') {
          const idCond = where.id as { in?: string[]; notIn?: string[] };
          if (Array.isArray(idCond.in)) {
            const allowed = new Set(idCond.in);
            rows = rows.filter((r) => allowed.has(String(r.id)));
          }
          if (Array.isArray(idCond.notIn)) {
            const excluded = new Set(idCond.notIn);
            rows = rows.filter((r) => !excluded.has(String(r.id)));
          }
        }
        return rows;
      }),
      findFirst: vi.fn().mockResolvedValue(null),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        return state.products.get(where.id) || null;
      }),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        const id = String(data.id || `prod-${state.products.size + 1}`);
        const row = {
          id,
          createdAt: new Date(),
          updatedAt: new Date(),
          lockedFields: [],
          images: [],
          ...data,
        };
        state.products.set(id, row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const prev = state.products.get(where.id);
        if (!prev) throw new Error(`Missing product ${where.id}`);
        const next = { ...prev, ...data, updatedAt: new Date() };
        state.products.set(where.id, next);
        return next;
      }),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    auditLog: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      count: vi.fn().mockResolvedValue(0),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    user: { upsert: vi.fn().mockResolvedValue({ id: 'official-user' }) },
    seller: { upsert: vi.fn().mockResolvedValue({ id: 'EKO-OFFICIAL-01' }) },
  },
}));

import { allRoutes } from '@/server/api/routes';
import {
  handlePostAdminManageProduct,
  handlePatchAdminManageProduct,
  handlePatchAdminManageProductPricingUnit,
} from '@/server/api/handlers/admin-products';
import { resolveProductVariantsAndUnit, resolveLineItemPricing } from '@/lib/variants';

describe('Admin Direct Bulk Tier Pricing & Unit Change', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.products.clear();
    state.auditLogs = [];
  });

  it('registers PATCH /admin/product-management/products/:id/pricing-unit route', () => {
    const route = allRoutes.find(
      (r) =>
        r.method === 'PATCH' &&
        r.pattern === '/admin/product-management/products/:id/pricing-unit'
    );
    expect(route).toBeDefined();
    expect(route?.handler).toBe(handlePatchAdminManageProductPricingUnit);
  });

  it('updates unit and bulk tier pricing on a single-unit product and propagates to storefront resolver', async () => {
    state.products.set('2421', {
      id: '2421',
      title: 'Charcoal Soap Base',
      category: 'Artisan Soap Bases',
      source: 'ADMIN',
      price: 240,
      customerPrice: 240,
      mrp: null,
      stock: 99,
      moq: 1,
      status: ProductStatus.PUBLISHED,
      isActive: true,
      imageUrl: '/images/products/charcoal.jpg',
      images: ['/images/products/charcoal.jpg'],
      wholesaleTiers: null,
      lockedFields: [],
    });

    const req = new NextRequest(
      'http://localhost/api/admin/product-management/products/2421/pricing-unit',
      {
        method: 'PATCH',
        body: JSON.stringify({
          sellingPrice: 250,
          mrp: 300,
          moq: 1,
          unit: '500 gm',
          wholesaleTiers: [
            { minQty: 1, maxQty: 9, price: 250 },
            { minQty: 10, maxQty: 49, price: 225 },
            { minQty: 50, maxQty: null, price: 200 },
          ],
        }),
      }
    );

    const res = await handlePatchAdminManageProductPricingUnit(req, {
      params: Promise.resolve({ id: '2421' }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.product.unit).toBe('500 g');
    expect(json.product.sellingPriceINR).toBe(250);
    expect(json.product.mrpINR).toBe(300);
    expect(json.product.wholesaleTiers).toEqual([
      { minQty: 1, maxQty: 9, price: 250, discountPct: 0 },
      { minQty: 10, maxQty: 49, price: 225, discountPct: 10 },
      { minQty: 50, maxQty: null, price: 200, discountPct: 20 },
    ]);

    const dbRow = state.products.get('2421')!;
    const resolved = resolveProductVariantsAndUnit({ product: dbRow, catalogItem: null });
    expect(resolved.packagingUnit).toBe('500 g');
    expect(resolved.tiers).toHaveLength(3);

    const lineAt10 = resolveLineItemPricing({ product: dbRow, quantity: 10 });
    expect(lineAt10.unitPriceINR).toBe(225);
    expect(lineAt10.packagingUnit).toBe('500 g');

    const lineAt50 = resolveLineItemPricing({ product: dbRow, quantity: 50 });
    expect(lineAt50.unitPriceINR).toBe(200);
  });

  it('updates per-variant units and explicit Variant 0 bulk tiers on multi-variant products', async () => {
    state.products.set('soap-multi-1', {
      id: 'soap-multi-1',
      title: 'Triple Butter Super Premium Range Soap Base',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 320,
      customerPrice: 320,
      stock: 50,
      moq: 1,
      status: ProductStatus.PUBLISHED,
      isActive: true,
      wholesaleTiers: {
        tiers: [{ minQty: 1, maxQty: null, price: 320, discountPct: 0 }],
        variants: [
          { id: 'soap-multi-1', size: '1 Kg', price: 320, inStock: true },
          { size: '25 Kg', price: 7700, inStock: true },
        ],
      },
      lockedFields: [],
    });

    const res = await handlePatchAdminManageProductPricingUnit(
      new NextRequest(
        'http://localhost/api/admin/product-management/products/soap-multi-1/pricing-unit',
        {
          method: 'PATCH',
          body: JSON.stringify({
            sellingPrice: 320,
            variants: [
              {
                id: 'soap-multi-1',
                size: '1 Kg Slab',
                price: 320,
                inStock: true,
                tiers: [
                  { minQty: 1, maxQty: 9, price: 320 },
                  { minQty: 10, maxQty: null, price: 288 },
                ],
              },
              {
                size: '20 Kg Box',
                price: 6000,
                inStock: true,
                tiers: [
                  { minQty: 1, maxQty: 4, price: 6000 },
                  { minQty: 5, maxQty: null, price: 5400 },
                ],
              },
            ],
          }),
        }
      ),
      { params: Promise.resolve({ id: 'soap-multi-1' }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.product.variants[0]).toMatchObject({
      size: '1 Kg Slab',
      priceINR: 320,
      tiers: [
        { minQty: 1, maxQty: 9, price: 320, discountPct: 0 },
        { minQty: 10, maxQty: null, price: 288, discountPct: 10 },
      ],
    });
    expect(json.product.variants[1]).toMatchObject({
      size: '20 Kg Box',
      priceINR: 6000,
      tiers: [
        { minQty: 1, maxQty: 4, price: 6000, discountPct: 0 },
        { minQty: 5, maxQty: null, price: 5400, discountPct: 10 },
      ],
    });

    // Verify Variant 0 uses its explicit tiers instead of stale base tiers
    const dbRow = state.products.get('soap-multi-1')!;
    const lineVar0At10 = resolveLineItemPricing({
      product: dbRow,
      variantLabel: '1 Kg Slab',
      quantity: 10,
    });
    expect(lineVar0At10.unitPriceINR).toBe(288);

    const lineVar1At5 = resolveLineItemPricing({
      product: dbRow,
      variantLabel: '20 Kg Box',
      quantity: 5,
    });
    expect(lineVar1At5.unitPriceINR).toBe(5400);
  });

  it('creates a new product with explicit unit and bulk tier pricing via POST', async () => {
    const res = await handlePostAdminManageProduct(
      new NextRequest('http://localhost/api/admin/product-management/products', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Organic Honey Melt Soap Base',
          category: 'Artisan Soap Bases',
          sellingPrice: 300,
          stock: 40,
          moq: 1,
          unit: '1000 gm',
          wholesaleTiers: [
            { minQty: 1, maxQty: 9, price: 300 },
            { minQty: 10, maxQty: null, price: 270 },
          ],
        }),
      })
    );

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.product.unit).toBe('1000 g');
    expect(json.product.wholesaleTiers).toEqual([
      { minQty: 1, maxQty: 9, price: 300, discountPct: 0 },
      { minQty: 10, maxQty: null, price: 270, discountPct: 10 },
    ]);
  });

  it('rejects invalid bulk tiers where maxQty < minQty', async () => {
    state.products.set('prod-err', {
      id: 'prod-err',
      title: 'Test Soap Base',
      category: 'Artisan Soap Bases',
      source: 'ADMIN',
      price: 200,
      stock: 10,
      status: ProductStatus.PUBLISHED,
      isActive: true,
    });

    const res = await handlePatchAdminManageProduct(
      new NextRequest('http://localhost/api/admin/product-management/products/prod-err', {
        method: 'PATCH',
        body: JSON.stringify({
          title: 'Test Soap Base',
          category: 'Artisan Soap Bases',
          sellingPrice: 200,
          stock: 10,
          wholesaleTiers: [{ minQty: 20, maxQty: 10, price: 180 }],
        }),
      }),
      { params: Promise.resolve({ id: 'prod-err' }) }
    );

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('Max Qty');
  });
});
