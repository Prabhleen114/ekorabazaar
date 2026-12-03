/**
 * Canonical Product Title Normalization
 *
 * Removes internal supplier SKU codes (e.g. WCM790, CFM298, ARM527, MLD-ARM616, CODE 111),
 * removes internal "(own)" / "[own]" / trailing "own" tags, cleans dangling delimiters and
 * single-piece variant suffixes, and normalizes inconsistent casing (ALL CAPS / lowercase /
 * mixed case) into clean, readable Title Case across the entire storefront, APIs, and DB.
 */

const SUPPLIER_CODE_PREFIXES = [
  "WCM", "CFM", "ARM", "SSM", "SCM", "JKB", "PM", "MC", "CH", "LC", "CP", "PW",
  "HDF", "CO", "ARG", "BBC", "CW", "SPB", "AST", "ACP", "WCT", "CC", "SAC", "LSC",
  "LSF", "ART", "OC", "DP", "ARA", "TMP", "RB", "WC", "ARP", "LBC", "BT", "CL",
  "ADF", "LO", "BQN", "ARC", "UV", "ADB", "ABP", "NT", "AGG", "AI", "CWD", "RCP",
  "SAB", "CWS", "PSR", "EO", "CK", "SSB", "ACM", "SMB", "AFF", "ARR", "CRM", "LHE",
  "PGB", "BCB", "GDC", "PD", "SC", "ACF", "MD", "FO", "ARH", "TG", "LB", "DM",
  "LGB", "BWR", "MCM", "BS", "WCS", "MQ", "CKO", "LBT", "LP", "DCS", "PP", "CU", "ES",
] as const;

const PREF_RE_PART = SUPPLIER_CODE_PREFIXES.join("|");

// Compound supplier prefixes like MLD-ARM616, HOM-WCT033, PKG-HDF024, COL-CON001
const COMPOUND_CODE_RE = new RegExp(
  `\\b(?:MLD|HOM|PKG|COL|RAW|ESS|FRG|WAX)[-–](?:(?:${PREF_RE_PART}|CON)\\d{1,5}[A-Z]?(?:-\\d+(?:\\.\\d+)?[A-Z]?)?)?\\b`,
  "gi"
);

// Range codes like LC001-LC017, SAC004 to SAC018, ARA011 - ARA020, AST005 / AST006, ARM353 - ARM401
const RANGE_CODE_RE = new RegExp(
  `\\b(?:${PREF_RE_PART})\\d{2,5}[A-Z]?\\s*(?:to|[-–/,])\\s*(?:${PREF_RE_PART})\\d{2,5}[A-Z]?\\b`,
  "gi"
);

// Spaced or hyphenated craft codes like WCM-088, WCM 367, SCM 232, JKB – 174, NO WCM 181
const SPACED_CRAFT_CODE_RE = /\b(?:NO\.?\s+)?(?:WCM|CFM|ARM|SSM|SCM|JKB)\s*[-– ]\s*\d{2,5}[A-Z]?\b/gi;

// Explicit "CODE 111" / "CODE: 147"
const WORD_CODE_RE = /\bCODE\s*[-–:]?\s*\d{2,5}[A-Z]?\b/gi;

// No-space supplier codes like CFM298, WCM790, ARM527, ARM392, SSM263, PM041, TG1030-2.5
const NO_SPACE_CODE_RE = new RegExp(
  `\\b(?:${PREF_RE_PART})\\d{2,5}[A-Z]?(?:-\\d+(?:\\.\\d+)?[A-Z]?)?\\b`,
  "gi"
);

// Bare trailing craft code prefix with no number (e.g. "... MOLD WCM", "... NO SCM", "... MOLD CFM")
const TRAILING_BARE_CODE_RE = /(?:\s*[|•·\-–—,/]\s*|\s+)(?:NO\.?\s+)?(?:WCM|CFM|ARM|SSM|SCM|JKB)\s*$/i;

// Parenthesized or bracketed "(own)" / "[own]"
const PAREN_OWN_RE = /[\(\[]\s*own\s*[\)\]]/gi;

// Standalone "own" at end or isolated between delimiters (never touches "Paint Your Own")
const SEGMENT_OWN_RE = /(?:\s*[|•·\-–—,/]\s*|\s+)own(?=\s*(?:[|•·\-–—,/]|$))/gi;

// Pricing/rate artifacts baked into titles (e.g. "Rate: 10/-Each", "rate-10rs")
const RATE_TAG_RE = /\bRate\s*[:\-–]?\s*(?:Rs\.?|₹|INR)?\s*\d+(?:\s*\/\s*-?)?(?:\s*(?:each|pcs?|pc|per\s*pc|rs\.?))?\b/gi;

// Third-party supplier names (including glued prefixes like "VEDINI14")
const SUPPLIER_BRAND_RE = /\b(?:VEDINI|JINDEAL|MATINIMPEX|MATINOL|MATIN)(?=\d|\b)/gi;

const UPPER_ACRONYMS = new Set([
  "3D", "2D", "4D", "5D", "DIY", "LED", "UV", "PVC", "HDPE", "LDPE", "PP", "PET",
  "IFRA", "MSDS", "SDS", "COA", "TDS", "GST", "B2B", "MOQ", "IPA", "DPM", "MMB",
  "SLS", "SLES", "BTMS", "SPF", "GC-MS", "A3", "A4", "A5", "XL", "XXL", "XS",
  "USA", "UK", "AA+", "AAA", "RGB", "USB", "DPG", "IPM", "CP", "MP", "HP", "GI",
  "SS", "PU", "CR", "HD", "MOV", "JKB", "II", "III", "IV", "VI", "VII", "VIII",
]);

const MINOR_WORDS = new Set([
  "and", "or", "of", "for", "with", "in", "on", "at", "to", "by", "from",
  "a", "an", "the", "per", "into", "vs",
]);

const UNIT_MAP: Record<string, string> = {
  ml: "ml",
  l: "L",
  ltr: "Ltr",
  litre: "Litre",
  litres: "Litres",
  liter: "Liter",
  liters: "Liters",
  g: "g",
  gm: "g",
  gms: "g",
  kg: "kg",
  kgs: "kg",
  cm: "cm",
  mm: "mm",
  mg: "mg",
  oz: "oz",
  gsm: "GSM",
  pcs: "pcs",
  pc: "pc",
  w: "W",
  kw: "kW",
  v: "V",
  nm: "nm",
};

function cleanSeparators(input: string): string {
  let s = input;
  // Empty brackets/parens left after code/(own) stripping
  s = s.replace(/\(\s*\)|\[\s*\]|\{\s*\}/g, " ");
  // Normalize space around pipes and collapse empty pipe runs
  s = s.replace(/\s*\|\s*/g, " | ");
  s = s.replace(/(?:\s*\|\s*){2,}/g, " | ");
  // Comma or pipe right before dash (e.g. "Liquid), - Petrol Blue" -> "Liquid) - Petrol Blue")
  s = s.replace(/,\s*[-–]\s*/g, " - ");
  s = s.replace(/\|\s*[-–]\s*/g, " - ");
  // Trailing standalone 'own' after cleanup
  s = s.replace(SEGMENT_OWN_RE, "");
  // Strip trailing bare code prefix like "... NO SCM" or "... WCM"
  s = s.replace(TRAILING_BARE_CODE_RE, "");
  // Strip single-unit Shopify variant suffixes like " - 1", " - 1 Pcs", " / 1"
  s = s.replace(/\s*[-–]\s*1\s*(?:pcs?)?\s*$/i, "");
  s = s.replace(/\s*\/\s*1\s*$/i, "");
  // Re-collapse pipes & trim dangling leading/trailing separators
  s = s.replace(/(?:\s*\|\s*){2,}/g, " | ");
  s = s.replace(/^\s*[|,\-–—:/]+\s*/, "");
  s = s.replace(/\s*[|,\-–—/]+\s*$/, "");
  // Unbalanced trailing closing parens like "...(Expecting Parents))"
  while ((s.match(/\)/g) || []).length > (s.match(/\(/g) || []).length && /\)\s*$/.test(s)) {
    s = s.replace(/\)\s*$/, "");
  }
  // Ensure space before '(' and clean space inside parens
  s = s.replace(/([A-Za-z0-9])\(/g, "$1 (");
  s = s.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
  // Ensure space after comma when followed by a letter (e.g. "Mold,Christmas" -> "Mold, Christmas")
  s = s.replace(/,([A-Za-z])/g, ", $1");
  return s.replace(/\s{2,}/g, " ").trim();
}

function toNormalizedTitleCase(input: string): string {
  const tokens = input.split(/(\s+|\||\/|\(|\)|:|,|–|—)/);
  let atSegmentStart = true;
  const out: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok) continue;

    if (/^\s+$/.test(tok)) {
      out.push(tok);
      continue;
    }

    if (/^(\||:|–|—|\(|\/)$/.test(tok)) {
      if (tok !== "/") atSegmentStart = true;
      out.push(tok);
      continue;
    }

    if (/^(\)|,)$/.test(tok)) {
      out.push(tok);
      continue;
    }

    let atSegmentEnd = true;
    for (let j = i + 1; j < tokens.length; j++) {
      if (/^\s+$/.test(tokens[j])) continue;
      if (!/^(\||:|–|—|\))$/.test(tokens[j])) {
        atSegmentEnd = false;
      }
      break;
    }

    const subParts = tok.split("-");
    const formattedParts = subParts.map((part, pIdx) => {
      if (!part) return part;

      // Preserve trailing period if any (e.g. "1Ltr." or "Cr.")
      const dotMatch = part.match(/^(.+?)(\.+)$/);
      const core = dotMatch ? dotMatch[1] : part;
      const trailingDots = dotMatch ? dotMatch[2] : "";

      const upper = core.toUpperCase();
      const lower = core.toLowerCase();

      if (UPPER_ACRONYMS.has(upper)) return upper + trailingDots;
      if (lower === "ph") return "pH" + trailingDots;
      if (lower === "kg/l" || lower === "kg/ltr") return "kg/L" + trailingDots;

      // Attached number + measurement unit (e.g. 100ML -> 100ml, 1KG -> 1kg, 1300W -> 1300W)
      const unitMatch = core.match(
        /^(\d+(?:\.\d+)?)(ml|l|ltr|litre|litres|liter|liters|g|gm|gms|kg|kgs|cm|mm|mg|oz|gsm|pcs|pc|w|kw|v|nm)$/i
      );
      if (unitMatch) {
        return unitMatch[1] + UNIT_MAP[unitMatch[2].toLowerCase()] + trailingDots;
      }

      // Alphanumeric model numbers (e.g. HD4934, 464, 3D) -> keep letters uppercase
      if (/^[a-zA-Z]+\d+$/.test(core) || /^\d+[a-zA-Z]+$/.test(core)) {
        return upper + trailingDots;
      }

      // Standalone unit preceded shortly by a digit (e.g. "30 ml", "10 pcs")
      if (UNIT_MAP[lower] && i > 0 && /\d/.test(tokens.slice(Math.max(0, i - 3), i).join(""))) {
        return UNIT_MAP[lower] + trailingDots;
      }

      if (lower === "pcs" || lower === "pc") {
        return UNIT_MAP[lower] + trailingDots;
      }

      if (!atSegmentStart && !atSegmentEnd && pIdx === 0 && MINOR_WORDS.has(lower)) {
        return lower + trailingDots;
      }

      if (pIdx > 0 && MINOR_WORDS.has(lower) && pIdx < subParts.length - 1) {
        return lower + trailingDots;
      }

      return core.charAt(0).toUpperCase() + core.slice(1).toLowerCase() + trailingDots;
    });

    out.push(formattedParts.join("-"));
    atSegmentStart = false;
  }

  return out.join("").replace(/\s{2,}/g, " ").trim();
}

/**
 * Normalizes a raw product title for storefront, API, SEO, cart, and DB display.
 * - Strips supplier SKU codes (CFM298, WCM790, ARM527, MLD-ARM616, CODE 111, etc.)
 * - Strips "(own)" / "[own]" / trailing "own"
 * - Cleans pipes, dashes, whitespace, and single-unit "- 1" / "- 1 Pcs" suffixes
 * - Converts ALL CAPS / lowercase / inconsistent casing to clean Title Case
 */
export function normalizeProductTitle(rawTitle: string | null | undefined, fallback = "Untitled Product"): string {
  if (typeof rawTitle !== "string") return fallback;
  const trimmed = rawTitle.replace(/\u00A0/g, " ").trim();
  if (!trimmed) return fallback;

  let s = trimmed;

  // Fix typo " l " used as "|" before codes or segments
  s = s.replace(/\s+l\s+(?=(?:MLD|HOM|PKG|COL)[-–]|[A-Z]{2,5}[-–\s]?\d{2,5})/g, " | ");

  // Strip supplier names and inline "Rate: ..." artifacts
  s = s.replace(SUPPLIER_BRAND_RE, " ");
  s = s.replace(RATE_TAG_RE, " ");

  // Strip (own) / [own]
  s = s.replace(PAREN_OWN_RE, " ");

  // Strip supplier code ranges & individual SKU codes
  s = s.replace(RANGE_CODE_RE, " ");
  s = s.replace(COMPOUND_CODE_RE, " ");
  s = s.replace(SPACED_CRAFT_CODE_RE, " ");
  s = s.replace(WORD_CODE_RE, " ");
  s = s.replace(NO_SPACE_CODE_RE, " ");

  // Run separator & suffix cleanup (two passes guarantee idempotency when codes preceded "own")
  s = cleanSeparators(s);
  s = cleanSeparators(s);

  if (!s) return trimmed;

  return toNormalizedTitleCase(s);
}
