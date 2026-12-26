import "dotenv/config";
import fs from "fs";
import path from "path";
import { Client } from "pg";
import {
  ALL_DUPLICATE_MAPPINGS,
  DEPRECATED_TO_CANONICAL_ID_MAP,
} from "../src/lib/product-redirects";
import { normalizeProductBasePriceToINR } from "../src/lib/pricing";

const APPLY = process.argv.includes("--apply");

interface DbProdRow {
  id: string;
  title: string;
  category: string | null;
  price: number;
  customerPrice: number | null;
  stock: number;
  supplierAvailable: boolean | null;
  status: string;
  isActive: boolean;
  source: string | null;
  adminManaged: boolean;
  imageUrl: string | null;
  images: string[] | null;
  wholesaleTiers: unknown;
  updatedAt: Date;
}

function normTitle(t: string | null | undefined): string {
  return String(t || "")
    .toLowerCase()
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function imgKey(u: string | null | undefined): string {
  if (!u) return "";
  try {
    const clean = String(u).split("?")[0];
    return (clean.split("/").pop() || "").toLowerCase();
  } catch {
    return String(u || "").toLowerCase();
  }
}

function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

function isNumeric(id: string): boolean {
  return /^\d+$/.test(id);
}

function pickCanonical(
  members: DbProdRow[],
  orderedIds: Set<string>,
  curatedDeprecatedToCanonical: Record<string, string>
): DbProdRow {
  const memberIds = new Set(members.map((m) => m.id));

  // If curated redirect explicitly maps a member to another member in this group, prefer target
  for (const m of members) {
    const target = curatedDeprecatedToCanonical[m.id];
    if (target && memberIds.has(target)) {
      const found = members.find((x) => x.id === target);
      if (found) return found;
    }
  }

  const scoreRow = (r: DbProdRow): number => {
    let score = 0;
    if (isNumeric(r.id)) score += 10000;
    if (orderedIds.has(r.id)) score += 5000;
    if (r.adminManaged) score += 1500;
    if (r.source === "EKORA_OFFICIAL") score += 800;
    else if (r.source === "ADMIN") score += 750;
    else if (r.source === "CATALOG") score += 700;
    else if (r.source === "SCRAPER") score += 600;
    else if (r.source === "SELLER") score += 100;
    if (r.status === "PUBLISHED" && r.isActive) score += 200;
    if (curatedDeprecatedToCanonical[r.id]) score -= 8000;
    return score;
  };

  return [...members].sort((a, b) => {
    const diff = scoreRow(b) - scoreRow(a);
    if (diff !== 0) return diff;
    if (isNumeric(a.id) && isNumeric(b.id)) {
      return Number(a.id) - Number(b.id);
    }
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  })[0];
}

async function main() {
  const conn = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!conn) throw new Error("DATABASE_URL not configured");

  const client = new Client({
    connectionString: conn,
    ssl: conn.includes("localhost") ? false : { rejectUnauthorized: false },
  });
  await client.connect();

  const jsonPath = path.join(process.cwd(), "src/lib/data/products.json");
  const jsonProducts: Array<Record<string, any>> = fs.existsSync(jsonPath)
    ? JSON.parse(fs.readFileSync(jsonPath, "utf8"))
    : [];
  const jsonById = new Map(jsonProducts.map((p) => [String(p.id), p]));

  const curatedDeprecatedMap = Object.fromEntries(
    ALL_DUPLICATE_MAPPINGS.map((m) => [m.deprecatedId, m.canonicalId])
  );
  const curatedDeprecatedSet = new Set(Object.keys(curatedDeprecatedMap));

  const { rows: prods } = await client.query<DbProdRow>(`
    SELECT id, title, category, price, "customerPrice", stock, "supplierAvailable",
           status, "isActive", source, "adminManaged", "imageUrl", images, "wholesaleTiers", "updatedAt"
    FROM "Product"
  `);
  const { rows: orderItemRows } = await client.query<{ productId: string }>(
    `SELECT DISTINCT "productId" FROM "OrderItem"`
  );
  const orderedIds = new Set(orderItemRows.map((r) => String(r.productId)));

  // Union-find across ALL DB rows
  const n = prods.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  const indexById = new Map<string, number>();
  const indicesByTitle = new Map<string, number[]>();
  prods.forEach((p, idx) => {
    indexById.set(p.id, idx);
    const k = normTitle(p.title);
    if (k) {
      const list = indicesByTitle.get(k) || [];
      list.push(idx);
      indicesByTitle.set(k, list);
    }
  });

  // 1. Explicit curated duplicate links
  for (const m of ALL_DUPLICATE_MAPPINGS) {
    const iA = indexById.get(m.deprecatedId);
    const iB = indexById.get(m.canonicalId);
    if (iA !== undefined && iB !== undefined) {
      union(iA, iB);
    }
  }

  // 2. Normalized-title duplicate clustering (image match / <=5% INR price match / UUID-to-numeric <=25% price match)
  for (const [, idxs] of indicesByTitle.entries()) {
    if (idxs.length < 2) continue;
    for (let i = 0; i < idxs.length; i++) {
      for (let j = i + 1; j < idxs.length; j++) {
        const A = prods[idxs[i]];
        const B = prods[idxs[j]];
        const pA = normalizeProductBasePriceToINR(A);
        const pB = normalizeProductBasePriceToINR(B);
        const imA = imgKey(A.imageUrl);
        const imB = imgKey(B.imageUrl);
        const sameImg = Boolean(imA && imB && imA === imB && imA !== "og-image.jpg");
        const maxP = Math.max(pA, pB, 1);
        const closePrice = Math.abs(pA - pB) <= Math.max(5, 0.05 * maxP);
        const uuidVsNum =
          (isUuid(A.id) && isNumeric(B.id)) || (isUuid(B.id) && isNumeric(A.id));
        const uuidPair = isUuid(A.id) && isUuid(B.id);
        if (sameImg || closePrice || ((uuidVsNum || uuidPair) && Math.abs(pA - pB) <= 0.25 * maxP)) {
          union(idxs[i], idxs[j]);
        }
      }
    }
  }

  const comps = new Map<number, DbProdRow[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const arr = comps.get(root) || [];
    arr.push(prods[i]);
    comps.set(root, arr);
  }

  // Also check any curated deprecated IDs still hanging alone without their canonical in DB
  const orphanDeprecated = prods.filter(
    (p) => curatedDeprecatedSet.has(p.id) && (comps.get(find(indexById.get(p.id)!))?.length || 1) === 1
  );

  interface MergePlan {
    canonical: DbProdRow;
    duplicates: DbProdRow[];
    enforceOos: boolean;
    promotePublished: boolean;
  }

  const plans: MergePlan[] = [];
  const redirectAdditions: Record<string, string> = {};

  for (const members of comps.values()) {
    if (members.length < 2) continue;
    const canonical = pickCanonical(members, orderedIds, curatedDeprecatedMap);
    const duplicates = members.filter((m) => m.id !== canonical.id);

    // Out-of-stock source of truth check across all NON-curated-tombstone members (DB + static JSON)
    const liveCheckPool = members.filter((m) => !curatedDeprecatedSet.has(m.id));
    const checkSet = liveCheckPool.length > 0 ? liveCheckPool : members;

    const enforceOos = checkSet.some((m) => {
      const jsonItem = jsonById.get(m.id);
      const dbOos = Number(m.stock ?? 0) <= 0 || m.supplierAvailable === false;
      const jsonOos = jsonItem ? jsonItem.inStock === false || jsonItem.isQuoteOnly === true : false;
      return dbOos || jsonOos;
    });

    const promotePublished =
      canonical.status !== "PUBLISHED" &&
      duplicates.some((d) => d.status === "PUBLISHED" && d.isActive);

    plans.push({ canonical, duplicates, enforceOos, promotePublished });
    for (const d of duplicates) {
      redirectAdditions[d.id] = canonical.id;
    }
  }

  // Count stats
  const totalDupRows = plans.reduce((acc, p) => acc + p.duplicates.length, 0);
  const splitOosPlans = plans.filter(
    (p) => p.enforceOos && p.canonical.stock > 0 && p.canonical.supplierAvailable !== false
  );
  const oosTotalPlans = plans.filter((p) => p.enforceOos);

  console.log(`=== Catalog & DB Deduplication ${APPLY ? "APPLY" : "DRY RUN"} ===`);
  console.log(`DB total rows: ${prods.length}`);
  console.log(`Duplicate clusters: ${plans.length}`);
  console.log(`Duplicate rows to delete from DB: ${totalDupRows}`);
  console.log(`Orphan curated deprecated rows still in DB: ${orphanDeprecated.length}`);
  console.log(`Clusters enforced OUT OF STOCK (stock=0, supplierAvailable=false): ${oosTotalPlans.length} (${splitOosPlans.length} had positive stock on canonical!)`);

  // Verify 4730 vs 29292b9b specifically
  const davidPlan = plans.find(
    (p) => p.canonical.id === "4730" || p.duplicates.some((d) => d.id === "4730" || d.id === "29292b9b-70a4-4fca-83c5-583bcd34e6dc")
  );
  if (davidPlan) {
    console.log(
      "David Head Plan:",
      JSON.stringify({
        canonical: davidPlan.canonical.id,
        canonicalStockBefore: davidPlan.canonical.stock,
        dups: davidPlan.duplicates.map((d) => d.id),
        enforceOos: davidPlan.enforceOos,
      })
    );
  }

  if (!APPLY) {
    console.log("\nDry run complete. Run with --apply to execute DB transaction + export redirect map.");
    await client.end();
    return;
  }

  await client.query("BEGIN");
  try {
    // Gather bulk arrays for set-based SQL execution (<2s total over network)
    const updateCanonIds: string[] = [];
    const updateCanonStock: number[] = [];
    const updateCanonSupAvail: boolean[] = [];
    const updateCanonStatus: string[] = [];
    const updateCanonImages: string[] = [];

    const allDupIds: string[] = [];
    const allDupTargets: string[] = [];

    for (const plan of plans) {
      const canonId = plan.canonical.id;
      let bestImage = plan.canonical.imageUrl || "";
      if (!bestImage || bestImage === "/og-image.jpg") {
        const better = plan.duplicates.find((d) => d.imageUrl && d.imageUrl !== "/og-image.jpg");
        if (better?.imageUrl) bestImage = better.imageUrl;
      }

      if (plan.enforceOos || plan.promotePublished || bestImage !== (plan.canonical.imageUrl || "")) {
        updateCanonIds.push(canonId);
        updateCanonStock.push(plan.enforceOos ? 0 : Number(plan.canonical.stock));
        updateCanonSupAvail.push(plan.enforceOos ? false : plan.canonical.supplierAvailable !== false);
        updateCanonStatus.push(plan.promotePublished ? "PUBLISHED" : plan.canonical.status);
        updateCanonImages.push(bestImage || plan.canonical.imageUrl || "/og-image.jpg");
      }

      for (const d of plan.duplicates) {
        allDupIds.push(d.id);
        allDupTargets.push(canonId);
      }
    }

    for (const o of orphanDeprecated) {
      const tgt = curatedDeprecatedMap[o.id];
      if (tgt) {
        allDupIds.push(o.id);
        allDupTargets.push(tgt);
      }
    }

    let updatedCanonicalOos = plans.filter((p) => p.enforceOos).length;
    if (updateCanonIds.length > 0) {
      await client.query(
        `UPDATE "Product" AS p
         SET stock = u.stock,
             "supplierAvailable" = u.sup_avail,
             status = u.status::"ProductStatus",
             "imageUrl" = COALESCE(NULLIF(u.img, ''), p."imageUrl"),
             "updatedAt" = NOW()
         FROM UNNEST($1::text[], $2::int[], $3::boolean[], $4::text[], $5::text[])
           AS u(id, stock, sup_avail, status, img)
         WHERE p.id = u.id`,
        [updateCanonIds, updateCanonStock, updateCanonSupAvail, updateCanonStatus, updateCanonImages]
      );
    }

    let rewiredOrders = 0;
    let movedSupplier = 0;
    let movedCarts = 0;
    let deletedCartConflicts = 0;
    let deletedProducts = 0;

    if (allDupIds.length > 0) {
      await client.query(
        `CREATE TEMP TABLE _dup_map (dup_id TEXT PRIMARY KEY, canon_id TEXT NOT NULL) ON COMMIT DROP`
      );
      await client.query(
        `INSERT INTO _dup_map (dup_id, canon_id)
         SELECT * FROM UNNEST($1::text[], $2::text[]) ON CONFLICT (dup_id) DO NOTHING`,
        [allDupIds, allDupTargets]
      );

      const oi = await client.query(
        `UPDATE "OrderItem" AS t SET "productId" = m.canon_id FROM _dup_map m WHERE t."productId" = m.dup_id`
      );
      rewiredOrders = oi.rowCount || 0;

      await client.query(
        `UPDATE "Review" AS t SET "productId" = m.canon_id FROM _dup_map m WHERE t."productId" = m.dup_id`
      );
      await client.query(
        `UPDATE "ReviewToken" AS t SET "productId" = m.canon_id FROM _dup_map m WHERE t."productId" = m.dup_id`
      );
      await client.query(
        `UPDATE "PriceChangeRequest" AS t SET "productId" = m.canon_id FROM _dup_map m WHERE t."productId" = m.dup_id`
      );

      const sp = await client.query(
        `UPDATE "SupplierProduct" AS t SET "productId" = m.canon_id FROM _dup_map m WHERE t."productId" = m.dup_id`
      );
      movedSupplier = sp.rowCount || 0;

      // Remove conflicting CartItems where a cart already owns the canonical item or multiple dups map to same canonical
      const dc1 = await client.query(
        `DELETE FROM "CartItem" ci
         USING _dup_map m
         WHERE ci."productId" = m.dup_id
           AND EXISTS (
             SELECT 1 FROM "CartItem" ex WHERE ex."cartId" = ci."cartId" AND ex."productId" = m.canon_id
           )`
      );
      const dc2 = await client.query(
        `DELETE FROM "CartItem" ci
         WHERE ci.id IN (
           SELECT id FROM (
             SELECT c.id, ROW_NUMBER() OVER (PARTITION BY c."cartId", m.canon_id ORDER BY c."createdAt" ASC) AS rn
             FROM "CartItem" c
             JOIN _dup_map m ON c."productId" = m.dup_id
           ) ranked WHERE ranked.rn > 1
         )`
      );
      deletedCartConflicts = (dc1.rowCount || 0) + (dc2.rowCount || 0);

      const mc = await client.query(
        `UPDATE "CartItem" AS t SET "productId" = m.canon_id FROM _dup_map m WHERE t."productId" = m.dup_id`
      );
      movedCarts = mc.rowCount || 0;

      const dp = await client.query(
        `DELETE FROM "Product" p USING _dup_map m WHERE p.id = m.dup_id`
      );
      deletedProducts = dp.rowCount || 0;
    }

    await client.query("COMMIT");

    console.log("\nDB Transaction COMMITTED:");
    console.log(`  Canonical rows enforced OUT OF STOCK (0): ${updatedCanonicalOos}`);
    console.log(`  Duplicate Product rows deleted: ${deletedProducts}`);
    console.log(`  OrderItems rewired: ${rewiredOrders}`);
    console.log(`  SupplierProducts rewired: ${movedSupplier}`);
    console.log(`  CartItems moved: ${movedCarts}, conflicts removed: ${deletedCartConflicts}`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }

  // Save merged redirect map JSON for src/lib/product-redirects.ts
  const redirectJsonPath = path.join(process.cwd(), "src/lib/data/duplicate-product-redirects.json");
  const existingJsonRedirects: Record<string, string> = fs.existsSync(redirectJsonPath)
    ? JSON.parse(fs.readFileSync(redirectJsonPath, "utf8"))
    : {};
  const mergedRedirects = {
    ...existingJsonRedirects,
    ...redirectAdditions,
    ...DEPRECATED_TO_CANONICAL_ID_MAP,
  };
  fs.writeFileSync(redirectJsonPath, JSON.stringify(mergedRedirects, null, 2), "utf8");
  console.log(`Saved ${Object.keys(mergedRedirects).length} redirect entries to ${redirectJsonPath}`);

  await client.end();
}

main().catch((e) => {
  console.error("Dedupe failed:", e);
  process.exit(1);
});
