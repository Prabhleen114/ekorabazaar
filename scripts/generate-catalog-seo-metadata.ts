import fs from "fs";
import path from "path";
import { normalizeProductTitle } from "../src/lib/product-title";
import {
  isCulinaryProduct,
  isGenericBoilerplateDescription,
  sanitizeUnsupportedClaims,
} from "../src/lib/product-description";
import { extractPackagingUnitFromProduct } from "../src/lib/variants";

const ROOT = process.cwd();
const PRODUCTS_PATH = path.join(ROOT, "src/lib/data/products.json");
const AUDIT_MAP_PATH = path.join(ROOT, "src/lib/data/catalogue-audit-map.json");
const OUT_META_PATH = path.join(ROOT, "src/lib/data/product-seo-metadata.json");
const OUT_REPORT_PATH = path.join(ROOT, "docs/seo/metadata-audit-report.json");

const BATCH_SIZE = 500;

function extractVerifiedAttributes(product: any, cleanTitle: string): {
  cavity?: string;
  dimensions?: string;
  pack?: string;
  materialHint?: string;
} {
  const cavityMatch = cleanTitle.match(/\b(\d{1,3})\s*[- ]?(?:cavities|cavity|cav)\b/i);
  const dimMatch = cleanTitle.match(/\b(\d+(?:\.\d+)?\s*[x×*]\s*\d+(?:\.\d+)?(?:\s*[x×*]\s*\d+(?:\.\d+)?)?\s*(?:cm|mm|inch|in)?)\b/i);
  const pack = extractPackagingUnitFromProduct(null, product, Array.isArray(product.variants) ? product.variants : undefined) || undefined;

  let materialHint: string | undefined;
  const hay = `${cleanTitle} ${product.category || ""}`.toLowerCase();
  if (/\bpolycarbonate\b/.test(hay)) materialHint = "Polycarbonate";
  else if (/\bsilicone\b|\bsilicon\b/.test(hay) && /\bmould|\bmold/.test(hay)) materialHint = "Silicone";
  else if (/\bbrass\b/.test(hay)) materialHint = "Brass";
  else if (/\baluminium\b|\baluminum\b/.test(hay)) materialHint = "Aluminium";
  else if (/\bglass\b/.test(hay)) materialHint = "Glass";
  else if (/\bsoy wax\b/.test(hay)) materialHint = "Soy Wax";
  else if (/\bparaffin\b/.test(hay)) materialHint = "Paraffin Wax";
  else if (/\bbeeswax\b/.test(hay)) materialHint = "Beeswax";
  else if (/\bgoat milk\b/.test(hay)) materialHint = "Goat Milk Base";
  else if (/\bglycerin\b/.test(hay)) materialHint = "Glycerin Base";
  else if (/\bjute\b/.test(hay)) materialHint = "Jute & Cloth";

  return {
    ...(cavityMatch ? { cavity: `${cavityMatch[1]}-Cavity` } : {}),
    ...(dimMatch ? { dimensions: dimMatch[1].replace(/\s+/g, "") } : {}),
    ...(pack ? { pack } : {}),
    ...(materialHint ? { materialHint } : {}),
  };
}

function extractOlfactoryNotes(product: any): string {
  const fn = product?.fragranceNotes && typeof product.fragranceNotes === "object" ? product.fragranceNotes : null;
  let top = fn?.top || fn?.topNote ? String(fn.top || fn.topNote).trim() : "";
  let heart = fn?.heart || fn?.middle || fn?.heartNote ? String(fn.heart || fn.middle || fn.heartNote).trim() : "";
  let base = fn?.base || fn?.baseNote ? String(fn.base || fn.baseNote).trim() : "";
  const desc = String(product?.description || "");
  if (!top) top = desc.match(/Top Notes?:\s*([^\n.;|]+)/i)?.[1]?.trim() || "";
  if (!heart) heart = desc.match(/(?:Heart|Middle) Notes?:\s*([^\n.;|]+)/i)?.[1]?.trim() || "";
  if (!base) base = desc.match(/Base Notes?:\s*([^\n.;|]+)/i)?.[1]?.trim() || "";
  const parts: string[] = [];
  if (top) parts.push(`Top: ${top}`);
  if (heart) parts.push(`Heart: ${heart}`);
  if (base) parts.push(`Base: ${base}`);
  return parts.join(" | ");
}

function isHouseOfEkora(product: any, title: string, desc: string): boolean {
  return `${title} ${desc} ${(product.tags || []).join(" ")}`.toLowerCase().includes("house of ekora");
}

function truncateClean(text: string, maxLen: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= maxLen) return t;
  const cut = t.slice(0, maxLen - 3);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > Math.floor(maxLen * 0.65) ? cut.slice(0, lastSpace) : cut).replace(/[,\-–—:|/]+$/, "").trim() + "...";
}

function buildDomainUsePhrase(domain: string, subdomain: string, category: string, isCulinary: boolean): string {
  const sub = subdomain && subdomain.toLowerCase() !== "other" ? subdomain : "";
  if (isCulinary && /mould|mold/i.test(`${sub} ${category}`)) {
    return "for chocolate, fondant & confectionery studio work";
  }
  if (domain === "Moulds") {
    if (/devotional/i.test(sub)) return "for devotional idol casting in wax, plaster & resin";
    if (/tray|coaster|dish/i.test(sub)) return "for casting trays, dishes & coasters in resin, gypsum & concrete";
    if (/vessel|holder|vase|planter/i.test(sub)) return "for casting jars, vases, planters & holders";
    if (/jewellery|charm|keychain/i.test(sub)) return "for epoxy resin jewellery, pendants & keychains";
    if (/holiday|festive/i.test(sub)) return "for festive candles, soaps, gifts & seasonal casting";
    if (/flower|foliage/i.test(sub)) return "for botanical candles, wax melts, soaps & resin embeds";
    if (/soap|bar/i.test(category)) return "for melt-and-pour and artisan bar soaps";
    if (/eco-resin|stone|concrete/i.test(category)) return "for eco-resin, Jesmonite, gypsum & concrete casting";
    if (/candle|pillar/i.test(category)) return "for pillar candles, wax melts & sculptural pours";
    return "for candle, soap & craft studio casting";
  }
  if (domain === "Fragrance oils") return "for candle, soap, diffuser & fine perfumery blending";
  if (domain === "Botanicals & natural oils") return "for cosmetic formulation, soap making & aromatherapy studios";
  if (domain === "Bottles & containers") return "for bottling perfumes, skincare, candles & home fragrance lines";
  if (domain === "Decor & accessories") return "for festive hampers, table styling & corporate gifting";
  if (domain === "Packaging & gifting") return "for small-batch retail presentation & protective dispatch";
  if (domain === "Tools & equipment") return "for studio batching, measuring & small-scale production";
  if (domain === "Soap & bath") return "for handmade soap bars, bath care & personal-care lines";
  if (domain === "Skin & lip care" || domain === "Hair & scalp care" || domain === "Formulation ingredients") {
    return "for cosmetic formulation and private-label brand development";
  }
  if (domain === "Home & car fragrance") return "for reed diffusers, car pendants & ambient scent lines";
  if (domain === "Candle making") return "for container candles, pillar pours & studio production";
  if (domain === "Colour & surface design") return "for colouring soaps, waxes, resins & mineral casts";
  if (domain === "Resin & mineral casting") return "for epoxy resin art, Jesmonite & stone-effect homeware";
  return `in ${category || "wholesale craft supplies"}`;
}

async function main() {
  const products: any[] = JSON.parse(fs.readFileSync(PRODUCTS_PATH, "utf8"));
  const auditMap = JSON.parse(fs.readFileSync(AUDIT_MAP_PATH, "utf8"));

  let beforeDupTitles = 0;
  let beforeDupDescs = 0;
  let beforeBoilerplate = 0;
  let beforeFoodGradeUnsafe = 0;

  const rawTitleSeen = new Set<string>();
  const rawDescSeen = new Set<string>();

  for (const p of products) {
    const rawT = normalizeProductTitle(String(p.name || p.title || "Wholesale Supply"), "Wholesale Supply");
    const rawTKey = rawT.length > 60 ? `${rawT.slice(0, 57).trimEnd()}...`.toLowerCase() : rawT.toLowerCase();
    if (rawTitleSeen.has(rawTKey)) beforeDupTitles++;
    rawTitleSeen.add(rawTKey);

    const rawD = String(p.description || "").trim();
    if (rawD && rawDescSeen.has(rawD.toLowerCase().slice(0, 140))) beforeDupDescs++;
    rawDescSeen.add(rawD.toLowerCase().slice(0, 140));

    if (isGenericBoilerplateDescription(rawD, rawT, p.category)) beforeBoilerplate++;
    if (!isCulinaryProduct(rawT, p.category) && /\bfood[- ]?grade\b/i.test(rawD)) beforeFoodGradeUnsafe++;
  }

  // First pass: detect duplicate base titles (<= 60 chars) so only duplicates get (#id)
  const baseTitleCounts = new Map<string, number>();
  for (const p of products) {
    const cleanTitle = normalizeProductTitle(String(p.name || p.title || "Wholesale Supply"), "Wholesale Supply");
    const t60 = truncateClean(cleanTitle, 60).toLowerCase();
    baseTitleCounts.set(t60, (baseTitleCounts.get(t60) || 0) + 1);
  }

  const output: Record<string, [string, string, string]> = {};
  const usedTitles = new Set<string>();
  const usedDescs = new Set<string>();

  let foodGradeRemoved = 0;
  let boilerplateReplaced = 0;
  let notesIncluded = 0;
  let packMentioned = 0;

  // Process in deterministic batches of 500
  for (let start = 0; start < products.length; start += BATCH_SIZE) {
    const batch = products.slice(start, start + BATCH_SIZE);
    for (const p of batch) {
      const id = String(p.id);
      const shortRef = /^[0-9]+$/.test(id) ? id : id.slice(0, 6);
      const category = String(p.category || "Wholesale Craft Supplies").trim();
      const rawTitle = normalizeProductTitle(String(p.name || p.title || "Wholesale Supply"), "Wholesale Supply");
      const auditEntry = auditMap?.byId?.[id];
      const domain = auditEntry ? String(auditMap.domains?.[auditEntry[0]] || "") : "";
      const subdomain = auditEntry ? String(auditMap.subdomains?.[auditEntry[1]] || "") : "";
      const culinary = isCulinaryProduct(rawTitle, category);
      const attrs = extractVerifiedAttributes(p, rawTitle);
      const notes = extractOlfactoryNotes(p);
      const houseBrand = isHouseOfEkora(p, rawTitle, String(p.description || ""));

      // 1. Unique, commercially relevant SEO Title (<= 60 chars)
      let seoTitle = truncateClean(rawTitle, 60);
      const isDupBase = (baseTitleCounts.get(seoTitle.toLowerCase()) || 0) > 1 || usedTitles.has(seoTitle.toLowerCase());
      if (isDupBase) {
        const refTag = `(#${shortRef})`;
        const maxBase = Math.max(20, 60 - refTag.length - 1);
        seoTitle = `${truncateClean(rawTitle, maxBase)} ${refTag}`;
      }
      // Guarantee absolute uniqueness even on edge hash collisions
      let attempt = 0;
      while (usedTitles.has(seoTitle.toLowerCase()) && attempt < 5) {
        attempt++;
        const refTag = `(#${id.slice(0, 6 + attempt)})`;
        const maxBase = Math.max(18, 60 - refTag.length - 1);
        seoTitle = `${truncateClean(rawTitle, maxBase)} ${refTag}`;
      }
      usedTitles.add(seoTitle.toLowerCase());

      // 2. Unique, truthful, non-boilerplate Meta Description (<= 165 chars)
      const priceINR = Number(p.price || 0);
      const priceStr = priceINR > 0 ? `From ₹${priceINR % 1 === 0 ? priceINR.toLocaleString("en-IN") : priceINR.toFixed(2)}. ` : "";
      const brandPrefix = houseBrand ? "House of Ekora R&D. " : "";
      const attrParts: string[] = [];
      if (attrs.cavity && !rawTitle.toLowerCase().includes(attrs.cavity.toLowerCase())) attrParts.push(attrs.cavity);
      if (attrs.dimensions && !rawTitle.toLowerCase().includes(attrs.dimensions.toLowerCase())) attrParts.push(attrs.dimensions);
      if (attrs.pack) {
        packMentioned++;
        if (!rawTitle.toLowerCase().includes(attrs.pack.toLowerCase())) {
          attrParts.push(attrs.pack);
        }
      }
      if (attrs.materialHint && !rawTitle.toLowerCase().includes(attrs.materialHint.toLowerCase())) {
        attrParts.push(attrs.materialHint);
      }
      const attrStr = attrParts.length > 0 ? `${attrParts.join(", ")}. ` : "";
      const rawDesc = String(p.description || "").replace(/\s+/g, " ").trim();
      const wasFoodGradeUnsafe = !culinary && /\bfood[- ]?grade\b/i.test(rawDesc);
      if (wasFoodGradeUnsafe) foodGradeRemoved++;
      const isBoiler = isGenericBoilerplateDescription(rawDesc, rawTitle, category);

      let seoDesc = "";
      if (notes) {
        notesIncluded++;
        const head = `${category} — ${brandPrefix}${priceStr}${rawTitle}. `;
        const left = Math.max(48, 162 - head.length);
        seoDesc = `${head}${truncateClean(`Notes: ${notes}`, left)}`.trim();
      } else if (!isBoiler && rawDesc.length >= 45) {
        const cleaned = sanitizeUnsupportedClaims(
          rawDesc.replace(/\b(?:VEDINI|JINDEAL|MATINIMPEX|MATINOL|MATIN)(?=\d|\b)\s*/gi, ""),
          rawTitle,
          category
        );
        const alreadyHasTitle = cleaned.toLowerCase().includes(rawTitle.toLowerCase().slice(0, Math.min(22, rawTitle.length)));
        const head = `${category} — ${brandPrefix}${alreadyHasTitle ? "" : `${rawTitle}: `}${priceStr}`;
        const left = Math.max(55, 162 - head.length);
        seoDesc = `${head}${truncateClean(cleaned, left)}`.trim();
      } else {
        boilerplateReplaced++;
        const usePhrase = buildDomainUsePhrase(domain, subdomain, category, culinary);
        const skuNote = isDupBase ? `Item #${shortRef}. ` : "";
        const availabilityPhrase =
          p.availabilityStatus === "TEMPORARILY_UNAVAILABLE"
            ? "Held pending QC release."
            : priceINR <= 0
              ? "Quote on request."
              : "GST invoice & India dispatch.";
        seoDesc = truncateClean(
          `${rawTitle} (${category}${subdomain ? ` · ${subdomain}` : ""}) ${usePhrase}. ${attrStr}${skuNote}${priceStr}${availabilityPhrase}`,
          162
        );
      }

      // Guarantee description uniqueness if two sibling SKUs still collide
      if (usedDescs.has(seoDesc.toLowerCase())) {
        const tag = ` Ref #${shortRef}.`;
        seoDesc = `${truncateClean(seoDesc, 162 - tag.length)}${tag}`;
      }
      if (usedDescs.has(seoDesc.toLowerCase())) {
        const tag = ` SKU ${id.slice(0, 8)}.`;
        seoDesc = `${truncateClean(seoDesc, 162 - tag.length)}${tag}`;
      }
      usedDescs.add(seoDesc.toLowerCase());

      // 3. Truthful, concise Image Alt Text
      const altContext = subdomain && subdomain.toLowerCase() !== "other" ? `${subdomain} (${category})` : category;
      const altPack = attrs.pack && !rawTitle.toLowerCase().includes(attrs.pack.toLowerCase()) ? ` — ${attrs.pack}` : "";
      const imageAlt = truncateClean(`${rawTitle}${altPack} | ${altContext}`, 125);

      output[id] = [seoTitle, seoDesc, imageAlt];
    }
  }

  fs.mkdirSync(path.dirname(OUT_META_PATH), { recursive: true });
  fs.mkdirSync(path.dirname(OUT_REPORT_PATH), { recursive: true });
  fs.writeFileSync(OUT_META_PATH, JSON.stringify(output), "utf8");

  const metaSizeBytes = fs.statSync(OUT_META_PATH).size;
  const report = {
    generatedAt: new Date().toISOString(),
    totalProductsProcessed: products.length,
    batchSize: BATCH_SIZE,
    outputPath: "src/lib/data/product-seo-metadata.json",
    outputBytes: metaSizeBytes,
    outputKB: Number((metaSizeBytes / 1024).toFixed(1)),
    before: {
      duplicateTitles: beforeDupTitles,
      duplicateDescriptions: beforeDupDescs,
      boilerplateDescriptions: beforeBoilerplate,
      unsupportedFoodGradeClaims: beforeFoodGradeUnsafe,
    },
    after: {
      uniqueTitles: usedTitles.size,
      duplicateTitles: products.length - usedTitles.size,
      uniqueDescriptions: usedDescs.size,
      duplicateDescriptions: products.length - usedDescs.size,
      boilerplateReplaced,
      unsupportedFoodGradeClaimsRemoved: foodGradeRemoved,
      olfactoryNotesEmbedded: notesIncluded,
      verifiedPackAttributesUsed: packMentioned,
    },
  };
  fs.writeFileSync(OUT_REPORT_PATH, JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error("[FAILED]", err);
  process.exit(1);
});
