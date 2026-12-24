import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getUnifiedCatalog: vi.fn(),
  getDeletedProductIds: vi.fn(),
  queryRaw: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock('@/lib/catalog', () => ({
  getUnifiedCatalog: mocks.getUnifiedCatalog,
}));

vi.mock('@/lib/deleted-products', () => ({
  getDeletedProductIds: mocks.getDeletedProductIds,
}));

vi.mock('@/lib/rate-limit', () => ({
  rateLimit: mocks.rateLimit,
  getClientIp: () => '127.0.0.1',
}));

vi.mock('@/lib/db', () => ({
  default: {
    $queryRaw: mocks.queryRaw,
  },
}));

import {
  handleSearchSuggestions,
  invalidateSearchSuggestionCache,
} from '@/server/api/handlers/misc';

describe('Search Index Deleted Item Exclusion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateSearchSuggestionCache();
    mocks.rateLimit.mockReturnValue({ success: true, reset: 0 });
  });

  it('never leaks deleted, deprecated, or non-unified products in search suggestions', async () => {
    mocks.getDeletedProductIds.mockResolvedValue(new Set(['deleted-999', '28080e63-ce15-4bf4-acc7-fe3ebe9b0aac']));
    mocks.getUnifiedCatalog.mockResolvedValue({
      catalog: [
        {
          id: '603',
          name: 'Peony Blossom Fragrance Oil (Candle & Wax Melt Grade)',
          category: 'Fragrance Oils',
          department: 'Fragrances',
          price: 109,
          image: '/images/products/peony-blossom-fragrance-oil.jpg',
        },
        {
          id: 'deleted-999',
          name: 'Peony Blossom Phantom Cached Product',
          category: 'Fragrance Oils',
          department: 'Fragrances',
          price: 150,
          image: '/og-image.jpg',
        },
        {
          id: '2383',
          name: '464 Soy Wax Peony Deprecated',
          category: 'Candle Waxes & Additives',
          department: 'Waxes',
          price: 399,
          image: '/og-image.jpg',
        },
      ],
      facets: { departments: {}, categories: {}, disciplines: {} },
    });

    mocks.queryRaw.mockResolvedValue([
      {
        id: 'deleted-999',
        title: 'Peony Blossom DB Ghost',
        category: 'Fragrance Oils',
        price: 15000,
        customerPrice: 15000,
        imageUrl: '/og-image.jpg',
        description: '',
        db_score: 0.99,
      },
      {
        id: '28080e63-ce15-4bf4-acc7-fe3ebe9b0aac',
        title: 'Peony Blossom Fragrance Oil Deleted',
        category: 'Fragrance Oils',
        price: 11800,
        customerPrice: 11800,
        imageUrl: '/og-image.jpg',
        description: '',
        db_score: 0.95,
      },
      {
        id: '603',
        title: 'Peony Blossom Fragrance Oil (Candle & Wax Melt Grade)',
        category: 'Fragrance Oils',
        price: 10900,
        customerPrice: 10900,
        imageUrl: '/images/products/peony-blossom-fragrance-oil.jpg',
        description: '',
        db_score: 0.9,
      },
    ]);

    const req = new NextRequest('http://localhost/api/search/suggestions?q=Peony+Blossom');
    const res = await handleSearchSuggestions(req);
    expect(res.status).toBe(200);
    const data = await res.json();

    const hrefs = (data.suggestions || []).map((s: any) => s.href);
    expect(hrefs).toContain('/products/603');
    expect(hrefs).not.toContain('/products/deleted-999');
    expect(hrefs).not.toContain('/products/28080e63-ce15-4bf4-acc7-fe3ebe9b0aac');
    expect(hrefs).not.toContain('/products/2383');
  });

  it('automatically updates suggestion index when catalog snapshot changes after deletion', async () => {
    mocks.getDeletedProductIds.mockResolvedValue(new Set());
    mocks.queryRaw.mockResolvedValue([]);

    // Snapshot 1: product is live
    mocks.getUnifiedCatalog.mockResolvedValueOnce({
      catalog: [
        {
          id: 'temp-item-1',
          name: 'Artisan Sandalwood Attar',
          category: 'Ready-to-Use Attars',
          department: 'Fragrances',
          price: 299,
          image: '/images/base-bottle.webp',
        },
      ],
      facets: { departments: {}, categories: {}, disciplines: {} },
    });

    const res1 = await handleSearchSuggestions(
      new NextRequest('http://localhost/api/search/suggestions?q=Artisan+Sandalwood+Attar')
    );
    const data1 = await res1.json();
    expect(data1.suggestions.some((s: any) => s.href === '/products/temp-item-1')).toBe(true);

    // Snapshot 2: product has been deleted from unified catalog
    mocks.getUnifiedCatalog.mockResolvedValueOnce({
      catalog: [],
      facets: { departments: {}, categories: {}, disciplines: {} },
    });

    const res2 = await handleSearchSuggestions(
      new NextRequest('http://localhost/api/search/suggestions?q=Artisan+Sandalwood+Attar')
    );
    const data2 = await res2.json();
    expect(data2.suggestions.some((s: any) => s.href === '/products/temp-item-1')).toBe(false);
  });
});
