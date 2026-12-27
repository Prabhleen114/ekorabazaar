import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import productsData from "@/lib/data/products.json";
import redirectsJson from "@/lib/data/duplicate-product-redirects.json";
import auditMapData from "@/lib/data/catalogue-audit-map.json";
import {
  ALL_DUPLICATE_MAPPINGS,
  DEPRECATED_TO_CANONICAL_ID_MAP,
  isDeprecatedProductId,
} from "@/lib/product-redirects";
import { DISCOVERY_CUES } from "@/lib/catalogue-taxonomy-config";
import {
  getAllWholesaleDefinitions,
  TAXONOMY_GROWTH_COLLECTIONS,
} from "@/lib/fragrance-collections";
import { getAuditMetaForProduct, isHeldOrRestrictedAuditItem } from "@/lib/catalogue-audit";
import {
  generateProductMetadata,
  generateProductGroupSchema,
  generateItemListSchema,
} from "@/lib/seo";
import {
  isCulinaryProduct,
  resolveCleanProductDescription,
} from "@/lib/product-description";
import { resolveProductVariantsAndUnit } from "@/lib/variants";

const RESTRICTED_HOLD_IDS = [
  "215",
  "218",
  "2734",
  "2735",
  "2838",
  "2839",
  "3027",
  "3040",
  "3814",
] as const;

describe("Phase 1–5 Continuous SEO Protection", () => {
  const products = productsData as Array<Record<string, any>>;
  const productIds = new Set(products.map((p) => String(p.id)));
  const redirects = redirectsJson as Record<string, string>;

  it("keeps duplicate-product-redirects.json and TS mappings 100% single-hop with zero dead targets or loops", () => {
    expect(Object.keys(redirects).length).toBeGreaterThan(3500);
    for (const [src, tgt] of Object.entries(redirects)) {
      expect(src, `self-loop on ${src}`).not.toBe(tgt);
      expect(redirects[tgt], `redirect chain ${src} -> ${tgt} -> ${redirects[tgt]}`).toBeUndefined();
      expect(
        productIds.has(tgt) || isHeldOrRestrictedAuditItem(tgt),
        `dead redirect target ${src} -> ${tgt}`
      ).toBe(true);
    }

    for (const m of ALL_DUPLICATE_MAPPINGS) {
      const resolved = DEPRECATED_TO_CANONICAL_ID_MAP[m.deprecatedId];
      expect(resolved, `missing resolved target for ${m.deprecatedId}`).toBeTruthy();
      expect(resolved).not.toBe(m.deprecatedId);
      expect(
        productIds.has(resolved) || isHeldOrRestrictedAuditItem(resolved),
        `dead TS redirect target ${m.deprecatedId} -> ${resolved}`
      ).toBe(true);
    }
  });

  it("keeps all DISCOVERY_CUES aligned with catalogue-audit-map.json cueCounts", () => {
    const mapCues = new Set(Object.keys((auditMapData as any).cueCounts || {}));
    for (const cue of DISCOVERY_CUES) {
      expect(mapCues.has(cue), `missing cue in audit map: ${cue}`).toBe(true);
    }
  });

  it("ensures all taxonomy growth collections are non-thin, unique, and backed by CategoryIntro copy", () => {
    expect(TAXONOMY_GROWTH_COLLECTIONS.length).toBe(16);
    const defs = getAllWholesaleDefinitions();
    const slugs = defs.map((d) => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);

    const eligibleIds = Array.from(productIds).filter(
      (id) => !isDeprecatedProductId(id) && !isHeldOrRestrictedAuditItem(id)
    );
    const productById = new Map((productsData as Array<Record<string, any>>).map((p) => [String(p.id), p]));
    const categoryIntroSource = fs.readFileSync(
      path.join(process.cwd(), "src/components/CategoryIntro.tsx"),
      "utf8"
    );
    const seenTitles = new Set<string>();
    const seenDescs = new Set<string>();

    for (const col of TAXONOMY_GROWTH_COLLECTIONS) {
      expect(defs.some((d) => d.slug === col.slug)).toBe(true);
      expect(col.seoTitle).toBeTruthy();
      expect(col.seoDescription).toBeTruthy();
      expect(seenTitles.has(String(col.seoTitle))).toBe(false);
      expect(seenDescs.has(String(col.seoDescription))).toBe(false);
      seenTitles.add(String(col.seoTitle));
      seenDescs.add(String(col.seoDescription));

      let count = 0;
      const includeSet = col.includeCategories ? new Set(col.includeCategories.map((c) => c.toLowerCase())) : null;
      for (const id of eligibleIds) {
        if (includeSet) {
          const pCat = String(productById.get(id)?.category || "").toLowerCase();
          if (includeSet.has(pCat)) count++;
          continue;
        }
        const meta = getAuditMetaForProduct(id);
        if (
          meta &&
          (!col.auditDomain || meta.domain.toLowerCase() === col.auditDomain.toLowerCase()) &&
          (!col.auditSubdomain || meta.subdomain.toLowerCase() === col.auditSubdomain.toLowerCase())
        ) {
          count++;
        }
      }
      expect(count, `thin growth landing page ${col.slug}: ${count} SKUs`).toBeGreaterThanOrEqual(25);
      expect(categoryIntroSource, `missing CategoryIntro copy for ${col.label}`).toContain(col.label);
    }
  });

  it("enforces noindex on restricted/HOLD SKUs, indexable metadata on priced SKUs, and zero non-culinary food-grade claims", () => {
    for (const heldId of RESTRICTED_HOLD_IDS) {
      const p = products.find((x) => String(x.id) === heldId) || {
        id: heldId,
        name: `Held Item ${heldId}`,
        category: "Industrial Chemicals",
        price: 500,
      };
      const meta = generateProductMetadata(p);
      expect((meta.robots as any)?.index, `held SKU ${heldId} must be noindex`).toBe(false);
    }

    let checkedNormal = 0;
    for (const p of products) {
      const id = String(p.id);
      const meta = generateProductMetadata(p);
      const desc = String(meta.description || "");
      if (!isCulinaryProduct(p.name, p.category)) {
        expect(desc, `unsupported food-grade claim on ${id}`).not.toMatch(/\bfood[- ]?grade\b/i);
      }
      if (!isHeldOrRestrictedAuditItem(id) && Number(p.price || 0) > 0) {
        expect((meta.robots as any)?.index, `priced SKU ${id} accidentally noindex`).not.toBe(false);
        checkedNormal++;
      }
    }
    expect(checkedNormal).toBeGreaterThan(6000);
  });

  it("uses House of Ekora branding and normalized image URLs in ProductGroup schema and canonical IDs in ItemList", () => {
    const baseProduct = products.find((p) => String(p.id) === "8099") as
      | (Record<string, any> & { id: string | number })
      | undefined;
    expect(baseProduct).toBeDefined();
    const grp = generateProductGroupSchema(baseProduct!, [
      { size: "10 ml", price: 150, inStock: false },
      { size: "30 ml", price: 240, inStock: false, image: "/images/products/readymade-bases/attar/test image.webp" },
    ]);
    expect(grp).not.toBeNull();
    expect(grp!.brand.name).toBe("House of Ekora");
    expect(grp!.hasVariant[1]?.image).toContain("test%20image.webp");

    const sampleRedirectEntry = Object.entries(redirects)[0];
    const list = generateItemListSchema(
      [{ id: sampleRedirectEntry[0] }],
      "Sample List",
      "https://ekorabazaar.in/shop"
    );
    expect(list.itemListElement[0].url).toBe(`https://ekorabazaar.in/products/${sampleRedirectEntry[1]}`);
  });

  it("guards against inverted bulk drum pricing and strips boilerplate/non-culinary food-grade claims", () => {
    const resolved = resolveProductVariantsAndUnit({
      product: null,
      catalogItem: {
        id: "617-test",
        name: "Dipropylene Glycol",
        price: 552,
        inStock: true,
        variants: [
          { size: "5 Kg", price: 2640, inStock: true, stock: 10 },
          { size: "20 Kg", price: 10080, inStock: true, stock: 5 },
          { size: "215 Kg (Commercial Drum)", price: 109, inStock: true, stock: 5 },
        ],
      },
    });
    const drum = resolved.variants.find((v) => /drum/i.test(v.size));
    expect(drum).toBeDefined();
    expect(drum!.inStock).toBe(false);
    expect(drum!.stock).toBe(0);

    const dpg617 = products.find((p) => String(p.id) === "617");
    expect(dpg617).toBeDefined();
    expect((dpg617!.variants || []).some((v: any) => /drum/i.test(String(v.size || "")) && Number(v.price) < 1000)).toBe(false);

    const cleanedBoilerplate = resolveCleanProductDescription({
      title: "Brass Lotus Urli",
      category: "Candle Holders",
      description: "Brass Lotus Urli sourced directly for creators and perfect for your next creative project.",
    });
    expect(cleanedBoilerplate.toLowerCase()).not.toContain("sourced directly for creators");

    const cleanedClaim = resolveCleanProductDescription({
      title: "Peony Pillar Candle Silicone Mould",
      category: "Silicone Moulds",
      description: "Flexible food-grade silicone mould designed for pillar candles and wax casting.",
    });
    expect(cleanedClaim.toLowerCase()).not.toMatch(/\bfood[- ]?grade\b/);

    const culinaryKept = resolveCleanProductDescription({
      title: "Belgian Chocolate Bar Silicone Mould",
      category: "Chocolate & Candy Moulds",
      description: "Flexible food-grade silicone mould designed for tempering chocolate bars.",
    });
    expect(culinaryKept.toLowerCase()).toMatch(/\bfood[- ]?grade\b/);
  });
});
