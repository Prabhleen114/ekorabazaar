import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import prisma from '../src/lib/db';
import { exportCatalogJson } from './export-catalog-json';

dotenv.config({ path: '.env.local' });
dotenv.config();

const BACKUP_DIR = path.join(process.cwd(), 'backups', 'checkpoint_2026-12-27');
const TARGET_IDS = ['4253','281','2075','3605','5859','7053','949','7','3997','6685','3675','4664','5185','6165'];

async function main() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const snap = await pool.query(`SELECT * FROM "Product" WHERE id = ANY($1::text[])`, [TARGET_IDS]);
    const backupPath = path.join(BACKUP_DIR, 'pre_owner_14_skus_backup.json');
    fs.writeFileSync(backupPath, JSON.stringify({ capturedAt: new Date().toISOString(), rows: snap.rows }, null, 2));
    console.log(`[Backup] Saved ${snap.rows.length} rows -> ${backupPath}`);

    const byId = new Map<string, any>(snap.rows.map((r: any) => [String(r.id), r]));
    const lockWith = (id: string, fields: string[]) => {
      const cur = Array.isArray(byId.get(id)?.lockedFields) ? byId.get(id).lockedFields : [];
      return Array.from(new Set([...cur, ...fields]));
    };

    // Simple weight-only updates
    const simpleWeights: Array<{ id: string; weightKg: number; stock?: number; supplierAvailable?: boolean }> = [
      { id: '4253', weightKg: 0.55 },
      { id: '2075', weightKg: 0.05 },
      { id: '3605', weightKg: 1.0 },
      { id: '5859', weightKg: 1.5 },
      { id: '7053', weightKg: 0.1 },
      { id: '7', weightKg: 0.1 },
      { id: '6685', weightKg: 0.1 },
      { id: '4664', weightKg: 0.2 },
      { id: '5185', weightKg: 0.02, stock: Math.max(50, Number(byId.get('5185')?.stock || 0)), supplierAvailable: true },
      { id: '6165', weightKg: 0.25, stock: Math.max(50, Number(byId.get('6165')?.stock || 0)), supplierAvailable: true },
    ];

    for (const u of simpleWeights) {
      await prisma.product.update({
        where: { id: u.id },
        data: {
          weightKg: u.weightKg,
          ...(u.stock !== undefined ? { stock: u.stock } : {}),
          ...(u.supplierAvailable !== undefined ? { supplierAvailable: u.supplierAvailable } : {}),
          lockedFields: lockWith(u.id, ['weightKg']),
        },
      });
      console.log(`Updated ${u.id}: weightKg=${u.weightKg}${u.stock !== undefined ? `, stock=${u.stock}, supplierAvailable=${u.supplierAvailable}` : ''}`);
    }

    // 281 — Moroccan Nila Powder / Blue Indigo (CATALOG -> PAISE, Jindeal + 40%)
    await prisma.product.update({
      where: { id: '281' },
      data: {
        weightKg: 0.1,
        price: 34900,
        customerPrice: 34900,
        stock: 500,
        supplierAvailable: true,
        wholesaleTiers: {
          unit: 'Pack',
          currency: 'PAISE',
          tiers: [],
          variants: [
            { size: '50 gm', price: 34900, weightKg: 0.1, stock: 500, inStock: true, tiers: [] },
            { size: '200 gm', price: 118900, weightKg: 0.4, stock: 500, inStock: true, tiers: [] },
            { size: '500 gm', price: 237900, weightKg: 0.7, stock: 500, inStock: true, tiers: [] },
            { size: '1 kg', price: 419900, weightKg: 1.1, stock: 500, inStock: true, tiers: [] },
          ],
        },
        lockedFields: lockWith('281', ['weightKg', 'price', 'customerPrice', 'wholesaleTiers']),
      },
    });
    console.log('Updated 281: 4 Jindeal +40% variants (₹349/₹1,189/₹2,379/₹4,199), weightKg=0.1');

    // 949 — Pure Sandalwood Botanical Powder (CATALOG -> PAISE, Jindeal + 40%, NEW studio webp!)
    const img949 = '/images/products/pure-sandalwood-botanical-powder.webp';
    await prisma.product.update({
      where: { id: '949' },
      data: {
        weightKg: 0.15,
        price: 6900,
        customerPrice: 6900,
        stock: 500,
        supplierAvailable: true,
        imageUrl: img949,
        images: [img949],
        wholesaleTiers: {
          unit: 'Pack',
          currency: 'PAISE',
          tiers: [],
          variants: [
            { size: '50 gm', price: 6900, weightKg: 0.15, stock: 500, inStock: true, image: img949, tiers: [] },
            { size: '100 gm', price: 13900, weightKg: 0.15, stock: 500, inStock: true, image: img949, tiers: [] },
            { size: '200 gm', price: 25100, weightKg: 0.5, stock: 500, inStock: true, image: img949, tiers: [] },
            { size: '500 gm', price: 41900, weightKg: 0.7, stock: 500, inStock: true, image: img949, tiers: [] },
            { size: '1 kg', price: 69900, weightKg: 1.5, stock: 500, inStock: true, image: img949, tiers: [] },
          ],
        },
        lockedFields: lockWith('949', ['weightKg', 'price', 'customerPrice', 'wholesaleTiers', 'imageUrl', 'images']),
      },
    });
    console.log('Updated 949: NEW Ekora studio webp + 5 Jindeal +40% variants (₹69/₹139/₹251/₹419/₹699)');

    // 3997 — Brass Lotus 3 Inches Metal Urli (SCRAPER -> INR, 150gm, Star & Round variants)
    await prisma.product.update({
      where: { id: '3997' },
      data: {
        weightKg: 0.15,
        wholesaleTiers: {
          unit: 'Piece',
          currency: 'INR',
          tiers: [],
          variants: [
            { size: 'Star', price: 136, weightKg: 0.15, stock: 50, inStock: true, tiers: [] },
            { size: 'Round', price: 136, weightKg: 0.15, stock: 50, inStock: true, tiers: [] },
          ],
        },
        lockedFields: lockWith('3997', ['weightKg', 'wholesaleTiers']),
      },
    });
    console.log('Updated 3997: weightKg=0.15, variants=[Star, Round] at ₹136');

    // 3675 — Apple Green Agate (SCRAPER -> INR, 100gm variant marked OUT OF STOCK)
    await prisma.product.update({
      where: { id: '3675' },
      data: {
        weightKg: 0.1,
        stock: 0,
        supplierAvailable: false,
        wholesaleTiers: {
          unit: 'Pack',
          currency: 'INR',
          tiers: [],
          variants: [
            { size: '100 gm', price: 98, weightKg: 0.1, stock: 0, inStock: false, tiers: [] },
          ],
        },
        lockedFields: lockWith('3675', ['weightKg', 'wholesaleTiers', 'stock']),
      },
    });
    console.log('Updated 3675: weightKg=0.1, variant=100 gm marked Out of Stock');

    // Re-export products.json so storefront & JSON fallback match DB 1:1
    console.log('\nRe-exporting src/lib/data/products.json...');
    const count = await exportCatalogJson();
    console.log(`Exported ${count} active products.`);
  } finally {
    await pool.end();
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
