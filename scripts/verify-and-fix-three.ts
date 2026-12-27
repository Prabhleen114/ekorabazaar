import dotenv from 'dotenv';
dotenv.config();
import prisma from '../src/lib/db';

async function main() {
  const rows = await prisma.product.findMany({
    where: { id: { in: ['5324', '2640', '2615'] } },
    select: { id: true, title: true, category: true, categoryId: true },
  });
  console.log('BEFORE DB:', rows);

  const cats = await prisma.category.findMany();
  const catMap = new Map(cats.map((c) => [c.name, c.id]));
  const diffId = catMap.get('Diffuser Bottles & Reed Sticks');
  if (diffId) {
    for (const r of rows) {
      await prisma.product.update({
        where: { id: r.id },
        data: { category: 'Diffuser Bottles & Reed Sticks', categoryId: diffId },
      });
    }
    console.log('UPDATED 5324/2640/2615 to Diffuser Bottles & Reed Sticks:', diffId);
  }

  const pubCount = await prisma.product.count({ where: { status: 'PUBLISHED', isActive: true } });
  const rmCount = await prisma.product.count({
    where: {
      status: 'PUBLISHED',
      isActive: true,
      category: { in: ['Scented Reed Diffuser Bases', 'Car Diffuser Bases', 'Ready-to-Use Attars'] },
    },
  });
  console.log('LIVE DB COUNTS:', { pubCount, rmCount });
}
main().finally(() => prisma.$disconnect());
