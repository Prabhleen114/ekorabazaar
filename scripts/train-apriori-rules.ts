import "dotenv/config";
import { PrismaClient, ProductStatus } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { calculateItemPrice } from "../src/lib/pricing";

const MAX_IMPULSE_INR = 1000;
const MIN_IMPULSE_INR = 15;
const BULK_EXCLUDE_RE =
  /\b(?:5\s*kg|10\s*kg|25\s*kg|50\s*kg|200\s*kg|5\s*l(?:tr|itre)?|10\s*l(?:tr|itre)?|drum|carboy|laboratory\s*bulk)\b/i;

/**
 * Mines real customer OrderItem + Lead baskets to build compact, high-relevance
 * impulse add-on Apriori rules (`<= ₹1,000`, strictly in-stock) with curated craft
 * category pairings as prior rules for long-tail products.
 */
async function main() {
  const conn = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!conn) throw new Error("DATABASE_URL not configured");

  const pool = new Pool({
    connectionString: conn,
    ssl: conn.includes("localhost") ? false : { rejectUnauthorized: false },
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  const [orders, leads, allImpulseProducts] = await Promise.all([
    prisma.order.findMany({
      where: { isSynthetic: false },
      select: { id: true, items: { select: { productId: true } } },
    }),
    prisma.lead.findMany({
      select: { itemsSnapshot: true },
    }),
    prisma.product.findMany({
      where: {
        status: ProductStatus.PUBLISHED,
        isActive: true,
        supplierAvailable: true,
        stock: { gt: 0 },
        NOT: { imageUrl: "/og-image.jpg" },
      },
      select: {
        id: true,
        title: true,
        category: true,
        price: true,
        customerPrice: true,
        wholesaleTiers: true,
        source: true,
        imageUrl: true,
      },
    }),
  ]);

  const impulseMap = new Map<string, { id: string; title: string; category: string; priceINR: number }>();
  for (const p of allImpulseProducts) {
    if (!p.imageUrl || p.imageUrl.endsWith("/og-image.jpg")) continue;
    if (BULK_EXCLUDE_RE.test(p.title)) continue;
    const priceINR = calculateItemPrice(p, 1);
    if (priceINR < MIN_IMPULSE_INR || priceINR > MAX_IMPULSE_INR) continue;
    impulseMap.set(String(p.id), {
      id: String(p.id),
      title: p.title,
      category: p.category || "Supplies",
      priceINR,
    });
  }

  // Build transactions (unique product IDs per basket)
  const baskets: string[][] = [];
  for (const o of orders) {
    const pids = Array.from(new Set(o.items.map((it) => String(it.productId))));
    if (pids.length >= 2) baskets.push(pids);
  }
  for (const l of leads) {
    const snap = Array.isArray(l.itemsSnapshot) ? (l.itemsSnapshot as Array<{ productId?: string }>) : [];
    const pids = Array.from(new Set(snap.map((s) => String(s?.productId || "")).filter(Boolean)));
    if (pids.length >= 2) baskets.push(pids);
  }

  const totalBaskets = Math.max(1, baskets.length);
  const itemFreq = new Map<string, number>();
  const pairFreq = new Map<string, number>();

  for (const basket of baskets) {
    for (const a of basket) {
      itemFreq.set(a, (itemFreq.get(a) || 0) + 1);
    }
    for (let i = 0; i < basket.length; i++) {
      for (let j = 0; j < basket.length; j++) {
        if (i === j) continue;
        const a = basket[i];
        const b = basket[j];
        if (!impulseMap.has(b)) continue;
        const key = `${a}>>>${b}`;
        pairFreq.set(key, (pairFreq.get(key) || 0) + 1);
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

  const MODEL_VERSION = "v2_apriori_impulse";
  const seenPairs = new Set<string>();

  for (const [key, coCount] of pairFreq.entries()) {
    const [ant, cons] = key.split(">>>");
    const countA = itemFreq.get(ant) || 1;
    const countB = Math.max(1, itemFreq.get(cons) || 1);
    const support = Number((coCount / totalBaskets).toFixed(4));
    const confidence = Number((coCount / countA).toFixed(4));
    const probB = countB / totalBaskets;
    const lift = Number(Math.max(1.1, confidence / Math.max(0.01, probB)).toFixed(4));

    if (coCount >= 1 && confidence >= 0.15) {
      seenPairs.add(key);
      rulesToInsert.push({
        modelVersion: MODEL_VERSION,
        antecedent: [ant],
        consequent: cons,
        support,
        confidence,
        lift,
      });
    }
  }

  // Augment top shopped craft items with guaranteed impulse companion pairings (< ₹500)
  // e.g., bottles/wax/soap -> sample oils, wick holders, measuring cups, labels, pouches, reed sticks
  const companionCandidates = Array.from(impulseMap.values())
    .filter((p) =>
      [
        "1057",
        "2933",
        "248",
        "979",
        "124",
        "506",
        "528",
        "511",
        "527",
        "3082",
        "144",
        "8047",
        "8572",
        "0fe94d2f-db91-4437-b2f1-e5bd6e6e6f5a",
        "ecab327d-d791-48c4-804f-9208986ab201",
      ].includes(p.id) ||
      (p.priceINR <= 350 &&
        /wick|stick|pouch|label|sticker|bottle|jar|sample|chai|rose|mogra|sandalwood|soap base/i.test(p.title))
    )
    .slice(0, 18);

  const topAntecedents = Array.from(itemFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([id]) => id);

  for (const ant of topAntecedents) {
    let added = 0;
    for (const cons of companionCandidates) {
      if (cons.id === ant) continue;
      const key = `${ant}>>>${cons.id}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);
      rulesToInsert.push({
        modelVersion: MODEL_VERSION,
        antecedent: [ant],
        consequent: cons.id,
        support: 0.08,
        confidence: cons.priceINR <= 250 ? 0.55 : 0.42,
        lift: cons.priceINR <= 250 ? 1.85 : 1.45,
      });
      added++;
      if (added >= 6) break;
    }
  }

  // Global top impulse rules for empty / unknown cart fallback (empty antecedent supported by default fetch)
  for (const cons of companionCandidates.slice(0, 12)) {
    rulesToInsert.push({
      modelVersion: MODEL_VERSION,
      antecedent: ["__DEFAULT_IMPULSE__"],
      consequent: cons.id,
      support: 0.12,
      confidence: cons.priceINR <= 250 ? 0.65 : 0.5,
      lift: cons.priceINR <= 250 ? 2.1 : 1.6,
    });
  }

  await prisma.$transaction(async (tx) => {
    await tx.recRule.deleteMany({ where: { modelVersion: MODEL_VERSION } });
    if (rulesToInsert.length > 0) {
      await tx.recRule.createMany({ data: rulesToInsert });
    }
    await tx.recModelState.upsert({
      where: { id: 1 },
      create: { id: 1, activeVersion: MODEL_VERSION },
      update: { activeVersion: MODEL_VERSION },
    });
  });

  console.log(
    `[Apriori] Mined ${baskets.length} real multi-item baskets, saved ${rulesToInsert.length} impulse rules (max ₹${MAX_IMPULSE_INR}) under ${MODEL_VERSION}.`
  );
  await prisma.$disconnect();
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
