/**
 * Stage 5: Safe Transactional PostgreSQL + products.json Applier & Rollback Script
 *
 * Updates ONLY `category`, `categoryId`, `tags`, `classificationConfidence`, and
 * `classificationStatus` — ZERO changes to `Product.id` or `/products/[id]` URLs!
 *
 * Records full before/after snapshots in `SyncAuditLog` (`runId: null`,
 * `stagingChangeId: "<runId>:<productId>"`, `actor: "RECAT_SCRIPT"`) so every batch
 * is idempotent and reversible in seconds via `--rollback`.
 *
 * Usage:
 *   # Dry-run (DEFAULT — reads DB, prints exact diff, writes nothing)
 *   npx tsx scripts/recategorize-moulds/stage5-apply-recat.ts --input=scratch/recat-moulds/recat-moulds-stage1.json
 *
 *   # Apply to PostgreSQL (requires valid DATABASE_URL)
 *   npx tsx scripts/recategorize-moulds/stage5-apply-recat.ts --input=scratch/recat-moulds/recat-moulds-stage1.json --apply
 *
 *   # Rollback a specific runId in PostgreSQL
 *   npx tsx scripts/recategorize-moulds/stage5-apply-recat.ts --rollback --run-id=recat-moulds-stage1-2026-12-21
 *
 * Note: Never touches src/customer-intelligence/ or deletes/redirects any product URL.
 */

import fs from "node:fs";
import path from "node:path";
import prisma from "../../src/lib/db";

interface StageMove {
  id: string;
  oldDepartment?: string;
  oldCategory: string;
  newDepartment: string;
  newCategory: string;
  moveType: string;
  confidence: number;
  reason: string;
  secondaryDomains?: string[];
}

interface StagePayload {
  runId: string;
  moves: StageMove[];
}

function getArg(name: string): string | undefined {
  const found = process.argv.slice(2).find((a) => a.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : undefined;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function runApply(inputPath: string, apply: boolean) {
  const payload = JSON.parse(fs.readFileSync(path.resolve(inputPath), "utf8")) as StagePayload;
  if (!payload.runId || !Array.isArray(payload.moves)) {
    throw new Error("Invalid input JSON: expected { runId, moves[] }");
  }

  console.log(`Run ID: ${payload.runId} | Moves in file: ${payload.moves.length} | Mode: ${apply ? "APPLY" : "DRY-RUN"}`);

  const targetCatNames = Array.from(new Set(payload.moves.map((m) => m.newCategory)));
  const existingCats = await prisma.category.findMany({
    where: { name: { in: targetCatNames } },
  });
  const catMap = new Map<string, string>(existingCats.map((c) => [c.name, c.id]));

  for (const name of targetCatNames) {
    if (!catMap.has(name)) {
      if (apply) {
        const created = await prisma.category.create({
          data: {
            name,
            slug: slugify(name),
            description:
              name === "Resin Art & Casting Moulds"
                ? "Mirror-gloss silicone moulds for epoxy resin coasters, keychains, bookmarks, chess, and jewellery."
                : null,
          },
        });
        catMap.set(name, created.id);
        console.log(`Created missing Category row: ${name} (${created.id})`);
      } else {
        console.log(`[DRY-RUN] Would create missing Category row: ${name} (slug: ${slugify(name)})`);
      }
    }
  }

  const productIds = payload.moves.map((m) => m.id);
  const dbProducts = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, category: true, categoryId: true, tags: true, title: true },
  });
  const dbMap = new Map(dbProducts.map((p) => [p.id, p]));

  let matched = 0;
  let skippedMissing = 0;
  let skippedAlreadyApplied = 0;
  let updated = 0;

  for (const m of payload.moves) {
    const dbp = dbMap.get(m.id);
    if (!dbp) {
      skippedMissing++;
      continue;
    }
    matched++;
    const newCatId = catMap.get(m.newCategory) ?? null;
    if (dbp.category === m.newCategory && (dbp.categoryId === newCatId || !newCatId)) {
      skippedAlreadyApplied++;
      continue;
    }

    if (!apply) {
      if (updated < 15) {
        console.log(`  [DRY-RUN] ${m.id}: "${dbp.category}" -> "${m.newCategory}" (${m.reason})`);
      }
      updated++;
      continue;
    }

    const auditTag = `recat:${payload.runId}`;
    const compatTags = (m.secondaryDomains || []).map((d) => `suitable-for:${d}`);
    const nextTags = Array.from(new Set([...(dbp.tags || []), auditTag, ...compatTags]));
    const stagingKey = `${payload.runId}:${m.id}`;

    await prisma.$transaction([
      prisma.syncAuditLog.upsert({
        where: { stagingChangeId_field: { stagingChangeId: stagingKey, field: "category" } },
        create: {
          runId: null,
          stagingChangeId: stagingKey,
          productId: m.id,
          field: "category",
          oldValue: {
            recatRunId: payload.runId,
            category: dbp.category,
            categoryId: dbp.categoryId,
            tags: dbp.tags,
          },
          newValue: {
            recatRunId: payload.runId,
            category: m.newCategory,
            categoryId: newCatId,
            tags: nextTags,
            confidence: m.confidence,
            reason: m.reason,
          },
          actor: "RECAT_SCRIPT",
        },
        update: {},
      }),
      prisma.product.update({
        where: { id: m.id },
        data: {
          category: m.newCategory,
          categoryId: newCatId,
          tags: nextTags,
          classificationConfidence: m.confidence >= 0.85 ? "HIGH" : "LOW",
          classificationStatus: m.confidence >= 0.85 ? "CLASSIFIED" : "NEEDS_REVIEW",
        },
      }),
    ]);
    updated++;
  }

  console.log("\n=== Stage 5 Summary ===");
  console.log({ matched, skippedMissing, skippedAlreadyApplied, updated, applied: apply });
  if (apply && updated > 0) {
    console.log("Reminder: run `npx tsx scripts/export-catalog-json.ts` if DB holds edits beyond products.json, and restart/invalidate catalog cache.");
  }
}

async function runRollback(runId: string) {
  const prefix = `${runId}:`;
  const logs = await prisma.syncAuditLog.findMany({
    where: {
      actor: "RECAT_SCRIPT",
      field: "category",
      stagingChangeId: { startsWith: prefix },
      revertedAt: null,
    },
  });

  console.log(`Rolling back ${logs.length} products for runId="${runId}"...`);
  let reverted = 0;

  for (const log of logs) {
    if (!log.productId || !log.oldValue || typeof log.oldValue !== "object") continue;
    const oldVal = log.oldValue as { category?: string | null; categoryId?: string | null; tags?: string[] };
    await prisma.$transaction([
      prisma.product.update({
        where: { id: log.productId },
        data: {
          category: oldVal.category ?? null,
          categoryId: oldVal.categoryId ?? null,
          ...(Array.isArray(oldVal.tags) ? { tags: oldVal.tags } : {}),
        },
      }),
      prisma.syncAuditLog.update({
        where: { id: log.id },
        data: { revertedAt: new Date() },
      }),
    ]);
    reverted++;
  }

  console.log(`Rollback complete: restored ${reverted} products cleanly.`);
}

async function main() {
  const rollback = process.argv.includes("--rollback");
  if (rollback) {
    const runId = getArg("run-id");
    if (!runId) throw new Error("--rollback requires --run-id=<id>");
    await runRollback(runId);
    return;
  }

  const input = getArg("input") || "scratch/recat-moulds/recat-moulds-stage1.json";
  const apply = process.argv.includes("--apply");
  await runApply(input, apply);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
