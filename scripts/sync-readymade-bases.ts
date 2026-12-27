import "dotenv/config";
import fs from "fs";
import path from "path";
import { Client } from "pg";
import { exportCatalogJson } from "./export-catalog-json";

const APPLY = process.argv.includes("--apply");

interface ManifestVariant {
  size: string;
  price: number;
  stock: number;
  inStock: boolean;
  weightKg: number;
}

interface ManifestItem {
  id: string;
  category: "reed" | "attar" | "car";
  dbCategory: string;
  template: number;
  name: string;
  productTitle: string;
  subtitle: string;
  badge: string;
  slug: string;
  originalFamily: string;
  formulaCode: string;
  loggedMl: number;
  stockUnits: number;
  basePriceINR: number;
  topNote: string;
  heartNote: string;
  baseNote: string;
  vibe: string;
  variants: ManifestVariant[];
}

const TARGET_DB_CATEGORIES = [
  "Scented Reed Diffuser Bases",
  "Car Diffuser Bases",
  "Ready-to-Use Attars",
];

function buildDescription(item: ManifestItem): string {
  const formatGuide =
    item.category === "reed"
      ? "House of Ekora R&D readymade scented reed diffuser base — no mixing or additional base required. Simply pour into a glass diffuser bottle and insert rattan or fibre reed sticks."
      : item.category === "car"
      ? "House of Ekora R&D readymade car hanging diffuser base — no mixing or dilution required. Simply fill directly into glass car hanging diffuser bottles."
      : "House of Ekora R&D ready-to-use non-alcoholic attar refill — fill directly into roll-on or crystal attar bottles, label, and retail immediately.";

  const inStockStr = item.variants.filter((v) => v.inStock).map((v) => v.size).join(" • ") || "None";
  const oosStr = item.variants.filter((v) => !v.inStock).map((v) => v.size).join(" • ") || "None";
  return (
    `${item.vibe}\n\n${formatGuide}\n\n` +
    `Formulation Segment: House of Ekora (In-House R&D)\n` +
    `Formulation Reference: ${item.formulaCode} (Original family: ${item.originalFamily})\n` +
    `In-Stock Pack Sizes: ${inStockStr}\n` +
    `Out-of-Stock Pack Sizes (restock on request): ${oosStr}\n\n` +
    `Olfactory Notes:\nTop Notes: ${item.topNote}\nHeart Notes: ${item.heartNote}\nBase Notes: ${item.baseNote}\n\n` +
    `Need a custom House of Ekora R&D scent, pop-up batch, or private-label formulation? Message us on WhatsApp (+91 9041500605).`
  );
}

async function main() {
  const manifestPath = path.join(
    process.cwd(),
    "scripts/readymade-bases/in-stock-manifest.json"
  );
  const manifest: ManifestItem[] = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const keptIds = new Set(manifest.map((m) => String(m.id)));

  // Verify every generated mockup exists on disk
  for (const item of manifest) {
    const webpPath = path.join(
      process.cwd(),
      "public/images/products/readymade-bases",
      item.category,
      `${item.slug}.webp`
    );
    if (!fs.existsSync(webpPath)) {
      throw new Error(`Missing generated mockup image: ${webpPath}`);
    }
  }

  const conn = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!conn) throw new Error("DATABASE_URL not configured");
  const client = new Client({
    connectionString: conn,
    ssl: conn.includes("localhost") ? false : { rejectUnauthorized: false },
  });
  await client.connect();

  const { rows: existingRows } = await client.query<{ id: string; title: string; category: string }>(
    `SELECT id, title, category FROM "Product" WHERE category = ANY($1::text[])`,
    [TARGET_DB_CATEGORIES]
  );

  // Also grab any static JSON IDs in those categories (e.g. 8051..8113) to tombstone removed ones
  const productsJsonPath = path.join(process.cwd(), "src/lib/data/products.json");
  const jsonProducts: Array<Record<string, any>> = JSON.parse(
    fs.readFileSync(productsJsonPath, "utf8")
  );
  const existingJsonCatIds = jsonProducts
    .filter((p) => TARGET_DB_CATEGORIES.includes(String(p.category || "")))
    .map((p) => String(p.id));

  const allPreviousIds = Array.from(
    new Set([...existingRows.map((r) => String(r.id)), ...existingJsonCatIds])
  );
  const removedIds = allPreviousIds.filter((id) => !keptIds.has(id));

  console.log(`=== Sync Readymade Bases ${APPLY ? "APPLY" : "DRY RUN"} ===`);
  console.log(`Previous DB entries in 3 categories: ${existingRows.length}`);
  console.log(`Total previous IDs (DB+JSON): ${allPreviousIds.length}`);
  console.log(`New in-stock entries from Ekora Formulations v5: ${manifest.length}`);
  console.log(`Removed out-of-stock / unformulated IDs: ${removedIds.length} (${removedIds.join(", ")})`);

  if (!APPLY) {
    await client.end();
    return;
  }

  await client.query("BEGIN");
  try {
    // 1. Delete ALL previous entries in those 3 categories from DB & dependent cart/supplier/review rows
    if (allPreviousIds.length > 0) {
      await client.query(`DELETE FROM "CartItem" WHERE "productId" = ANY($1::text[])`, [allPreviousIds]);
      await client.query(`DELETE FROM "SupplierProduct" WHERE "productId" = ANY($1::text[])`, [allPreviousIds]);
      await client.query(`DELETE FROM "PriceChangeRequest" WHERE "productId" = ANY($1::text[])`, [allPreviousIds]);
      await client.query(`DELETE FROM "Review" WHERE "productId" = ANY($1::text[])`, [allPreviousIds]);
      await client.query(`DELETE FROM "ReviewToken" WHERE "productId" = ANY($1::text[])`, [allPreviousIds]);
      await client.query(`DELETE FROM "Product" WHERE id = ANY($1::text[]) OR category = ANY($2::text[])`, [
        allPreviousIds,
        TARGET_DB_CATEGORIES,
      ]);
    }

    // 2. Ensure AuditLog tombstones are removed for kept IDs and recorded for removed IDs
    await client.query(
      `DELETE FROM "AuditLog" WHERE action = 'ADMIN_DELETE_PRODUCT' AND "targetId" = ANY($1::text[])`,
      [Array.from(keptIds)]
    );

    if (removedIds.length > 0) {
      const { rows: adminUserRows } = await client.query<{ id: string }>(
        `SELECT id FROM "User" WHERE role = 'ADMIN' ORDER BY "createdAt" ASC LIMIT 1`
      );
      const adminUserId = adminUserRows[0]?.id;
      if (adminUserId) {
        await client.query(
          `INSERT INTO "AuditLog" (id, "adminId", action, "targetId", details, "createdAt")
           SELECT gen_random_uuid()::text, $1, 'ADMIN_DELETE_PRODUCT', rid, '{"reason":"Removed non-stocked readymade base per Ekora Formulations v6"}'::jsonb, NOW()
           FROM UNNEST($2::text[]) AS rid
           WHERE NOT EXISTS (
             SELECT 1 FROM "AuditLog" a WHERE a.action = 'ADMIN_DELETE_PRODUCT' AND a."targetId" = rid
           )`,
          [adminUserId, removedIds]
        );
      }
    }

    // 3. Ensure Category records exist cleanly or connect by name/category field
    const { rows: catRows } = await client.query<{ id: string; name: string }>(
      `SELECT id, name FROM "Category" WHERE name = ANY($1::text[])`,
      [TARGET_DB_CATEGORIES]
    );
    const catIdByName = new Map(catRows.map((c) => [c.name, c.id]));

    // 4. Insert the verified in-stock entries strictly from Ekora Formulations v5
    for (const item of manifest) {
      const imgPath = `/images/products/readymade-bases/${item.category}/${item.slug}.webp`;
      const desc = buildDescription(item);
      const basePaise = Math.round(item.basePriceINR * 100);
      const wholesaleTiersJson = {
        currency: "INR",
        unit: "Pack",
        tiers: [],
        variants: item.variants.map((v) => ({
          size: v.size,
          price: v.price,
          tiers: [],
          inStock: v.inStock,
          stock: v.stock,
          weightKg: v.weightKg,
          image: imgPath,
        })),
      };
      const tags = [
        item.dbCategory.toLowerCase(),
        item.category === "reed" ? "reed diffuser base" : item.category === "car" ? "car diffuser base" : "attar base",
        "ready to use",
        "perfume base",
        "house of ekora",
        "house of ekora r&d",
        "readymade base",
        item.name.toLowerCase(),
        item.originalFamily.toLowerCase(),
        item.formulaCode.toLowerCase(),
        `top: ${item.topNote.toLowerCase()}`,
        `heart: ${item.heartNote.toLowerCase()}`,
        `base: ${item.baseNote.toLowerCase()}`,
        "wholesale",
        "b2b",
      ];
      const catRefId = catIdByName.get(item.dbCategory) || null;
      const firstWeightKg = item.variants[0]?.weightKg ?? 0.05;

      await client.query(
        `INSERT INTO "Product" (
           id, title, description, price, "customerPrice", stock, "supplierAvailable",
           "imageUrl", images, category, "categoryId", source, "adminManaged",
           status, "isActive", "wholesaleTiers", tags, "weightKg", "createdAt", "updatedAt"
         ) VALUES (
           $1, $2, $3, $4, $4, $5, $13,
           $6, $7::text[], $8, $9, 'EKORA_OFFICIAL', true,
           'PUBLISHED', true, $10::jsonb, $11::text[], $12, NOW(), NOW()
         )`,
        [
          item.id,
          item.productTitle,
          desc,
          basePaise,
          item.stockUnits,
          imgPath,
          [imgPath],
          item.dbCategory,
          catRefId,
          JSON.stringify(wholesaleTiersJson),
          tags,
          firstWeightKg,
          item.stockUnits > 0,
        ]
      );
    }

    await client.query("COMMIT");
    console.log(`\nCommitted ${manifest.length} in-stock Readymade Base entries cleanly to PostgreSQL.`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }

  await client.end();

  // Rebuild products.json directly from cleaned PostgreSQL + restore curated non-readymade metadata
  const count = await exportCatalogJson();

  // Patch freshly exported products.json readymade items with custom fragranceNotes/usageLevels/disciplines/weightKg per variant
  const nextJson: Array<Record<string, any>> = JSON.parse(fs.readFileSync(productsJsonPath, "utf8"));
  const manifestById = new Map(manifest.map((m) => [String(m.id), m]));
  const updatedJson = nextJson.map((p) => {
    const m = manifestById.get(String(p.id));
    if (!m) return p;
    const imgPath = `/images/products/readymade-bases/${m.category}/${m.slug}.webp`;
    return {
      ...p,
      image: imgPath,
      images: [imgPath],
      variants: m.variants.map((v) => ({
        size: v.size,
        price: v.price,
        inStock: v.inStock,
        stock: v.stock,
        weightKg: v.weightKg,
        image: imgPath,
        tiers: [],
      })),
      disciplines: ["home-fragrance", "perfumery-attar"],
      fragranceNotes: {
        top: m.topNote,
        heart: m.heartNote,
        base: m.baseNote,
      },
      usageLevels: {
        Brand: "House of Ekora (In-House R&D Formulation)",
        Format:
          m.category === "reed"
            ? "Ready to use — just pour & insert reed sticks"
            : m.category === "car"
            ? "Ready to use — fill car hanging diffuser"
            : "Ready to use — non-alcoholic attar refill",
        "Formulation Ref": `${m.formulaCode} (${m.originalFamily})`,
        "Verified Stock": `${m.loggedMl} ml (${m.stockUnits} pack units)`,
        "In-Stock Packs": m.variants.filter((v) => v.inStock).map((v) => v.size).join(" • ") || "Out of Stock",
        "Out-of-Stock Packs": m.variants.filter((v) => !v.inStock).map((v) => v.size).join(" • ") || "None",
      },
      stock: m.stockUnits,
      inStock: m.stockUnits > 0,
      isQuoteOnly: m.stockUnits <= 0,
    };
  });

  const tmpPath = `${productsJsonPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(updatedJson, null, 2), "utf8");
  fs.renameSync(tmpPath, productsJsonPath);
  console.log(`Updated products.json (${count} items total; ${manifest.length} Readymade Bases synced).`);
}

main().catch((e) => {
  console.error("Sync failed:", e);
  process.exit(1);
});
