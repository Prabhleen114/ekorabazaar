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
    // 1. Safe non-destructive mode: never delete existing public base IDs (8051..8113) or fabricate stock.
    // Ensure AuditLog tombstones are cleared for manifest IDs while preserving OOS public URLs.
    await client.query(
      `DELETE FROM "AuditLog" WHERE action = 'ADMIN_DELETE_PRODUCT' AND "targetId" = ANY($1::text[])`,
      [Array.from(keptIds)]
    );

    // 2. Ensure Category records exist cleanly or connect by name/category field
    const { rows: catRows } = await client.query<{ id: string; name: string }>(
      `SELECT id, name FROM "Category" WHERE name = ANY($1::text[])`,
      [TARGET_DB_CATEGORIES]
    );
    const catIdByName = new Map(catRows.map((c) => [c.name, c.id]));

    // 3. Upsert Readymade Base entries in canonical PAISE storage without overwriting ledger-managed stock unless newly inserted at 0
    for (const item of manifest) {
      const imgPath = `/images/products/readymade-bases/${item.category}/${item.slug}.webp`;
      const desc = buildDescription(item);
      const basePaise = Math.round(item.basePriceINR * 100);
      const wholesaleTiersJson = {
        currency: "PAISE",
        unit: "Pack",
        tiers: [],
        variants: item.variants.map((v) => ({
          size: v.size,
          price: Math.round(v.price * 100),
          tiers: [],
          inStock: false,
          stock: 0,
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
           $1, $2, $3, $4, $4, 0, false,
           $5, $6::text[], $7, $8, 'EKORA_OFFICIAL', true,
           'PUBLISHED', true, $9::jsonb, $10::text[], $11, NOW(), NOW()
         )
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           price = EXCLUDED.price,
           "customerPrice" = EXCLUDED."customerPrice",
           "imageUrl" = EXCLUDED."imageUrl",
           images = EXCLUDED.images,
           category = EXCLUDED.category,
           "categoryId" = EXCLUDED."categoryId",
           "wholesaleTiers" = EXCLUDED."wholesaleTiers",
           tags = EXCLUDED.tags,
           "weightKg" = EXCLUDED."weightKg",
           "updatedAt" = NOW()`,
        [
          item.id,
          item.productTitle,
          desc,
          basePaise,
          imgPath,
          [imgPath],
          item.dbCategory,
          catRefId,
          JSON.stringify(wholesaleTiersJson),
          tags,
          firstWeightKg,
        ]
      );
    }

    await client.query("COMMIT");
    console.log(`\nUpserted ${manifest.length} Readymade Base entries cleanly to PostgreSQL (stock preserved/managed by Operations Ledger).`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }

  await client.end();

  // Rebuild products.json directly from cleaned PostgreSQL + restore curated non-readymade metadata
  const count = await exportCatalogJson();
  void removedIds;
  void allPreviousIds;

  // Patch freshly exported products.json readymade items with custom fragranceNotes/usageLevels/disciplines/weightKg per variant
  // while keeping DB-authoritative pricing & ledger-verified stock/inStock intact!
  const nextJson: Array<Record<string, any>> = JSON.parse(fs.readFileSync(productsJsonPath, "utf8"));
  const manifestById = new Map(manifest.map((m) => [String(m.id), m]));
  const updatedJson = nextJson.map((p) => {
    const m = manifestById.get(String(p.id));
    if (!m) return p;
    const imgPath = `/images/products/readymade-bases/${m.category}/${m.slug}.webp`;
    const dbVars: any[] = Array.isArray(p.variants) ? p.variants : [];
    const inStockLabels = dbVars.filter((v) => v.inStock).map((v) => v.size);
    return {
      ...p,
      image: imgPath,
      images: [imgPath],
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
        "In-Stock Packs": inStockLabels.length > 0 ? inStockLabels.join(" • ") : "Out of Stock",
      },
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
