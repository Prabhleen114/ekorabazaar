import { getCatalogJsonProducts } from "@/lib/catalog-json";
import { normalizeProductTitle } from "@/lib/product-title";
import { extractPackagingUnitFromProduct } from "@/lib/variants";

export interface ScentQuestProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  image: string;
  inStock: boolean;
  packagingUnit: string | null;
  firstVariant: string | null;
  hasMultipleVariants: boolean;
  role: "base" | "scent" | "tool";
  vibes: string[];
}

export type ScentQuestPool = Record<
  "candles" | "perfumes" | "soap" | "diffusers",
  ScentQuestProduct[]
>;

const VIBE_KEYWORDS: Record<string, string[]> = {
  warm: ["amber", "vanilla", "tobacco", "cinnamon", "honey", "tonka", "spiced", "caramel", "oud", "musk", "saffron", "kesar"],
  fresh: ["ocean", "sea", "rain", "petrichor", "aqua", "breeze", "citrus", "lemon", "lemongrass", "lime", "grapefruit", "white tea", "green tea", "bergamot", "mint", "peppermint", "eucalyptus", "downpour"],
  floral: ["rose", "mogra", "jasmine", "lavender", "peony", "lily", "lotus", "orchid", "sweet pea", "tuberose", "bloom", "floral", "flora", "champaca", "campaka"],
  woody: ["sandal", "oud", "oudh", "cedar", "vetiver", "patchouli", "wood", "leather", "teak", "forest", "pine", "spruce"],
  sweet: ["coffee", "espresso", "vanilla", "strawberry", "blueberry", "mango", "caramel", "peach", "berry", "nectar", "gelato", "chocolate", "pineapple", "tropical", "sugar", "pumpkin"],
  herbal: ["temple", "incense", "olibanum", "sandalwood", "lavender", "rosemary", "tea tree", "clove", "sage", "eucalyptus", "patchouli", "juniper", "palmarosa"],
};

function detectVibes(text: string): string[] {
  const hay = text.toLowerCase();
  const matched: string[] = [];
  for (const [vibe, words] of Object.entries(VIBE_KEYWORDS)) {
    if (words.some((w) => hay.includes(w))) {
      matched.push(vibe);
    }
  }
  return matched;
}

type RawCatalogItem = {
  id?: string | number;
  name?: string;
  title?: string;
  category?: string;
  price?: number | string;
  image?: string;
  imageUrl?: string;
  inStock?: boolean;
  isQuoteOnly?: boolean;
  variants?: Array<{ size?: string; price?: number }>;
};

function toQuestItem(raw: RawCatalogItem, role: ScentQuestProduct["role"]): ScentQuestProduct | null {
  const id = String(raw.id ?? "").trim();
  const price = typeof raw.price === "number" ? raw.price : parseFloat(String(raw.price || "0"));
  const image = String(raw.image || raw.imageUrl || "").trim();
  if (!id || Number.isNaN(price) || price <= 0 || raw.isQuoteOnly === true || raw.inStock === false) {
    return null;
  }
  if (!image || image.endsWith("/og-image.jpg")) return null;
  const name = normalizeProductTitle(raw.name || raw.title || "");
  if (!name) return null;
  const variants = Array.isArray(raw.variants) ? raw.variants : [];
  return {
    id,
    name,
    category: String(raw.category || "Supplies"),
    price,
    image,
    inStock: true,
    packagingUnit: extractPackagingUnitFromProduct(null, raw as Record<string, unknown>, undefined),
    firstVariant: variants[0]?.size || null,
    hasMultipleVariants: variants.length > 1,
    role,
    vibes: detectVibes(`${name} ${raw.category || ""}`),
  };
}

/**
 * Builds a compact, verified real-product pool from products.json for the interactive
 * Scent Quest in `/classes` (Starter Kits). Zero fabricated IDs or prices.
 */
export function buildScentQuestPool(): ScentQuestPool {
  const allRaw = getCatalogJsonProducts() as RawCatalogItem[];
  const byId = new Map<string, RawCatalogItem>();
  for (const r of allRaw) {
    const id = String(r.id ?? "").trim();
    if (id && !byId.has(id)) byId.set(id, r);
  }

  const pickByIds = (ids: string[], role: ScentQuestProduct["role"]): ScentQuestProduct[] =>
    ids.map((id) => {
      const r = byId.get(id);
      return r ? toQuestItem(r, role) : null;
    }).filter((x): x is ScentQuestProduct => Boolean(x));

  const pickByCategory = (
    categories: string[],
    role: ScentQuestProduct["role"],
    maxPerVibe: number,
    maxTotal: number,
    excludeRe?: RegExp
  ): ScentQuestProduct[] => {
    const catSet = new Set(categories.map((c) => c.toLowerCase()));
    const out: ScentQuestProduct[] = [];
    const seen = new Set<string>();
    const vibeCounts: Record<string, number> = {};

    for (const raw of allRaw) {
      if (out.length >= maxTotal) break;
      if (!catSet.has(String(raw.category || "").toLowerCase())) continue;
      const item = toQuestItem(raw, role);
      if (!item || seen.has(item.id)) continue;
      if (excludeRe && excludeRe.test(item.name)) continue;
      if (item.vibes.length === 0) continue;

      const needsAny = item.vibes.some((v) => (vibeCounts[v] || 0) < maxPerVibe);
      if (!needsAny) continue;

      seen.add(item.id);
      out.push(item);
      for (const v of item.vibes) vibeCounts[v] = (vibeCounts[v] || 0) + 1;
    }
    return out;
  };

  return {
    candles: [
      ...pickByIds(["862", "932", "1283", "2384", "2375"], "base"),
      ...pickByIds(["1455a70c-38f3-46eb-b2ec-24edf595d8f4"], "tool"),
      ...pickByCategory(["Fragrance Oils", "Essential Oils"], "scent", 5, 34, /mold|mould|bowl/i),
    ],
    perfumes: [
      ...pickByIds(["8047", "8050", "790"], "base"),
      ...pickByCategory(["Fine Fragrances", "Ready-to-Use Attars"], "scent", 5, 36, /mold|mould/i),
    ],
    soap: [
      ...pickByIds(
        [
          "7545",
          "ecfd6c96-2776-459e-8d5d-bd6e170faa09",
          "4980b879-c657-4312-9331-eebaecab8461",
          "5aef4dfe-24f6-4378-88b5-c88c144d367b",
          "086e314a-02dc-4d6d-8a70-c55065e235fa",
        ],
        "base"
      ),
      ...pickByCategory(["Skin Safe Fragrances", "Essential Oils"], "scent", 5, 34, /mold|mould|cutter/i),
    ],
    diffusers: [
      ...pickByIds(["2667", "8048", "8049"], "base"),
      ...pickByCategory(["Scented Reed Diffuser Bases", "Car Diffuser Bases", "Essential Oils"], "scent", 5, 34, /mold|mould/i),
    ],
  };
}
