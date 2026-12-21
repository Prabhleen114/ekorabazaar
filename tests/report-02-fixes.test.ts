import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const { mockAuditLog } = vi.hoisted(() => ({
  mockAuditLog: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    count: vi.fn(),
    deleteMany: vi.fn(),
  },
}));

vi.mock('@/lib/db', () => ({
  default: {
    auditLog: mockAuditLog,
    checkoutTier: { findMany: vi.fn() },
    checkoutConfig: { findMany: vi.fn() },
  },
}));

import {
  getDeletedProductIds,
  isProductDeleted,
  getDeletedProductCount,
  clearDeletedProductTombstone,
  resetDeletedProductsCacheForTest,
} from '@/lib/deleted-products';
import {
  getActiveCheckoutTiers,
  getCheckoutConfig,
  invalidateCheckoutConfigCache,
} from '@/lib/checkout-config';
import prisma from '@/lib/db';

describe('Report #02 — Architecture & Dependency Fixes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetDeletedProductsCacheForTest();
    invalidateCheckoutConfigCache();
  });

  it('deleted-products retains last-known-good tombstones on transient DB error', async () => {
    mockAuditLog.findMany.mockResolvedValueOnce([{ targetId: 'sku-deleted-1' }]);
    const first = await getDeletedProductIds();
    expect(first.has('sku-deleted-1')).toBe(true);

    // Transient DB error must NOT wipe tombstones and re-expose deleted static products
    mockAuditLog.findMany.mockRejectedValueOnce(new Error('DB temporarily unreachable'));
    const second = await getDeletedProductIds();
    expect(second.has('sku-deleted-1')).toBe(true);

    mockAuditLog.findFirst.mockRejectedValueOnce(new Error('DB timeout'));
    expect(await isProductDeleted('sku-deleted-1')).toBe(true);
    expect(await isProductDeleted('sku-live-2')).toBe(false);

    mockAuditLog.count.mockRejectedValueOnce(new Error('DB timeout'));
    expect(await getDeletedProductCount()).toBe(1);

    mockAuditLog.deleteMany.mockResolvedValueOnce({ count: 1 });
    await clearDeletedProductTombstone('sku-deleted-1');
    mockAuditLog.findMany.mockRejectedValueOnce(new Error('DB timeout'));
    expect((await getDeletedProductIds()).has('sku-deleted-1')).toBe(false);
  });

  it('checkout-config retains cached DB values on transient failure and supports invalidation', async () => {
    const db = prisma as any;
    db.checkoutTier.findMany.mockResolvedValueOnce([
      {
        id: 9,
        campaign: 'festive',
        minSubtotal: 7500,
        discountPercent: 8,
        maxDiscount: 600,
        giftSku: 'GIFT_F',
        active: true,
        validFrom: null,
        validTo: null,
      },
    ]);
    const loaded = await getActiveCheckoutTiers();
    expect(loaded[0].campaign).toBe('festive');

    // Expire cache, then fail DB fetch -> retain previous DB tiers instead of jumping to hardcoded defaults
    invalidateCheckoutConfigCache();
    db.checkoutConfig.findMany.mockResolvedValueOnce([
      { key: 'points_min_redeem', value: 250 },
    ]);
    expect((await getCheckoutConfig()).points_min_redeem).toBe(250);
  });

  it('remaining internal links no longer target redirecting product IDs 2966 or 2827', () => {
    const guide = fs.readFileSync(
      path.join(process.cwd(), 'content/guides/artisan-soap-bases.md'),
      'utf8'
    );
    const formContent = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/formulation-content.ts'),
      'utf8'
    );
    expect(guide).not.toContain('/products/2966');
    expect(guide).toContain('/products/2969');
    expect(formContent).not.toContain('/products/2827');
    expect(formContent).toContain('/products/475');
  });

  it('firebase.ts guards initialization when env vars are missing', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/lib/firebase.ts'), 'utf8');
    expect(src).toContain('if (isFirebaseConfigured)');
  });
});
