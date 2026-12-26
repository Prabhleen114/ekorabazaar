import { getCatalogJsonProducts } from "@/lib/catalog-json";
import { normalizeProductTitle } from "@/lib/product-title";
import {
  SAMPLE_PACK_OFFERINGS,
  STUDIO_CLASSES,
  STUDIO_SUPPLY_KITS,
  type EligibleSampleOil,
  type SampleScentFamily,
} from "@/lib/studio-offerings-shared";

export * from "@/lib/studio-offerings-shared";

/**
 * Server-authoritative virtual catalog lookup so Classes, Supply Kits, and
 * Sample Bundles (5 for ₹444, 10 for ₹840) flow through existing Cart, Quote,
 * Checkout, Razorpay, Admin Order Detail & Export Bill PDF with zero price tampering.
 */
export function findVirtualOfferingCatalogItem(productId: string | number): Record<string, unknown> | null {
  const id = String(productId || "").trim();
  if (!id) return null;

  const cls = STUDIO_CLASSES.find((c) => c.id === id);
  if (cls) {
    return {
      id: cls.id,
      name: cls.title,
      category: "Live Studio Classes",
      description: `${cls.durationSummary}. Seat booking only — supply kits sold separately.`,
      price: cls.priceINR,
      weightKg: 0,
      isDigital: true,
      isGlass: false,
      inStock: true,
      isQuoteOnly: false,
      image: "/images/candle_making_process.jpg",
      tiers: [],
      variants: [],
      moq: 1,
    };
  }

  const kit = STUDIO_SUPPLY_KITS.find((k) => k.id === id);
  if (kit) {
    return {
      id: kit.id,
      name: kit.title,
      category: "Class Supply Kits",
      description: `Physical supply kit only (class seat sold separately). Includes ${kit.items.length} curated materials.`,
      price: kit.priceINR,
      weightKg: kit.weightKg,
      isGlass: true,
      inStock: true,
      isQuoteOnly: false,
      image: "/images/candle_making_process.jpg",
      tiers: [],
      variants: [],
      moq: 1,
    };
  }

  const samplePack = Object.values(SAMPLE_PACK_OFFERINGS).find((s) => s.id === id);
  if (samplePack) {
    return {
      id: samplePack.id,
      name: samplePack.title,
      category: "Fragrance Oils",
      description: `Curated bundle of ${samplePack.count} × 15 ml Fragrance Oil glass sample bottles. Save ₹${samplePack.savingsINR} vs individual bottles.`,
      price: samplePack.priceINR,
      weightKg: samplePack.weightKg,
      isGlass: true,
      inStock: true,
      isQuoteOnly: false,
      image: "/og-image.jpg",
      tiers: [],
      variants: [],
      moq: 1,
    };
  }

  return null;
}

export function isVirtualOfferingId(productId: string | number): boolean {
  return findVirtualOfferingCatalogItem(productId) !== null;
}

function classifySampleFamily(raw: Record<string, unknown>): SampleScentFamily {
  const hay = `${String(raw.name || raw.title || "")} ${String(raw.description || "")}`.toLowerCase();
  if (
    /rose|jasmine|mogra|lavender|lily|lotus|floral|peony|orchid|tuberose|cherry blossom|chamomile|geranium|freesia|hibiscus|neroli/.test(
      hay
    )
  ) {
    return "floral";
  }
  if (
    /vanilla|chocolate|coffee|espresso|caramel|honey|bakery|cake|cookie|mithai|ladoo|berry|mango|strawberry|peach|apple|candy|sugar|coconut|marshmallow|butterscotch|cappuccino/.test(
      hay
    )
  ) {
    return "sweet";
  }
  if (
    /ocean|aqua|sea|linen|rain|fresh|mint|lemon|lime|bergamot|orange|citrus|eucalyptus|lemongrass|cucumber|bamboo|breeze|green tea|white tea/.test(
      hay
    )
  ) {
    return "fresh";
  }
  return "woody";
}

function cleanSampleShortName(raw: string): string {
  return normalizeProductTitle(raw)
    .replace(/\(.*?\)/g, "")
    .replace(/\s+for\s+candles?.*$/i, "")
    .replace(/\s+fragrance\s+oils?\b/i, "")
    .replace(/\s*\|.*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const BEST_SELLER_MATCH = /sandalwood|rose vanilla|lavender vanilla|blue ocean|fresh linen|ladoo|oudh|oud|amber wood|coffee|mogra|jasmine|white tea|vanilla|mango|ocean/i;

/**
 * Loads all eligible in-stock ₹109 15 ml Fragrance Oils for the interactive
 * "Buy 5 Samples for ₹444 | 10 for ₹840" builder (server-only!).
 */
export function getEligibleSampleOils(): EligibleSampleOil[] {
  const rawList = getCatalogJsonProducts() as Array<Record<string, unknown>>;
  const seen = new Set<string>();
  const out: EligibleSampleOil[] = [];

  for (const raw of rawList) {
    const cat = String(raw.category || "");
    if (cat !== "Fragrance Oils" && cat !== "Skin Safe Fragrances") continue;
    if (raw.inStock === false || raw.isQuoteOnly === true) continue;
    const price = Number(raw.price || 0);
    if (price !== 109) continue;

    const id = String(raw.id || "").trim();
    const fullName = normalizeProductTitle(String(raw.name || raw.title || ""));
    if (!id || !fullName) continue;
    const shortName = cleanSampleShortName(fullName);
    const dedupeKey = shortName.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const cosmeticSafe = /skin|cosmetic|soap|cp\s*stable/i.test(fullName);
    const isBestSeller = BEST_SELLER_MATCH.test(fullName);
    const rawVars = Array.isArray(raw.variants) ? (raw.variants as Array<Record<string, unknown>>) : [];
    const scaleTiers = rawVars
      .filter((v) => /15\s*ml|50\s*ml|100\s*ml/i.test(String(v.size || "")) && Number(v.price) > 0)
      .map((v) => ({ size: String(v.size), price: Math.round(Number(v.price)) }));
    const gradeType: EligibleSampleOil["gradeType"] = /base|attar/i.test(String(raw.category || ""))
      ? "Ready-to-Fill"
      : /dpg|carrier|solvent|alcohol/i.test(fullName)
        ? "Carrier"
        : "Concentrate";
    out.push({
      id,
      name: fullName,
      shortName,
      priceINR: price,
      size: "15 ml",
      family: classifySampleFamily(raw),
      notes: cosmeticSafe ? "Skin & Candle Safe · 15 ml" : "Candle & Diffuser Grade · 15 ml",
      cosmeticSafe,
      isBestSeller,
      gradeType,
      ...(scaleTiers.length > 0 ? { scaleTiers } : {}),
    });
  }

  out.sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller) || a.shortName.localeCompare(b.shortName));
  return out;
}
