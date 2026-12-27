/**
 * Structured Fine Fragrance, Perfume Bottle & Compatibility metadata extraction.
 * Strictly derives attributes from verified product titles, descriptions, categories,
 * and tags without inventing undocumented claims or branded affiliations.
 */

export interface ReferenceHouseRule {
  canonical: string;
  aliases: string[];
  patterns: RegExp[];
}

export const REFERENCE_HOUSE_RULES: ReferenceHouseRule[] = [
  {
    canonical: "Calvin Klein",
    aliases: ["calvin klein", "ck", "ck one", "ck be", "euphoria", "eternity"],
    patterns: [/\bcalvin\s*klein\b/i, /\bck\s+(?:one|be|in2u|free|euphoria)\b/i, /\bck\b/i],
  },
  {
    canonical: "Bvlgari",
    aliases: ["bvlgari", "bulgari", "aqva", "omnia", "man in black"],
    patterns: [/\bbvlgari\b/i, /\bbulgari\b/i],
  },
  {
    canonical: "Dior",
    aliases: ["dior", "christian dior", "sauvage", "jadore", "miss dior", "fahrenheit"],
    patterns: [/\b(?:christian\s+)?dior\b/i, /\bsauvage\b/i, /\bj['’]?adore\b/i, /\bfahrenheit\b/i],
  },
  {
    canonical: "Gucci",
    aliases: ["gucci", "flora", "guilty", "bloom"],
    patterns: [/\bgucci\b/i],
  },
  {
    canonical: "Chanel",
    aliases: ["chanel", "coco mademoiselle", "bleu de chanel", "chance"],
    patterns: [/\bchanel\b/i, /\bcoco\s+mademoiselle\b/i, /\bbleu\s+de\s+chanel\b/i],
  },
  {
    canonical: "Burberry",
    aliases: ["burberry", "her", "brit", "london"],
    patterns: [/\bburberry\b/i],
  },
  {
    canonical: "Tom Ford",
    aliases: ["tom ford", "oud wood", "tobacco vanille", "black orchid", "lost cherry", "ombre leather"],
    patterns: [/\btom\s*ford\b/i, /\boud\s*wood\b/i, /\btobacco\s*vanille\b/i, /\blost\s*cherry\b/i],
  },
  {
    canonical: "Creed",
    aliases: ["creed", "aventus", "silver mountain water", "green irish tweed"],
    patterns: [/\bcreed\b/i, /\baventus\b/i, /\bsilver\s*mountain\s*water\b/i],
  },
  {
    canonical: "Yves Saint Laurent",
    aliases: ["yves saint laurent", "ysl", "black opium", "libre", "la nuit"],
    patterns: [/\byves\s*saint\s*laurent\b/i, /\bysl\b/i, /\bblack\s*opium\b/i, /\blibre\b/i],
  },
  {
    canonical: "Versace",
    aliases: ["versace", "eros", "dylan blue", "bright crystal"],
    patterns: [/\bversace\b/i],
  },
  {
    canonical: "Giorgio Armani",
    aliases: ["armani", "giorgio armani", "acqua di gio", "stronger with you", "my way"],
    patterns: [/\barmani\b/i, /\bacqua\s*di\s*gio\b/i],
  },
  {
    canonical: "Paco Rabanne",
    aliases: ["paco rabanne", "1 million", "one million", "invictus", "olympea"],
    patterns: [/\bpaco\s*rabanne\b/i, /\b1\s*million\b/i, /\binvictus\b/i, /\bolympea\b/i],
  },
  {
    canonical: "Carolina Herrera",
    aliases: ["carolina herrera", "c.h", "good girl", "bad boy", "212"],
    patterns: [/\bcarolina\s*herrera\b/i, /\bc\.?h\b/i, /\bgood\s*girl\b/i, /\bbad\s*boy\b/i, /\b212\s*(?:vip|men|sexy)\b/i],
  },
  {
    canonical: "Hugo Boss",
    aliases: ["hugo boss", "boss", "boss bottled"],
    patterns: [/\bhugo\s*boss\b/i, /\bboss\s+(?:bottled|orange|the\s*scent)\b/i],
  },
  {
    canonical: "Davidoff",
    aliases: ["davidoff", "cool water"],
    patterns: [/\bdavidoff\b/i, /\bcool\s*water\b/i],
  },
  {
    canonical: "Rasasi",
    aliases: ["rasasi", "hawas"],
    patterns: [/\brasasi\b/i, /\bhawas\b/i],
  },
  {
    canonical: "Lattafa",
    aliases: ["lattafa", "khamrah", "badee al oud", "raghba"],
    patterns: [/\blattafa\b/i, /\bbadee\s*al\s*oud\b/i, /\braghba\b/i],
  },
  {
    canonical: "Jean Paul Gaultier",
    aliases: ["jean paul gaultier", "jpg", "le male", "scandal", "ultra male"],
    patterns: [/\bjean\s*paul\b/i, /\bjpg\b/i, /\ble\s*male\b/i],
  },
  {
    canonical: "Maison Francis Kurkdjian",
    aliases: ["maison francis kurkdjian", "mfk", "baccarat rouge", "br540", "oud satin mood"],
    patterns: [/\bkurkdjian\b/i, /\bbaccarat\s*rouge\b/i, /\bbr\s*540\b/i],
  },
  {
    canonical: "Givenchy",
    aliases: ["givenchy", "l'interdit", "gentleman"],
    patterns: [/\bgivenchy\b/i],
  },
  {
    canonical: "Lacoste",
    aliases: ["lacoste"],
    patterns: [/\blacoste\b/i],
  },
  {
    canonical: "Montblanc",
    aliases: ["montblanc", "mont blanc", "explorer", "legend"],
    patterns: [/\bmont\s*blanc\b/i],
  },
  {
    canonical: "Viktor & Rolf",
    aliases: ["viktor & rolf", "viktor", "flowerbomb", "spicebomb"],
    patterns: [/\bviktor\b/i, /\bflowerbomb\b/i, /\bspicebomb\b/i],
  },
  {
    canonical: "Azzaro",
    aliases: ["azzaro", "most wanted", "chrome"],
    patterns: [/\bazzaro\b/i],
  },
  {
    canonical: "DKNY",
    aliases: ["dkny", "be delicious"],
    patterns: [/\bdkny\b/i],
  },
];

export const FRAGRANCE_FAMILY_RULES: Array<{ canonical: string; pattern: RegExp }> = [
  { canonical: "Oud", pattern: /\boudh?\b|\bagarwood\b/i },
  { canonical: "Oriental", pattern: /\boriental\b|\bamber\b|\bmysore\b|\bincense\b|\bmyrrh\b/i },
  { canonical: "Gourmand", pattern: /\bgourmand\b|\bvanilla\b|\bcaramel\b|\bchocolate\b|\bcoffee\b|\bpraline\b|\btonka\b|\bhoney\b/i },
  { canonical: "Aquatic", pattern: /\baquatic\b|\bmarine\b|\bocean\b|\bsea\s*salt\b|\baqua\b|\baqva\b|\bcool\s*water\b/i },
  { canonical: "Floral", pattern: /\bfloral\b|\brose\b|\bjasmine\b|\bneroli\b|\blavender\b|\bpeony\b|\btuberose\b|\blily\b|\bmogra\b/i },
  { canonical: "Fruity", pattern: /\bfruity\b|\bapple\b|\bpeach\b|\bberry\b|\bpear\b|\bcherry\b|\bplum\b|\bmango\b|\bpineapple\b/i },
  { canonical: "Woody", pattern: /\bwoody\b|\bsandal\b|\bcedar\b|\bvetiver\b|\bpatchouli\b|\boakmoss\b|\bwood\b/i },
  { canonical: "Citrus", pattern: /\bcitrus\b|\bbergamot\b|\blemon\b|\borange\b|\bmandarin\b|\bgrapefruit\b|\blime\b/i },
  { canonical: "Musk", pattern: /\bmusk\b/i },
  { canonical: "Fresh", pattern: /\bfresh\b|\bclean\b|\bcrisp\b|\bmint\b|\bozone\b/i },
];

export function normalizeReferenceHouseAlias(raw?: string | null): string {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "";
  for (const rule of REFERENCE_HOUSE_RULES) {
    if (
      rule.canonical.toLowerCase() === s ||
      rule.aliases.some((a) => a === s) ||
      rule.patterns.some((p) => p.test(s))
    ) {
      return rule.canonical;
    }
  }
  return String(raw || "").trim();
}

export function extractReferenceHouse(product: {
  name?: string;
  title?: string;
  description?: string;
  tags?: unknown;
  category?: string;
}): string | null {
  const cat = String(product?.category || "").toLowerCase();
  if (cat && !cat.includes("fragrance") && !cat.includes("perfume") && !cat.includes("attar")) {
    return null;
  }
  const tagsStr = Array.isArray(product?.tags) ? product.tags.join(" ") : "";
  const hay = `${product?.name || product?.title || ""} ${product?.description || ""} ${tagsStr}`;
  for (const rule of REFERENCE_HOUSE_RULES) {
    if (rule.patterns.some((p) => p.test(hay))) {
      return rule.canonical;
    }
  }
  return null;
}

export function extractFragranceFamilies(product: {
  name?: string;
  title?: string;
  description?: string;
  tags?: unknown;
  category?: string;
}): string[] {
  const cat = String(product?.category || "").toLowerCase();
  if (
    cat &&
    !cat.includes("fragrance") &&
    !cat.includes("perfume") &&
    !cat.includes("attar") &&
    !cat.includes("essential")
  ) {
    return [];
  }
  const tagsStr = Array.isArray(product?.tags) ? product.tags.join(" ") : "";
  const hay = `${product?.name || product?.title || ""} ${product?.description || ""} ${tagsStr}`;
  const out: string[] = [];
  for (const fam of FRAGRANCE_FAMILY_RULES) {
    if (fam.pattern.test(hay)) out.push(fam.canonical);
  }
  return out;
}

export function matchesCompatibilityFilter(
  product: { name?: string; title?: string; category?: string; description?: string; tags?: unknown },
  compat: string
): boolean {
  const c = compat.trim().toLowerCase();
  if (!c) return true;
  const cat = String(product?.category || "").toLowerCase();
  const title = String(product?.name || product?.title || "");
  const desc = String(product?.description || "");
  const hay = `${title} ${desc} ${Array.isArray(product?.tags) ? product.tags.join(" ") : ""}`;

  if (c === "cp-tested" || c === "cold-process") {
    return /\bcold\s*process\b/i.test(hay);
  }
  if (c === "hp-tested" || c === "hot-process") {
    return /\bhot\s*process\b/i.test(hay);
  }
  if (c === "vanillin-free") {
    return /\bvanillin[- ]?free\b/i.test(hay);
  }
  if (c === "food-contact" || c === "food-grade") {
    return (
      /\bfood[- ]?grade\b|\bfood[- ]?contact\b|\bfood\s*safe\b/i.test(`${title} ${desc}`) &&
      (cat.includes("culinary") || cat.includes("chocolate") || cat.includes("baking") || cat.includes("flavor") || cat.includes("flavour"))
    );
  }
  if (c === "mini-bottle") {
    return (
      (cat.includes("attar") || cat.includes("perfume bottle")) &&
      !/\bcar\s+hanging\b/i.test(title) &&
      /\b(?:2|3|5|6|8|10|12|15|20)\s*ml\b|\bmini\b|\bpocket\b|\bpen\b|\bvial\b/i.test(title)
    );
  }
  if (c === "full-bottle") {
    return (
      (cat.includes("attar") || cat.includes("perfume bottle") || cat.includes("cosmetic jars")) &&
      !/\bcar\s+hanging\b/i.test(title) &&
      /\b(?:30|50|60|100|120|200|250|500)\s*ml\b/i.test(title)
    );
  }
  return true;
}

export const NICHE_REFERENCE_HOUSES = new Set([
  "Creed",
  "Tom Ford",
  "Maison Francis Kurkdjian",
  "Viktor & Rolf",
  "Rasasi",
  "Lattafa",
]);

export function isNicheStyleFineFragrance(product: {
  name?: string;
  title?: string;
  description?: string;
  tags?: unknown;
  category?: string;
}): boolean {
  const house = extractReferenceHouse(product);
  if (house && NICHE_REFERENCE_HOUSES.has(house)) return true;
  const hay = `${product?.name || product?.title || ""} ${product?.description || ""}`.toLowerCase();
  return /\bniche\b|\bprivate\s*blend\b|\boud\b|\boudh\b|\bextrait\b/.test(hay);
}
