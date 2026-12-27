import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  IMPULSE_MODEL_VERSION,
  computeDynamicImpulseCeilingINR,
  getSilhouetteClusterKey,
  isEligibleImpulseCandidate,
  scoreAndDiversifyImpulseRecs,
  type ImpulseProductCandidate,
} from '@/lib/recommendations/impulse-engine';

const mockRecDb = vi.hoisted(() => ({
  modelVersion: 'v3_impulse_scored',
  rules: [] as any[],
  products: new Map<string, any>(),
  orders: [] as any[],
  eventsLogged: [] as any[],
}));

vi.mock('@/lib/session', () => ({
  getSession: vi.fn(async () => ({ userId: 'cust-rec-1', role: 'CUSTOMER', email: 'buyer@ekorabazaar.in' })),
  signOrderAccessToken: vi.fn(async () => 'tok'),
  verifyOrderAccessToken: vi.fn(async () => ({ orderId: 'ord-1' })),
}));

vi.mock('@/lib/db', () => ({
  default: {
    recModelState: {
      findUnique: vi.fn(async () => ({ id: 1, activeVersion: mockRecDb.modelVersion })),
    },
    recRule: {
      findMany: vi.fn(async () => mockRecDb.rules),
    },
    product: {
      findMany: vi.fn(async ({ where }: any) => {
        const all = Array.from(mockRecDb.products.values());
        if (where?.id?.in) {
          const set = new Set(where.id.in.map(String));
          return all.filter((p) => set.has(String(p.id)));
        }
        return all.filter((p) => {
          if (where?.id?.notIn && where.id.notIn.includes(String(p.id))) return false;
          if (where?.category?.in && !where.category.in.includes(p.category)) return false;
          if (where?.stock?.gte && p.stock < where.stock.gte) return false;
          if (where?.price?.lte && p.price > where.price.lte) return false;
          return p.status === 'PUBLISHED' && p.isActive !== false;
        });
      }),
    },
    order: {
      findMany: vi.fn(async () => mockRecDb.orders),
    },
    checkoutEvent: {
      create: vi.fn(async ({ data }: any) => {
        mockRecDb.eventsLogged.push(data);
        return data;
      }),
    },
  },
}));

import { handleRecommendations } from '@/server/api/handlers/checkout';

function makeCandidate(over: Partial<ImpulseProductCandidate> & { id: string; title: string; price: number }): ImpulseProductCandidate {
  return {
    category: 'Supplies',
    imageUrl: `/images/products/${over.id}.jpg`,
    stock: 40,
    status: 'PUBLISHED',
    isActive: true,
    supplierAvailable: true,
    source: 'EKORA_OFFICIAL',
    ...over,
  };
}

describe('Checkout Impulse Recommendations v3 (Dynamic Scoring, Diversity & Telemetry)', () => {
  beforeEach(() => {
    mockRecDb.products.clear();
    mockRecDb.rules = [];
    mockRecDb.orders = [];
    mockRecDb.eventsLogged = [];
  });

  it('computes dynamic cart-value-relative ceilings instead of one rigid universal cap', () => {
    expect(computeDynamicImpulseCeilingINR(0, 0)).toBe(450);
    expect(computeDynamicImpulseCeilingINR(240, 0)).toBeLessThanOrEqual(400);
    expect(computeDynamicImpulseCeilingINR(800, 0)).toBeLessThanOrEqual(600);
    expect(computeDynamicImpulseCeilingINR(4200, 800)).toBeGreaterThanOrEqual(900);
    expect(computeDynamicImpulseCeilingINR(4200, 800)).toBeLessThanOrEqual(1200);
  });

  it('excludes bulk chemicals, unavailable SKUs, low-price anomalies, and broken variant pricing', () => {
    const bulkChem = makeCandidate({
      id: 'bulk-1',
      title: 'Sodium Lauryl Sulfate 25 kg Industrial Drum',
      price: 85000, // ₹850 (even under price cap, bulk container must be rejected)
    });
    const outOfStock = makeCandidate({ id: 'oos-1', title: 'Cotton Wicks Pack', price: 9000, stock: 0 });
    const zeroPriceAnomaly = makeCandidate({ id: 'anom-1', title: 'Tiny Silicone Ring', price: 600 }); // ₹6
    const brokenVariants = makeCandidate({
      id: 'broken-var',
      title: 'Fragrance Oil Broken Variant',
      price: 10900,
      wholesaleTiers: {
        currency: 'PAISE',
        variants: [{ size: '100 ml', price: 10900, inStock: false }],
      },
    });
    const goodCup = makeCandidate({
      id: 'good-cup',
      title: 'Silicone Measuring Cup 600ml',
      category: 'Studio Equipment',
      price: 29500,
      stock: 50,
    });

    expect(isEligibleImpulseCandidate(bulkChem).eligible).toBe(false);
    expect(isEligibleImpulseCandidate(outOfStock).eligible).toBe(false);
    expect(isEligibleImpulseCandidate(zeroPriceAnomaly).eligible).toBe(false);
    expect(isEligibleImpulseCandidate(brokenVariants).eligible).toBe(false);
    expect(isEligibleImpulseCandidate(goodCup).eligible).toBe(true);
  });

  it('prevents attar bottle monopoly via silhouette clustering, category cap <= 2, and non-consecutive interleaving', () => {
    const candidates: ImpulseProductCandidate[] = [
      // 8 near-identical Gold Attar Bottles with strong Apriori scores
      ...Array.from({ length: 8 }, (_, idx) =>
        makeCandidate({
          id: `attar-${idx}`,
          title: `Gold Crown Design ${idx} Attar Bottle`,
          category: 'Attar & Perfume Bottles',
          price: 6000,
        })
      ),
      makeCandidate({
        id: 'cup-248',
        title: 'Silicone Measuring Cup 600ml',
        category: 'Studio Equipment',
        price: 29500,
      }),
      makeCandidate({
        id: 'reeds-124',
        title: 'Premium Reed Diffuser Sticks Pack of 10',
        category: 'Diffuser Bottles & Reed Sticks',
        price: 8500,
      }),
      makeCandidate({
        id: 'jar-979',
        title: '100ml Clear Glass Jar',
        category: 'Candle Jars & Containers',
        price: 3500,
      }),
      makeCandidate({
        id: 'soap-oil',
        title: 'Masala Chai Fragrance Oil',
        category: 'Skin Safe Fragrances',
        price: 10900,
      }),
      makeCandidate({
        id: 'soap-cutter',
        title: 'Wooden Soap Cutter Combo',
        category: 'Soap Making Tools',
        price: 1800,
      }),
      makeCandidate({
        id: 'bowl-2',
        title: 'Gold Metal Candle Bowl',
        category: 'Metal Containers & Tins',
        price: 11000,
      }),
    ];

    const ruleScores = new Map(
      Array.from({ length: 8 }, (_, idx) => [
        `attar-${idx}`,
        { lift: 2.5, confidence: 0.7, support: 0.2 },
      ])
    );

    const recs = scoreAndDiversifyImpulseRecs(candidates, {
      cartProductIds: ['wax-1'],
      cartCategories: ['Candle Waxes & Additives'],
      cartSubtotalINR: 335,
      gapINR: 0,
      targetCount: 10,
      maxPerCategory: 2,
      maxPerSilhouette: 1,
      ruleScores,
    });

    const attarBottleCount = recs.filter(
      (r) => getSilhouetteClusterKey(r.title, r.category) === 'silhouette:attar-bottle'
    ).length;
    expect(attarBottleCount).toBeLessThanOrEqual(2);

    const catCounts = new Map<string, number>();
    for (let i = 0; i < recs.length; i++) {
      catCounts.set(recs[i].category, (catCounts.get(recs[i].category) || 0) + 1);
      if (i > 0) {
        expect(recs[i].category).not.toBe(recs[i - 1].category);
      }
    }
    for (const c of catCounts.values()) {
      expect(c).toBeLessThanOrEqual(2);
    }
  });

  it('favors complementary items suited to small carts and tracks impressions & adds cleanly', async () => {
    const soapCartProd = makeCandidate({
      id: 'soap-2406',
      title: 'Goat Milk Soap Base 1kg',
      category: 'Artisan Soap Bases',
      price: 22500,
      stock: 100,
    });
    const skinOil = makeCandidate({
      id: 'oil-506',
      title: 'Masala Chai Skin Safe Fragrance Oil',
      category: 'Skin Safe Fragrances',
      price: 10900,
      stock: 120,
    });
    const cutter = makeCandidate({
      id: 'tool-1',
      title: 'Wooden Cutter Combo',
      category: 'Soap Making Tools',
      price: 1800,
      stock: 50,
    });
    const priceyDrum = makeCandidate({
      id: 'chem-999',
      title: 'Bulk Cosmetic Surfactant 25 kg',
      category: 'Cosmetic Preservatives & Chemicals',
      price: 1300000, // ₹13,000
      stock: 20,
    });
    const tooHighForSmallCart = makeCandidate({
      id: 'mold-hi',
      title: 'Large Architectural Silicone Vase Mould',
      category: 'Eco-Resin & Stone Moulds',
      price: 95000, // ₹950 against ₹225 cart
      stock: 20,
    });

    for (const p of [soapCartProd, skinOil, cutter, priceyDrum, tooHighForSmallCart]) {
      mockRecDb.products.set(p.id, p);
    }
    mockRecDb.rules = [
      {
        antecedent: ['__CAT__:Artisan Soap Bases'],
        consequent: 'oil-506',
        lift: 2.2,
        confidence: 0.6,
        support: 0.1,
      },
      {
        antecedent: ['__CAT__:Artisan Soap Bases'],
        consequent: 'tool-1',
        lift: 2.0,
        confidence: 0.55,
        support: 0.08,
      },
    ];

    const res = await handleRecommendations(
      new Request('http://localhost/api/checkout/recommendations?cartProductIds=soap-2406&cartSubtotal=225&gap=4775')
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.modelVersion).toBe(IMPULSE_MODEL_VERSION);
    const returnedIds = data.recommendations.map((r: any) => r.id);
    expect(returnedIds).toContain('oil-506');
    expect(returnedIds).toContain('tool-1');
    expect(returnedIds).not.toContain('chem-999');
    expect(returnedIds).not.toContain('mold-hi'); // filtered dynamically by cartSubtotal=225 ceiling!
    expect(returnedIds).not.toContain('soap-2406');

    // Track impression + add events
    const impRes = await handleRecommendations(
      new Request('http://localhost/api/checkout/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'track',
          event: 'rec_impression',
          productIds: returnedIds,
          cartSubtotal: 225,
        }),
      })
    );
    expect(impRes.status).toBe(200);

    const addRes = await handleRecommendations(
      new Request('http://localhost/api/checkout/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'track',
          event: 'rec_add_to_cart',
          productId: 'oil-506',
          priceINR: 109,
          cartSubtotal: 225,
          position: 0,
        }),
      })
    );
    expect(addRes.status).toBe(200);
    expect(mockRecDb.eventsLogged.map((e) => e.event)).toEqual(['rec_impression', 'rec_add_to_cart']);
  });
});
