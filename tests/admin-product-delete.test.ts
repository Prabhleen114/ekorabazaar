import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { ProductStatus } from '@prisma/client';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findCatalogJsonProductById: vi.fn(),
  getLinkedVariantChildIdsForParent: vi.fn(),
  invalidateCatalogCache: vi.fn(),
  logAudit: vi.fn(),
  productFindUnique: vi.fn(),
  productUpdate: vi.fn(),
  productUpdateMany: vi.fn(),
  productCreate: vi.fn(),
  productDelete: vi.fn(),
  productDeleteMany: vi.fn(),
  priceChangeRequestDeleteMany: vi.fn(),
  auditLogCreate: vi.fn(),
  auditLogFindMany: vi.fn(),
  auditLogFindFirst: vi.fn(),
  auditLogCount: vi.fn(),
  auditLogDeleteMany: vi.fn(),
  userUpsert: vi.fn(),
  sellerUpsert: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock('@/lib/catalog-json', () => ({
  findCatalogJsonProductById: mocks.findCatalogJsonProductById,
  getCatalogJsonProducts: vi.fn(() => []),
  getLinkedVariantChildIds: vi.fn(() => new Set<string>()),
  getLinkedVariantParentId: vi.fn(() => null),
  getLinkedVariantChildIdsForParent: mocks.getLinkedVariantChildIdsForParent,
}));

vi.mock('@/lib/catalog', () => ({
  invalidateCatalogCache: mocks.invalidateCatalogCache,
}));

vi.mock('@/lib/audit', () => ({
  logAudit: mocks.logAudit,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  default: {
    product: {
      findUnique: mocks.productFindUnique,
      update: mocks.productUpdate,
      updateMany: mocks.productUpdateMany,
      create: mocks.productCreate,
      delete: mocks.productDelete,
      deleteMany: mocks.productDeleteMany,
    },
    priceChangeRequest: {
      deleteMany: mocks.priceChangeRequestDeleteMany,
    },
    auditLog: {
      create: mocks.auditLogCreate,
      findMany: mocks.auditLogFindMany,
      findFirst: mocks.auditLogFindFirst,
      count: mocks.auditLogCount,
      deleteMany: mocks.auditLogDeleteMany,
    },
    user: {
      upsert: mocks.userUpsert,
    },
    seller: {
      upsert: mocks.sellerUpsert,
    },
    $transaction: mocks.transaction,
  },
}));

import { handleDeleteAdminManageProduct } from '@/server/api/handlers/admin-products';
import { allRoutes } from '@/server/api/routes';

describe('Admin Product Management Delete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue({ userId: 'admin-1', role: 'ADMIN' });
    mocks.getLinkedVariantChildIdsForParent.mockReturnValue([]);
    mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        priceChangeRequest: { deleteMany: mocks.priceChangeRequestDeleteMany },
        product: {
          delete: mocks.productDelete,
          deleteMany: mocks.productDeleteMany,
        },
        auditLog: {
          create: mocks.auditLogCreate,
        },
      })
    );
  });

  it('registers DELETE /admin/product-management/products/:id route', () => {
    const route = allRoutes.find(
      (r) => r.method === 'DELETE' && r.pattern === '/admin/product-management/products/:id'
    );
    expect(route).toBeDefined();
    expect(route?.handler).toBe(handleDeleteAdminManageProduct);
  });

  it('returns 404 when product is not in DB or static catalog', async () => {
    mocks.findCatalogJsonProductById.mockReturnValue(null);
    mocks.productFindUnique.mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/admin/product-management/products/missing-id', {
      method: 'DELETE',
    });
    const res = await handleDeleteAdminManageProduct(req, {
      params: Promise.resolve({ id: 'missing-id' }),
    });

    expect(res.status).toBe(404);
    const data = await res.json();
    expect(data.error).toBe('Product not found');
  });

  it('hard-deletes a DB-only product and its priceChangeRequests in a transaction', async () => {
    mocks.findCatalogJsonProductById.mockReturnValue(null);
    mocks.productFindUnique.mockResolvedValue({
      id: 'prod-123',
      title: 'Turmeric Soap Base',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      sellerId: 'seller-1',
    });
    mocks.priceChangeRequestDeleteMany.mockResolvedValue({ count: 1 });
    mocks.productDelete.mockResolvedValue({ id: 'prod-123' });

    const req = new NextRequest('http://localhost/api/admin/product-management/products/prod-123', {
      method: 'DELETE',
    });
    const res = await handleDeleteAdminManageProduct(req, {
      params: Promise.resolve({ id: 'prod-123' }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toMatchObject({
      success: true,
      deleted: true,
      id: 'prod-123',
    });
    expect(mocks.priceChangeRequestDeleteMany).toHaveBeenCalledWith({
      where: { productId: 'prod-123' },
    });
    expect(mocks.productDelete).toHaveBeenCalledWith({
      where: { id: 'prod-123' },
    });
    expect(mocks.logAudit).toHaveBeenCalledWith(
      'admin-1',
      'ADMIN_DELETE_PRODUCT',
      'prod-123',
      expect.objectContaining({ mode: 'hard_delete', title: 'Turmeric Soap Base' })
    );
    expect(mocks.invalidateCatalogCache).toHaveBeenCalled();
  });

  it('hard-deletes a static catalog JSON product and its linked children with AuditLog tombstones', async () => {
    mocks.findCatalogJsonProductById.mockReturnValue({
      id: '2585',
      name: '11ml Textured Glass Hanging Car Diffuser Bottle',
      price: 175,
      category: 'Car Hanging Diffusers',
    });
    mocks.getLinkedVariantChildIdsForParent.mockReturnValue(['2585-child']);
    mocks.productFindUnique.mockResolvedValue({
      id: '2585',
      title: '11ml Textured Glass Hanging Car Diffuser Bottle',
      category: 'Car Hanging Diffusers',
      source: 'SCRAPER',
    });
    mocks.priceChangeRequestDeleteMany.mockResolvedValue({ count: 0 });
    mocks.productDeleteMany.mockResolvedValue({ count: 2 });
    mocks.auditLogCreate.mockResolvedValue({ id: 'audit-1' });

    const req = new NextRequest('http://localhost/api/admin/product-management/products/2585', {
      method: 'DELETE',
    });
    const res = await handleDeleteAdminManageProduct(req, {
      params: Promise.resolve({ id: '2585' }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toMatchObject({
      success: true,
      deleted: true,
      deactivated: false,
      deletedFromDbCount: 2,
      id: '2585',
    });
    expect(mocks.productDeleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['2585', '2585-child'] } },
    });
    expect(mocks.auditLogCreate).toHaveBeenCalledTimes(2);
    expect(mocks.productUpdateMany).not.toHaveBeenCalled();
    expect(mocks.invalidateCatalogCache).toHaveBeenCalled();
  });

  it('falls back to REJECTED deactivation if AuditLog tombstone write is unavailable', async () => {
    mocks.findCatalogJsonProductById.mockReturnValue({
      id: '1001',
      name: 'Official Mould',
      price: 250,
      category: 'General Silicone Moulds',
    });
    mocks.productFindUnique.mockResolvedValue({
      id: '1001',
      title: 'Official Mould',
      category: 'General Silicone Moulds',
      source: 'EKORA_OFFICIAL',
    });
    mocks.transaction.mockRejectedValueOnce(new Error('AuditLog missing'));
    mocks.productUpdateMany.mockResolvedValue({ count: 1 });

    const req = new NextRequest('http://localhost/api/admin/product-management/products/1001', {
      method: 'DELETE',
    });
    const res = await handleDeleteAdminManageProduct(req, {
      params: Promise.resolve({ id: '1001' }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toMatchObject({
      success: true,
      deleted: false,
      deactivated: true,
      id: '1001',
    });
    expect(mocks.productUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ['1001'] } },
      data: {
        isActive: false,
        status: ProductStatus.REJECTED,
        supplierAvailable: false,
        adminManaged: true,
      },
    });
  });
});
