import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { ProductStatus } from '@prisma/client';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  findCatalogJsonProductById: vi.fn(),
  invalidateCatalogCache: vi.fn(),
  logAudit: vi.fn(),
  productFindUnique: vi.fn(),
  productUpdate: vi.fn(),
  productCreate: vi.fn(),
  productDelete: vi.fn(),
  priceChangeRequestDeleteMany: vi.fn(),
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
  getLinkedVariantChildIdsForParent: vi.fn(() => []),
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
      create: mocks.productCreate,
      delete: mocks.productDelete,
    },
    priceChangeRequest: {
      deleteMany: mocks.priceChangeRequestDeleteMany,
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
    mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        priceChangeRequest: { deleteMany: mocks.priceChangeRequestDeleteMany },
        product: { delete: mocks.productDelete },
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

  it('deactivates a static catalog JSON product instead of hard-deleting it', async () => {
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
    mocks.productUpdate.mockResolvedValue({ id: '1001' });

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
    expect(mocks.productUpdate).toHaveBeenCalledWith({
      where: { id: '1001' },
      data: {
        isActive: false,
        status: ProductStatus.REJECTED,
        supplierAvailable: false,
        adminManaged: true,
      },
    });
    expect(mocks.productDelete).not.toHaveBeenCalled();
  });
});
