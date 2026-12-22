import { describe, it, expect } from 'vitest';
import { findCatalogJsonProductById, getCatalogJsonProducts } from '@/lib/catalog-json';
import {
  normalizeVariantOptionLabel,
  resolveProductVariantsAndUnit,
} from '@/lib/variants';
import {
  parseWeightKgFromText,
  resolveItemUnitWeightKg,
} from '@/lib/shipping';
import { compareQuotedMass } from '@/lib/quote-mass';
import { generateProductGroupSchema } from '@/lib/seo';

describe('Variant deduplication and lingering shipping weight logic', () => {
  it('removes all normalized case/whitespace/code duplicate variants across catalog JSON', () => {
    const all = getCatalogJsonProducts();
    for (const p of all) {
      if (!Array.isArray(p.variants) || p.variants.length <= 1) continue;
      const seen = new Set<string>();
      for (const v of p.variants) {
        const key = `${normalizeVariantOptionLabel(v.size).toLowerCase()}||${String(v.color || '').trim().toLowerCase()}`;
        expect(seen.has(key), `Duplicate variant "${v.size}" on product ${p.id}`).toBe(false);
        seen.add(key);
      }
    }
  });

  it('keeps ed8b1494-0be9-40f4-8f8d-13de1ddfac1b shades and weights unified with zero case splits', () => {
    const mica = findCatalogJsonProductById('ed8b1494-0be9-40f4-8f8d-13de1ddfac1b');
    expect(mica).toBeTruthy();
    const { variants } = resolveProductVariantsAndUnit({
      product: null,
      catalogItem: mica as unknown as Record<string, unknown>,
    });
    expect(variants.length).toBe(102);

    const sizes = new Set(variants.map((v) => v.size.split(' / ')[1]?.trim()));
    expect(Array.from(sizes).sort()).toEqual(['10 g', '100 g', '50 g', '500 g']);

    const wineEntries = variants.filter((v) => v.size.toLowerCase().startsWith('wine red /'));
    expect(wineEntries.length).toBe(4);
  });

  it('deduplicates case/whitespace-split compound variants defensively in resolveProductVariantsAndUnit', () => {
    const { variants } = resolveProductVariantsAndUnit({
      product: {
        id: 'test-dup',
        title: 'Test Pigment',
        price: 100,
        stock: 10,
        wholesaleTiers: {
          variants: [
            { id: 'v1', size: 'Wine Red / 10gram', price: 100, inStock: true },
            { id: 'v2', size: 'WINE RED / 10GRAM', price: 100, inStock: false },
            { id: 'v3', size: 'SILVER / 10GRAM', price: 100, inStock: true },
          ],
        },
      },
    });
    expect(variants.map((v) => v.size)).toEqual(['Wine Red / 10 g', 'SILVER / 10 g']);
    expect(variants[0].inStock).toBe(true);
  });

  it('does not misparse empty non-glass container capacity as weight and resolves P1 weights accurately', () => {
    expect(parseWeightKgFromText('100g Acrylic Jar White Cap - 25')).toBeNull();
    expect(parseWeightKgFromText('1 kg Zip Lock White Kraft Craft Paper 20pcs')).toBeNull();
    expect(parseWeightKgFromText('200ml Spray Mist Transparent 50pcs')).toBeNull();
    expect(parseWeightKgFromText('Diamond Jars 5 Grm - 25 / Yellow')).toBeNull();
    expect(parseWeightKgFromText('Stainless Steel Pouring Funnel 1200 ml')).toBeNull();

    // P1 resolved weights
    expect(
      resolveItemUnitWeightKg({
        catalogItem: findCatalogJsonProductById('4283') as unknown as Record<string, unknown>,
        variantLabel: '1 INCH / 100',
      })
    ).toBe(0.03);
    expect(
      resolveItemUnitWeightKg({
        catalogItem: findCatalogJsonProductById('6489') as unknown as Record<string, unknown>,
        variantLabel: 'ROUND (3.5*0.8 CM) / 50',
      })
    ).toBe(0.11);
    expect(
      resolveItemUnitWeightKg({
        catalogItem: findCatalogJsonProductById('2718') as unknown as Record<string, unknown>,
      })
    ).toBe(10);
    expect(
      resolveItemUnitWeightKg({
        catalogItem: findCatalogJsonProductById('2733') as unknown as Record<string, unknown>,
      })
    ).toBe(0.5);
  });

  it('respects weightIncludesGlass and prevents unweighed multipack 250g * count explosion', () => {
    expect(
      resolveItemUnitWeightKg({
        product: {
          title: 'Diamond Cut Glass Car Diffuser Bottle - 10',
          category: 'Car Hanging Diffusers',
          weightKg: 0.5,
          weightIncludesGlass: true,
        },
      })
    ).toBe(0.5);

    // Unweighed bulk multipack (>4 pcs) no longer multiplies 0.25kg * 100 = 25kg
    const unweighedPack = resolveItemUnitWeightKg({
      product: { title: 'Unweighed Craft Pins Pack of 100' },
    });
    expect(unweighedPack).toBeLessThan(5);
  });

  it('compares quoted mass and marks out-of-stock ProductGroup offers accurately', () => {
    expect(
      compareQuotedMass(
        { items: [{ productId: 'p1', quantity: 2, weightKg: 0.5 }] },
        [{ productId: 'p1', quantity: 2 }],
        1.0
      )
    ).toBe('match');
    expect(
      compareQuotedMass(
        { items: [{ productId: 'p1', quantity: 2, weightKg: 0.5 }] },
        [{ productId: 'p1', quantity: 2 }],
        2.5
      )
    ).toBe('mass_diff');

    const schema = generateProductGroupSchema(
      { id: '999', title: 'Test Wax', stock: 10 },
      [
        { size: '1 Kg', price: 300, inStock: true },
        { size: '5 Kg', price: 1400, inStock: false },
      ]
    );
    expect(schema?.hasVariant?.[0]?.offers?.availability).toBe('https://schema.org/InStock');
    expect(schema?.hasVariant?.[1]?.offers?.availability).toBe('https://schema.org/OutOfStock');
  });
});
