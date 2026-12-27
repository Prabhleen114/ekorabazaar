import "dotenv/config";
import fs from "fs";
import path from "path";
import pg from "pg";
import { execFileSync } from "child_process";
import {
  ALL_DUPLICATE_MAPPINGS,
  CONFIRMED_DUPLICATE_MAPPINGS,
  MOULD_DUPLICATE_MAPPINGS,
  OIL_DUPLICATE_MAPPINGS,
  MICAS_PIGMENTS_DUPLICATE_MAPPINGS,
} from "../src/lib/product-redirects";
import { HELD_INTERNAL_DOMAINS } from "../src/lib/catalogue-taxonomy-config";
import { resolveAvailabilityMeta } from "../src/lib/availability";
import { normalizeProductBasePriceToINR } from "../src/lib/pricing";

const ROOT = process.cwd();
const REDIRECTS_JSON_PATH = path.join(ROOT, "src/lib/data/duplicate-product-redirects.json");
const PRODUCTS_JSON_PATH = path.join(ROOT, "src/lib/data/products.json");
const AUDIT_MAP_PATH = path.join(ROOT, "src/lib/data/catalogue-audit-map.json");
const BACKUP_DIR = path.join(ROOT, "backups/checkpoint_2026-12-27");
const DOCS_SEO_DIR = path.join(ROOT, "docs/seo");

type UrlStatus =
  | "active"
  | "moved"
  | "merged"
  | "temporarily_unavailable"
  | "quote_only"
  | "permanently_discontinued"
  | "restricted"
  | "invalid";

function titleBase(t: string): string {
  return String(t || "")
    .toLowerCase()
    .replace(/\s*[-–/]\s*\d+\s*(?:pcs?|pc|ml|g|gm|gms|kg|ltr|l|pack)?\s*$/i, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function getAuditDomainAndFlags(
  auditMap: any,
  id: string
): { domain: string; subdomain: string; reviewFlags: string[] } | null {
  const entry = auditMap?.byId?.[id];
  if (!entry) return null;
  return {
    domain: auditMap.domains?.[entry[0]] || "",
    subdomain: auditMap.subdomains?.[entry[1]] || "",
    reviewFlags: (entry[3] || []).map((idx: number) => auditMap.reviews?.[idx]).filter(Boolean),
  };
}

function isHeldAuditId(auditMap: any, id: string): boolean {
  const meta = getAuditDomainAndFlags(auditMap, id);
  if (!meta) return false;
  if (meta.domain && HELD_INTERNAL_DOMAINS.has(meta.domain)) return true;
  if (meta.reviewFlags.includes("Publication: HOLD")) return true;
  return false;
}

async function main() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  fs.mkdirSync(DOCS_SEO_DIR, { recursive: true });

  const dryRun = process.argv.includes("--dry-run");
  const rawRedirectsJson: Record<string, string> = JSON.parse(
    fs.readFileSync(REDIRECTS_JSON_PATH, "utf8")
  );
  const productsJson: any[] = JSON.parse(fs.readFileSync(PRODUCTS_JSON_PATH, "utf8"));
  const auditMap = JSON.parse(fs.readFileSync(AUDIT_MAP_PATH, "utf8"));

  // Backup pre-phase1 redirects JSON
  const backupPath = path.join(BACKUP_DIR, "pre_phase1_redirects_backup.json");
  if (!fs.existsSync(backupPath)) {
    fs.writeFileSync(backupPath, JSON.stringify(rawRedirectsJson, null, 2));
  }

  // Load read-only DB snapshot
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    connectionTimeoutMillis: 15000,
    ssl: { rejectUnauthorized: false },
  });
  const c = await pool.connect();
  await c.query("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;");

  const dbProducts = (
    await c.query(`
      SELECT id, title, category, price, "customerPrice", source, stock, "supplierAvailable",
             status, "isActive", "wholesaleTiers", "updatedAt"
      FROM "Product"
    `)
  ).rows;
  const tombstones = (
    await c.query(`
      SELECT DISTINCT "targetId" FROM "AuditLog"
      WHERE action = 'ADMIN_DELETE_PRODUCT' AND "targetId" IS NOT NULL
    `)
  ).rows.map((r) => String(r.targetId));
  const gscSnapshots = (
    await c.query(`
      SELECT "periodLabel", "metricScope", "slugOrUrl", clicks, impressions, ctr, position
      FROM "GscDailySnapshot" ORDER BY "periodLabel", "metricScope"
    `)
  ).rows;
  c.release();
  await pool.end();

  const dbById = new Map<string, any>();
  const pubIds = new Set<string>();
  for (const row of dbProducts) {
    const id = String(row.id);
    dbById.set(id, row);
    if (row.status === "PUBLISHED" && row.isActive === true) {
      pubIds.add(id);
    }
  }
  const tombstoneSet = new Set<string>(tombstones);

  // Collect historical product IDs from local backups & snapshots (no destructive ops)
  const historicalIds = new Set<string>();
  for (const bakFile of [
    "src/lib/data/products.json.bak",
    "src/lib/data/products_before_remediation.json",
    "backups/checkpoint_2026-12-27/pre_reconcile_live_bases_2026-12-27.json",
  ]) {
    const abs = path.join(ROOT, bakFile);
    if (!fs.existsSync(abs)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(abs, "utf8"));
      const arr = Array.isArray(parsed)
        ? parsed
        : [...(parsed.deletedBaseProducts || []), ...(parsed.keptBaseProducts || [])];
      for (const item of arr) {
        if (item?.id !== undefined && item?.id !== null) historicalIds.add(String(item.id));
      }
    } catch {
      // Ignore unreadable backup
    }
  }

  // Also pull product IDs from an older git commit (34c8c12) safely if reachable
  try {
    const oldRaw = execFileSync("git", ["show", "34c8c12:src/lib/data/products.json"], {
      maxBuffer: 50 * 1024 * 1024,
    }).toString("utf8");
    const oldArr = JSON.parse(oldRaw);
    for (const item of oldArr) {
      if (item?.id !== undefined && item?.id !== null) historicalIds.add(String(item.id));
    }
  } catch {
    // Non-fatal
  }

  // Build parent variant lookup: childId -> published parentId
  const childToParent = new Map<string, string>();
  for (const p of productsJson) {
    const pid = String(p.id);
    if (!pubIds.has(pid)) continue;
    if (Array.isArray(p.variants)) {
      for (const v of p.variants) {
        if (v?.id && String(v.id) !== pid) {
          childToParent.set(String(v.id), pid);
        }
      }
    }
  }
  for (const row of dbProducts) {
    const pid = String(row.id);
    if (!pubIds.has(pid)) continue;
    const wt = row.wholesaleTiers;
    if (wt && !Array.isArray(wt) && Array.isArray(wt.variants)) {
      for (const v of wt.variants) {
        if (v?.id && String(v.id) !== pid && !childToParent.has(String(v.id))) {
          childToParent.set(String(v.id), pid);
        }
      }
    }
  }

  // Unique title-base lookup restricted to same category and single unambiguous published match
  const baseToPub = new Map<string, string[]>();
  for (const row of dbProducts) {
    if (row.status !== "PUBLISHED" || !row.isActive) continue;
    const b = titleBase(row.title);
    if (b.length >= 12) {
      const list = baseToPub.get(b) || [];
      list.push(String(row.id));
      baseToPub.set(b, list);
    }
  }

  // Combine raw duplicate redirects + static TS duplicate arrays to check chains & dead targets
  const combinedRaw: Record<string, string> = { ...rawRedirectsJson };
  for (const m of ALL_DUPLICATE_MAPPINGS) {
    combinedRaw[m.deprecatedId] = m.canonicalId;
  }

  const resolveChain = (startId: string, map: Record<string, string>): string => {
    let cur = map[startId];
    const seen = new Set<string>([startId]);
    while (cur && map[cur] && !seen.has(map[cur])) {
      seen.add(cur);
      cur = map[cur];
    }
    return cur || startId;
  };

  const nextRedirectsJson: Record<string, string> = {};
  const stats = {
    beforeJsonEntries: Object.keys(rawRedirectsJson).length,
    beforeValidTarget: 0,
    beforeBrokenTarget: 0,
    repointedVariantParent: 0,
    repointedUniqueTitleBase: 0,
    removedDeadHardMissing: 0,
    removedDeadDraftNoEquiv: 0,
    removedSelfLoop: 0,
    afterJsonEntries: 0,
    afterValidTarget: 0,
    afterBrokenTarget: 0,
  };
  const removedDeadList: Array<{ src: string; oldTgt: string; reason: string; title: string }> = [];
  const repointedSamples: Array<{ src: string; oldTgt: string; newTgt: string; method: string }> = [];

  for (const [src, rawTgt] of Object.entries(rawRedirectsJson)) {
    const resolved = resolveChain(src, combinedRaw);
    if (resolved === src) {
      stats.removedSelfLoop++;
      continue;
    }

    if (pubIds.has(resolved)) {
      stats.beforeValidTarget++;
      nextRedirectsJson[src] = resolved;
      continue;
    }

    stats.beforeBrokenTarget++;
    // Never redirect an active published URL away from itself
    if (pubIds.has(src)) {
      continue;
    }

    const parent = childToParent.get(resolved) || childToParent.get(src);
    if (parent && pubIds.has(parent) && parent !== src) {
      stats.repointedVariantParent++;
      nextRedirectsJson[src] = parent;
      if (repointedSamples.length < 25) {
        repointedSamples.push({ src, oldTgt: resolved, newTgt: parent, method: "variant_parent" });
      }
      continue;
    }

    const tgtRow = dbById.get(resolved);
    if (tgtRow) {
      const b = titleBase(tgtRow.title);
      const candidates = (baseToPub.get(b) || []).filter(
        (cid) => cid !== src && dbById.get(cid)?.category === tgtRow.category
      );
      if (candidates.length === 1) {
        stats.repointedUniqueTitleBase++;
        nextRedirectsJson[src] = candidates[0];
        if (repointedSamples.length < 25) {
          repointedSamples.push({ src, oldTgt: resolved, newTgt: candidates[0], method: "unique_title_base" });
        }
        continue;
      }
    }

    // No genuine published replacement -> remove dead redirect so page returns clean 404 (never homepage!)
    const reason = tgtRow ? `${tgtRow.status}_NO_EQUIV` : "HARD_MISSING_TARGET";
    if (!tgtRow) stats.removedDeadHardMissing++;
    else stats.removedDeadDraftNoEquiv++;
    removedDeadList.push({
      src,
      oldTgt: resolved,
      reason,
      title: String(tgtRow?.title || "").slice(0, 80),
    });
  }

  // Final single-hop flattening pass & verification
  const flattened: Record<string, string> = {};
  for (const [src, tgt] of Object.entries(nextRedirectsJson)) {
    const finalTgt = resolveChain(src, nextRedirectsJson);
    if (!finalTgt || finalTgt === src || !pubIds.has(finalTgt)) {
      stats.afterBrokenTarget++;
      continue;
    }
    flattened[src] = finalTgt;
    stats.afterValidTarget++;
  }
  stats.afterJsonEntries = Object.keys(flattened).length;

  // Also check hardcoded TS mappings in src/lib/product-redirects.ts
  const deadTsMappings: Array<{ list: string; deprecatedId: string; canonicalId: string; status: string }> = [];
  for (const [listName, list] of [
    ["CONFIRMED", CONFIRMED_DUPLICATE_MAPPINGS],
    ["MOULD", MOULD_DUPLICATE_MAPPINGS],
    ["OIL", OIL_DUPLICATE_MAPPINGS],
    ["MICAS", MICAS_PIGMENTS_DUPLICATE_MAPPINGS],
  ] as const) {
    for (const m of list) {
      const target = pubIds.has(m.canonicalId) ? m.canonicalId : flattened[m.canonicalId] || null;
      if (!target || !pubIds.has(target)) {
        const tgtRow = dbById.get(m.canonicalId);
        deadTsMappings.push({
          list: listName,
          deprecatedId: m.deprecatedId,
          canonicalId: m.canonicalId,
          status: tgtRow ? `${tgtRow.status}/${tgtRow.isActive}` : "HARD_MISSING",
        });
      }
    }
  }

  // Build comprehensive URL inventory across ALL known product IDs
  const allKnownIds = new Set<string>();
  for (const row of dbProducts) allKnownIds.add(String(row.id));
  for (const id of Object.keys(rawRedirectsJson)) allKnownIds.add(id);
  for (const m of ALL_DUPLICATE_MAPPINGS) {
    allKnownIds.add(m.deprecatedId);
    allKnownIds.add(m.canonicalId);
  }
  for (const id of tombstoneSet) allKnownIds.add(id);
  for (const id of historicalIds) allKnownIds.add(id);

  // Build sitemap product set from live products.xml (best-effort)
  const sitemapIds = new Set<string>();
  try {
    const xml = await fetch("https://ekorabazaar.in/sitemap/products.xml", {
      signal: AbortSignal.timeout(15000),
    }).then((r) => r.text());
    for (const m of xml.matchAll(/<loc>https?:\/\/[^<]+\/products\/([^<]+)<\/loc>/g)) {
      sitemapIds.add(m[1]);
    }
  } catch {
    // Non-fatal
  }

  const classCounts: Record<UrlStatus, number> = {
    active: 0,
    moved: 0,
    merged: 0,
    temporarily_unavailable: 0,
    quote_only: 0,
    permanently_discontinued: 0,
    restricted: 0,
    invalid: 0,
  };

  const csvLines: string[] = [
    "id,url,classification,dbStatus,isActive,priceINR,stock,inCurrentSitemap,replacementDestination,resolutionStatus,sourceNote",
  ];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

  for (const id of Array.from(allKnownIds).sort()) {
    const row = dbById.get(id);
    const isInvalid = !id || /\s|[<>]/.test(id);
    let cls: UrlStatus = "permanently_discontinued";
    let replacement = "";
    let resolution = "retain_404";
    let note = "";

    if (isInvalid) {
      cls = "invalid";
      resolution = "invalid_404";
    } else if (row && row.status === "PUBLISHED" && row.isActive === true) {
      const priceINR = normalizeProductBasePriceToINR(row);
      const avail = resolveAvailabilityMeta({
        id,
        category: row.category,
        stock: row.stock,
        inStock: row.supplierAvailable !== false && row.stock > 0,
        supplierAvailable: row.supplierAvailable,
        price: priceINR,
      });

      if (isHeldAuditId(auditMap, id)) {
        cls = "restricted";
        resolution = "noindex_hold";
        note = getAuditDomainAndFlags(auditMap, id)?.domain || "HOLD";
      } else if (avail.status === "TEMPORARILY_UNAVAILABLE") {
        cls = "temporarily_unavailable";
        resolution = "keep_200_qc_hold";
        note = "physical_lot_hold";
      } else if (avail.status === "QUOTE_ONLY" || priceINR <= 0) {
        cls = "quote_only";
        resolution = "keep_200_quote";
      } else if (avail.status === "OUT_OF_STOCK") {
        cls = "temporarily_unavailable";
        resolution = "keep_200_out_of_stock";
      } else {
        cls = "active";
        resolution = "ok_200";
      }
    } else if (flattened[id]) {
      cls = childToParent.has(id) ? "merged" : "moved";
      replacement = `/products/${flattened[id]}`;
      resolution = "redirect_308_verified";
    } else if (tombstoneSet.has(id)) {
      cls = "permanently_discontinued";
      resolution = "retain_404_deleted_tombstone";
      note = "ADMIN_DELETE_PRODUCT";
    } else if (row) {
      cls = "permanently_discontinued";
      resolution = "retain_404_draft_or_rejected";
      note = `${row.status}/${row.isActive}`;
    } else {
      cls = "permanently_discontinued";
      resolution = "retain_404_historical";
    }

    classCounts[cls]++;
    csvLines.push(
      [
        esc(id),
        esc(`/products/${id}`),
        esc(cls),
        esc(row?.status || "MISSING"),
        esc(row ? String(row.isActive) : ""),
        esc(row ? normalizeProductBasePriceToINR(row) : ""),
        esc(row?.stock ?? ""),
        esc(sitemapIds.has(id) ? "true" : "false"),
        esc(replacement),
        esc(resolution),
        esc(note),
      ].join(",")
    );
  }

  // Persist outputs
  const fullCsvPath = path.join(BACKUP_DIR, "url_inventory_full.csv");
  fs.writeFileSync(fullCsvPath, csvLines.join("\n"), "utf8");

  const summaryReport = {
    generatedAt: new Date().toISOString(),
    dryRun,
    totalKnownProductUrls: allKnownIds.size,
    classificationCounts: classCounts,
    sitemapProductsLiveCount: sitemapIds.size,
    redirectRepair: stats,
    deadTsMappingsCount: deadTsMappings.length,
    deadTsMappings,
    repointedSamples,
    removedDeadSample: removedDeadList.slice(0, 30),
    gscHistoricalSummary: gscSnapshots,
    fullCsvPath: "backups/checkpoint_2026-12-27/url_inventory_full.csv",
  };

  fs.writeFileSync(
    path.join(DOCS_SEO_DIR, "url-inventory-summary.json"),
    JSON.stringify(summaryReport, null, 2),
    "utf8"
  );
  fs.writeFileSync(
    path.join(DOCS_SEO_DIR, "redirect-recovery-report.json"),
    JSON.stringify({ generatedAt: summaryReport.generatedAt, stats, deadTsMappings, removedDeadCount: removedDeadList.length, repointedSamples }, null, 2),
    "utf8"
  );

  if (!dryRun) {
    const sortedObj: Record<string, string> = {};
    for (const k of Object.keys(flattened).sort()) {
      sortedObj[k] = flattened[k];
    }
    fs.writeFileSync(REDIRECTS_JSON_PATH, JSON.stringify(sortedObj, null, 2) + "\n", "utf8");
  }

  console.log(JSON.stringify({
    totalKnownProductUrls: summaryReport.totalKnownProductUrls,
    classCounts,
    redirectRepair: stats,
    deadTsMappingsCount: deadTsMappings.length,
  }, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error("[FAILED]", err);
  process.exit(1);
});
