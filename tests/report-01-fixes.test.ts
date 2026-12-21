import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { generateProductMetadata } from '@/lib/seo';
import {
  convertINRToProductStorageUnit,
  isPaiseProductSource,
  normalizeProductBasePriceToINR,
  resolveAppliedProductPrice,
} from '@/lib/pricing';

describe('Report #01 — Executive Audit Fixes', () => {
  it('F-01: restore-expired-cron.yml hits apex URL directly and asserts HTTP 200 + success:true', () => {
    const yaml = fs.readFileSync(
      path.join(process.cwd(), '.github/workflows/restore-expired-cron.yml'),
      'utf8'
    );
    expect(yaml).toContain('https://ekorabazaar.in/api/cron/restore-expired');
    expect(yaml).not.toContain('https://www.ekorabazaar.in/api/cron/restore-expired');
    expect(yaml).toContain('HTTP_CODE');
    expect(yaml).toContain('"success":true');
  });

  it('F-02: priced quote-only and OOS products stay index, follow; only basePrice <= 0 emits noindex', () => {
    const quoteOnlyMeta = generateProductMetadata({
      id: 'ace98e41-6f91-4153-88d0-3d7ea9b78da1',
      title: 'Jute Potli Bag Small Size',
      category: 'Packaging & Containers',
      price: 18,
      stock: 0,
      isQuoteOnly: true,
    });
    expect(quoteOnlyMeta.robots).toBeUndefined();

    const trulyUnpricedMeta = generateProductMetadata({
      id: '99999',
      title: 'Unpriced Placeholder',
      category: 'Packaging & Containers',
      price: 0,
      stock: 0,
    });
    expect(trulyUnpricedMeta.robots).toEqual({ index: false, follow: true });
  });

  it('F-04: isPaiseProductSource treats ONLY CATALOG/EKORA_OFFICIAL as paise', () => {
    expect(isPaiseProductSource('CATALOG')).toBe(true);
    expect(isPaiseProductSource('EKORA_OFFICIAL')).toBe(true);
    expect(isPaiseProductSource('SELLER')).toBe(false);
    expect(isPaiseProductSource('ADMIN')).toBe(false);
    expect(isPaiseProductSource('SCRAPER')).toBe(false);

    expect(normalizeProductBasePriceToINR({ source: 'SELLER', price: 200 })).toBe(200);
    expect(normalizeProductBasePriceToINR({ source: 'ADMIN', price: 200 })).toBe(200);
    expect(normalizeProductBasePriceToINR({ source: 'CATALOG', price: 20000 })).toBe(200);
    expect(convertINRToProductStorageUnit(200, 'CATALOG')).toBe(20000);
    expect(convertINRToProductStorageUnit(200, 'SCRAPER')).toBe(200);
  });

  it('F-04: resolveAppliedProductPrice respects target source unit for new & legacy staging rows', () => {
    // New staging row with explicit priceINR
    expect(
      resolveAppliedProductPrice({ price: 15000, priceINR: 150, priceUnit: 'paise' }, 'CATALOG')
    ).toBe(15000);
    expect(
      resolveAppliedProductPrice({ price: 15000, priceINR: 150, priceUnit: 'paise' }, 'SCRAPER')
    ).toBe(150);

    // Explicit paise without priceINR
    expect(
      resolveAppliedProductPrice({ price: 15000, priceUnit: 'paise' }, 'EKORA_OFFICIAL')
    ).toBe(15000);
    expect(resolveAppliedProductPrice({ price: 15000, priceUnit: 'paise' }, 'ADMIN')).toBe(150);

    // Legacy staging row storing after.price in rupees only
    expect(resolveAppliedProductPrice({ price: 150 }, 'CATALOG')).toBe(15000);
    expect(resolveAppliedProductPrice({ price: 150 }, 'SCRAPER')).toBe(150);
  });

  it('F-03: admin order detail and email include persisted gstin & businessName', () => {
    const adminDetail = fs.readFileSync(
      path.join(process.cwd(), 'src/app/admin/orders/detail/page.tsx'),
      'utf8'
    );
    const emailSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/email.ts'),
      'utf8'
    );
    expect(adminDetail).toContain('snap?.businessName');
    expect(adminDetail).toContain('snap?.gstin');
    expect(emailSrc).toContain('addressSnapshot?.gstin');
    expect(emailSrc).toContain('addressSnapshot?.businessName');
  });
});
