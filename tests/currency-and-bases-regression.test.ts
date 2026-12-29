import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { resolveProductVariantsAndUnit, resolveLineItemPricing } from '@/lib/variants';
import { convertINRToProductStorageUnit, isPaiseProductSource, normalizeProductBasePriceToINR } from '@/lib/pricing';
import { buildStoredWholesaleTiersState } from '@/server/api/handlers/admin-products';

describe('Currency & Base Inventory Regression Suite (Step 2)', () => {
  it('buildStoredWholesaleTiersState never mixes PAISE numbers with stale currency="INR" on EKORA_OFFICIAL products', () => {
    const built = buildStoredWholesaleTiersState({
      existingRaw: {
        currency: 'INR',
        unit: 'Pack',
        tiers: [],
        variants: [{ size: '100 ml', price: 450, inStock: false, stock: 0 }],
      },
      variantsInput: [
        { size: '10 ml', price: 30, inStock: false, stock: 0 },
        { size: '100 ml', price: 450, inStock: false, stock: 0 },
      ],
      unitInput: 'Pack',
      oldSellingPriceINR: 450,
      newSellingPriceINR: 450,
      source: 'EKORA_OFFICIAL',
      productId: '8080',
    });

    expect(built.error).toBeUndefined();
    const val = built.value as any;
    expect(val.currency).toBe('PAISE');
    expect(val.variants[0].price).toBe(3000);
    expect(val.variants[1].price).toBe(45000);

    // Resolving back to display/checkout INR must yield exact 30 and 450 (not 3000 / 45000)
    const fakeProduct = {
      id: '8080',
      source: 'EKORA_OFFICIAL',
      price: 45000,
      customerPrice: 45000,
      stock: 0,
      moq: 1,
      wholesaleTiers: val,
    };
    const resolved = resolveProductVariantsAndUnit({ product: fakeProduct, catalogItem: null });
    expect(resolved.variants.map((v) => v.price)).toEqual([30, 450]);
    expect(resolved.variants.every((v) => v.inStock === false && v.stock === 0)).toBe(true);
    expect(
      resolveLineItemPricing({ product: fakeProduct, catalogItem: null, quantity: 1, variantLabel: '10 ml' }).unitPriceINR
    ).toBe(30);
  });

  it('preserves SELLER/SCRAPER INR currency tag via buildStoredWholesaleTiersState', () => {
    const built = buildStoredWholesaleTiersState({
      existingRaw: null,
      variantsInput: [
        { size: '10 pcs', price: 280, inStock: true, stock: 500 },
        { size: '50 pcs', price: 1400, inStock: true, stock: 500 },
      ],
      oldSellingPriceINR: 280,
      newSellingPriceINR: 280,
      source: 'SCRAPER',
      productId: '5108',
    });
    const val = built.value as any;
    expect(val.currency).toBe('INR');
    expect(val.variants.map((v: any) => v.price)).toEqual([280, 1400]);
    expect(isPaiseProductSource('SCRAPER')).toBe(false);
    expect(convertINRToProductStorageUnit(280, 'SCRAPER')).toBe(280);
    expect(normalizeProductBasePriceToINR({ source: 'SCRAPER', price: 280 })).toBe(280);
  });

  it('verifies bulk KG SKUs (617, 932, 1283, 2377, 2382, 2398, 2404) are not divided by 100 in products.json', () => {
    const pj: any[] = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'src/lib/data/products.json'), 'utf8')
    );
    const byId = new Map(pj.map((p) => [String(p.id), p]));

    expect(byId.get('617')?.variants?.find((v: any) => v.size === '20 Kg')?.price).toBe(10080);
    expect(byId.get('932')?.variants?.find((v: any) => v.size === '100 Kg')?.price).toBe(74500);
    expect(byId.get('1283')?.variants?.find((v: any) => v.size === '25 Kg')?.price).toBe(13200);
    expect(byId.get('2377')?.variants?.find((v: any) => v.size === '10 Kg')?.price).toBe(9300);
    expect(byId.get('2382')?.variants?.find((v: any) => v.size === '100 Kg')?.price).toBe(27600);
    expect(byId.get('2398')?.variants?.find((v: any) => v.size === '25 Kg')?.price).toBe(18200);
    expect(byId.get('2404')?.variants?.find((v: any) => v.size === '25 Kg')?.price).toBe(12700);
  });

  it('verifies repaired SELLER/SCRAPER prices (2282, 5108, 768, 769, 772, 2939) & reconciled 17 live-inventory-backed bases in products.json', () => {
    const pj: any[] = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'src/lib/data/products.json'), 'utf8')
    );
    const byId = new Map(pj.map((p) => [String(p.id), p]));

    expect(byId.get('2282')?.price).toBe(650);
    expect(byId.get('5108')?.price).toBe(280);
    expect(byId.get('768')?.price).toBe(109);
    expect(byId.get('769')?.price).toBe(109);
    expect(byId.get('772')?.price).toBe(109);
    expect(byId.get('2939')?.price).toBe(109);

    // 61 rebuilt readymade base SKUs (16 Reed, 16 Car sharing exact same fragrances, 29 Attars with Honey & Plain textures)
    const reedBases = pj.filter((p) => p.category === 'Scented Reed Diffuser Bases');
    const carBases = pj.filter((p) => p.category === 'Car Diffuser Bases');
    const attarBases = pj.filter((p) => p.category === 'Ready-to-Use Attars');
    expect(reedBases.length).toBe(16);
    expect(carBases.length).toBe(16);
    expect(attarBases.length).toBe(29);

    const reedScents = reedBases.map((p) => String(p.name).split(' — ')[0]).sort();
    const carScents = carBases.map((p) => String(p.name).split(' — ')[0]).sort();
    expect(reedScents).toEqual(carScents);

    for (const p of [...reedBases, ...carBases, ...attarBases]) {
      expect(p.isQuoteOnly).toBe(false);
      for (const v of p.variants || []) {
        expect(v.price).toBeGreaterThanOrEqual(135);
        expect(v.price).toBeLessThanOrEqual(4200);
      }
    }

    // All 29 attars are in-stock up to 500 ml across both Honey & Plain textures, with 1 Litre OOS
    for (const a of attarBases) {
      expect(a.inStock).toBe(true);
      expect(a.price).toBe(156);
      expect((a.variants || []).length).toBe(10);
      for (const v of a.variants || []) {
        if (String(v.size).startsWith('1 Litre')) {
          expect(v.inStock).toBe(false);
        } else {
          expect(v.inStock).toBe(true);
        }
      }
    }
    expect(byId.get('8572')?.price).toBe(156);
    expect(byId.get('8080')?.variants?.find((v: any) => v.size === '100 ml')?.price).toBe(450);
    expect(byId.get('8059')?.variants?.find((v: any) => v.size === '50 ml')?.price).toBe(250);
    expect(byId.get('8059')?.variants?.find((v: any) => v.size === '100 ml')?.price).toBe(385);
    expect(byId.get('8059')?.variants?.find((v: any) => v.size === '250 ml')?.inStock).toBe(false);

    // The 7 newly introduced fragrances in Reed & Car (14 SKUs) have all 5 variants available in stock
    const newAllThreeIds = [
      '8624', '8625', '8627', '8628', '8630', '8631',
      '8633', '8634', '8636', '8637', '8639', '8640', '8642', '8643',
    ];
    for (const id of newAllThreeIds) {
      const sku = byId.get(id);
      expect(sku, `Missing SKU ${id}`).toBeDefined();
      expect(sku.inStock).toBe(true);
      expect((sku.variants || []).length).toBe(5);
      for (const v of sku.variants || []) {
        expect(v.inStock, `${sku.name} variant ${v.size} should be in stock`).toBe(true);
      }
    }
  });
});
