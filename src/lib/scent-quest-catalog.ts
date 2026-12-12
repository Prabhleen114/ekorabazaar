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
  if (s.includes("redwine") || s.includes("red wine") || s.includes("wine"))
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

function classifyScentFamily(p: any): ScentFamilyKey {
  const sf = String(p.scentFamily || "").toLowerCase();
  if (
    ["woody", "warm woody", "spicy", "warm spicy", "amber", "resinous", "exotic musk", "warm musk", "traditional"].includes(
      sf
    )
  ) {
    return "woody";
  }
  if (["fresh", "citrus", "aquatic", "herbaceous"].includes(sf)) return "fresh";
  if (["floral"].includes(sf)) return "floral";
  if (["gourmand", "fruity", "tropical"].includes(sf)) return "sweet";

  const txt = `${p.title || p.name || ""} ${p.fragranceNotes?.top || ""} ${p.fragranceNotes?.heart || ""} ${
    p.fragranceNotes?.base || ""
  }`.toLowerCase();
  if (
    /rose|jasmine|mogra|lavender|lily|lotus|floral|hibiscus|neroli|chamomile|geranium|freesia|peony|gardenia|ylang|tuberose|marigold|cherry blossom/.test(
      txt
    )
  ) {
    return "floral";
  }
  if (
    /vanilla|chocolate|coffee|espresso|caramel|honey|bakery|cake|cookie|banana|berry|mango|strawberry|peach|apple|candy|sugar|coconut|cinnamon roll|cappuccino|marshmallow|butterscotch|bubblegum/.test(
      txt
    )
  ) {
    return "sweet";
  }
  if (
    /mint|lemon|lime|bergamot|orange|citrus|ocean|sea|aqua|eucalyptus|tea tree|citronella|lemongrass|rosemary|basil|breeze|rain|water|pine|camphor|fresh|bamboo|cucumber|aloe/.test(
      txt
    )
  ) {
    return "fresh";
  }
  return "woody";
}

function colorNameToHex(name: string): string {
  const s = name.toLowerCase();
  if (s.includes("black pearl") || s.includes("jet black") || s.includes("charcoal") || s.includes("brown black") || s === "black")
    return "#222426";
  if (s.includes("white pearl") || s === "white") return "#F6F4EF";
  if (s.includes("gold dust") || s.includes("24 carat") || s.includes("gold yellow") || s.includes("golden"))
    return "#D4AF37";
  if (s.includes("grey gold")) return "#B8A88A";
  if (s.includes("gold")) return "#C89D3C";
  if (s.includes("silver")) return "#C0C6CC";
  if (s.includes("bronze")) return "#8C5835";
  if (s.includes("biscoff")) return "#A86428";
  if (s.includes("chocolate") || s.includes("cocoa") || s.includes("nut brown")) return "#4E342E";
  if (s.includes("red brown")) return "#7C3225";
  if (s.includes("brown green")) return "#556B2F";
  if (s.includes("brown")) return "#6D4C41";
  if (s.includes("flaxen")) return "#E6C987";
  if (s.includes("bumblebee") || s.includes("sunny") || s.includes("sunshine") || s.includes("lemon")) return "#F4D03F";
  if (s.includes("cadmium") || s.includes("bright yellow") || s.includes("yellow")) return "#FBC02D";
  if (s.includes("pumpkin") || s.includes("halloween") || s.includes("orange shine") || s.includes("tangelo"))
    return "#EA580C";
  if (s.includes("peach")) return "#F4A27E";
  if (s.includes("orange")) return "#F57C00";
  if (s.includes("sunset coral") || s.includes("coral")) return "#FB7185";
  if (s.includes("baby pink") || s.includes("lovely pink") || s.includes("grey pink")) return "#F48FB1";
  if (s.includes("hot pink") || s.includes("fuchsia") || s.includes("dark pink")) return "#D81B60";
  if (s.includes("rosy cloud")) return "#E89EB8";
  if (s.includes("pink")) return "#EC4899";
  if (s.includes("wine red") || s.includes("burgundy") || s.includes("sangria")) return "#7C1D3A";
  if (s.includes("berry") || s.includes("currat") || s.includes("currant") || s === "jam") return "#881337";
  if (s.includes("cherry") || s.includes("crimson") || s.includes("ruby")) return "#B71C1C";
  if (s.includes("tomato") || s.includes("bright red") || s.includes("red")) return "#D32F2F";
  if (s.includes("java plum") || s.includes("plum")) return "#581C87";
  if (s.includes("lilac")) return "#A78BFA";
  if (s.includes("blue violet")) return "#4F46E5";
  if (s.includes("violet") || s.includes("purple")) return "#7E22CE";
  if (s.includes("aqua") || s.includes("sky blue")) return "#0891B2";
  if (s.includes("petrol")) return "#155E75";
  if (s.includes("navy") || s.includes("admiral") || s.includes("sapphire")) return "#1E3A8A";
  if (s.includes("cobalt") || s.includes("royal blue") || s.includes("blue")) return "#1D4ED8";
  if (s.includes("emerald")) return "#059669";
  if (s.includes("forest") || s.includes("lush green") || s.includes("green")) return "#15803D";
  return "#8C734B";
}

function colorGroup(name: string): string {
  const s = name.toLowerCase();
  if (/blue|aqua|petrol|navy|cobalt|sapphire|admiral/.test(s)) return "B";
  if (/green|emerald|forest/.test(s)) return "G";
  if (/yellow|gold|flaxen|bumblebee|lemon|sunshine|sunny/.test(s)) return "Y";
  if (/red|crimson|ruby|cherry|tomato|wine|burgundy|sangria|berry|currant|jam/.test(s)) return "R";
  if (/pink|fuchsia|coral|peach|rosy/.test(s)) return "K";
  if (/orange|pumpkin|biscoff|tangelo|bronze|brown|cocoa/.test(s)) return "O";
  if (/purple|violet|lilac|plum/.test(s)) return "P";
  return "N";
}

function conciseOilName(raw: string): string {
  return raw
    .replace(/\(.*?Pure\s*&\s*Natural.*?\)/gi, "")
    .replace(/\(.*?Skin\s*&\s*Candle\s*Safe.*?\)/gi, "")
    .replace(/\(.*?Skin\s*Safe.*?\)/gi, "")
    .replace(/\(.*?Candle\s*&\s*Wax\s*Melt.*?\)/gi, "")
    .replace(/\(.*?Cosmetic\s*Grade.*?\)/gi, "")
    .replace(/\s+Fragrance\s+Oils?\b/gi, "")
    .replace(/\s+Essential\s+Oils?\b/gi, " EO")
    .replace(/\s+for\s+Candles?.*$/gi, "")
    .replace(/\s+\|.*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function conciseNotes(p: any): string {
  if (!p.fragranceNotes) return p.category === "Essential Oils" ? "Pure steam-distilled EO" : "Concentrated oil";
  const cleanPart = (str: unknown) =>
    (Array.isArray(str) ? str.join(", ") : String(str || ""))
      .replace(/A vibrant introduction of /i, "")
      .replace(/A refined core featuring (notes of )?/i, "")
      .replace(/A warm foundation of (notes of )?/i, "")
      .replace(/, teasing the senses.*$/i, "")
      .split(",")[0]
      .trim()
      .slice(0, 28);
  return [cleanPart(p.fragranceNotes.top), cleanPart(p.fragranceNotes.heart), cleanPart(p.fragranceNotes.base)]
    .filter(Boolean)
    .join(" · ");
}

const globalForQuestCatalog = globalThis as unknown as {
  __ekoraScentQuestCatalog?: ScentQuestCatalog;
};

/**
 * Extracts and calibrates all in-stock Scent Quest options from the Ekora catalog.
 */
export function getScentQuestCatalog(): ScentQuestCatalog {
  if (globalForQuestCatalog.__ekoraScentQuestCatalog) {
    return globalForQuestCatalog.__ekoraScentQuestCatalog;
  }

  const products = getCatalogJsonProducts() as any[];
  const bases: QuestBaseItem[] = [];
  const seenBase = new Set<string>();

  for (const p of products) {
    if (p.price <= 0 || p.isQuoteOnly || p.inStock === false) continue;
    const rawName = cleanTitle(p.title || p.name || "");
    const norm = rawName.toLowerCase().replace(/[^a-z0-9]/g, "");
    let craft: CraftDiscipline | null = null;

    if (p.category === "Candle Waxes & Additives") craft = "candle";
    else if (p.category === "Artisan Soap Bases") craft = "soap";
    else if (
      ["Raw Butters & Carrier Oils", "Cosmetic Preservatives & Chemicals", "Hydrosols & Floral Waters", "Attar & Perfume Bottles"].includes(
        p.category
      ) &&
      /alcohol|dpg|dipropylene|jojoba|almond|carrier|rose water|glycerin|perfume base/i.test(rawName)
    ) {
      craft = "perfume";
    }

    if (!craft || seenBase.has(`${craft}:${norm}`)) continue;
    seenBase.add(`${craft}:${norm}`);
    const app = detectBaseAppearance(rawName, craft);
    bases.push({
      id: String(p.id),
      craft,
      category: p.category,
      name: rawName,
      pack: p.variants?.[0]?.size || (craft === "perfume" ? "100 ml" : "1 Kg"),
      price: Number(p.price),
      hex: app.hex,
      finish: app.finish,
    });
  }

  const oils: QuestOilItem[] = [];
  const seenOil = new Set<string>();
  for (const p of products) {
    if (!["Fragrance Oils", "Skin Safe Fragrances", "Essential Oils"].includes(p.category)) continue;
    if (p.price <= 0 || p.isQuoteOnly || p.inStock === false) continue;
    const rawName = cleanTitle(p.title || p.name || "");
    if (/dipropylene glycol/i.test(rawName)) continue;
    const norm = rawName.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");
    if (seenOil.has(norm)) continue;
    seenOil.add(norm);

    const isCandleOnly =
      /candle\s*&\s*wax\s*melt\s*grade|candle\s*fragrance\s*oil/i.test(rawName) &&
      !/skin|cosmetic|soap|lotion|cp\s*stable|cold\s*process/i.test(rawName);
    const cosmeticSafe =
      !isCandleOnly &&
      (p.category === "Skin Safe Fragrances" ||
        p.category === "Essential Oils" ||
        Boolean(p.filters?.skinSafe) ||
        Boolean(p.filters?.cpStable) ||
        /skin\s*&\s*candle\s*safe|skin\s*safe|cosmetic|soap|lotion|skincare/i.test(rawName));

    const kindLabel =
      p.category === "Essential Oils"
        ? "Essential Oil · Cosmetic Grade"
        : cosmeticSafe
          ? "Cosmetic-Safe & Candle Safe"
          : "Candle Grade";

    oils.push({
      id: String(p.id),
      name: conciseOilName(rawName),
      family: classifyScentFamily(p),
      cosmeticSafe,
      price: Number(p.price),
      pack: p.variants?.[0]?.size || "15 ml",
      notes: conciseNotes(p),
      kindLabel,
    });
  }

  const colourMap = new Map<
    string,
    {
      id: string;
      productId: string;
      colorName: string;
      hex: string;
      group: string;
      badgeCode: "C" | "S" | "M";
      badge: string;
      forCandle: boolean;
      forSoap: boolean;
      packs: Map<string, QuestColourPack>;
    }
  >();

  for (const p of products) {
    if (p.category !== "Micas & Pigments" || p.price <= 0 || p.isQuoteOnly || p.inStock === false) continue;
    const pid = String(p.id);
    const pname = cleanTitle(p.title || p.name || "");
    if (/concrete|jesmonite|tempera|acrylic|glitter|sequins|not for cosmetic/i.test(pname)) continue;

    const isMica = /mica|gold dust/i.test(pname);
    const isCosmetic = isMica || /skin safe|soap & cosmetic/i.test(pname);
    const isCandle = isMica || /candle/i.test(pname);
    if (!isCosmetic && !isCandle) continue;

    const badgeCode: "C" | "S" | "M" = isMica ? "M" : isCosmetic ? "S" : "C";
    const badge = isMica ? "Cosmetic-Safe · Mica" : isCosmetic ? "Cosmetic-Safe" : "Candle Color";
    const vars = Array.isArray(p.variants) && p.variants.length ? p.variants : [{ id: pid, size: "10g", price: p.price, inStock: true }];

    for (const v of vars) {
      if (v.inStock === false) continue;
      const rawSize = cleanTitle(v.size || "");
      if (/set of/i.test(rawSize)) continue;
      const sizeLeft = (v.color || rawSize.split("/")[0] || "").replace(/\(.*?\)/g, "").trim();
      let colorLabel = /^\d+\s*(g|ml|kg|l)$/i.test(sizeLeft) ? cleanTitle(pname) : cleanTitle(sizeLeft || pname);
      colorLabel = colorLabel.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      const packMatch = rawSize.match(/(\d+\s*(?:ml|g|gram|kg|l))/i);
      const pack = packMatch
        ? packMatch[1].replace(/gram/i, "g").replace(/\s+/g, "").toLowerCase()
        : rawSize.includes("/")
          ? rawSize.split("/")[1].trim().toLowerCase()
          : "10g";
      const hex = v.hex || colorNameToHex(colorLabel);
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
          price: Number(v.price || p.price),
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
    ...Array.from(colourMap.values()).map((c) => ({
      id: c.id,
      productId: c.productId,
      colorName: c.colorName,
      hex: c.hex,
      group: c.group,
      badgeCode: c.badgeCode,
      badge: c.badge,
      forCandle: c.forCandle,
      forSoap: c.forSoap,
      packs: Array.from(c.packs.values()).sort((a, b) => a.price - b.price),
    })),
  ];

  const vessels: QuestVesselItem[] = [];
  const seenV = new Set<string>();
  for (const p of products) {
    if (
      ![
        "Candle Jars & Containers",
        "Metal Containers & Tins",
        "Attar & Perfume Bottles",
        "Cosmetic Jars & Bottles",
        "Stickers & Labels",
        "Gift Bags & Pouches",
      ].includes(p.category)
    ) {
      continue;
    }
    if (p.price <= 0 || p.isQuoteOnly || p.inStock === false) continue;
    const rawName = cleanTitle(p.title || p.name || "");
    if (
      /silicone mold|mould|soap cutter|pumpkin seed oil|perfume base liquid|water-based pigment|craft knife|bouquet|uv transfer|camel|santa|reindeer|sleigh|tinkerbell|meditating|floating|bucket|rakhi|bhai/i.test(
        rawName
      )
    ) {
      continue;
    }
    const key = rawName.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (seenV.has(key)) continue;
    seenV.add(key);

    let sub = "Jar";
    let mask = 1;
    if (p.category === "Stickers & Labels" || p.category === "Gift Bags & Pouches") {
      sub = "Label";
      mask = 7;
    } else if (p.category === "Attar & Perfume Bottles") {
      sub = "Bottle";
      mask = 4;
    } else if (p.category === "Metal Containers & Tins") {
      sub = "Tin";
      mask = 3;
    } else if (p.category === "Cosmetic Jars & Bottles") {
      sub = "Cosmetic";
      mask = 6;
    }

    const shortName = rawName.split("|")[0].split("–")[0].trim().slice(0, 68);
    vessels.push({
      id: String(p.id),
      name: shortName,
      sub,
      mask,
      price: Number(p.price),
      pack: p.variants?.[0]?.size || "1 Unit",
    });
  }

  globalForQuestCatalog.__ekoraScentQuestCatalog = { bases, oils, colours, vessels };
  return globalForQuestCatalog.__ekoraScentQuestCatalog;
}
