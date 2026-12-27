import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
dotenv.config();
import prisma from '../src/lib/db';

async function main() {
  const ROOT = process.cwd();
  const backupPath = path.join(ROOT, 'backups/checkpoint_2026-12-28/pre_final_audit_products.json');
  const backupData = JSON.parse(fs.readFileSync(backupPath, 'utf-8'));
  const oldById = new Map<string, any>(backupData.products.map((p: any) => [p.id, p]));

  const cats = await prisma.category.findMany();
  const catIdByName = new Map(cats.map((c) => [c.name, c.id]));

  // 1. Fix the 6 non-R&D items placed in Car Diffuser Bases
  const catFixes: Array<[string, string]> = [
    ['8049', 'Perfume Bases'],
    ['8048', 'Perfume Bases'],
    ['2782', 'Perfume Bases'],
    ['5324', 'Diffuser Bottles & Reed Sticks'],
    ['2640', 'Diffuser Bottles & Reed Sticks'],
    ['2615', 'Diffuser Bottles & Reed Sticks'],
  ];
  for (const [id, cat] of catFixes) {
    await prisma.product.update({
      where: { id },
      data: { category: cat, categoryId: catIdByName.get(cat) || null },
    });
  }
  console.log('[Fix] Realigned 6 diffuser/base SKUs out of R&D Car Diffuser Bases.');

  // 2. Restore valid pre-existing suitable-for: tags merged cleanly with new tags
  const currentRows = await prisma.product.findMany({
    where: { status: 'PUBLISHED', isActive: true },
    select: { id: true, tags: true },
  });

  const toUpdate: Array<{ id: string; tags: string[] }> = [];
  for (const row of currentRows) {
    const oldRow = oldById.get(row.id);
    if (!oldRow || !Array.isArray(oldRow.tags)) continue;
    const oldSuitable = oldRow.tags.filter((t: string) => String(t).toLowerCase().startsWith('suitable-for:'));
    if (oldSuitable.length === 0) continue;

    const curTags = Array.isArray(row.tags) ? row.tags : [];
    const curSet = new Set(curTags);
    let added = false;
    for (const st of oldSuitable) {
      if (!curSet.has(st)) {
        curSet.add(st);
        added = true;
      }
    }
    if (added) {
      toUpdate.push({ id: row.id, tags: Array.from(curSet) });
    }
  }

  console.log(`[Fix] Restoring preserved suitable-for tags on ${toUpdate.length} SKUs in batches of 40...`);
  for (let i = 0; i < toUpdate.length; i += 40) {
    const chunk = toUpdate.slice(i, i + 40);
    await Promise.all(
      chunk.map((item) =>
        prisma.product.update({
          where: { id: item.id },
          data: { tags: item.tags },
        })
      )
    );
  }
  console.log('[Fix] Completed suitable-for preservation.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
