import { getCatalogJsonProducts } from "@/lib/catalog-json";

export type CraftDiscipline = "candle" | "soap" | "perfume";
export type ScentFamilyKey = "woody" | "fresh" | "floral" | "sweet";

export interface QuestBaseItem {
  id: string;
  craft: CraftDiscipline;
  category: string;
  name: string;
  pack: string;
  price: number;
  hex: string;
  finish: "translucent" | "herbal" | "matte" | "creamy" | "clear";
  stock?: number;
}

export interface QuestOilItem {
  id: string;
  name: string;
  family: ScentFamilyKey;
  cosmeticSafe: boolean;
  price: number;
  pack: string;
  notes: string;
  kindLabel: string;
  stock?: number;
}

export interface QuestColourPack {
  variantId: string;
  size: string;
  price: number;
}

export interface QuestColourItem {
  id: string;
  productId: string;
  colorName: string;
  hex: string;
  group: string;
  badgeCode: "U" | "C" | "S" | "M";
  badge: string;
  forCandle: boolean;
  forSoap: boolean;
  packs: QuestColourPack[];
  stock?: number;
}

export interface QuestVesselItem {
  id: string;
  name: string;
  sub: string;
  mask: number;
  price: number;
  pack: string;
  stock?: number;
}

export interface ScentQuestCatalog {
  bases: QuestBaseItem[];
  oils: QuestOilItem[];
  colours: QuestColourItem[];
  vessels: QuestVesselItem[];
}

export interface BusinessKitBundle {
  id: string;
  craft: CraftDiscipline;
  title: string;
  tagline: string;
  badge: string;
  yieldEstimate: string;
  items: Array<{
    slot: string;
    productId: string;
    title: string;
    pack: string;
    price: number;
    variantLabel?: string;
  }>;
  totalPrice: number;
  formulaCode: string;
}

function cleanTitle(s: string): string {
  return (s || "")
    .replace(/\bR\s+O\s+S\s+E\s+W\s+a\s+X\b/gi, "Rose Wax")
    .replace(/\bCurrat\b/gi, "Currant")
    .replace(/\bLamon\b/gi, "Lemon")
    .replace(/\bFluoral\b/gi, "Fluoro")
    .replace(/\s+/g, " ")
    .trim();
}

function detectBaseAppearance(
  name: string,
  craft: CraftDiscipline
): { hex: string; finish: QuestBaseItem["finish"] } {
  const s = name.toLowerCase();
  if (s.includes("aloe")) return { hex: "#7BC47F", finish: "translucent" };
  if (s.includes("neem") || s.includes("tulsi")) return { hex: "#588157", finish: "herbal" };
  if (s.includes("mint") || s.includes("menthol")) return { hex: "#74C69D", finish: "translucent" };
  if (s.includes("charcoal")) return { hex: "#2B2B29", finish: "matte" };
  if (s.includes("coffee")) return { hex: "#6F4E37", finish: "matte" };
  if (s.includes("red wine") || s.includes("redwine") || s.includes("wine"))
    return { hex: "#7D2237", finish: "translucent" };
  if (s.includes("rose")) return { hex: "#E895A7", finish: "creamy" };
  if (s.includes("papaya")) return { hex: "#F29549", finish: "translucent" };
  if (s.includes("orange")) return { hex: "#F48436", finish: "translucent" };
  if (s.includes("kesar") || s.includes("saffron")) return { hex: "#E9B44C", finish: "creamy" };
  if (s.includes("ubtan")) return { hex: "#D9A74A", finish: "matte" };
  if (s.includes("lemon")) return { hex: "#F3D34A", finish: "translucent" };
  if (s.includes("lavender")) return { hex: "#B193C8", finish: "creamy" };
  if (s.includes("sandal")) return { hex: "#D8B589", finish: "creamy" };
  if (s.includes("multani")) return { hex: "#C6A375", finish: "matte" };
  if (s.includes("goat milk") || s.includes("shea")) return { hex: "#F7F1E5", finish: "creamy" };
  if (s.includes("transparent") || s.includes("ultra clear") || s.includes("gel"))
    return { hex: "#E2F1EF", finish: "clear" };
  if ((s.includes("beeswax") || s.includes("bees wax")) && s.includes("yellow"))
    return { hex: "#E7B94B", finish: "creamy" };
  if ((s.includes("beeswax") || s.includes("bees wax")) && s.includes("white"))
    return { hex: "#FAF6EB", finish: "creamy" };
  if (craft === "perfume") return { hex: "#EAD7AC", finish: "clear" };
  return { hex: "#F3EDE0", finish: "creamy" };
}

function classifyScentFamily(p: Record<string, unknown>): ScentFamilyKey {
  const sf = String(p.scentFamily || "").toLowerCase();
  if (["woody", "warm woody", "spicy", "warm spicy", "amber", "resinous", "exotic musk", "warm musk", "traditional"].includes(sf)) {
    return "woody";
  }
  if (["fresh", "citrus", "aquatic", "herbaceous"].includes(sf)) return "fresh";
  if (sf === "floral") return "floral";
  if (["gourmand", "fruity", "tropical"].includes(sf)) return "sweet";

  const txt = `${String(p.title || p.name || "")} ${String(p.description || "")}`.toLowerCase();
  if (/rose|jasmine|mogra|lavender|lily|lotus|floral|hibiscus|neroli|chamomile|peony|gardenia|cherry blossom/.test(txt)) {
    return "floral";
  }
  if (/vanilla|chocolate|coffee|espresso|caramel|honey|bakery|cake|cookie|berry|mango|strawberry|peach|apple|candy|sugar|coconut|cappuccino|marshmallow|butterscotch|ladoo|mithai/.test(txt)) {
    return "sweet";
  }
  if (/mint|lemon|lime|bergamot|orange|citrus|ocean|sea|aqua|eucalyptus|tea tree|lemongrass|rosemary|breeze|rain|water|pine|fresh|bamboo|cucumber|linen/.test(txt)) {
    return "fresh";
  }
  return "woody";
}

function colorNameToHex(name: string): string {
  const s = name.toLowerCase();
  if (s.includes("black")) return "#222426";
  if (s.includes("white")) return "#F6F4EF";
  if (s.includes("gold")) return "#D4AF37";
  if (s.includes("silver")) return "#C0C6CC";
  if (s.includes("bronze")) return "#8C5835";
  if (s.includes("chocolate") || s.includes("cocoa") || s.includes("brown")) return "#6D4C41";
  if (s.includes("yellow") || s.includes("lemon")) return "#FBC02D";
  if (s.includes("peach")) return "#F4A27E";
  if (s.includes("orange") || s.includes("pumpkin")) return "#EA580C";
  if (s.includes("coral")) return "#FB7185";
  if (s.includes("pink") || s.includes("fuchsia")) return "#EC4899";
  if (s.includes("wine") || s.includes("burgundy") || s.includes("berry")) return "#7C1D3A";
  if (s.includes("red") || s.includes("crimson") || s.includes("ruby")) return "#D32F2F";
  if (s.includes("plum") || s.includes("lilac") || s.includes("violet") || s.includes("purple")) return "#7E22CE";
  if (s.includes("aqua") || s.includes("sky")) return "#0891B2";
  if (s.includes("blue") || s.includes("navy") || s.includes("cobalt")) return "#1D4ED8";
  if (s.includes("emerald") || s.includes("green")) return "#15803D";
  return "#8C734B";
}

function colorGroup(name: string): string {
  const s = name.toLowerCase();
  if (/blue|aqua|petrol|navy|cobalt|sapphire/.test(s)) return "B";
  if (/green|emerald|forest/.test(s)) return "G";
  if (/yellow|gold|lemon|sun/.test(s)) return "Y";
  if (/red|crimson|ruby|cherry|wine|burgundy|berry/.test(s)) return "R";
  if (/pink|fuchsia|coral|peach|rosy/.test(s)) return "K";
  if (/orange|pumpkin|bronze|brown|cocoa/.test(s)) return "O";
  if (/purple|violet|lilac|plum/.test(s)) return "P";
  return "N";
}

function conciseOilName(raw: string): string {
  return raw
    .replace(/\(.*?\)/gi, "")
    .replace(/\s+Fragrance\s+Oils?\b/gi, "")
    .replace(/\s+Essential\s+Oils?\b/gi, " EO")
    .replace(/\s+for\s+Candles?.*$/gi, "")
    .replace(/\s+\|.*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const globalForQuestCatalog = globalThis as unknown as {
  __ekoraWorkbenchQuestCatalog?: ScentQuestCatalog;
};

/**
 * Ported from Prabhleen114/scent-quest — powered directly by Ekora's live
 * products.json via lazy server cache (zero duplicated catalog bundle).
 */
export function getWorkbenchScentQuestCatalog(): ScentQuestCatalog {
  if (globalForQuestCatalog.__ekoraWorkbenchQuestCatalog) {
    return globalForQuestCatalog.__ekoraWorkbenchQuestCatalog;
  }

  const products = getCatalogJsonProducts() as Array<Record<string, unknown>>;
  const bases: QuestBaseItem[] = [];
  const seenBase = new Set<string>();

  for (const p of products) {
    const price = Number(p.price || 0);
    if (price <= 0 || p.isQuoteOnly || p.inStock === false) continue;
    const rawName = cleanTitle(String(p.title || p.name || ""));
    const norm = rawName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const cat = String(p.category || "");
    let craft: CraftDiscipline | null = null;

    if (cat === "Candle Waxes & Additives") craft = "candle";
    else if (cat === "Artisan Soap Bases") craft = "soap";
    else if (
      ["Perfume Bases", "Raw Butters & Carrier Oils", "Cosmetic Preservatives & Chemicals", "Hydrosols & Floral Waters"].includes(cat) &&
      /alcohol|dpg|dipropylene|jojoba|almond|carrier|rose water|glycerin|perfume base/i.test(rawName)
    ) {
      craft = "perfume";
    }

    if (!craft || seenBase.has(`${craft}:${norm}`)) continue;
    seenBase.add(`${craft}:${norm}`);
    const vars = Array.isArray(p.variants) ? (p.variants as Array<Record<string, unknown>>) : [];
    const app = detectBaseAppearance(rawName, craft);
    bases.push({
      id: String(p.id),
      craft,
      category: cat,
      name: rawName,
      pack: String(vars[0]?.size || (craft === "perfume" ? "100 ml" : "1 Kg")),
      price,
      hex: app.hex,
      finish: app.finish,
    });
  }

  const oils: QuestOilItem[] = [];
  const seenOil = new Set<string>();
  for (const p of products) {
    const cat = String(p.category || "");
    if (!["Fragrance Oils", "Skin Safe Fragrances", "Essential Oils"].includes(cat)) continue;
    const price = Number(p.price || 0);
    if (price <= 0 || p.isQuoteOnly || p.inStock === false) continue;
    const rawName = cleanTitle(String(p.title || p.name || ""));
    if (/dipropylene glycol/i.test(rawName)) continue;
    const norm = rawName.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");
    if (seenOil.has(norm)) continue;
    seenOil.add(norm);

    const isCandleOnly =
      /candle\s*&\s*wax\s*melt\s*grade|candle\s*fragrance\s*oil/i.test(rawName) &&
      !/skin|cosmetic|soap|lotion|cp\s*stable|cold\s*process/i.test(rawName);
    const cosmeticSafe =
      !isCandleOnly &&
      (cat === "Skin Safe Fragrances" ||
        cat === "Essential Oils" ||
        /skin\s*&\s*candle\s*safe|skin\s*safe|cosmetic|soap|lotion|skincare/i.test(rawName));

    const vars = Array.isArray(p.variants) ? (p.variants as Array<Record<string, unknown>>) : [];
    oils.push({
      id: String(p.id),
      name: conciseOilName(rawName),
      family: classifyScentFamily(p),
      cosmeticSafe,
      price,
      pack: String(vars[0]?.size || "15 ml"),
      notes: cat === "Essential Oils" ? "Pure steam-distilled EO" : cosmeticSafe ? "Cosmetic & candle safe" : "Candle & diffuser grade",
      kindLabel: cat === "Essential Oils" ? "Essential Oil" : cosmeticSafe ? "Cosmetic & Candle Safe" : "Candle Grade",
    });
  }

  const colourMap = new Map<string, Omit<QuestColourItem, "packs"> & { packs: Map<string, QuestColourPack> }>();
  for (const p of products) {
    const price = Number(p.price || 0);
    if (String(p.category || "") !== "Micas & Pigments" || price <= 0 || p.isQuoteOnly || p.inStock === false) continue;
    const pid = String(p.id);
    const pname = cleanTitle(String(p.title || p.name || ""));
    if (/concrete|jesmonite|tempera|acrylic|glitter|sequins|not for cosmetic/i.test(pname)) continue;

    const isMica = /mica|gold dust/i.test(pname);
    const isCosmetic = isMica || /skin safe|soap & cosmetic/i.test(pname);
    const isCandle = isMica || /candle/i.test(pname);
    if (!isCosmetic && !isCandle) continue;

    const badgeCode: "C" | "S" | "M" = isMica ? "M" : isCosmetic ? "S" : "C";
    const badge = isMica ? "Cosmetic-Safe · Mica" : isCosmetic ? "Cosmetic-Safe" : "Candle Color";
    const vars =
      Array.isArray(p.variants) && p.variants.length
        ? (p.variants as Array<Record<string, unknown>>)
        : [{ id: pid, size: "10g", price, inStock: true }];

    for (const v of vars) {
      if (v.inStock === false) continue;
      const rawSize = cleanTitle(String(v.size || ""));
      if (/set of/i.test(rawSize)) continue;
      const sizeLeft = String(v.color || rawSize.split("/")[0] || "").replace(/\(.*?\)/g, "").trim();
      let colorLabel = /^\d+\s*(g|ml|kg|l)$/i.test(sizeLeft) ? cleanTitle(pname) : cleanTitle(sizeLeft || pname);
      colorLabel = colorLabel.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 38);
      const packMatch = rawSize.match(/(\d+\s*(?:ml|g|gram|kg|l))/i);
      const pack = packMatch ? packMatch[1].replace(/gram/i, "g").replace(/\s+/g, "").toLowerCase() : "10g";
      const hex = String(v.hex || colorNameToHex(colorLabel));
      const key = `${badgeCode}|${colorLabel.toLowerCase()}`;

      if (!colourMap.has(key)) {
        colourMap.set(key, {
          id: String(v.id || pid),
          productId: pid,
          colorName: colorLabel,
          hex,
          group: colorGroup(colorLabel),
          badgeCode,
          badge,
          forCandle: isCandle,
          forSoap: isCosmetic,
          packs: new Map(),
        });
      }
      const entry = colourMap.get(key)!;
      if (!entry.packs.has(pack)) {
        entry.packs.set(pack, {
          variantId: String(v.id || pid),
          size: pack,
          price: Number(v.price || price),
        });
      }
    }
  }

  const colours: QuestColourItem[] = [
    {
      id: "skip-colour",
      productId: "skip-colour",
      colorName: "Natural / Uncoloured",
      hex: "#EFE8DC",
      group: "N",
      badgeCode: "U",
      badge: "Natural Base Color",
      forCandle: true,
      forSoap: true,
      packs: [{ variantId: "skip-colour", size: "0g", price: 0 }],
    },
    ...Array.from(colourMap.values())
      .slice(0, 120)
      .map((c) => ({
        ...c,
        packs: Array.from(c.packs.values()).sort((a, b) => a.price - b.price),
      })),
  ];

  const vessels: QuestVesselItem[] = [];
  const seenV = new Set<string>();
  for (const p of products) {
    const cat = String(p.category || "");
    if (!["Candle Jars & Containers", "Metal Containers & Tins", "Attar & Perfume Bottles", "Cosmetic Jars & Bottles", "Stickers & Labels", "Gift Bags & Pouches"].includes(cat)) {
      continue;
    }
    const price = Number(p.price || 0);
    if (price <= 0 || p.isQuoteOnly || p.inStock === false) continue;
    const rawName = cleanTitle(String(p.title || p.name || ""));
    if (/silicone mold|mould|soap cutter|santa|reindeer|rakhi/i.test(rawName)) continue;
    const key = rawName.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (seenV.has(key)) continue;
    seenV.add(key);

    let sub = "Jar";
    let mask = 1;
    if (cat === "Stickers & Labels" || cat === "Gift Bags & Pouches") {
      sub = "Label";
      mask = 7;
    } else if (cat === "Attar & Perfume Bottles") {
      sub = "Bottle";
      mask = 4;
    } else if (cat === "Metal Containers & Tins") {
      sub = "Tin";
      mask = 3;
    } else if (cat === "Cosmetic Jars & Bottles") {
      sub = "Cosmetic";
      mask = 6;
    }
    const vars = Array.isArray(p.variants) ? (p.variants as Array<Record<string, unknown>>) : [];
    vessels.push({
      id: String(p.id),
      name: rawName.split("|")[0].split("–")[0].trim().slice(0, 64),
      sub,
      mask,
      price,
      pack: String(vars[0]?.size || "1 Unit"),
    });
  }

  globalForQuestCatalog.__ekoraWorkbenchQuestCatalog = {
    bases: bases.slice(0, 100),
    oils: oils.slice(0, 180),
    colours,
    vessels: vessels.slice(0, 120),
  };
  return globalForQuestCatalog.__ekoraWorkbenchQuestCatalog;
}

/**
 * Builds 3 curated ready-to-launch Business Kits backed exclusively by real
 * in-stock SKUs from the live Scent Quest catalog (zero invented IDs or prices).
 */
export function buildCuratedBusinessKits(catalog: ScentQuestCatalog): BusinessKitBundle[] {
  const mk = (
    id: string,
    craft: CraftDiscipline,
    title: string,
    tagline: string,
    badge: string,
    yieldEstimate: string,
    picks: { baseId?: string; oilId?: string; colourId?: string; vesselId?: string }
  ): BusinessKitBundle | null => {
    const base = catalog.bases.find((b) => b.id === picks.baseId) || catalog.bases.find((b) => b.craft === craft);
    const oil =
      catalog.oils.find((o) => o.id === picks.oilId) ||
      catalog.oils.find((o) => (craft === "candle" ? true : o.cosmeticSafe));
    const col =
      catalog.colours.find((c) => c.id === picks.colourId) ||
      catalog.colours.find((c) => c.badgeCode === "M");
    const ves =
      catalog.vessels.find((v) => v.id === picks.vesselId) ||
      catalog.vessels.find((v) => (v.mask & (craft === "candle" ? 1 : craft === "soap" ? 2 : 4)) !== 0);

    if (!base || !oil) return null;
    const items: BusinessKitBundle["items"] = [
      { slot: "Base", productId: base.id, title: base.name, pack: base.pack, price: base.price, variantLabel: base.pack },
      { slot: "Scent", productId: oil.id, title: oil.name, pack: oil.pack, price: oil.price, variantLabel: oil.pack },
    ];
    if (col && col.packs[0]?.price > 0) {
      items.push({
        slot: "Colour",
        productId: col.productId,
        title: `${col.colorName} (${col.badge})`,
        pack: col.packs[0].size,
        price: col.packs[0].price,
        variantLabel: col.packs[0].size,
      });
    }
    if (ves) {
      items.push({ slot: "Vessel", productId: ves.id, title: ves.name, pack: ves.pack, price: ves.price, variantLabel: ves.pack });
    }
    const totalPrice = items.reduce((sum, x) => sum + x.price, 0);
    return {
      id,
      craft,
      title,
      tagline,
      badge,
      yieldEstimate,
      items,
      totalPrice,
      formulaCode: `SQ:${craft}:${base.id}:${oil.id}:${col?.packs[0]?.variantId || "0"}:${ves?.id || "0"}`,
    };
  };

  return [
    mk(
      "biz-candle-launch",
      "candle",
      "Candle Brand Launch Kit",
      "Soy wax base + signature candle oil + colour pigment + studio vessel.",
      "Most Popular",
      "Makes ~5–8 studio jars",
      { baseId: "862", oilId: "8046" }
    ),
    mk(
      "biz-soap-launch",
      "soap",
      "Artisan Soap Bar Launch Kit",
      "Skin-safe melt & pour base + cosmetic-safe fragrance + mica shimmer + label.",
      "Skin-Safe Certified",
      "Makes ~8–10 guest bars",
      { baseId: "7545" }
    ),
    mk(
      "biz-perfume-launch",
      "perfume",
      "Perfumery & Attar Launch Kit",
      "Carrier/ethanol base + fine cosmetic-safe scent + luxury glass flacon.",
      "High Margin",
      "Makes ~6–10 EDP / roll-ons",
      { baseId: "790" }
    ),
  ].filter((x): x is BusinessKitBundle => Boolean(x));
}
