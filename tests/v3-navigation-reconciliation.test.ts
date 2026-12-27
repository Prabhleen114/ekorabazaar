import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  V3_ACADEMY_SECTIONS,
  V3_NAV_DEPARTMENTS,
  V3_UTILITY_LINKS,
  getAllV3LeafLinks,
  getPublicSubmenuGroups,
} from "@/lib/v3-navigation";
import {
  extractFragranceFamilies,
  extractReferenceHouse,
  matchesCompatibilityFilter,
  normalizeReferenceHouseAlias,
} from "@/lib/fine-fragrances";
import { filterAndSortCatalogProducts } from "@/lib/product-filters";
import { expandQueryTokens } from "@/lib/search";
import { getCatalogJsonProducts } from "@/lib/catalog-json";
import { resolveWholesaleCategoryBySlug } from "@/lib/fragrance-collections";
import { getAuditMetaForProduct } from "@/lib/catalogue-audit";
import { normalizeWholesaleCategoryKey } from "@/lib/wholesale-catalog";

describe("Ekorabazaar V3 Navigation & Catalogue Reconciliation", () => {
  it("enforces the exact 8 primary departments in exact order and 45 submenus (6+4+7+8+7+4+4+5)", () => {
    expect(V3_NAV_DEPARTMENTS.map((d) => d.label)).toEqual([
      "Candle Making",
      "Soap Making",
      "Personal Care",
      "Ingredients",
      "Fragrance & Perfumery",
      "Moulds & Casting",
      "Packaging",
      "Tools & Machinery",
    ]);

    expect(V3_NAV_DEPARTMENTS.map((d) => d.submenus.length)).toEqual([6, 4, 7, 8, 7, 4, 4, 5]);
    const totalSubmenus = V3_NAV_DEPARTMENTS.reduce((sum, d) => sum + d.submenus.length, 0);
    expect(totalSubmenus).toBe(45);
  });

  it("preserves required structural separations without merging categories", () => {
    const soap = V3_NAV_DEPARTMENTS.find((d) => d.id === "soap-making")!;
    expect(soap.submenus.map((s) => s.label)).toEqual([
      "Melt & Pour",
      "Cold Process",
      "Hot Process",
      "Bath & Cleansing",
    ]);
    // Melt & Pour, Cold Process and Hot Process must have distinct right-panel product groups
    expect(soap.submenus[0].groups[0].links[0].label).not.toBe(soap.submenus[1].groups[0].links[0].label);
    expect(soap.submenus[1].groups[0].links[0].label).not.toBe(soap.submenus[2].groups[0].links[0].label);

    const pc = V3_NAV_DEPARTMENTS.find((d) => d.id === "personal-care")!;
    expect(pc.submenus.map((s) => s.label)).toContain("Body Butter");
    expect(pc.submenus.map((s) => s.label)).toContain("Lip Care");
    expect(pc.submenus.map((s) => s.label)).toContain("Sun Care");

    const ing = V3_NAV_DEPARTMENTS.find((d) => d.id === "ingredients")!;
    expect(ing.submenus.map((s) => s.label)).toContain("Preservatives");

    const fp = V3_NAV_DEPARTMENTS.find((d) => d.id === "fragrance-perfumery")!;
    expect(fp.submenus.map((s) => s.label)).toEqual([
      "Fine Fragrances",
      "Functional Fragrance Oils",
      "Perfume & Attar Bases",
      "Reed Diffusers",
      "Car Fragrance",
      "Perfume Bottles",
      "Fragrance Resources",
    ]);
  });

  it("keeps V3 labels free of currency symbols and decorative numbering", () => {
    for (const u of V3_UTILITY_LINKS) {
      expect(u.label).not.toMatch(/₹|\bRs\.?\b|^\d+\./);
    }
    for (const dept of V3_NAV_DEPARTMENTS) {
      expect(dept.label).not.toMatch(/₹|\bRs\.?\b|^\d+\./);
      for (const sub of dept.submenus) {
        expect(sub.label).not.toMatch(/₹|\bRs\.?\b|^\d+\./);
        for (const grp of sub.groups) {
          expect(grp.heading).not.toMatch(/₹|\bRs\.?\b|^\d+\./);
          for (const leaf of grp.links) {
            expect(leaf.label).not.toMatch(/₹|\bRs\.?\b|^\d+\./);
          }
        }
      }
    }
  });

  it("normalizes reference-house aliases and resolves combined Fine Fragrance filters", () => {
    expect(normalizeReferenceHouseAlias("CK")).toBe("Calvin Klein");
    expect(normalizeReferenceHouseAlias("bulgari")).toBe("Bvlgari");
    expect(normalizeReferenceHouseAlias("YSL")).toBe("Yves Saint Laurent");

    const catalog = getCatalogJsonProducts() as any[];
    const res = filterAndSortCatalogProducts(catalog, {
      category: "Fine Fragrances",
      house: "Bulgari",
      audience: "Masculine",
      scentFamily: "Aquatic",
      limit: 50,
    });

    expect(res.total).toBeGreaterThanOrEqual(2);
    expect(res.items.every((p: any) => extractReferenceHouse(p) === "Bvlgari")).toBe(true);
    expect(res.items.every((p: any) => extractFragranceFamilies(p).includes("Aquatic"))).toBe(true);
    // Dedup check: all returned product IDs are unique
    const ids = new Set(res.items.map((p: any) => p.id));
    expect(ids.size).toBe(res.items.length);
  });

  it("separates perfume bottles from car hanging diffusers and guards verified food-contact claims", () => {
    const carHangingSample = {
      name: "Car Hanging Perfume Bottle Glass Empty Square Diffuser 8ml",
      category: "Car Hanging Diffusers",
      description: "Car hanging diffuser vessel",
    };
    expect(matchesCompatibilityFilter(carHangingSample, "mini-bottle")).toBe(false);
    expect(matchesCompatibilityFilter(carHangingSample, "full-bottle")).toBe(false);

    const miniSpraySample = {
      name: "10ml Glass Perfume Spray Atomiser Bottle Pocket Mist",
      category: "Attar & Perfume Bottles",
      description: "Compact perfume atomizer spray bottle",
    };
    expect(matchesCompatibilityFilter(miniSpraySample, "mini-bottle")).toBe(true);
    expect(matchesCompatibilityFilter(miniSpraySample, "full-bottle")).toBe(false);

    const nonFoodChocolateShapedResinMould = {
      name: "Chocolate Slab Geometric Resin Silicone Mould",
      category: "Resin Art & Casting Moulds",
      description: "Silicone casting mould for resin crafts",
    };
    expect(matchesCompatibilityFilter(nonFoodChocolateShapedResinMould, "food-contact")).toBe(false);
  });

  it("expands B2B synonyms for CK, Bulgari, soap cutters, and bubble removers", () => {
    expect(expandQueryTokens("ck")).toContain("calvin");
    expect(expandQueryTokens("bulgari")).toContain("bvlgari");
    expect(expandQueryTokens("soap cutter")).toContain("wire");
    expect(expandQueryTokens("bubble remover")).toContain("vibrator");
  });

  it("ensures every visible V3 nav link resolves to >= 1 product or valid resource, keeping awaiting_stock hidden", () => {
    const catalog = getCatalogJsonProducts() as any[];
    const staticRoutes = new Set([
      "/shop",
      "/samples",
      "/guides",
      "/formulations",
      "/blog",
      "/faq",
      "/classes",
      "/private-label",
      "/contact",
      "/creator-guidelines",
      "/tools/fragrance-load-calculator",
      "/tools/soap-lye-calculator",
      "/tools/batch-cost-and-test-log",
    ]);

    const checkUrlCount = (href: string): number => {
      const [pathname, qs] = href.split("?");
      if (staticRoutes.has(pathname) && !qs) return 1;
      if (pathname.startsWith("/guides/")) {
        const slug = pathname.replace("/guides/", "");
        const mdPath = path.join(process.cwd(), "content", "guides", `${slug}.md`);
        return fs.existsSync(mdPath) || resolveWholesaleCategoryBySlug(slug) ? 1 : 0;
      }
      if (pathname.startsWith("/wholesale/")) {
        const slug = pathname.replace("/wholesale/", "");
        const def = resolveWholesaleCategoryBySlug(slug);
        if (!def) return 0;
        const isAuditScoped = Boolean(def.auditDomain || def.auditSubdomain);
        const categoryList = def.includeCategories && def.includeCategories.length > 0 ? def.includeCategories : [def.id];
        const categorySetLower = new Set(categoryList.map((c) => normalizeWholesaleCategoryKey(c)));
        const canonicalCategory = normalizeWholesaleCategoryKey(def.id);
        let count = 0;
        for (const p of catalog) {
          const pid = String(p?.id ?? "");
          if (isAuditScoped) {
            const meta = getAuditMetaForProduct(pid);
            if (
              meta &&
              (!def.auditDomain || meta.domain.toLowerCase() === def.auditDomain.toLowerCase()) &&
              (!def.auditSubdomain || meta.subdomain.toLowerCase() === def.auditSubdomain.toLowerCase())
            ) {
              count++;
            }
          } else {
            const pCat = normalizeWholesaleCategoryKey(p.category);
            if (categorySetLower.has(pCat) || pCat === canonicalCategory || p.category === def.label) {
              count++;
            }
          }
        }
        return count;
      }
      if (pathname === "/shop") {
        const sp = new URLSearchParams(qs || "");
        const params: Record<string, string> = {};
        for (const [k, v] of sp.entries()) params[k] = v;
        return filterAndSortCatalogProducts(catalog, { ...params, limit: 10000 }).total;
      }
      return 0;
    };

    for (const u of V3_UTILITY_LINKS) {
      expect(checkUrlCount(u.href), `Utility link ${u.label} (${u.href})`).toBeGreaterThan(0);
    }
    for (const sec of V3_ACADEMY_SECTIONS) {
      for (const l of sec.links) {
        expect(checkUrlCount(l.href), `Academy link ${l.label} (${l.href})`).toBeGreaterThan(0);
      }
    }
    for (const dept of V3_NAV_DEPARTMENTS) {
      expect(checkUrlCount(dept.href), `Department ${dept.label}`).toBeGreaterThan(0);
      for (const sub of dept.submenus) {
        expect(checkUrlCount(sub.href), `Submenu ${dept.label} -> ${sub.label}`).toBeGreaterThan(0);
        const visibleGroups = getPublicSubmenuGroups(sub);
        expect(visibleGroups.length).toBeGreaterThan(0);
        for (const grp of visibleGroups) {
          for (const leaf of grp.links) {
            expect(leaf.status).not.toBe("awaiting_stock");
            expect(checkUrlCount(leaf.href), `Leaf ${dept.label} > ${sub.label} > ${leaf.label}`).toBeGreaterThan(0);
          }
        }
      }
    }

    const awaitingLeaves = getAllV3LeafLinks().filter((e) => e.link.status === "awaiting_stock");
    expect(awaitingLeaves.length).toBeGreaterThan(0);
  });
});
