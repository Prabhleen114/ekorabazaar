import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import prisma from '../src/lib/db';

dotenv.config({ path: '.env.local' });
dotenv.config();

interface BrandImageReplacement {
  id: string;
  newUrl: string;
  note: string;
}

const REPLACEMENTS: BrandImageReplacement[] = [
  { id: '1178', newUrl: '/images/products/ekora-candle-shiner.webp', note: 'Ekora Bazaar studio bottle (replaces branded Vedini candle shiner)' },
  { id: '2952', newUrl: '/images/products/ekora-beetroot-powder.webp', note: 'Ekora Bazaar kraft pouch & wooden bowl' },
  { id: '3051', newUrl: '/images/products/ekora-green-indigo-leaf-powder.webp', note: 'Ekora Bazaar kraft pouch & wooden bowl' },
  { id: '3058', newUrl: '/images/products/ekora-hibiscus-petals-powder.webp', note: 'Ekora Bazaar kraft pouch & wooden bowl' },
  { id: '3065', newUrl: '/images/products/ekora-red-sandalwood-powder.webp', note: 'Ekora Bazaar kraft pouch & wooden bowl' },
  { id: '3089', newUrl: '/images/products/Bubble Gum.webp', note: 'Verified existing Ekora Bazaar Bubble Gum studio asset' },
  { id: '0f7d917b-a057-4472-af1c-60a5d9dd81d3', newUrl: '/images/products/Morning Flower.webp', note: 'Verified existing Ekora Bazaar Morning Flower studio asset' },
  { id: 'ed45c97f-46a7-4d0c-9d81-03b765c2808f', newUrl: '/images/products/ekora-art-concrete-powder.webp', note: 'Ekora Bazaar kraft stand-up pouch' },
  { id: '2674', newUrl: '/images/products/ekora-round-wooden-flat-bowl.webp', note: 'Clean studio flat mango wood bowl (0.3-0.5L)' },
  { id: 'ab6636e5-0c6e-4e85-96ce-c019857e8fab', newUrl: '/images/products/ekora-platinum-silicone-rubber-15a.webp', note: 'Converted WebP of platinum silicone Part A & B drums' },
];

async function main() {
  for (const r of REPLACEMENTS) {
    const absPath = path.join(process.cwd(), 'public', r.newUrl.replace(/^\//, ''));
    if (!fs.existsSync(absPath)) {
      throw new Error(`Missing target WebP asset on disk: ${absPath}`);
    }
  }

  const ids = REPLACEMENTS.map((r) => r.id);
  const existing = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      title: true,
      imageUrl: true,
      images: true,
      lockedFields: true,
      wholesaleTiers: true,
      updatedAt: true,
    },
  });

  const backupDir = path.join(process.cwd(), 'backups', 'checkpoint_2026-12-28');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupPath = path.join(backupDir, 'pre_10_brand_images_backup.json');
  fs.writeFileSync(
    backupPath,
    JSON.stringify({ capturedAt: new Date().toISOString(), rows: existing }, null, 2),
  );
  console.log(`Backed up ${existing.length} product rows to ${backupPath}`);

  const byId = new Map(existing.map((row) => [row.id, row]));
  const updated: Array<{ id: string; title: string; oldUrl: string | null; newUrl: string }> = [];

  for (const rep of REPLACEMENTS) {
    const row = byId.get(rep.id);
    if (!row) {
      console.warn(`SKIP missing product id in DB: ${rep.id}`);
      continue;
    }

    const curLocks = Array.isArray(row.lockedFields) ? row.lockedFields.map(String) : [];
    const nextLocks = Array.from(new Set([...curLocks, 'imageUrl', 'images']));

    let nextTiers = row.wholesaleTiers as Record<string, unknown> | unknown[] | null;
    if (nextTiers && !Array.isArray(nextTiers) && Array.isArray((nextTiers as Record<string, unknown>).variants)) {
      const variants = ((nextTiers as Record<string, unknown>).variants as Array<Record<string, unknown>>).map((v) => {
        if (v && typeof v === 'object' && ('image' in v || 'imageUrl' in v)) {
          return {
            ...v,
            ...(typeof v.image === 'string' ? { image: rep.newUrl } : {}),
            ...(typeof v.imageUrl === 'string' ? { imageUrl: rep.newUrl } : {}),
          };
        }
        return v;
      });
      nextTiers = { ...nextTiers, variants };
    }

    await prisma.product.update({
      where: { id: rep.id },
      data: {
        imageUrl: rep.newUrl,
        images: [rep.newUrl],
        lockedFields: nextLocks,
        ...(nextTiers !== row.wholesaleTiers ? { wholesaleTiers: nextTiers as any } : {}),
      },
    });

    updated.push({
      id: rep.id,
      title: row.title,
      oldUrl: row.imageUrl,
      newUrl: rep.newUrl,
    });
    console.log(`UPDATED ${rep.id} | ${row.title} | ${row.imageUrl} -> ${rep.newUrl}`);
  }

  console.log(`\nTotal DB images updated: ${updated.length}/${REPLACEMENTS.length}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
