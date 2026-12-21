import { describe, it, expect } from 'vitest';
import {
  normalizeProductBasePriceToINR,
  normalizeTierPriceToPaise,
  normalizeTierPriceToRupees,
} from '@/lib/pricing';
import { resolveProductVariantsAndUnit } from '@/lib/variants';
import { isGlassItem, resolvePackPieceCount } from '@/lib/shipping';
import { generateProductGroupSchema, generateProductMetadata } from '@/lib/seo';
import { AddressSchema } from '@/lib/validation';
import { SORT_COMPARATORS, type NormalizedProduct } from '@/lib/product-filters';

describe('Audit fixes regression suite', () => {
  it('normalizeTierPrice helpers support explicit basePriceIsPaise without >= 100 heuristic corruption', () => {
    expect(normalizeTierPriceToRupees(120, 150, false)).toBe(120);
    expect(normalizeTierPriceToPaise(120, 150, false)).toBe(12000);
    expect(normalizeTierPriceToRupees(12000, 15000)).toBe(120);
    expect(normalizeTierPriceToPaise(12000, 15000)).toBe(12000);
  });

  it('wholesale DB row with _isINR flag is not double-divided', () => {
    const row = {
      id: '3074',
      title: 'Test Mould',
      source: 'SCRAPER',
      price: 109,
      _isINR: true,
      currency: 'INR',
    };
    expect(normalizeProductBasePriceToINR(row)).toBe(109);
  });

  it('resolveProductVariantsAndUnit fixes paise-vs-rupee 100x variant overpricing (product 790)', () => {
    const product = {
      id: '790',
      title: 'Amber Fragrance Oil',
      source: 'CATALOG',
      price: 12000, // ₹120 in paise
      customerPrice: 12000,
      stock: 50,
      wholesaleTiers: {
        variants: [
          { size: '100 ml', price: 12000, inStock: true },
          { size: '250 ml', price: 25000, inStock: true },
          { size: '500 ml', price: 35000, inStock: true },
        ],
      },
    };
    const resolved = resolveProductVariantsAndUnit({ product });
    expect(resolved.variants.map((v) => v.price)).toEqual([120, 250, 350]);
  });

  it('isGlassItem keeps glass jars/bottles with metal, aluminum, or plastic caps classified as glass', () => {
    expect(
      isGlassItem({ product: { title: '200ml Glass Candle Jar with Aluminum Lid' } })
    ).toBe(true);
    expect(
      isGlassItem({ product: { title: '50ml Frosted Glass Bottle with Black Plastic Cap' } })
    ).toBe(true);
    expect(
      isGlassItem({ product: { title: '100ml Clear Glass Jar with Metal Cap' } })
    ).toBe(true);
    expect(
      isGlassItem({ product: { title: 'Silicone Heart Candle Mould' } })
    ).toBe(false);
  });

  it('resolvePackPieceCount preserves fixed pack count when variantLabel only specifies vessel volume', () => {
    expect(
      resolvePackPieceCount({
        product: { title: 'Round Glass Jar Pack of 6 - 90ml' },
        variantLabel: '90ml',
      }).packCount
    ).toBe(6);
    expect(
      resolvePackPieceCount({
        product: { title: 'Amber Glass Bottle Set of 12 - 100ml' },
        variantLabel: '100ml',
      }).packCount
    ).toBe(12);
    expect(
      resolvePackPieceCount({
        product: { title: 'Lavender Fragrance Oil' },
        variantLabel: '500 ml',
      }).packCount
    ).toBe(1);
  });

  it('generateProductGroupSchema marks DB stock === 0 products as OutOfStock', () => {
    const schema = generateProductGroupSchema(
      {
        id: '999',
        title: 'Test Oil',
        stock: 0,
      },
      [
        { size: '100 ml', price: 120 },
        { size: '250 ml', price: 250 },
      ]
    );
    const variants = (schema as any)?.hasVariant || [];
    expect(variants.length).toBe(2);
    expect(variants[0].offers.availability).toBe('https://schema.org/OutOfStock');
  });

  it('generateProductMetadata strips supplier brand names from meta description', () => {
    const meta = generateProductMetadata({
      id: '123',
      title: 'Heart Silicone Mould',
      category: 'General Silicone Moulds',
      description: 'Premium mould sold by Jindeal and Vedini with fast shipping.',
      price: 199,
      stock: 10,
    });
    expect(String(meta.description || '')).not.toMatch(/jindeal|vedini/i);
  });

  it('AddressSchema permits valid international phone (<=10 local digits) while enforcing 10 digits for India', () => {
    const intl = AddressSchema.safeParse({
      name: 'Alex Smith',
      phone: '+491512345678',
      line1: '10 Main Street',
      city: 'Berlin',
      state: 'Berlin',
      pincode: '10115',
      country: 'Germany',
    });
    expect(intl.success).toBe(true);

    const badIndia = AddressSchema.safeParse({
      name: 'Ravi Kumar',
      phone: '98765432101',
      line1: '12 MG Road',
      city: 'Patna',
      state: 'Bihar',
      pincode: '800001',
      country: 'India',
    });
    expect(badIndia.success).toBe(false);
  });

  it('recommended sort demotes off-topic surgical masks below normal craft supplies', () => {
    const mask: NormalizedProduct = {
      id: '3032',
      name: 'Disposable 3 Ply Surgical Mask Pack of 50',
      category: 'Packaging & Containers',
      price: 99,
      inStock: true,
      maxDiscount: 80,
      bulkDiscountAvailable: true,
      image: '/og-image.jpg',
      tiers: [],
      tags: [],
      department: '',
      disciplines: [],
      isQuoteOnly: false,
    };
    const wax: NormalizedProduct = {
      id: '100',
      name: 'Soy Wax Flakes 1 Kg',
      category: 'Candle Waxes & Additives',
      price: 450,
      inStock: true,
      maxDiscount: 0,
      bulkDiscountAvailable: false,
      image: '/og-image.jpg',
      tiers: [],
      tags: [],
      department: '',
      disciplines: [],
      isQuoteOnly: false,
    };
    const sorted = [mask, wax].sort(SORT_COMPARATORS.recommended);
    expect(sorted[0].id).toBe('100');
  });
});
