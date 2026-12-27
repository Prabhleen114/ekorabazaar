import { describe, it, expect } from 'vitest';
import productsData from '@/lib/data/products.json';
import { generateProductMetadata, generateProductSchema } from '@/lib/seo';
import { getAllWholesaleDefinitions } from '@/lib/fragrance-collections';

const PRIORITY_SLUGS = [
  'cosmetic-jars-bottles',
  'car-hanging-diffusers',
  'attar-perfume-bottles',
  'diffuser-bottles-reed-sticks',
  'fragrance-oils',
] as const;

describe('Unique Meta Tags, Olfactory Notes & Priority 1-5 SEO Guarantees', () => {
  it('assigns 100% unique title and meta description to every published catalog product across all 6,237+ SKUs', () => {
    const products = productsData as Array<Record<string, any>>;
    expect(products.length).toBeGreaterThan(5000);

    const seenTitles = new Map<string, string>();
    const seenDescriptions = new Map<string, string>();
    for (const p of products) {
      const meta = generateProductMetadata(p);
      const t = String(meta.title || '');
      const d = String(meta.description || '');
      expect(t.length).toBeGreaterThan(4);
      expect(d.length).toBeGreaterThan(25);
      expect(
        seenTitles.has(t),
        `Duplicate title "${t}" between ${seenTitles.get(t)} and ${p.id}`
      ).toBe(false);
      expect(
        seenDescriptions.has(d),
        `Duplicate description "${d}" between ${seenDescriptions.get(d)} and ${p.id}`
      ).toBe(false);
      seenTitles.set(t, String(p.id));
      seenDescriptions.set(d, String(p.id));
    }
  });

  it('includes House of Ekora R&D branding and Top/Heart/Base olfactory notes in meta tags, keywords, and JSON-LD', () => {
    const readymadeProducts = (productsData as Array<Record<string, any>>).filter((p) =>
      [
        'Scented Reed Diffuser Bases',
        'Car Diffuser Bases',
        'Ready-to-Use Attars',
      ].includes(String(p.category || ''))
    );

    // 17 backed House of Ekora readymade base SKUs preserved (47 unmatched zero-stock bases deleted per reconcile-live-bases-v6)
    expect(readymadeProducts.length).toBe(17);
    let topNotesMetaCount = 0;

    for (const p of readymadeProducts) {
      const meta = generateProductMetadata(p);
      const desc = String(meta.description || '');
      expect(desc).toContain('House of Ekora');
      expect(meta.keywords).toContain('House of Ekora');
      expect(String(p.description || '')).not.toMatch(/yk naturals/i);
      if (desc.includes('Top:')) {
        topNotesMetaCount++;
      }

      const schema = generateProductSchema(p);
      expect(schema.brand?.name).toBe('House of Ekora');
      const propNames = (schema.additionalProperty || []).map((x: any) => x.name);
      if (desc.includes('Top:')) {
        expect(propNames).toContain('Top Notes');
        expect(propNames).toContain('Heart Notes');
        expect(propNames).toContain('Base Notes');
      }
    }
    expect(topNotesMetaCount).toBeGreaterThanOrEqual(16);
  });

  it('ensures Cafe Noir has no "spice" copy and Organic Priority 1-5 collections have dedicated SEO overrides', () => {
    const cafeNoir = (productsData as Array<Record<string, any>>).find(
      (p) => String(p.id) === '8099'
    );
    expect(cafeNoir).toBeDefined();
    expect(String(cafeNoir?.name || '')).toContain('Café Noir');
    expect(`${cafeNoir?.name} ${cafeNoir?.description}`).not.toMatch(/\bspic(ed|e)\b/i);

    const defs = getAllWholesaleDefinitions();
    const bySlug = new Map(defs.map((d) => [d.slug, d]));
    const titles = new Set<string>();
    const descs = new Set<string>();

    for (const slug of PRIORITY_SLUGS) {
      const def = bySlug.get(slug);
      expect(def, `Missing Priority SEO definition for ${slug}`).toBeDefined();
      expect(def?.seoTitle).toBeTruthy();
      expect(def?.seoDescription).toBeTruthy();
      titles.add(String(def!.seoTitle));
      descs.add(String(def!.seoDescription));
    }

    expect(titles.size).toBe(PRIORITY_SLUGS.length);
    expect(descs.size).toBe(PRIORITY_SLUGS.length);
  });
});
