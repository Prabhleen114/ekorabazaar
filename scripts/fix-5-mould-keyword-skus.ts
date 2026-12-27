import dotenv from 'dotenv';
dotenv.config();
import prisma from '../src/lib/db';

async function main() {
  const cats = await prisma.category.findMany();
  const catIdByName = new Map(cats.map((c) => [c.name, c.id]));

  const updates: Array<{ id: string; title?: string; category?: string }> = [
    {
      id: '0b84c86d-39b0-4c61-bc8b-f53d08fd1b16',
      title: 'Star Wooden Bowl for Candles – 5 Inch Rustic Candle & Decor Vessel',
      category: 'Candle Jars & Containers',
    },
    {
      id: '5186',
      title: 'Glue Gun with 2 Glue Sticks',
      category: 'Studio Equipment',
    },
    {
      id: '7048',
      title: 'Silicone Putty for Mould Making',
      category: 'Resin & Concrete Craft',
    },
    {
      id: '1454',
      title: 'European Style Decorative Flower Pot & Vase Silicone Mould',
      category: 'Eco-Resin & Stone Moulds',
    },
  ];

  for (const u of updates) {
    const data: Record<string, unknown> = {};
    if (u.title) data.title = u.title;
    if (u.category) {
      data.category = u.category;
      data.categoryId = catIdByName.get(u.category) || null;
    }
    await prisma.product.update({ where: { id: u.id }, data });
    console.log('[Fix5] Updated SKU', u.id, data);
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
