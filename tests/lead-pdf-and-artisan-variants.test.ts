import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { ProductStatus } from '@prisma/client';
import { buildLeadClientPdf, buildAllLeadsSummaryPdf } from '@/lib/pdf-export';
import { OIL_DUPLICATE_MAPPINGS, isDeprecatedProductId } from '@/lib/product-redirects';
import productsData from '@/lib/data/products.json';

const soapState = vi.hoisted(() => ({
  products: new Map<string, Record<string, unknown>>(),
  categories: [{ id: 'cat-soap', name: 'Artisan Soap Bases', slug: 'artisan-soap-bases' }],
}));

vi.mock('@/lib/auth', () => ({
  requireAdmin: vi.fn().mockResolvedValue({ userId: 'admin-1', role: 'ADMIN' }),
}));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn() }));
vi.mock('@/lib/catalog', () => ({ invalidateCatalogCache: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/db', () => ({
  default: {
    category: {
      findMany: vi.fn().mockImplementation(async () => soapState.categories),
    },
    product: {
      findMany: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> } = {}) => {
        let rows = Array.from(soapState.products.values());
        if (where?.id && typeof where.id === 'object' && Array.isArray((where.id as { notIn?: string[] }).notIn)) {
          const excluded = new Set((where.id as { notIn: string[] }).notIn);
          rows = rows.filter((r) => !excluded.has(String(r.id)));
        }
        if (where?.category && typeof where.category === 'object') {
          const eq = (where.category as { equals?: string }).equals?.toLowerCase();
          if (eq) rows = rows.filter((r) => String(r.category || '').toLowerCase() === eq);
        }
        return rows;
      }),
      count: vi.fn().mockImplementation(async () => soapState.products.size),
    },
    auditLog: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      count: vi.fn().mockResolvedValue(0),
    },
  },
}));

import { handleGetAdminManageProducts } from '@/server/api/handlers/admin-products';

describe('Lead PDF Export, Artisan Soap Bases Variant Grouping & Oil Deduplication', () => {
  beforeEach(() => {
    soapState.products.clear();
  });

  it('builds a valid multi-section single-client PDF containing cart snapshot and live cart items', () => {
    const bytes = buildLeadClientPdf({
      title: 'Client Report: Asha Craft',
      leadId: 'lead-123456',
      sourceLabel: 'Abandoned Checkout',
      status: 'NEW',
      currency: 'INR',
      orderValueINR: 'Rs. 1250.00',
      customer: [
        { label: 'Client Name', value: 'Asha Craft' },
        { label: 'Email', value: 'asha@example.com' },
        { label: 'Phone', value: '9876543210' },
      ],
      addresses: ['Saved Address: Jaipur, Rajasthan 302001'],
      cartSnapshotItems: [
        {
          name: 'Charcoal Soap Base - 1 Kg (₹321)',
          productId: 'prod-1',
          qty: '2',
          unitPrice: 'Rs. 321.00',
          subtotal: 'Rs. 642.00',
        },
      ],
      liveCartItems: [
        {
          name: 'Lavender Fragrance Oil',
          productId: '578',
          qty: '1',
          unitPrice: 'Rs. 109.00',
          subtotal: 'Rs. 109.00',
        },
      ],
    });
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trim().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('Asha Craft');
    expect(text).toContain('Charcoal Soap Base');
    expect(text).toContain('Rs. 321');
    expect(text).toContain('Lavender Fragrance Oil');
  });

  it('builds a valid All Leads summary PDF', () => {
    const bytes = buildAllLeadsSummaryPdf({
      filterSummary: 'Source: ALL | Status: ALL',
      leads: [
        {
          customer: 'Riya Studio',
          contact: 'riya@example.com',
          source: 'Incomplete Checkout',
          status: 'NEW',
          itemsSummary: 'Goat Milk Soap Base (x3)',
          value: 'Rs. 900.00',
          date: '15 Dec 2026',
        },
      ],
    });
    const text = new TextDecoder('latin1').decode(bytes);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('Riya Studio');
    expect(text).toContain('Goat Milk Soap Base');
  });

  it('groups unlinked 1kg, 5kg, and 25kg Artisan Soap Bases DB rows into a single entity', async () => {
    soapState.products.set('unlinked-charcoal-1kg', {
      id: 'unlinked-charcoal-1kg',
      title: 'Activated Charcoal Melt Soap Base - 1kg',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 320,
      customerPrice: 320,
      stock: 40,
      status: ProductStatus.PUBLISHED,
      isActive: true,
      imageUrl: 'https://cdn.example.com/charcoal.png',
      images: ['https://cdn.example.com/charcoal.png'],
      wholesaleTiers: [],
    });
    soapState.products.set('unlinked-charcoal-5kg', {
      id: 'unlinked-charcoal-5kg',
      title: 'Activated Charcoal Melt Soap Base - 5kg',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 1500,
      customerPrice: 1500,
      stock: 15,
      status: ProductStatus.PUBLISHED,
      isActive: true,
      imageUrl: 'https://cdn.example.com/charcoal.png',
      images: ['https://cdn.example.com/charcoal.png'],
      wholesaleTiers: [],
    });
    soapState.products.set('unlinked-charcoal-25kg', {
      id: 'unlinked-charcoal-25kg',
      title: 'Activated Charcoal Melt Soap Base - 25kg',
      category: 'Artisan Soap Bases',
      source: 'SELLER',
      price: 7000,
      customerPrice: 7000,
      stock: 5,
      status: ProductStatus.PUBLISHED,
      isActive: true,
      imageUrl: 'https://cdn.example.com/charcoal.png',
      images: ['https://cdn.example.com/charcoal.png'],
      wholesaleTiers: [],
    });

    const req = new NextRequest(
      'http://localhost/api/admin/product-management/products?category=Artisan%20Soap%20Bases&q=Activated%20Charcoal%20Melt'
    );
    const res = await handleGetAdminManageProducts(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.products).toHaveLength(1);
    expect(data.products[0].id).toBe('unlinked-charcoal-1kg');
    expect(
      data.products[0].variants.map((v: { id?: string; size: string; priceINR: number }) => [
        v.id,
        v.size,
        v.priceINR,
      ])
    ).toEqual([
      ['unlinked-charcoal-1kg', '1 Kg', 320],
      ['unlinked-charcoal-5kg', '5 Kg', 1500],
      ['unlinked-charcoal-25kg', '25 Kg', 7000],
    ]);
  });

  it('removes 121 scraped duplicate oils from products.json while keeping all local Ekora originals intact', () => {
    expect(OIL_DUPLICATE_MAPPINGS).toHaveLength(121);
    const ids = new Set((productsData as Array<{ id: string | number }>).map((x) => String(x.id)));
    for (const mapping of OIL_DUPLICATE_MAPPINGS) {
      expect(ids.has(mapping.deprecatedId)).toBe(false);
      expect(ids.has(mapping.canonicalId)).toBe(true);
      expect(isDeprecatedProductId(mapping.deprecatedId)).toBe(true);
    }
    // Hard-deleted admin tombstones stay excluded while non-oil unique items remain preserved
    expect(ids.has('2721')).toBe(false);
    expect(ids.has('2990')).toBe(true);
    expect(ids.has('e7132da1-8252-4cd1-9b08-c10cb035dc12')).toBe(true);
  });
});
