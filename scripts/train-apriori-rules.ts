import 'dotenv/config';
import { PrismaClient, ProductStatus } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import {
  CATEGORY_COMPANIONS,
  IMPULSE_MODEL_VERSION,
  getSilhouetteClusterKey,
  isEligibleImpulseCandidate,
} from '../src/lib/recommendations/impulse-engine';

const MAX_TRAINING_IMPULSE_INR = 1000;

async function main() {
  const conn = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!conn) throw new Error('DATABASE_URL not configured');

  const pool = new Pool({
    connectionString: conn,
    ssl: conn.includes('localhost') ? false : { rejectUnauthorized: false },
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  const nowMs = Date.now();
  const sixtyDaysAgoMs = nowMs - 60 * 24 * 60 * 60 * 1000;
  const sixMonthsAgoMs = nowMs - 180 * 24 * 60 * 60 * 1000;

  const [orders, leads, allImpulseProducts] = await Promise.all([
    prisma.order.findMany({
      where: { isSynthetic: false },
      select: {
        id: true,
        customerId: true,
        status: true,
        createdAt: true,
        items: { select: { productId: true, quantity: true } },
      },
    }),
    prisma.lead.findMany({
      select: { itemsSnapshot: true, updatedAt: true },
    }),
    prisma.product.findMany({
      where: {
        status: ProductStatus.PUBLISHED,
        isActive: true,
        supplierAvailable: true,
        stock: { gte: 2 },
        NOT: { imageUrl: '/og-image.jpg' },
      },
      select: {
        id: true,
        title: true,
        category: true,
        price: true,
        customerPrice: true,
        mrp: true,
        stock: true,
        wholesaleTiers: true,
        source: true,
        imageUrl: true,
        status: true,
        isActive: true,
        supplierAvailable: true,
      },
    }),
  ]);

  // 1. Build clean, eligibility-verified impulse pool
  const impulseMap = new Map<
    string,
    {
      id: string;
      title: string;
      category: string;
      priceINR: number;
      stock: number;
      silhouetteKey: string;
      orderVelocity: number;
      distinctBuyers: number;
    }
  >();

  for (const p of allImpulseProducts) {
    const check = isEligibleImpulseCandidate(
      { ...p, id: String(p.id), status: String(p.status) },
      { maxPriceINR: MAX_TRAINING_IMPULSE_INR, minStock: 3 }
    );
    if (!check.eligible) continue;
    const category = p.category || 'Supplies';
    impulseMap.set(String(p.id), {
      id: String(p.id),
      title: check.cleanTitle,
      category,
      priceINR: check.priceINR,
      stock: p.stock,
      silhouetteKey: getSilhouetteClusterKey(check.cleanTitle, category),
      orderVelocity: 0,
      distinctBuyers: 0,
    });
  }

  // 2. Mine real anonymized baskets weighted by recency & distinct buyers
  const weightedBaskets: Array<{ pids: string[]; weight: number; buyerKey?: string }> = [];
  const customerRepeatBuckets = new Map<string, Set<string>>();
  const productBuyerSets = new Map<string, Set<string>>();

  for (const o of orders) {
    const pids = Array.from(new Set(o.items.map((it) => String(it.productId))));
    const createdMs = new Date(o.createdAt).getTime();
    const recencyWeight = createdMs >= sixtyDaysAgoMs ? 1.5 : createdMs >= sixMonthsAgoMs ? 1.2 : 1.0;
    const paidBoost = ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(String(o.status)) ? 1.25 : 1.0;
    const weight = recencyWeight * paidBoost;
    const buyerKey = `c:${o.customerId}`;

    for (const pid of pids) {
      const cand = impulseMap.get(pid);
      if (cand) {
        cand.orderVelocity += weight;
        if (!productBuyerSets.has(pid)) productBuyerSets.set(pid, new Set());
        productBuyerSets.get(pid)!.add(buyerKey);
      }
      if (!customerRepeatBuckets.has(buyerKey)) customerRepeatBuckets.set(buyerKey, new Set());
      customerRepeatBuckets.get(buyerKey)!.add(pid);
    }

    if (pids.length >= 2) {
      weightedBaskets.push({ pids, weight, buyerKey });
    }
  }

  // Cross-order customer repeat journeys (captures follow-on purchases at lower weight)
  for (const [buyerKey, pidSet] of customerRepeatBuckets.entries()) {
    if (pidSet.size >= 2) {
      weightedBaskets.push({
        pids: Array.from(pidSet).slice(0, 12),
        weight: 0.75,
        buyerKey,
      });
    }
  }

  // Multi-item cart/payment-pending leads (lighter weight than completed orders)
  for (const l of leads) {
    const snap = Array.isArray(l.itemsSnapshot) ? (l.itemsSnapshot as Array<{ productId?: string }>) : [];
    const pids = Array.from(new Set(snap.map((s) => String(s?.productId || '')).filter(Boolean)));
    if (pids.length >= 2) {
      weightedBaskets.push({ pids, weight: 0.8 });
    }
  }

  for (const [pid, bSet] of productBuyerSets.entries()) {
    const cand = impulseMap.get(pid);
    if (cand) cand.distinctBuyers = bSet.size;
  }

  // Compute weighted Apriori item & pair frequencies
  const totalWeight = Math.max(1, weightedBaskets.reduce((s, b) => s + b.weight, 0));
  const itemWeightFreq = new Map<string, number>();
  const pairWeightFreq = new Map<string, number>();
  const pairRawCoCount = new Map<string, number>();

  for (const basket of weightedBaskets) {
    for (const a of basket.pids) {
      itemWeightFreq.set(a, (itemWeightFreq.get(a) || 0) + basket.weight);
    }
    for (let i = 0; i < basket.pids.length; i++) {
      for (let j = 0; j < basket.pids.length; j++) {
        if (i === j) continue;
        const a = basket.pids[i];
        const b = basket.pids[j];
        if (!impulseMap.has(b)) continue;
        const key = `${a}>>>${b}`;
        pairWeightFreq.set(key, (pairWeightFreq.get(key) || 0) + basket.weight);
        pairRawCoCount.set(key, (pairRawCoCount.get(key) || 0) + 1);
      }
    }
  }

  const rulesToInsert: Array<{
    modelVersion: string;
    antecedent: string[];
    consequent: string;
    support: number;
    confidence: number;
    lift: number;
  }> = [];

  const seenRules = new Set<string>();

  // 3. Genuine data-mined Product -> Product Apriori rules (with strict diversity cap per antecedent)
  const prodRulesGrouped = new Map<
    string,
    Array<{ cons: string; support: number; confidence: number; lift: number }>
  >();

  for (const [key, weightedCo] of pairWeightFreq.entries()) {
    const rawCount = pairRawCoCount.get(key) || 0;
    const [ant, cons] = key.split('>>>');
    const wA = Math.max(0.5, itemWeightFreq.get(ant) || 1);
    const wB = Math.max(0.5, itemWeightFreq.get(cons) || 1);
    const support = Number(Math.min(0.99, weightedCo / totalWeight).toFixed(4));
    const confidence = Number(Math.min(0.99, weightedCo / wA).toFixed(4));
    const probB = Math.max(0.015, wB / totalWeight);
    const lift = Number(Math.min(25, Math.max(1.05, confidence / probB)).toFixed(4));

    if (rawCount >= 1 && confidence >= 0.15) {
      if (!prodRulesGrouped.has(ant)) prodRulesGrouped.set(ant, []);
      prodRulesGrouped.get(ant)!.push({ cons, support, confidence, lift });
    }
  }

  for (const [ant, list] of prodRulesGrouped.entries()) {
    list.sort((a, b) => b.lift * b.confidence - a.lift * a.confidence);
    const catCap = new Map<string, number>();
    const silCap = new Map<string, number>();
    let kept = 0;

    for (const r of list) {
      const cand = impulseMap.get(r.cons);
      if (!cand) continue;
      if ((silCap.get(cand.silhouetteKey) || 0) >= 1) continue;
      if ((catCap.get(cand.category) || 0) >= 2) continue;

      const rk = `${ant}>>>${r.cons}`;
      seenRules.add(rk);
      rulesToInsert.push({
        modelVersion: IMPULSE_MODEL_VERSION,
        antecedent: [ant],
        consequent: r.cons,
        support: r.support,
        confidence: r.confidence,
        lift: r.lift,
      });
      silCap.set(cand.silhouetteKey, 1);
      catCap.set(cand.category, (catCap.get(cand.category) || 0) + 1);
      kept++;
      if (kept >= 8) break;
    }
  }

  // Rank candidates cleanly for Category Priors + Default Diverse Fallback
  const rankedCandidates = Array.from(impulseMap.values()).sort((a, b) => {
    const scoreA =
      a.orderVelocity * 2.5 +
      a.distinctBuyers * 3 +
      (a.priceINR <= 350 ? 2.5 : a.priceINR <= 600 ? 1.2 : 0.2) +
      (/tool|equipment|reed|jar|pouch|soap|wick|measuring|cutter/i.test(a.title + ' ' + a.category)
        ? 1.8
        : 0);
    const scoreB =
      b.orderVelocity * 2.5 +
      b.distinctBuyers * 3 +
      (b.priceINR <= 350 ? 2.5 : b.priceINR <= 600 ? 1.2 : 0.2) +
      (/tool|equipment|reed|jar|pouch|soap|wick|measuring|cutter/i.test(b.title + ' ' + b.category)
        ? 1.8
        : 0);
    return scoreB - scoreA || a.priceINR - b.priceINR || a.id.localeCompare(b.id);
  });

  // 4. Category -> Product complementarity priors (`__CAT__:<Category>`)
  for (const [sourceCat, companions] of Object.entries(CATEGORY_COMPANIONS)) {
    const catSilCap = new Map<string, number>();
    const catTypeCap = new Map<string, number>();
    let added = 0;

    const scoredForSource = rankedCandidates
      .map((c) => {
        const compWeight = companions[c.category] || 0;
        if (compWeight <= 0) return null;
        const priceFit = c.priceINR <= 320 ? 1.0 : c.priceINR <= 600 ? 0.72 : 0.4;
        const velBonus = Math.min(1.0, c.orderVelocity * 0.2 + c.distinctBuyers * 0.25);
        return { c, compWeight, rankScore: compWeight * 0.55 + priceFit * 0.25 + velBonus * 0.2 };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.rankScore - a.rankScore || a.c.priceINR - b.c.priceINR);

    for (const { c, compWeight } of scoredForSource) {
      if ((catSilCap.get(c.silhouetteKey) || 0) >= 1) continue;
      if ((catTypeCap.get(c.category) || 0) >= 2) continue;

      const antKey = `__CAT__:${sourceCat}`;
      const rk = `${antKey}>>>${c.id}`;
      if (seenRules.has(rk)) continue;
      seenRules.add(rk);

      rulesToInsert.push({
        modelVersion: IMPULSE_MODEL_VERSION,
        antecedent: [antKey],
        consequent: c.id,
        support: Number((0.06 + c.orderVelocity * 0.015).toFixed(4)),
        confidence: Number(Math.min(0.85, 0.35 + compWeight * 0.35).toFixed(4)),
        lift: Number(Math.min(3.5, 1.35 + compWeight * 1.15).toFixed(4)),
      });
      catSilCap.set(c.silhouetteKey, 1);
      catTypeCap.set(c.category, (catTypeCap.get(c.category) || 0) + 1);
      added++;
      if (added >= 10) break;
    }
  }

  // 5. Diverse global fallback rules (`__DEFAULT_IMPULSE__`) with strict max 2 per category & 1 per silhouette
  const defSilCap = new Map<string, number>();
  const defCatCap = new Map<string, number>();
  let defAdded = 0;

  for (const c of rankedCandidates) {
    if ((defSilCap.get(c.silhouetteKey) || 0) >= 1) continue;
    if ((defCatCap.get(c.category) || 0) >= 2) continue;

    rulesToInsert.push({
      modelVersion: IMPULSE_MODEL_VERSION,
      antecedent: ['__DEFAULT_IMPULSE__'],
      consequent: c.id,
      support: Number(Math.min(0.5, 0.08 + c.orderVelocity * 0.02).toFixed(4)),
      confidence: c.priceINR <= 320 ? 0.62 : 0.48,
      lift: c.priceINR <= 320 ? 2.05 : 1.55,
    });
    defSilCap.set(c.silhouetteKey, 1);
    defCatCap.set(c.category, (defCatCap.get(c.category) || 0) + 1);
    defAdded++;
    if (defAdded >= 16) break;
  }

  await prisma.$transaction(async (tx) => {
    await tx.recRule.deleteMany({
      where: { modelVersion: { in: [IMPULSE_MODEL_VERSION, 'v2_apriori_impulse'] } },
    });
    if (rulesToInsert.length > 0) {
      await tx.recRule.createMany({ data: rulesToInsert });
    }
    await tx.recModelState.upsert({
      where: { id: 1 },
      create: { id: 1, activeVersion: IMPULSE_MODEL_VERSION },
      update: { activeVersion: IMPULSE_MODEL_VERSION },
    });
  });

  const catRuleCount = rulesToInsert.filter((r) => r.antecedent[0]?.startsWith('__CAT__:')).length;
  const prodRuleCount = rulesToInsert.filter(
    (r) => !r.antecedent[0]?.startsWith('__')
  ).length;
  const defaultRuleCount = rulesToInsert.filter((r) => r.antecedent[0] === '__DEFAULT_IMPULSE__').length;

  console.log(
    `[RecTrainer:${IMPULSE_MODEL_VERSION}] Baskets=${weightedBaskets.length}, EligiblePool=${impulseMap.size}, Saved=${rulesToInsert.length} (product=${prodRuleCount}, category=${catRuleCount}, default=${defaultRuleCount}).`
  );

  await prisma.$disconnect();
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
