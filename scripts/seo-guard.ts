import fs from "fs";
import path from "path";
import { getAllWholesaleDefinitions } from "../src/lib/fragrance-collections";
import { getAllGuideDefinitions, getGuideContentBySlug } from "../src/lib/guides";
import {
  ALL_DUPLICATE_MAPPINGS,
  DEPRECATED_TO_CANONICAL_ID_MAP,
  isDeprecatedProductId,
} from "../src/lib/product-redirects";
import { DISCOVERY_CUES } from "../src/lib/catalogue-taxonomy-config";
import { isHeldOrRestrictedAuditItem, getAuditMetaForProduct } from "../src/lib/catalogue-audit";
import { generateProductMetadata, generateProductSchema, generateProductGroupSchema } from "../src/lib/seo";
import { isCulinaryProduct } from "../src/lib/product-description";

const ROOT = process.cwd();
const PRODUCTS_PATH = path.join(ROOT, "src/lib/data/products.json");
const BASELINE_PATH = path.join(ROOT, "src/lib/data/seo-url-baseline.json");
const AUDIT_MAP_PATH = path.join(ROOT, "src/lib/data/catalogue-audit-map.json");
const REDIRECTS_JSON_PATH = path.join(ROOT, "src/lib/data/duplicate-product-redirects.json");

interface GuardResult {
  check: string;
  status: "PASS" | "FAIL" | "WARN";
  detail: string;
}

const results: GuardResult[] = [];
const record = (check: string, status: GuardResult["status"], detail: string) => {
  results.push({ check, status, detail });
  console.log(`[${status}] ${check}: ${detail}`);
};

function main() {
  const writeBaseline = process.argv.includes("--write-baseline");
  const products: any[] = JSON.parse(fs.readFileSync(PRODUCTS_PATH, "utf8"));
  const auditMap = JSON.parse(fs.readFileSync(AUDIT_MAP_PATH, "utf8"));
  const redirectsJson: Record<string, string> = JSON.parse(fs.readFileSync(REDIRECTS_JSON_PATH, "utf8"));

  const productIds = new Set<string>();
  const duplicateJsonIds: string[] = [];
  const deprecatedInJson: string[] = [];
  const invertedPackIssues: string[] = [];

  for (const p of products) {
    const id = String(p.id);
    if (productIds.has(id)) duplicateJsonIds.push(id);
    productIds.add(id);
    if (isDeprecatedProductId(id)) deprecatedInJson.push(id);

    // Check commercial drum / pure pack count inversion
    if (Array.isArray(p.variants) && p.variants.length > 1) {
      const pureNumeric = p.variants.filter(
        (v: any) => /^\d+$/.test(String(v?.size || "").trim()) && Number(v?.price) > 0 && v?.inStock !== false
      );
      if (pureNumeric.length >= 2) {
        const sorted = [...pureNumeric].sort((a, b) => Number(a.size) - Number(b.size));
        for (let i = 1; i < sorted.length; i++) {
          if (Number(sorted[i].price) < Number(sorted[i - 1].price) * 0.9) {
            invertedPackIssues.push(`${id} (${sorted[i - 1].size}=₹${sorted[i - 1].price} vs ${sorted[i].size}=₹${sorted[i].price})`);
          }
        }
      }
      const drumLow = p.variants.find((v: any) => /drum/i.test(String(v?.size || "")) && Number(v?.price) > 0 && Number(v?.price) < 1000 && v?.inStock !== false);
      if (drumLow) invertedPackIssues.push(`${id} (drum ${drumLow.size}=₹${drumLow.price})`);
    }
  }

  // 1. Catalogue JSON integrity
  record(
    "catalogue_json_integrity",
    products.length > 5000 && duplicateJsonIds.length === 0 && deprecatedInJson.length === 0 ? "PASS" : "FAIL",
    `count=${products.length}, duplicateIds=${duplicateJsonIds.length}, deprecatedInJson=${deprecatedInJson.length}`
  );

  // 2. Inverted bulk pack / drum pricing alerts (WARN for DB-linked multi-packs, FAIL for drum under ₹1,000)
  const hardDrumFail = invertedPackIssues.some((x) => x.includes("drum"));
  record(
    "variant_pricing_sanity",
    hardDrumFail ? "FAIL" : invertedPackIssues.length > 0 ? "WARN" : "PASS",
    invertedPackIssues.length === 0 ? "0 inverted packs/drums" : invertedPackIssues.join("; ")
  );

  // 3. Redirect integrity (zero self-loops, zero chains, zero broken targets!)
  const redirectIssues: string[] = [];
  for (const [src, tgt] of Object.entries(redirectsJson)) {
    if (src === tgt) redirectIssues.push(`self-loop:${src}`);
    if (redirectsJson[tgt]) redirectIssues.push(`chain:${src}->${tgt}->${redirectsJson[tgt]}`);
    if (!productIds.has(tgt) && !isHeldOrRestrictedAuditItem(tgt)) {
      redirectIssues.push(`dead-target:${src}->${tgt}`);
    }
  }
  for (const m of ALL_DUPLICATE_MAPPINGS) {
    const resolved = DEPRECATED_TO_CANONICAL_ID_MAP[m.deprecatedId];
    if (!resolved || resolved === m.deprecatedId || (!productIds.has(resolved) && !isHeldOrRestrictedAuditItem(resolved))) {
      redirectIssues.push(`dead-ts:${m.deprecatedId}->${m.canonicalId}`);
    }
  }
  record(
    "redirect_integrity",
    redirectIssues.length === 0 ? "PASS" : "FAIL",
    `json=${Object.keys(redirectsJson).length}, ts=${ALL_DUPLICATE_MAPPINGS.length}, issues=${redirectIssues.length}` +
      (redirectIssues.length ? ` [${redirectIssues.slice(0, 5).join(", ")}]` : "")
  );

  // 4. Baseline URL regression check
  const wholesaleDefs = getAllWholesaleDefinitions();
  const eligibleIds = Array.from(productIds).filter(
    (id) => !isDeprecatedProductId(id) && !isHeldOrRestrictedAuditItem(id)
  );
  if (writeBaseline) {
    const baseline = {
      generatedAt: new Date().toISOString(),
      productCount: eligibleIds.length,
      productIds: eligibleIds.sort(),
      wholesaleSlugs: wholesaleDefs.map((d) => d.slug).sort(),
    };
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(baseline), "utf8");
    record("url_baseline_written", "PASS", `Saved ${eligibleIds.length} products + ${wholesaleDefs.length} wholesale slugs`);
  } else if (fs.existsSync(BASELINE_PATH)) {
    const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8"));
    const lostWithoutRedirect = (baseline.productIds as string[]).filter(
      (id) => !productIds.has(id) && !DEPRECATED_TO_CANONICAL_ID_MAP[id]
    );
    const lostWholesale = (baseline.wholesaleSlugs as string[]).filter(
      (slug) => !wholesaleDefs.some((d) => d.slug === slug)
    );
    record(
      "baseline_url_regression",
      lostWithoutRedirect.length === 0 && lostWholesale.length === 0 ? "PASS" : "FAIL",
      `lostProducts=${lostWithoutRedirect.length}, lostWholesale=${lostWholesale.length}` +
        (lostWithoutRedirect.length ? ` [${lostWithoutRedirect.slice(0, 5).join(",")}]` : "")
    );
  } else {
    record("baseline_url_regression", "WARN", "No baseline file found; run with --write-baseline");
  }

  // 5. Wholesale taxonomy uniqueness & zero empty growth pages
  const slugSet = new Set<string>();
  const dupSlugs: string[] = [];
  const emptyGrowth: string[] = [];
  for (const def of wholesaleDefs) {
    if (slugSet.has(def.slug)) dupSlugs.push(def.slug);
    slugSet.add(def.slug);
    if (def.auditDomain || def.auditSubdomain) {
      let count = 0;
      for (const id of eligibleIds) {
        const meta = getAuditMetaForProduct(id);
        if (
          meta &&
          (!def.auditDomain || meta.domain.toLowerCase() === def.auditDomain.toLowerCase()) &&
          (!def.auditSubdomain || meta.subdomain.toLowerCase() === def.auditSubdomain.toLowerCase())
        ) {
          count++;
        }
      }
      if (count < 10) emptyGrowth.push(`${def.slug}(${count})`);
    }
  }
  record(
    "wholesale_taxonomy_integrity",
    dupSlugs.length === 0 && emptyGrowth.length === 0 ? "PASS" : "FAIL",
    `totalSlugs=${wholesaleDefs.length}, dupSlugs=${dupSlugs.length}, thinGrowth=${emptyGrowth.length}`
  );

  // 6. Discovery cue consistency against catalogue-audit-map.json
  const mapCues = new Set<string>(Object.keys(auditMap.cueCounts || {}));
  const brokenCues = DISCOVERY_CUES.filter((c) => !mapCues.has(c));
  record(
    "discovery_cues_sync",
    brokenCues.length === 0 ? "PASS" : "FAIL",
    brokenCues.length === 0 ? `${DISCOVERY_CUES.length}/${DISCOVERY_CUES.length} cues matched` : `missing: ${brokenCues.join(", ")}`
  );

  // 7. Internal links across CategoryIntro.tsx, BuyerFooter.tsx, nav-categories.ts, llms.txt, content/blog/*.md
  const validWholesale = new Set(wholesaleDefs.map((d) => d.slug));
  const validGuides = new Set(getAllGuideDefinitions().map((d) => d.slug));
  const blogDir = path.join(ROOT, "content/blog");
  const validBlogs = new Set(
    fs.existsSync(blogDir) ? fs.readdirSync(blogDir).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, "")) : []
  );
  const brokenLinks: string[] = [];
  const checkLinks = (label: string, text: string) => {
    for (const m of text.matchAll(/(?:href=["']|\]\()(\/(?:wholesale|guides|blog)\/[^"'#?\s)]+)/g)) {
      const url = m[1];
      if (url.startsWith("/wholesale/")) {
        const s = url.slice("/wholesale/".length);
        if (!validWholesale.has(s)) brokenLinks.push(`${label}:${url}`);
      } else if (url.startsWith("/guides/")) {
        const s = url.slice("/guides/".length);
        if (!validGuides.has(s) || !getGuideContentBySlug(s)) brokenLinks.push(`${label}:${url}`);
      } else if (url.startsWith("/blog/")) {
        const s = url.slice("/blog/".length);
        if (!validBlogs.has(s)) brokenLinks.push(`${label}:${url}`);
      }
    }
  };
  for (const rel of ["src/components/CategoryIntro.tsx", "src/components/BuyerFooter.tsx", "src/lib/nav-categories.ts", "public/llms.txt"]) {
    checkLinks(rel, fs.readFileSync(path.join(ROOT, rel), "utf8"));
  }
  for (const f of validBlogs) {
    checkLinks(`blog/${f}`, fs.readFileSync(path.join(blogDir, `${f}.md`), "utf8"));
  }
  record(
    "internal_links_valid",
    brokenLinks.length === 0 ? "PASS" : "FAIL",
    brokenLinks.length === 0 ? "0 broken internal links" : `${brokenLinks.length} broken [${brokenLinks.slice(0, 6).join(", ")}]`
  );

  // 8. Metadata uniqueness, noindex protection, unsafe food-grade claims & structured data validation
  const seenTitles = new Set<string>();
  const seenDescs = new Set<string>();
  let dupTitles = 0;
  let dupDescs = 0;
  let accidentalNoindex = 0;
  let unsafeFoodGrade = 0;
  let schemaErrors = 0;
  let heldStillIndexable = 0;

  for (const p of products) {
    const id = String(p.id);
    const meta = generateProductMetadata(p);
    const title = String(meta.title || "");
    const desc = String(meta.description || "");
    if (!title || seenTitles.has(title)) dupTitles++;
    seenTitles.add(title);
    if (!desc || seenDescs.has(desc)) dupDescs++;
    seenDescs.add(desc);

    const held = isHeldOrRestrictedAuditItem(id);
    const robots = meta.robots as { index?: boolean } | undefined;
    if (held && robots?.index !== false) heldStillIndexable++;
    if (!held && Number(p.price || 0) > 0 && robots?.index === false) accidentalNoindex++;

    if (!isCulinaryProduct(p.name, p.category) && /\bfood[- ]?grade\b/i.test(desc)) unsafeFoodGrade++;

    const schema = generateProductSchema(p);
    if (!schema.name || !schema.sku || schema.offers?.priceCurrency !== "INR" || !schema.offers?.availability) {
      schemaErrors++;
    }
    if (Array.isArray(p.variants) && p.variants.length > 1) {
      const grp = generateProductGroupSchema(p, p.variants);
      if (grp && grp.hasVariant.some((v: any) => v.offers?.priceCurrency !== "INR" || Number(v.offers?.price) <= 0)) {
        schemaErrors++;
      }
    }
  }
  record(
    "metadata_and_schema_guard",
    dupTitles === 0 && dupDescs === 0 && accidentalNoindex === 0 && unsafeFoodGrade === 0 && schemaErrors === 0 && heldStillIndexable === 0
      ? "PASS"
      : "FAIL",
    `dupTitles=${dupTitles}, dupDescs=${dupDescs}, accidentalNoindex=${accidentalNoindex}, heldStillIndexable=${heldStillIndexable}, unsafeFoodGrade=${unsafeFoodGrade}, schemaErrors=${schemaErrors}`
  );

  // 9. robots.txt public crawlability
  const robots = fs.readFileSync(path.join(ROOT, "public/robots.txt"), "utf8");
  const robotsOk =
    robots.includes("Allow: /") &&
    robots.includes("Sitemap: https://ekorabazaar.in/sitemap_index.xml") &&
    !robots.includes("Disallow: /products") &&
    !robots.includes("Disallow: /wholesale") &&
    !robots.includes("Disallow: /sitemap");
  record("robots_txt_policy", robotsOk ? "PASS" : "FAIL", robotsOk ? "public crawlable & sitemap declared" : "robots.txt conflict detected");

  const failed = results.filter((r) => r.status === "FAIL");
  console.log(`\nSEO GUARD SUMMARY: ${results.length - failed.length}/${results.length} passed (${failed.length} failed).`);
  if (failed.length > 0) process.exit(1);
}

main();
