import dotenv from 'dotenv';
import { Pool } from 'pg';
import prisma from '../src/lib/db';

dotenv.config({ path: '.env.local' });
dotenv.config();

const EXPLICIT_WEIGHTS: Array<{ id: string; weightKg: number; reason: string }> = [
  { id: '4467', weightKg: 1.0, reason: 'Explicit title: Citric Acid - 1kg/L' },
  { id: '5546', weightKg: 0.5, reason: 'Explicit title: Isopropyl Myristate (IPM) - 500g/ml' },
  { id: '7540', weightKg: 1.0, reason: 'Explicit title: Transparent Hand Wash Base 1kg' },
  { id: '6128', weightKg: 0.1, reason: 'Explicit title unit: 100g Sea Shells' },
  { id: '6133', weightKg: 0.1, reason: 'Explicit title unit: 100g Spiral Sea Shells' },
  { id: '6309', weightKg: 0.1, reason: 'Explicit title: Pearls Moti 100GRAM' },
];

const REMAINING_15 = ['4253','281','2075','3605','5859','7053','949','7','cf343f67-4674-476a-ad10-4484c8744125','3997','6685','3675','4664','5185','6165'];

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    // 1. Verify houseTransferINR column is absent before marking migration resolved
    const colCheck = await pool.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'VariantFormulaLink' AND column_name = 'houseTransferINR'
    `);
    console.log('VariantFormulaLink.houseTransferINR exists?', colCheck.rows.length > 0);

    // 2. Check active Postgres connections
    const connCheck = await pool.query(`SELECT state, COUNT(*)::int AS cnt FROM pg_stat_activity WHERE datname = current_database() GROUP BY state`);
    console.log('Active DB connections:', connCheck.rows);

    // 3. Apply verified explicit weights (ONLY where weightKg is NULL/0!)
    let appliedWeights = 0;
    for (const w of EXPLICIT_WEIGHTS) {
      const upd = await prisma.product.updateMany({
        where: {
          id: w.id,
          OR: [{ weightKg: null }, { weightKg: { lte: 0 } }],
        },
        data: { weightKg: w.weightKg },
      });
      if (upd.count > 0) {
        appliedWeights += upd.count;
        console.log(`  SET weightKg=${w.weightKg} on ${w.id} (${w.reason})`);
      }
    }
    console.log(`Total verified weights applied: ${appliedWeights}`);

    // 4. Inspect SupplierProduct.rawPayload for remaining 15 missing-weight SKUs
    const spRows = await pool.query(`
      SELECT "productId", title, "rawPayload"
      FROM "SupplierProduct"
      WHERE "productId" = ANY($1::text[])
    `, [REMAINING_15]);
    console.log(`\nSupplierProduct rows found for remaining 15: ${spRows.rows.length}`);
    for (const r of spRows.rows) {
      const p = r.rawPayload || {};
      const wt = p.weight ?? p.variants?.[0]?.grams ?? p.variants?.[0]?.weight ?? null;
      console.log(`  ${r.productId} | wt=${wt} | ${String(r.title||'').slice(0,50)}`);
    }
  } finally {
    await pool.end();
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
