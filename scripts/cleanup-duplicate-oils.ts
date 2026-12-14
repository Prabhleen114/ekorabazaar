import 'dotenv/config';
import prisma from '../src/lib/db';
import { OIL_DUPLICATE_MAPPINGS } from '../src/lib/product-redirects';

const apply = process.argv.includes('--apply');

async function main() {
  const duplicateIds = Array.from(new Set(OIL_DUPLICATE_MAPPINGS.map((m) => m.deprecatedId)));
  const canonicalIds = new Set(OIL_DUPLICATE_MAPPINGS.map((m) => m.canonicalId));

  // Safety guard: never allow any canonical Ekora original ID in the delete set.
  const overlap = duplicateIds.filter((id) => canonicalIds.has(id));
  if (overlap.length > 0) {
    throw new Error(`SAFETY ABORT: IDs appear as both duplicate and canonical: ${overlap.join(', ')}`);
  }

  const found = await prisma.product.findMany({
    where: { id: { in: duplicateIds } },
    select: { id: true, title: true, category: true, source: true },
  });

  console.log(`Checked ${duplicateIds.length} deprecated oil duplicate IDs.`);
  console.log(`Found ${found.length} matching rows currently in PostgreSQL.`);

  if (found.length === 0) {
    console.log('Nothing to delete.');
    return;
  }

  for (const row of found.slice(0, 20)) {
    console.log(`  - [${row.source}] ${row.id}: ${row.title}`);
  }
  if (found.length > 20) {
    console.log(`  ... and ${found.length - 20} more.`);
  }

  if (!apply) {
    console.log('\nDry run complete. Re-run with --apply to permanently delete these rows.');
    return;
  }

  const idsToDelete = found.map((r) => r.id);
  const result = await prisma.$transaction(async (tx) => {
    const pcr = await tx.priceChangeRequest.deleteMany({
      where: { productId: { in: idsToDelete } },
    });
    const prod = await tx.product.deleteMany({
      where: { id: { in: idsToDelete } },
    });
    return { priceChangeRequestsDeleted: pcr.count, productsDeleted: prod.count };
  });

  console.log(
    `Deleted ${result.productsDeleted} duplicate Product row(s) and ${result.priceChangeRequestsDeleted} PriceChangeRequest row(s).`
  );
}

main()
  .catch((err) => {
    console.error('Cleanup failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => {});
  });
