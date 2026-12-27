import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
dotenv.config();
import prisma from '../src/lib/db';

const READYMADE_IDS = [
  '8054', '8059', '8061', '8065', '8067', '8069', '8075',
  '8080', '8082', '8086', '8088', '8090', '8102', '8112',
];

async function main() {
  const pjPath = path.join(process.cwd(), 'src/lib/data/products.json');
  const pj = JSON.parse(fs.readFileSync(pjPath, 'utf-8')) as Array<Record<string, any>>;
  const pjMap = new Map(pj.map((p) => [String(p.id), p]));

  const dbRows = await prisma.product.findMany({
    where: { id: { in: READYMADE_IDS } },
    select: { id: true, imageUrl: true, images: true, wholesaleTiers: true },
  });

  for (const row of dbRows) {
    const pJson = pjMap.get(row.id);
    const preferredImg = String(pJson?.image || row.imageUrl || '');
    const publicRel = preferredImg.replace(/^\/+/, '');
    if (!preferredImg || !fs.existsSync(path.join(process.cwd(), 'public', publicRel))) {
      console.warn(`[Warn] Image not on disk for ${row.id}: ${preferredImg}`);
      continue;
    }

    const wt = row.wholesaleTiers;
    let nextWt = wt;
    if (wt && !Array.isArray(wt) && typeof wt === 'object') {
      const obj = wt as Record<string, any>;
      if (Array.isArray(obj.variants)) {
        nextWt = {
          ...obj,
          variants: obj.variants.map((v: any) => ({ ...v, image: preferredImg })),
        };
      }
    }

    await prisma.product.update({
      where: { id: row.id },
      data: {
        imageUrl: preferredImg,
        images: [preferredImg],
        wholesaleTiers: nextWt as any,
      },
    });
    console.log(`[SyncImg] Synced ${row.id} -> ${preferredImg}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
