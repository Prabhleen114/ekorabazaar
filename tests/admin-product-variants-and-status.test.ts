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
  logAudit: vi.fn().mockResolvedValue(undefined),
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
          const idCond = where.id as { notIn?: string[]; in?: string[] };
          if (Array.isArray(idCond.notIn)) {
            const excluded = new Set(idCond.notIn);
            rows = rows.filter((r) => !excluded.has(String(r.id)));
          }
          if (Array.isArray(idCond.in)) {
            const allowed = new Set(idCond.in);
            rows = rows.filter((r) => allowed.has(String(r.id)));
          }
        }
        if (where?.category && typeof where.category === 'object') {
          const eq = (where.category as { equals?: string }).equals?.toLowerCase();
          if (eq) rows = rows.filter((r) => String(r.category || '').toLowerCase() === eq);
        }
        if (where?.status && typeof where.status === 'string') {
          rows = rows.filter((r) => r.status === where.status);
        }
        if (where?.isActive !== undefined) {
          rows = rows.filter((r) => r.isActive === where.isActive);
        }
        if (Array.isArray(where?.OR)) {
          const ors = where.OR as Array<Record<string, unknown>>;
          rows = rows.filter((r) =>
            ors.some((cond) => {
              if (cond.id && typeof cond.id === 'object') {
                const ic = cond.id as { contains?: string; in?: string[] };
                if (ic.in && ic.in.includes(String(r.id))) return true;
                if (ic.contains && String(r.id).toLowerCase().includes(ic.contains.toLowerCase())) return true;
              }
              if (cond.title && typeof cond.title === 'object') {
                const tc = cond.title as { contains?: string };
                if (tc.contains && String(r.title || '').toLowerCase().includes(tc.contains.toLowerCase())) return true;
              }
              return false;
            })
          );
        }
        return rows;
      }),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where?: { title?: { equals?: string }; id?: { not?: string } } }) => {
        const eq = where?.title?.equals?.toLowerCase();
        return (
          Array.from(state.products.values()).find((r) => {
            if (where?.id?.not && r.id === where.id.not) return false;
            if (eq && String(r.title || '').toLowerCase() !== eq) return false;
            return true;
          }) || null
        );
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        return state.products.get(where.id) || null;
      }),
      count: vi.fn().mockImplementation(async () => state.products.size),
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
      updateMany: vi.fn().mockImplementation(async ({ where, data }: { where?: { id?: { in?: string[] } }; data: Record<string, unknown> }) => {
        let count = 0;
        const allowed = where?.id?.in ? new Set(where.id.in) : null;
        for (const [id, row] of state.products.entries()) {
          if (allowed && !allowed.has(id)) continue;
          state.products.set(id, { ...row, ...data, updatedAt: new Date() });
          count++;
        }
        return { count };
      }),
      delete: vi.fn(),
      deleteMany: vi.fn().mockImplementation(async ({ where }: { where?: { id?: { in?: string[] } } }) => {
        let count = 0;
        const allowed = where?.id?.in ? new Set(where.id.in) : null;
        for (const id of Array.from(state.products.keys())) {
          if (allowed && !allowed.has(id)) continue;
          state.products.delete(id);
          count++;
        }
        return { count };
      }),
    },
    priceChangeRequest: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    auditLog: {
      create: vi.fn().mockImplementation(async ({ data }: { data: { action: string; targetId: string; details?: unknown } }) => {
        state.auditLogs.push(data);
        return { id: `audit-${state.auditLogs.length}`, ...data };
      }),
      findMany: vi.fn().mockImplementation(async ({ where }: { where?: { action?: string } }) =>
        state.auditLogs.filter((l) => !where?.action || l.action === where.action)
      ),
      findFirst: vi.fn().mockImplementation(async ({ where }: { where?: { action?: string; targetId?: string } }) =>
        state.auditLogs.find(
          (l) =>
            (!where?.action || l.action === where.action) &&
            (!where?.targetId || l.targetId === where.targetId)
        ) || null
      ),
      count: vi.fn().mockImplementation(async ({ where }: { where?: { action?: string } }) =>
        state.auditLogs.filter((l) => !where?.action || l.action === where.action).length
      ),
      deleteMany: vi.fn().mockImplementation(async ({ where }: { where?: { action?: string; targetId?: string } }) => {
        state.auditLogs = state.auditLogs.filter(
          (l) =>
            !(
              (!where?.action || l.action === where.action) &&
              (!where?.targetId || l.targetId === where.targetId)
            )
        );
        return { count: 1 };
      }),
    },
    $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        priceChangeRequest: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
        product: {
          deleteMany: async ({ where }: { where?: { id?: { in?: string[] } } }) => {
            let count = 0;
            const allowed = where?.id?.in ? new Set(where.id.in) : null;
            for (const id of Array.from(state.products.keys())) {
              if (allowed && !allowed.has(id)) continue;
              state.products.delete(id);
              count++;
            }
            return { count };
          },
        },
        auditLog: {
          create: async ({ data }: { data: { action: string; targetId: string; details?: unknown } }) => {
            state.auditLogs.push(data);
            return { id: `audit-${state.auditLogs.length}`, ...data };
          },
        },
      })
    ),
    user: { upsert: vi.fn().mockResolvedValue({ id: 'official-user' }) },
    seller: { upsert: vi.fn().mockResolvedValue({ id: 'EKO-OFFICIAL-01' }) },
  },
}));

import {
  getLinkedVariantChildIds,
  getLinkedVariantParentId,
} from '@/lib/catalog-json';
import {
  handleGetAdminManageProducts,
  handlePostAdminManageProduct,
  handlePatchAdminManageProduct,
  handleDeleteAdminManageProduct,
} from '@/server/api/handlers/admin-products';

const TURMERIC_PARENT_ID = '140675bf-8ef8-4171-b90c-d5e24a132df0';
const TURMERIC_CHILD_25KG_ID = '7adbc0c2-89a6-4e15-87ee-ded549727141';

describe('Admin Product Management — Variants & Published/Rejected Status', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.products.clear();
    state.auditLogs = [];
  });

  it('indexes linked child variant IDs from products.json', () => {
    const childIds = getLinkedVariantChildIds();
    expect(childIds.has(TURMERIC_CHILD_25KG_ID)).toBe(true);
    expect(getLinkedVariantParentId(TURMERIC_CHILD_25KG_ID)).toBe(TURMERIC_PARENT_ID);
  });

  it('groups linked child variant row under parent entity and resolves child ID searches to parent', async () => {
    state.products.set(TURMERIC_PARENT_ID, {
      id: TURMERIC_PARENT_ID,
      title: 'Turmeric Solid Premium Soap Base - 1kg',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 266,
      customerPrice: 266,
      stock: 50,
      status: ProductStatus.PUBLISHED,
      isActive: true,
      imageUrl: 'https://cdn.example.com/turmeric.png',
      images: ['https://cdn.example.com/turmeric.png'],
      wholesaleTiers: [],
      lockedFields: [],
    });
    state.products.set(TURMERIC_CHILD_25KG_ID, {
      id: TURMERIC_CHILD_25KG_ID,
      title: 'Turmeric Solid Premium Soap Base - 25kg',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 6349,
      customerPrice: 6349,
      stock: 20,
      status: ProductStatus.PUBLISHED,
      isActive: true,
      imageUrl: 'https://cdn.example.com/turmeric.png',
      images: ['https://cdn.example.com/turmeric.png'],
      wholesaleTiers: [],
      lockedFields: [],
    });

    // Listing Artisan Soap Bases by searching child ID resolves to parent only
    const req = new NextRequest(
      `http://localhost/api/admin/product-management/products?q=${TURMERIC_CHILD_25KG_ID}`
    );
    const res = await handleGetAdminManageProducts(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.products).toHaveLength(1);
    expect(data.products[0].id).toBe(TURMERIC_PARENT_ID);
    expect(data.products[0].variants).toHaveLength(5);
    expect(data.products[0].variants.map((v: { size: string; priceINR: number }) => [v.size, v.priceINR])).toEqual([
      ['1 KG SLAB', 266],
      ['5 KG BOX', 1224],
      ['10 KG CARTON', 2341],
      ['20 KG BATCH', 4362],
      ['25 KG MASTER PACK', 6349],
    ]);
  });

  it('creates multi-variant product on one single ID defaulting to PUBLISHED and rejects DRAFT', async () => {
    const draftRes = await handlePostAdminManageProduct(
      new NextRequest('http://localhost/api/admin/product-management/products', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Beeswax Pellets',
          category: 'Artisan Soap Bases',
          sellingPrice: 650,
          stock: 20,
          status: 'DRAFT',
        }),
      })
    );
    expect(draftRes.status).toBe(400);

    const createRes = await handlePostAdminManageProduct(
      new NextRequest('http://localhost/api/admin/product-management/products', {
        method: 'POST',
        body: JSON.stringify({
          title: 'Beeswax Pellets',
          category: 'Artisan Soap Bases',
          sellingPrice: 650,
          stock: 20,
          imageUrl: 'https://cdn.example.com/beeswax.png',
          images: ['https://cdn.example.com/beeswax.png'],
          variants: [
            { size: '1 Kg', price: 650, inStock: true },
            { size: '5 Kg', price: 3000, inStock: true },
            { size: '25 Kg', price: 14000, inStock: true },
          ],
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.product.status).toBe('PUBLISHED');
    expect(created.product.isActive).toBe(true);
    expect(created.product.variants).toHaveLength(3);
    expect(created.product.variants.map((v: { size: string; priceINR: number }) => [v.size, v.priceINR])).toEqual([
      ['1 Kg', 650],
      ['5 Kg', 3000],
      ['25 Kg', 14000],
    ]);
    // Exactly one Product row created in DB
    expect(state.products.size).toBe(1);
  });

  it('updates linked child variant row price, image, and REJECTED status via parent product ID', async () => {
    state.products.set(TURMERIC_PARENT_ID, {
      id: TURMERIC_PARENT_ID,
      title: 'Turmeric Solid Premium Soap Base - 1kg',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 266,
      customerPrice: 266,
      stock: 50,
      status: ProductStatus.PUBLISHED,
      isActive: true,
      imageUrl: 'https://cdn.example.com/old.png',
      images: ['https://cdn.example.com/old.png'],
      wholesaleTiers: [],
      lockedFields: [],
    });
    state.products.set(TURMERIC_CHILD_25KG_ID, {
      id: TURMERIC_CHILD_25KG_ID,
      title: 'Turmeric Solid Premium Soap Base - 25kg',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 6349,
      customerPrice: 6349,
      stock: 20,
      status: ProductStatus.PUBLISHED,
      isActive: true,
      imageUrl: 'https://cdn.example.com/old.png',
      images: ['https://cdn.example.com/old.png'],
      wholesaleTiers: [],
      lockedFields: [],
    });

    const patchRes = await handlePatchAdminManageProduct(
      new NextRequest(`http://localhost/api/admin/product-management/products/${TURMERIC_PARENT_ID}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: 'Turmeric Solid Premium Soap Base',
          category: 'Artisan Soap Bases',
          sellingPrice: 290,
          stock: 40,
          isActive: false, // Must map to REJECTED, never DRAFT
          imageUrl: 'https://cdn.example.com/new.png',
          images: ['https://cdn.example.com/new.png'],
          variants: [
            { id: TURMERIC_PARENT_ID, size: '1 Kg', price: 290, inStock: true },
            { size: '5 Kg', price: 1350, inStock: true },
            { id: TURMERIC_CHILD_25KG_ID, size: '25 Kg', price: 6100, inStock: true },
          ],
        }),
      }),
      { params: Promise.resolve({ id: TURMERIC_PARENT_ID }) }
    );
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.product.status).toBe('REJECTED');
    expect(patched.product.isActive).toBe(false);
    expect(patched.product.variants).toHaveLength(3);

    const childRow = state.products.get(TURMERIC_CHILD_25KG_ID)!;
    expect(childRow.price).toBe(6100);
    expect(childRow.customerPrice).toBe(6100);
    expect(childRow.imageUrl).toBe('https://cdn.example.com/new.png');
    expect(childRow.status).toBe('REJECTED');
    expect(childRow.isActive).toBe(false);
  });

  it('hard-deletes static catalog parent and linked child rows from DB and hides tombstones from listing', async () => {
    state.products.set(TURMERIC_PARENT_ID, {
      id: TURMERIC_PARENT_ID,
      title: 'Turmeric Solid Premium Soap Base - 1kg',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 266,
      status: ProductStatus.PUBLISHED,
      isActive: true,
    });
    state.products.set(TURMERIC_CHILD_25KG_ID, {
      id: TURMERIC_CHILD_25KG_ID,
      title: 'Turmeric Solid Premium Soap Base - 25kg',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 6349,
      status: ProductStatus.PUBLISHED,
      isActive: true,
    });

    const delRes = await handleDeleteAdminManageProduct(
      new NextRequest(`http://localhost/api/admin/product-management/products/${TURMERIC_PARENT_ID}`, {
        method: 'DELETE',
      }),
      { params: Promise.resolve({ id: TURMERIC_PARENT_ID }) }
    );
    expect(delRes.status).toBe(200);
    expect(state.products.has(TURMERIC_PARENT_ID)).toBe(false);
    expect(state.products.has(TURMERIC_CHILD_25KG_ID)).toBe(false);

    // Must not reappear from products.json fallback in product management search
    const listRes = await handleGetAdminManageProducts(
      new NextRequest(`http://localhost/api/admin/product-management/products?q=${TURMERIC_PARENT_ID}`)
    );
    const listJson = await listRes.json();
    expect(listJson.products).toHaveLength(0);
  });
});
