import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import prisma from '../src/lib/db';
import { MICAS_PIGMENTS_DUPLICATE_MAPPINGS } from '../src/lib/product-redirects';

const apply = process.argv.includes('--apply');

const CANONICAL_IDS = [
  '2969', // Cosmetic-Grade Mica Powder (13 Pearl & Metallic Shades)
  '76697529-a78a-4501-8fbc-e8a06164aa50', // Soap and Cosmetic Liquid Colour (10 Vibrant Shades)
  '7420', // Tempera Paint (500 ml Each Color)
  '5', // Liquid Color Pigments for Concrete, Eco Casting Powder, Jesmonite, Clay & Plaster – 30ml
  '1249', // Candle Powder Color Pigments (8 Concentrated Shades)
];

type JsonProduct = {
  id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  images?: string[];
  tiers?: unknown[];
  variants?: unknown[];
};

async function main() {
  const productsPath = path.join(process.cwd(), 'src/lib/data/products.json');
  const catalog = JSON.parse(fs.readFileSync(productsPath, 'utf-8')) as JsonProduct[];
  const byId = new Map(catalog.map((p) => [String(p.id), p]));

  const duplicateIds = Array.from(new Set(MICAS_PIGMENTS_DUPLICATE_MAPPINGS.map((m) => m.deprecatedId)));
  const canonicalSet = new Set(CANONICAL_IDS);

  const overlap = duplicateIds.filter((id) => canonicalSet.has(id));
  if (overlap.length > 0) {
    throw new Error(`SAFETY ABORT: IDs appear as both duplicate and canonical: ${overlap.join(', ')}`);
  }

  console.log(`Canonical listings to update: ${CANONICAL_IDS.length}`);
  for (const id of CANONICAL_IDS) {
    const item = byId.get(id);
    if (!item) {
      throw new Error(`Missing canonical ID ${id} in src/lib/data/products.json`);
    }
    console.log(`  [KEEP] ${id}: ${item.name} (${item.variants?.length || 0} variants, ${item.images?.length || 0} images)`);
  }

  const foundDups = await prisma.product.findMany({
    where: { id: { in: duplicateIds } },
    select: { id: true, title: true, status: true, isActive: true },
  });

  console.log(`\nChecked ${duplicateIds.length} duplicate Micas & Pigments IDs.`);
  console.log(`Found ${foundDups.length} matching rows currently in PostgreSQL.`);
  for (const row of foundDups) {
    console.log(`  [DEPRECATE] ${row.id}: ${row.title} (status=${row.status}, isActive=${row.isActive})`);
  }

  if (!apply) {
    console.log('\nDry run complete. Re-run with --apply to update canonical rows and archive duplicate rows in PostgreSQL.');
    return;
  }

  await prisma.$transaction(async (tx) => {
    for (const id of CANONICAL_IDS) {
      const item = byId.get(id)!;
      const existing = await tx.product.findUnique({ where: { id }, select: { id: true } });
      if (!existing) {
        console.log(`  [SKIP] Canonical ID ${id} not found in DB yet.`);
        continue;
      }
      await tx.product.update({
        where: { id },
        data: {
          title: item.name,
          description: item.description,
          imageUrl: item.image,
          images: item.images || (item.image ? [item.image] : []),
          wholesaleTiers: {
            tiers: item.tiers || [],
            variants: item.variants || [],
          } as never,
          lockedFields: ['title', 'wholesaleTiers', 'imageUrl', 'images'],
        },
      });
      console.log(`  [UPDATED] ${id}`);
    }

    if (foundDups.length > 0) {
      const res = await tx.product.updateMany({
        where: { id: { in: foundDups.map((d) => d.id) } },
        data: { isActive: false },
      });
      console.log(`  [DEACTIVATED] ${res.count} duplicate Product row(s).`);
    }
  });

  console.log('\nConsolidation complete.');
}

main()
  .catch((err) => {
    console.error('Consolidation failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => {});
  });
