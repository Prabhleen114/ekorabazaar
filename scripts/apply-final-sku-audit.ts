import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
dotenv.config();
import prisma from '../src/lib/db';

interface PlanRecord {
  id: string;
  oldCategory: string;
  newCategory: string;
  oldTitle: string;
  newTitle: string;
  titleChanged: boolean;
  descriptionUpdated: boolean;
  newDescription: string | null;
  auditDomain: string;
  auditSubdomain: string;
  candidateApplications: string;
  publicationDecision: string;
  optionDisplaySummary: string | null;
  variantUnitUpdates: Array<{
    variantId: string | null;
    variantIndex: number | null;
    currentOption: string | null;
    proposedDisplay: string;
    purchaseType: string | null;
    checkoutDecision: string | null;
  }>;
  derivedTags: string[];
  fixedWeightKg: number | null;
  fixedImage: string | null;
}

const GARBAGE_LEGACY_TAGS = new Set([
  'silicone mold',
  'diy craft',
  'baking tool',
  'reusable',
  'food grade',
  'food-grade',
]);

function deriveBasePackagingUnit(rec: PlanRecord): string | null {
  const baseOpt = rec.variantUnitUpdates.find(
    (v) => v.variantIndex === 0 || String(v.currentOption || '').trim().toLowerCase() === 'none' || !v.currentOption
  );
  const candidate = baseOpt?.proposedDisplay || rec.optionDisplaySummary || '';
  if (!candidate) return null;
  // Clean "1 × 100 ml" or "1 mould" -> skip ambiguous summaries with multiple options separated by ";" or "|"
  if (candidate.includes(';') || candidate.includes('|') || candidate.length > 42) {
    // Try single base token if present
    const first = candidate.split(/[;|]/)[0]?.trim();
    if (first && first.length <= 36 && !/unverified|verify|on request/i.test(first)) {
      return first;
    }
    return null;
  }
  if (/unverified|verify|on request/i.test(candidate)) return null;
  return candidate;
}

async function main() {
  const ROOT = process.cwd();
  const planPath = path.join(ROOT, 'docs/audit/sku-reconciliation-plan.json');
  const planJson = JSON.parse(fs.readFileSync(planPath, 'utf-8'));
  const records: Record<string, PlanRecord> = planJson.records || {};
  const recordIds = Object.keys(records);

  console.log(`[AuditApply] Loaded ${recordIds.length} SKU reconciliation plans.`);

  // 1. Pre-migration PostgreSQL snapshot backup
  const backupDir = path.join(ROOT, 'backups/checkpoint_2026-12-28');
  fs.mkdirSync(backupDir, { recursive: true });
  const dbCategories = await prisma.category.findMany();
  const dbProducts = await prisma.product.findMany({
    where: { id: { in: recordIds } },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      categoryId: true,
      tags: true,
      weightKg: true,
      imageUrl: true,
      wholesaleTiers: true,
      adminManaged: true,
      lockedFields: true,
    },
  });

  const backupPath = path.join(backupDir, 'pre_final_audit_products.json');
  if (!fs.existsSync(backupPath)) {
    fs.writeFileSync(
      backupPath,
      JSON.stringify({ categories: dbCategories, products: dbProducts }, null, 2),
      'utf-8'
    );
    console.log(`[AuditApply] Saved backup snapshot of ${dbProducts.length} products to ${backupPath}`);
  } else {
    console.log(`[AuditApply] Backup already exists at ${backupPath}, keeping initial pre-migration snapshot.`);
  }

  // 2. Ensure new clean Categories exist in PostgreSQL Category table
  const requiredNewCategories = [
    {
      name: 'Decor & Accessories',
      slug: 'decor-accessories',
      description: 'Brass & metal urlis, candle holders, stones, sea shells, and decorative craft embellishments.',
    },
    {
      name: 'DIY & Starter Kits',
      slug: 'diy-craft-kits',
      description: 'Curated DIY concrete casting kits, candle making starter kits, and painting activity sets.',
    },
  ];
  for (const catDef of requiredNewCategories) {
    await prisma.category.upsert({
      where: { slug: catDef.slug },
      update: { name: catDef.name, description: catDef.description },
      create: { name: catDef.name, slug: catDef.slug, description: catDef.description },
    });
  }

  const allCats = await prisma.category.findMany();
  const catIdByName = new Map<string, string>();
  for (const c of allCats) {
    catIdByName.set(c.name.toLowerCase(), c.id);
  }

  // 3. Apply verified SKU updates in safe concurrent chunks of 40
  const dbById = new Map(dbProducts.map((p) => [p.id, p]));
  const BATCH_SIZE = 40;
  let updatedCount = 0;
  let catMovedCount = 0;
  let fkFixedCount = 0;
  let titleFixedCount = 0;
  let descFixedCount = 0;
  let weightFixedCount = 0;
  let unitFixedCount = 0;
  let imgFixedCount = 0;
  const trackerRows: Array<Record<string, unknown>> = [];

  for (let i = 0; i < recordIds.length; i += BATCH_SIZE) {
    const batchIds = recordIds.slice(i, i + BATCH_SIZE);
    const ops: Array<ReturnType<typeof prisma.product.update>> = [];

    for (const pid of batchIds) {
      const rec = records[pid];
      const cur = dbById.get(pid);
      if (!cur) continue;

      const locked = new Set(Array.isArray(cur.lockedFields) ? cur.lockedFields : []);
      const respectAdmin = cur.adminManaged === true;
      const updateData: Record<string, unknown> = {};
      const actions: string[] = [];

      // Category + FK check
      const targetCat = (respectAdmin && locked.has('category')) ? (cur.category || rec.newCategory) : rec.newCategory;
      const targetCatId = catIdByName.get(targetCat.toLowerCase()) || null;
      if (targetCat !== cur.category) {
        updateData.category = targetCat;
        catMovedCount++;
        actions.push(`category:${cur.category}->${targetCat}`);
      }
      if (targetCatId && targetCatId !== cur.categoryId) {
        updateData.categoryId = targetCatId;
        fkFixedCount++;
        actions.push('categoryId:linked');
      }

      // Title cleanup (respect lockedFields)
      if (rec.titleChanged && !(respectAdmin && locked.has('title')) && rec.newTitle && rec.newTitle !== cur.title) {
        updateData.title = rec.newTitle;
        titleFixedCount++;
        actions.push('title:cleaned');
      }

      // Description cleanup (respect lockedFields)
      if (
        rec.descriptionUpdated &&
        rec.newDescription &&
        !(respectAdmin && locked.has('description')) &&
        rec.newDescription !== cur.description
      ) {
        updateData.description = rec.newDescription;
        descFixedCount++;
        actions.push('description:cleaned');
      }

      // Weight fix for below-stated-net-mass items
      if (rec.fixedWeightKg && !locked.has('weightKg') && Number(cur.weightKg || 0) < rec.fixedWeightKg) {
        updateData.weightKg = rec.fixedWeightKg;
        weightFixedCount++;
        actions.push(`weightKg:${cur.weightKg}->${rec.fixedWeightKg}`);
      }

      // Broken external 404 image fallback (respect locked media)
      if (rec.fixedImage && !locked.has('imageUrl') && cur.imageUrl !== rec.fixedImage) {
        updateData.imageUrl = rec.fixedImage;
        imgFixedCount++;
        actions.push('imageUrl:404_fallback');
      }

      // Packaging unit metadata into wholesaleTiers.unit (never overwriting locked wholesaleTiers prices!)
      const cleanBaseUnit = deriveBasePackagingUnit(rec);
      if (cleanBaseUnit && !(respectAdmin && locked.has('wholesaleTiers'))) {
        const rawWt = cur.wholesaleTiers;
        if (rawWt && !Array.isArray(rawWt) && typeof rawWt === 'object') {
          const objWt = rawWt as Record<string, unknown>;
          const curUnit = String(objWt.unit || '').trim().toLowerCase();
          if (!curUnit || curUnit === 'unit' || curUnit === 'default') {
            updateData.wholesaleTiers = { ...objWt, unit: cleanBaseUnit };
            unitFixedCount++;
            actions.push(`unit:${cleanBaseUnit}`);
          }
        } else if (Array.isArray(rawWt)) {
          // Only attach structured object wrapper if non-empty unit and existing array doesn't carry unit
          updateData.wholesaleTiers = { tiers: rawWt, unit: cleanBaseUnit };
          unitFixedCount++;
          actions.push(`unit:${cleanBaseUnit}`);
        } else if (rawWt == null) {
          updateData.wholesaleTiers = { unit: cleanBaseUnit };
          unitFixedCount++;
          actions.push(`unit:${cleanBaseUnit}`);
        }
      }

      // Multi-domain / suitable-for / application tags (preserve meaningful non-garbage tags, replace stale domain:/subdomain:)
      const existingTags = Array.isArray(cur.tags) ? cur.tags : [];
      const preserved = existingTags.filter((t) => {
        const low = String(t).toLowerCase().trim();
        if (!low) return false;
        if (GARBAGE_LEGACY_TAGS.has(low) && !targetCat.toLowerCase().includes('mould') && !targetCat.toLowerCase().includes('mold') && !targetCat.toLowerCase().includes('food')) {
          return false;
        }
        if (low.startsWith('domain:') || low.startsWith('subdomain:') || low.startsWith('suitable-for:') || low.startsWith('app:')) {
          return false;
        }
        return true;
      });
      const mergedTags = Array.from(new Set([...preserved, ...rec.derivedTags]));
      const curTagSig = existingTags.join('|');
      const nextTagSig = mergedTags.join('|');
      if (curTagSig !== nextTagSig && !locked.has('tags')) {
        updateData.tags = mergedTags;
        actions.push('tags:multi_domain_enriched');
      }

      if (Object.keys(updateData).length > 0) {
        updatedCount++;
        ops.push(
          prisma.product.update({
            where: { id: pid },
            data: updateData,
          })
        );
      }

      trackerRows.push({
        skuId: pid,
        oldCategory: cur.category,
        newCategory: targetCat,
        auditDomain: rec.auditDomain,
        auditSubdomain: rec.auditSubdomain,
        oldTitle: cur.title,
        newTitle: updateData.title || cur.title,
        publicationDecision: rec.publicationDecision,
        actions: actions.length > 0 ? actions : ['verified_no_db_mutation'],
        validationStatus: 'APPLIED_DB',
      });
    }

    if (ops.length > 0) {
      await Promise.all(ops);
    }
    if ((i / BATCH_SIZE) % 10 === 0 || i + BATCH_SIZE >= recordIds.length) {
      console.log(
        `[AuditApply] Processed ${Math.min(i + BATCH_SIZE, recordIds.length)}/${recordIds.length} SKUs (updated DB rows so far: ${updatedCount})...`
      );
    }
  }

  // 4. Write SKU reconciliation ledger
  const trackerPath = path.join(ROOT, 'docs/audit/ekora-sku-audit-reconciliation-tracker.json');
  fs.writeFileSync(
    trackerPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totals: {
          evaluated: recordIds.length,
          dbRowsUpdated: updatedCount,
          categoryMoved: catMovedCount,
          categoryFkLinked: fkFixedCount,
          titleCleaned: titleFixedCount,
          descriptionCleaned: descFixedCount,
          weightFixed: weightFixedCount,
          unitEnriched: unitFixedCount,
          brokenImageFixed: imgFixedCount,
        },
        skus: trackerRows,
      },
      null,
      2
    ),
    'utf-8'
  );

  console.log('[AuditApply] COMPLETE:', {
    evaluated: recordIds.length,
    dbRowsUpdated: updatedCount,
    catMovedCount,
    fkFixedCount,
    titleFixedCount,
    descFixedCount,
    weightFixedCount,
    unitFixedCount,
    imgFixedCount,
  });
}

main()
  .catch((err) => {
    console.error('[AuditApply] FATAL:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
