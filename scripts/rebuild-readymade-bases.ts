import "dotenv/config";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { Client } from "pg";
import { exportCatalogJson } from "./export-catalog-json";

dotenv.config({ path: ".env.local" });
dotenv.config();

const APPLY = process.argv.includes("--apply");
const GEN_IMAGES = process.argv.includes("--images") || (APPLY && !process.argv.includes("--skip-images"));

interface FragranceSpec {
  key: string;
  name: string;
  slugBase: string;
  topNote: string;
  heartNote: string;
  baseNote: string;
  vibe: string;
  subtitleTag: string;
  /** Identified physical ml in stock for Reed/Car (0 = Out of Stock) */
  carReedStockMl?: number;
  /** Optional legacy IDs to preserve Google-indexed canonical URLs */
  reedId?: string;
  carId?: string;
  attarId?: string;
  inCarReed?: boolean;
  inAttar?: boolean;
}

const FRAGRANCES: FragranceSpec[] = [
  // ── 1. In-Stock Interchangeable Car & Reed Bases (9 fragrances) ──
  {
    key: "evergreen",
    name: "Evergreen",
    slugBase: "evergreen",
    carReedStockMl: 200,
    inCarReed: true,
    inAttar: false,
    carId: "8080",
    reedId: "8059",
    subtitleTag: "BOTANICAL FOREST",
    topNote: "Sparkling Citrus & Crushed Green Leaves",
    heartNote: "Wild Rainforest Flora",
    baseNote: "Cooling Forest Earth",
    vibe: "House of Ekora R&D Formulation — A lush, humid botanical canopy. Sharp, deeply green, and cooling.",
  },
  {
    key: "rain-soaked-earth",
    name: "Rain-Soaked Earth",
    slugBase: "rain-soaked-earth",
    carReedStockMl: 200,
    inCarReed: true,
    inAttar: false,
    carId: "8088",
    reedId: "8067",
    subtitleTag: "MONSOON PETRICHOR",
    topNote: "Wet Botanical Hyacinth",
    heartNote: "Warm Calendula Earth",
    baseNote: "Deep Rich Petrichor & Damp Woods",
    vibe: "House of Ekora R&D Formulation — Captures the grounding scent of first rain hitting warm summer soil.",
  },
  {
    key: "overgrown-conservatory",
    name: "Overgrown Conservatory",
    slugBase: "overgrown-conservatory",
    carReedStockMl: 150,
    inCarReed: true,
    inAttar: false,
    carId: "8086",
    reedId: "8065",
    subtitleTag: "BOTANICAL GLASSHOUSE",
    topNote: "Sunlit Citrus Burst",
    heartNote: "Wild Blooming Honeysuckle",
    baseNote: "Hypnotic Vanilla Tonka",
    vibe: "House of Ekora R&D Formulation — A luminous botanical floral gourmand crafted in small R&D batches.",
  },
  {
    key: "sector-17-downpour",
    name: "Sector 17 Downpour",
    slugBase: "sector-17-downpour",
    carReedStockMl: 150,
    inCarReed: true,
    inAttar: false,
    carId: "8090",
    reedId: "8069",
    subtitleTag: "AQUATIC ESPRESSO",
    topNote: "Crisp Aquatic Lotus",
    heartNote: "Freshly Ground Espresso",
    baseNote: "Wet Concrete & Dark Woods",
    vibe: "House of Ekora R&D Formulation — Hyper-modern atmospheric blend where aquatic lotus meets dark roasted espresso.",
  },
  {
    key: "grounded-journey",
    name: "Grounded Journey",
    slugBase: "grounded-journey",
    carReedStockMl: 100,
    inCarReed: true,
    inAttar: false,
    carId: "8082",
    reedId: "8061",
    subtitleTag: "MEDITATIVE WOODS",
    topNote: "Calming Citrus Zest",
    heartNote: "Soothing Earthy Calendula",
    baseNote: "Deep Meditative Woods",
    vibe: "House of Ekora R&D Formulation — A calm, grounding woody sanctuary crafted for serene living spaces and daily drives.",
  },
  {
    key: "autumn-clarity",
    name: "Autumn Clarity",
    slugBase: "autumn-clarity",
    carReedStockMl: 80,
    inCarReed: true,
    inAttar: false,
    carId: "8075",
    reedId: "8054",
    subtitleTag: "SUNLIT CITRUS & NECTAR",
    topNote: "Sparkling Sunlit Citrus",
    heartNote: "Sweet Wild Honeysuckle",
    baseNote: "Warm Floral Nectar",
    vibe: "House of Ekora R&D Formulation — Uplifting sunlit citrus opening leading into lingering sweet wild honeysuckle nectar.",
  },
  {
    key: "alchemist-oven",
    name: "Alchemist Oven",
    slugBase: "alchemist-oven",
    carReedStockMl: 100,
    inCarReed: true,
    inAttar: false,
    subtitleTag: "WARM APOTHECARY",
    topNote: "Warm Bergamot & Toasted Amber",
    heartNote: "Spiced Botanical Resin & White Blossom",
    baseNote: "Rich Hearth Woods & Creamy Tonka",
    vibe: "House of Ekora R&D Formulation — Warm apothecary hearth blend layering resinous amber woods with soft toasted tonka.",
  },
  {
    key: "crisp-water",
    name: "Crisp Water",
    slugBase: "crisp-water",
    carReedStockMl: 100,
    inCarReed: true,
    inAttar: false,
    subtitleTag: "AQUATIC MINERAL",
    topNote: "Crisp Aquatic Mist & Bergamot",
    heartNote: "Cool White Lotus & Mineral Rain",
    baseNote: "Clean Driftwood & Sheer Musk",
    vibe: "House of Ekora R&D Formulation — Clean, brisk watery freshness evoking clear mountain air and coastal rain.",
  },
  {
    key: "cafe-noir",
    name: "Café Noir",
    slugBase: "cafe-noir",
    carReedStockMl: 50,
    inCarReed: true,
    inAttar: true,
    attarId: "8099",
    subtitleTag: "ROASTED COFFEE & TONKA",
    topNote: "Candied Bitter Orange Peel",
    heartNote: "Rich Dark Roasted Coffee",
    baseNote: "Chic Vanilla Tonka",
    vibe: "House of Ekora R&D Formulation — Dark roasted coffee and candied bitter orange peel grounded in smooth vanilla tonka.",
  },

  // ── 2. Attar-Only Existing Stock Fragrances (4 more + Café Noir above = 5) ──
  {
    key: "golden-woods",
    name: "Golden Woods",
    slugBase: "golden-woods",
    inCarReed: false,
    inAttar: true,
    attarId: "8102",
    subtitleTag: "AMBER & BITTER ORANGE",
    topNote: "Sharp Bitter Orange Peel",
    heartNote: "Uplifting Sunlit Citrus",
    baseNote: "Warm Amber Woods",
    vibe: "House of Ekora R&D Formulation — Sophisticated bitter orange peel layered over warm amber and boutique woods.",
  },
  {
    key: "chandigarh-downpour",
    name: "Chandigarh Downpour",
    slugBase: "chandigarh-downpour",
    inCarReed: false,
    inAttar: true,
    attarId: "8111",
    subtitleTag: "LOTUS & ESPRESSO",
    topNote: "Crisp Aquatic Lotus",
    heartNote: "Freshly Ground Espresso",
    baseNote: "Wet Concrete & Dark Woods",
    vibe: "House of Ekora R&D Formulation — Atmospheric aquatic lotus meets warm espresso on rain-washed stone.",
  },
  {
    key: "alchemist-of-one",
    name: "Alchemist of One",
    slugBase: "alchemist-of-one",
    inCarReed: false,
    inAttar: true,
    attarId: "8572",
    subtitleTag: "APOTHECARY ATTAR",
    topNote: "Bright Botanical Citrus Opening",
    heartNote: "Artisan White Floral Heart",
    baseNote: "Warm Resinous Woods & Amber",
    vibe: "House of Ekora R&D Formulation — Signature custom apothecary non-alcoholic attar crafted with luminous white florals and resinous amber.",
  },
  {
    key: "shivalik-woods",
    name: "Shivalik Woods",
    slugBase: "shivalik-woods",
    inCarReed: false,
    inAttar: true,
    attarId: "8112",
    subtitleTag: "HIMALAYAN HONEYSUCKLE",
    topNote: "Bright Floral Nectar",
    heartNote: "Wild Sweet Honeysuckle",
    baseNote: "Deep Boutique Woods",
    vibe: "House of Ekora R&D Formulation — Deep, sweet Himalayan honeysuckle nectar over warm boutique woods.",
  },

  // ── 3. Newly Introduced Attar-Only Fragrances (14 + 3 = 17) ──
  {
    key: "noor-gulab",
    name: "Noor Gulab",
    slugBase: "noor-gulab",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "DAMASK ROSE & OUDH",
    topNote: "Fresh Green Citrus",
    heartNote: "Luminous Damask Rose Accord",
    baseNote: "Saffron Oudh & Sandalwood",
    vibe: "House of Ekora R&D Formulation — Radiant green rose opening into warm saffron oudh and creamy sandalwood.",
  },
  {
    key: "mogra-courtyard",
    name: "Mogra Courtyard",
    slugBase: "mogra-courtyard",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "JASMINE & SANDALWOOD",
    topNote: "Dewy Evening Floral",
    heartNote: "Fresh Mogra & Garden Rose",
    baseNote: "Creamy Heritage Sandalwood",
    vibe: "House of Ekora R&D Formulation — Pure blooming courtyard mogra softened with rose petals and creamy chandan.",
  },
  {
    key: "sandal-dusk",
    name: "Sandal Dusk",
    slugBase: "sandal-dusk",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "CHANDAN & SMOKY OUDH",
    topNote: "Soft Rose Freshness",
    heartNote: "Velvet Rose & Smoky Oudh",
    baseNote: "Mysore-Style Sandalwood & Resinous Woods",
    vibe: "House of Ekora R&D Formulation — Serene twilight sandalwood enriched with gentle rose and smoldering oudh.",
  },
  {
    key: "bergamot-orchid",
    name: "Bergamot Orchid",
    slugBase: "bergamot-orchid",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "CITRUS & SPICED ORCHID",
    topNote: "Sparkling Bergamot & Sweet Orange",
    heartNote: "Wild Orchid, Lavender & Honeysuckle",
    baseNote: "Warm Cinnamon Bark & Woods",
    vibe: "House of Ekora R&D Formulation — Bright Italian-style bergamot and velvet orchid balanced with warm spice.",
  },
  {
    key: "citrus-veranda",
    name: "Citrus Veranda",
    slugBase: "citrus-veranda",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "BERGAMOT & BLOSSOM",
    topNote: "Zesty Fresh Bergamot",
    heartNote: "Sweet Honeysuckle & Lavender",
    baseNote: "Soft Sunlit Floral Musk",
    vibe: "House of Ekora R&D Formulation — Airy citrus veranda mist blooming with sweet honeysuckle and fresh herbs.",
  },
  {
    key: "mogra-morning",
    name: "Mogra Morning",
    slugBase: "mogra-morning",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "DAWN WHITE FLORAL",
    topNote: "Morning Citrus Mist",
    heartNote: "Fresh Mogra, Lavender & Honeysuckle",
    baseNote: "Soft White Floral Nectar",
    vibe: "House of Ekora R&D Formulation — Freshly plucked dawn mogra lifted by crisp citrus and dew-kissed petals.",
  },
  {
    key: "rose-water-sky",
    name: "Rose Water Sky",
    slugBase: "rose-water-sky",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "SHEER ROSE & CITRUS",
    topNote: "Bergamot & Orange Blossom",
    heartNote: "Translucent Rose Water & Honeysuckle",
    baseNote: "Gentle Clean Floral Musk",
    vibe: "House of Ekora R&D Formulation — Weightless rosewater veil brightened with crisp citrus and airy blossom.",
  },
  {
    key: "cafe-santal",
    name: "Cafe Santal",
    slugBase: "cafe-santal",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "ESPRESSO & SANDALWOOD",
    topNote: "Fresh Roasted Coffee Opening",
    heartNote: "Creamy Café Latte & Floral Nectar",
    baseNote: "Smooth Sandalwood & Warm Amber",
    vibe: "House of Ekora R&D Formulation — Creamy artisanal coffee poured over meditative sandalwood and warm amber.",
  },
  {
    key: "blackberry-gulab",
    name: "Blackberry Gulab",
    slugBase: "blackberry-gulab",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "DARK BERRY & ROSE",
    topNote: "Juicy Wild Blackberry & Citrus",
    heartNote: "Velvet Crimson Gulab",
    baseNote: "Soft Fruity Musk & Woods",
    vibe: "House of Ekora R&D Formulation — Plump wild blackberry juice swirled with lush crimson rose petals.",
  },
  {
    key: "berry-espresso",
    name: "Berry Espresso",
    slugBase: "berry-espresso",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "BERRY & ROAST COFFEE",
    topNote: "Tart Forest Berry & Espresso",
    heartNote: "Creamy Cappuccino & Blackberry",
    baseNote: "Warm Sandalwood & Creamy Amber",
    vibe: "House of Ekora R&D Formulation — Bold dark-roast espresso lifted by tart wild berries and ambered woods.",
  },
  {
    key: "orchid-amber",
    name: "Orchid Amber",
    slugBase: "orchid-amber",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "ORCHID & GOLDEN AMBER",
    topNote: "Bitter Orange & Bergamot",
    heartNote: "Velvet Orchid, Lavender & Warm Spice",
    baseNote: "Resinous Golden Amber & Sandalwood",
    vibe: "House of Ekora R&D Formulation — Opulent nocturnal orchid draped in glowing golden amber and sandalwood.",
  },
  {
    key: "lavender",
    name: "Lavender",
    slugBase: "lavender",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "HERBAL BOTANICAL",
    topNote: "Bergamot & Highland Lavender",
    heartNote: "Neroli, Rose Geranium & Honeysuckle",
    baseNote: "Soft Herbal Woods",
    vibe: "House of Ekora R&D Formulation — Calming botanical lavender harmonized with neroli, geranium, and soft woods.",
  },
  {
    key: "orange-silk",
    name: "Orange Silk",
    slugBase: "orange-silk",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "CITRUS & YLANG SILK",
    topNote: "Sweet Mandarin Orange & Lemon",
    heartNote: "Ylang Ylang, Mogra & Honeysuckle",
    baseNote: "Silky Floral Herbal Finish",
    vibe: "House of Ekora R&D Formulation — Silky golden citrus ribboned through creamy ylang-ylang and white petals.",
  },
  {
    key: "gulab-oudh",
    name: "Gulab Oudh",
    slugBase: "gulab-oudh",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "ROYAL ROSE & OUDH",
    topNote: "Fresh Damask Rose Petals",
    heartNote: "Velvet Gulab & Spiced Resin",
    baseNote: "Deep Aged Oudh & Sandalwood",
    vibe: "House of Ekora R&D Formulation — Classic royal pairing of opulent red gulab and deep, lingering agarwood.",
  },
  {
    key: "cashmere-rose",
    name: "Cashmere Rose",
    slugBase: "cashmere-rose",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "VELVET GULAB",
    topNote: "Golden Spice & Marigold",
    heartNote: "Royal Damask Rose",
    baseNote: "Creamy Vanilla Tonka",
    vibe: "House of Ekora R&D Formulation — Plush damask rose wrapped in warm marigold spice and cashmere-soft tonka.",
  },
  {
    key: "oudh-majestique",
    name: "Oudh Majestique",
    slugBase: "oudh-majestique",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "CRIMSON OUDH",
    topNote: "Velvet Crimson Rose",
    heartNote: "Sweet Vanilla Tonka",
    baseNote: "Deep Smoldering Oudh",
    vibe: "House of Ekora R&D Formulation — Regal crimson rose and sweet tonka anchored by rich smoldering oudh.",
  },
  {
    key: "malabar-oudh",
    name: "Malabar Oudh",
    slugBase: "malabar-oudh",
    inCarReed: false,
    inAttar: true,
    subtitleTag: "COASTAL SPICE & OUDH",
    topNote: "Smooth Meditative Woods",
    heartNote: "Creamy Vanilla Tonka",
    baseNote: "Intoxicating Velvet Oudh",
    vibe: "House of Ekora R&D Formulation — Coastal Malabar spice warmth resting on smooth meditative woods and velvet oudh.",
  },

  // ── 4. Introduced in ALL THREE Sections (7 fragrances) ──
  {
    key: "amalfi-coast",
    name: "Amalfi Coast",
    slugBase: "amalfi-coast",
    carReedStockMl: 5000,
    inCarReed: true,
    inAttar: true,
    subtitleTag: "MEDITERRANEAN CITRUS",
    topNote: "Sunlit Amalfi Lemon & Bergamot",
    heartNote: "Coastal Neroli & Sea Spray",
    baseNote: "White Cedar & Clean Musk",
    vibe: "House of Ekora R&D Formulation — Crisp Mediterranean citrus breeze with sparkling lemon peel and sunlit coastal woods.",
  },
  {
    key: "golden-garden",
    name: "Golden Garden",
    slugBase: "golden-garden",
    carReedStockMl: 5000,
    inCarReed: true,
    inAttar: true,
    subtitleTag: "BOTANICAL FLORAL",
    topNote: "Dewy Green Blossom & Mandarin",
    heartNote: "Sunlit Honeysuckle & Jasmine",
    baseNote: "Warm Honeyed Woods",
    vibe: "House of Ekora R&D Formulation — Lush golden botanical garden alive with sweet nectar and sunlit florals.",
  },
  {
    key: "wild-flower-nectar",
    name: "Wild Flower Nectar",
    slugBase: "wild-flower-nectar",
    carReedStockMl: 5000,
    inCarReed: true,
    inAttar: true,
    subtitleTag: "MEADOW HONEY & FLORAL",
    topNote: "Crushed Wild Meadow Greens",
    heartNote: "Golden Honeysuckle & Wildflower Honey",
    baseNote: "Soft Hay & Creamy Woods",
    vibe: "House of Ekora R&D Formulation — Sweet wildflower meadow nectar layered over warm sun-dried botanicals.",
  },
  {
    key: "frosted-berry-cupcake",
    name: "Frosted Berry Cupcake",
    slugBase: "frosted-berry-cupcake",
    carReedStockMl: 5000,
    inCarReed: true,
    inAttar: true,
    subtitleTag: "BERRY GOURMAND",
    topNote: "Sugared Blackberry & Red Berry",
    heartNote: "Whipped Vanilla Buttercream",
    baseNote: "Warm Baked Cake & Tonka",
    vibe: "House of Ekora R&D Formulation — Playful patisserie gourmand blending ripe berries with velvety vanilla frosting.",
  },
  {
    key: "mixed-berry-tart",
    name: "Mixed Berry Tart",
    slugBase: "mixed-berry-tart",
    carReedStockMl: 5000,
    inCarReed: true,
    inAttar: true,
    subtitleTag: "ORCHARD BERRY PASTRY",
    topNote: "Tangy Blackcurrant & Raspberry",
    heartNote: "Jammy Forest Berries & Pastry Glaze",
    baseNote: "Toasted Almond & Vanilla Bean",
    vibe: "House of Ekora R&D Formulation — Vibrant orchard berry compote nestled in warm buttery pastry crust.",
  },
  {
    key: "wild-blackberry-galette",
    name: "Wild Blackberry Galette",
    slugBase: "wild-blackberry-galette",
    carReedStockMl: 5000,
    inCarReed: true,
    inAttar: true,
    subtitleTag: "BLACKBERRY & CRUST",
    topNote: "Crushed Wild Blackberry & Zest",
    heartNote: "Spiced Berry Compote",
    baseNote: "Golden Flaky Pastry & Warm Amber",
    vibe: "House of Ekora R&D Formulation — Rustic dark blackberry bake enriched with warm caramelized crust notes.",
  },
  {
    key: "golden-hour",
    name: "Golden Hour",
    slugBase: "golden-hour",
    carReedStockMl: 5000,
    inCarReed: true,
    inAttar: true,
    subtitleTag: "WARM SUNSET AMBER",
    topNote: "Warm Mandarin & Golden Saffron",
    heartNote: "Luminous Jasmine & Peach Blossom",
    baseNote: "Velvet Amber & Sandalwood",
    vibe: "House of Ekora R&D Formulation — Warm sunset radiance capturing late-afternoon amber glow over soft florals.",
  },
];

interface VariantDef {
  size: string;
  price: number;
  stock: number;
  inStock: boolean;
  weightKg: number;
}

interface ManifestEntry {
  id: string;
  category: "reed" | "car" | "attar";
  dbCategory: "Scented Reed Diffuser Bases" | "Car Diffuser Bases" | "Ready-to-Use Attars";
  brand: "House of Ekora";
  template: 1;
  name: string;
  productTitle: string;
  subtitle: string;
  badge: string;
  slug: string;
  originalFamily: string;
  formulaCode: string;
  loggedMl: number;
  stockUnits: number;
  basePriceINR: number;
  topNote: string;
  heartNote: string;
  baseNote: string;
  vibe: string;
  variants: VariantDef[];
}

function buildReedVariants(stockMl: number): VariantDef[] {
  const specs = [
    { size: "50 ml", ml: 50, price: 250, weightKg: 0.05 },
    { size: "100 ml", ml: 100, price: 385, weightKg: 0.1 },
    { size: "250 ml", ml: 250, price: 950, weightKg: 0.25 },
    { size: "500 ml", ml: 500, price: 1730, weightKg: 0.5 },
    { size: "1 Litre", ml: 1000, price: 3130, weightKg: 1.0 },
  ];
  return specs.map((s) => {
    const units = stockMl > 0 ? Math.floor(stockMl / s.ml) : 0;
    return {
      size: s.size,
      price: s.price,
      stock: units,
      inStock: units > 0,
      weightKg: s.weightKg,
    };
  });
}

function buildCarVariants(stockMl: number): VariantDef[] {
  const specs = [
    { size: "10 ml", ml: 10, price: 135, weightKg: 0.01 },
    { size: "100 ml", ml: 100, price: 450, weightKg: 0.1 },
    { size: "500 ml", ml: 500, price: 1850, weightKg: 0.5 },
    { size: "500 ml (5 × 100 ml Bundle)", ml: 500, price: 1850, weightKg: 0.5 },
    { size: "1 Litre", ml: 1000, price: 3500, weightKg: 1.0 },
  ];
  return specs.map((s) => {
    const units = stockMl > 0 ? Math.floor(stockMl / s.ml) : 0;
    return {
      size: s.size,
      price: s.price,
      stock: units,
      inStock: units > 0,
      weightKg: s.weightKg,
    };
  });
}

function buildAttarVariants(): VariantDef[] {
  const sizes = [
    { size: "10 ml", ml: 10, price: 156, weightKg: 0.01, available: true },
    { size: "50 ml", ml: 50, price: 300, weightKg: 0.05, available: true },
    { size: "100 ml", ml: 100, price: 520, weightKg: 0.1, available: true },
    { size: "500 ml", ml: 500, price: 2270, weightKg: 0.5, available: true },
    { size: "1 Litre", ml: 1000, price: 4200, weightKg: 1.0, available: false },
  ];
  const textures = [
    "Honey Attar (Thick, Goopy)",
    "Plain Attar (Thin, Quick-Absorbing)",
  ];
  const out: VariantDef[] = [];
  for (const s of sizes) {
    for (const tex of textures) {
      out.push({
        size: `${s.size} / ${tex}`,
        price: s.price,
        stock: s.available ? 500 : 0,
        inStock: s.available,
        weightKg: s.weightKg,
      });
    }
  }
  return out;
}

function buildManifest(): ManifestEntry[] {
  let nextNewId = 8601;
  const allocId = (preset?: string) => (preset ? preset : String(nextNewId++));
  const entries: ManifestEntry[] = [];

  for (const f of FRAGRANCES) {
    const stockMl = Math.max(0, f.carReedStockMl ?? 0);

    if (f.inCarReed) {
      const carVars = buildCarVariants(stockMl);
      const carMaxUnits = carVars.reduce((m, v) => (v.inStock ? Math.max(m, v.stock) : m), 0);
      entries.push({
        id: allocId(f.carId),
        category: "car",
        dbCategory: "Car Diffuser Bases",
        brand: "House of Ekora",
        template: 1,
        name: f.name,
        productTitle: `${f.name} — Car Diffuser Base by House of Ekora (Ready to Use)`,
        subtitle: f.subtitleTag,
        badge: "HOUSE OF EKORA • CAR DIFFUSER",
        slug: `${f.slugBase}-car-diffuser-base`,
        originalFamily: f.name,
        formulaCode: `HOE-CAR-${f.slugBase.toUpperCase()}`,
        loggedMl: stockMl,
        stockUnits: carMaxUnits,
        basePriceINR: 135,
        topNote: f.topNote,
        heartNote: f.heartNote,
        baseNote: f.baseNote,
        vibe: f.vibe,
        variants: carVars,
      });

      const reedVars = buildReedVariants(stockMl);
      const reedMaxUnits = reedVars.reduce((m, v) => (v.inStock ? Math.max(m, v.stock) : m), 0);
      entries.push({
        id: allocId(f.reedId),
        category: "reed",
        dbCategory: "Scented Reed Diffuser Bases",
        brand: "House of Ekora",
        template: 1,
        name: f.name,
        productTitle: `${f.name} — Scented Reed Diffuser Base by House of Ekora (Ready to Use)`,
        subtitle: f.subtitleTag,
        badge: "HOUSE OF EKORA • REED BASE",
        slug: `${f.slugBase}-reed-diffuser-base`,
        originalFamily: f.name,
        formulaCode: `HOE-REED-${f.slugBase.toUpperCase()}`,
        loggedMl: stockMl,
        stockUnits: reedMaxUnits,
        basePriceINR: 250,
        topNote: f.topNote,
        heartNote: f.heartNote,
        baseNote: f.baseNote,
        vibe: f.vibe,
        variants: reedVars,
      });
    }

    if (f.inAttar) {
      const attarVars = buildAttarVariants();
      entries.push({
        id: allocId(f.attarId),
        category: "attar",
        dbCategory: "Ready-to-Use Attars",
        brand: "House of Ekora",
        template: 1,
        name: f.name,
        productTitle: `${f.name} — Ready-to-Use Attar by House of Ekora`,
        subtitle: f.subtitleTag,
        badge: "HOUSE OF EKORA • R&D ATTAR",
        slug: `${f.slugBase}-ready-to-use-attar`,
        originalFamily: f.name,
        formulaCode: `HOE-ATTAR-${f.slugBase.toUpperCase()}`,
        loggedMl: 500,
        stockUnits: 500,
        basePriceINR: 156,
        topNote: f.topNote,
        heartNote: f.heartNote,
        baseNote: f.baseNote,
        vibe: f.vibe,
        variants: attarVars,
      });
    }
  }

  return entries;
}

function buildDescription(item: ManifestEntry): string {
  const formatGuide =
    item.category === "reed"
      ? "House of Ekora R&D readymade scented reed diffuser base — no mixing or additional base required. Simply pour into a glass diffuser bottle and insert rattan or fibre reed sticks."
      : item.category === "car"
      ? "House of Ekora R&D readymade car hanging diffuser base — no mixing or dilution required. Fill directly into refillable wooden-cap glass car diffuser bottles. Available in 10 ml trial samples, 100 ml refills, 500 ml packs, and 5 × 100 ml bundles."
      : "House of Ekora R&D ready-to-use non-alcoholic attar refill — choose between Honey Attar (thick, goopy texture) or Plain Attar (thin, quick-absorbing texture) from 10 ml trial samples up to 500 ml packs.";

  const inStockStr = item.variants.filter((v) => v.inStock).map((v) => v.size).join(" • ") || "None";
  const oosStr = item.variants.filter((v) => !v.inStock).map((v) => v.size).join(" • ") || "None";
  return (
    `${item.vibe}\n\n${formatGuide}\n\n` +
    `Formulation Segment: House of Ekora (In-House R&D)\n` +
    `Available Pack Sizes: ${inStockStr}\n` +
    `Out-of-Stock / On Request: ${oosStr}\n\n` +
    `Olfactory Notes:\nTop Notes: ${item.topNote}\nHeart Notes: ${item.heartNote}\nBase Notes: ${item.baseNote}\n\n` +
    `Need a custom House of Ekora R&D scent, pop-up batch, or private-label formulation? Message us on WhatsApp (+91 9041500605).`
  );
}

async function main() {
  const manifest = buildManifest();
  const manifestPath = path.join(process.cwd(), "scripts/readymade-bases/in-stock-manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

  const reedCount = manifest.filter((m) => m.category === "reed").length;
  const carCount = manifest.filter((m) => m.category === "car").length;
  const attarCount = manifest.filter((m) => m.category === "attar").length;
  console.log(`Built manifest: total=${manifest.length} (Reed=${reedCount}, Car=${carCount}, Attar=${attarCount})`);

  // Verify zero duplicate IDs or slugs
  const idSet = new Set(manifest.map((m) => m.id));
  const slugSet = new Set(manifest.map((m) => `${m.category}/${m.slug}`));
  if (idSet.size !== manifest.length || slugSet.size !== manifest.length) {
    throw new Error("Duplicate ID or slug in manifest!");
  }

  if (GEN_IMAGES) {
    const imgBaseDir = path.join(process.cwd(), "public/images/products/readymade-bases");
    for (const cat of ["reed", "car", "attar"] as const) {
      const dir = path.join(imgBaseDir, cat);
      if (fs.existsSync(dir)) {
        for (const f of fs.readdirSync(dir)) {
          if (f.endsWith(".webp")) {
            fs.unlinkSync(path.join(dir, f));
          }
        }
      }
    }
    execFileSync(
      "python",
      ["scripts/readymade-bases/generate_readymade_base_images.py", "--manifest", manifestPath],
      { stdio: "inherit" }
    );
  }

  // Verify all mockup files exist
  for (const item of manifest) {
    const webpPath = path.join(
      process.cwd(),
      "public/images/products/readymade-bases",
      item.category,
      `${item.slug}.webp`
    );
    if (!fs.existsSync(webpPath)) {
      throw new Error(`Missing generated mockup image: ${webpPath}`);
    }
  }

  if (!APPLY) {
    console.log("\nDRY RUN complete. Re-run with --apply to rebuild PostgreSQL & products.json.");
    return;
  }

  const conn = process.env.DATABASE_URL || process.env.DIRECT_URL;
  if (!conn) throw new Error("DATABASE_URL not configured");
  const client = new Client({
    connectionString: conn,
    ssl: conn.includes("localhost") ? false : { rejectUnauthorized: false },
  });
  await client.connect();

  const READYMAD_CATEGORIES = [
    "Scented Reed Diffuser Bases",
    "Car Diffuser Bases",
    "Ready-to-Use Attars",
  ];
  const NON_READYMADE_FIXES: Array<{ id: string; targetCategory: string }> = [
    { id: "2615", targetCategory: "Diffuser Bottles & Reed Sticks" },
    { id: "2640", targetCategory: "Diffuser Bottles & Reed Sticks" },
    { id: "5324", targetCategory: "Diffuser Bottles & Reed Sticks" },
    { id: "2782", targetCategory: "Perfume Bases" },
    { id: "8048", targetCategory: "Perfume Bases" },
    { id: "8049", targetCategory: "Perfume Bases" },
  ];

  await client.query("BEGIN");
  try {
    // 1. Move non-readymade DB items to their canonical category (matching products.json)
    const { rows: allCatRows } = await client.query<{ id: string; name: string }>(
      `SELECT id, name FROM "Category"`
    );
    const catIdByName = new Map(allCatRows.map((c) => [c.name, c.id]));

    for (const fix of NON_READYMADE_FIXES) {
      const targetCatId = catIdByName.get(fix.targetCategory) || null;
      await client.query(
        `UPDATE "Product" SET category = $2, "categoryId" = $3, "updatedAt" = NOW() WHERE id = $1`,
        [fix.id, fix.targetCategory, targetCatId]
      );
    }

    // 2. Delete ALL existing readymade/scented bases & VariantFormulaLink rows
    const { rows: oldRows } = await client.query<{ id: string }>(
      `SELECT id FROM "Product" WHERE category = ANY($1::text[]) OR id LIKE 'HE-ATTAR-%'`,
      [READYMAD_CATEGORIES]
    );
    const oldIds = oldRows.map((r) => String(r.id));
    if (oldIds.length > 0) {
      await client.query(
        `DELETE FROM "VariantFormulaLink" WHERE "productId" = ANY($1::text[])`,
        [oldIds]
      );
      const delRes = await client.query(
        `DELETE FROM "Product" WHERE id = ANY($1::text[])`,
        [oldIds]
      );
      console.log(`[DB] Deleted ${delRes.rowCount} old readymade/scented base products.`);
    }

    // 3. Clear any ADMIN_DELETE_PRODUCT tombstones for our new 61 IDs
    const newIds = manifest.map((m) => String(m.id));
    await client.query(
      `DELETE FROM "AuditLog" WHERE action = 'ADMIN_DELETE_PRODUCT' AND "targetId" = ANY($1::text[])`,
      [newIds]
    );

    // 4. Insert all 61 new Readymade Base products from scratch (strictly in PAISE for EKORA_OFFICIAL)
    for (const item of manifest) {
      const imgPath = `/images/products/readymade-bases/${item.category}/${item.slug}.webp`;
      const desc = buildDescription(item);
      const basePaise = Math.round(item.basePriceINR * 100);
      const isItemInStock = item.stockUnits > 0;
      const wholesaleTiersJson = {
        currency: "PAISE",
        unit: "Pack",
        tiers: [],
        variants: item.variants.map((v) => ({
          size: v.size,
          price: Math.round(v.price * 100),
          tiers: [],
          inStock: v.inStock,
          stock: v.stock,
          weightKg: v.weightKg,
          image: imgPath,
        })),
      };
      const baseTags = [
        item.dbCategory.toLowerCase(),
        item.category === "reed"
          ? "reed diffuser base"
          : item.category === "car"
          ? "car diffuser base"
          : "attar base",
        "ready to use",
        "perfume base",
        "house of ekora",
        "house of ekora r&d",
        "readymade base",
        item.name.toLowerCase(),
        ...(item.name.toLowerCase().includes("café") ? [item.name.toLowerCase().replace(/é/g, "e")] : []),
        ...(item.category === "attar" ? ["honey attar", "plain attar", "non-alcoholic attar"] : []),
        ...(item.category === "car" ? ["car freshener", "car hanging diffuser refill"] : []),
        `top: ${item.topNote.toLowerCase()}`,
        `heart: ${item.heartNote.toLowerCase()}`,
        `base: ${item.baseNote.toLowerCase()}`,
        "wholesale",
        "b2b",
      ];
      const tags = Array.from(new Set(baseTags));
      const catRefId = catIdByName.get(item.dbCategory) || null;
      const firstWeightKg = item.variants[0]?.weightKg ?? 0.05;

      await client.query(
        `INSERT INTO "Product" (
           id, title, "displayAlias", description, price, "customerPrice", stock, "supplierAvailable",
           "imageUrl", images, category, "categoryId", source, "adminManaged",
           status, "isActive", "wholesaleTiers", tags, "weightKg", "createdAt", "updatedAt"
         ) VALUES (
           $1, $2, $3, $4, $5, $5, $6, $7,
           $8, $9::text[], $10, $11, 'EKORA_OFFICIAL', true,
           'PUBLISHED', true, $12::jsonb, $13::text[], $14, NOW(), NOW()
         )`,
        [
          item.id,
          item.productTitle,
          item.name,
          desc,
          basePaise,
          item.stockUnits,
          isItemInStock,
          imgPath,
          [imgPath],
          item.dbCategory,
          catRefId,
          JSON.stringify(wholesaleTiersJson),
          tags,
          firstWeightKg,
        ]
      );
    }

    await client.query("COMMIT");
    console.log(`[DB] Inserted ${manifest.length} Readymade Base products cleanly.`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    await client.end();
  }

  // 5. Re-export products.json cleanly from PostgreSQL
  const productsJsonPath = path.join(process.cwd(), "src/lib/data/products.json");
  const count = await exportCatalogJson();

  // 6. Patch fragranceNotes / usageLevels / disciplines for the 61 readymade items in products.json
  const nextJson: Array<Record<string, any>> = JSON.parse(fs.readFileSync(productsJsonPath, "utf8"));
  const manifestById = new Map(manifest.map((m) => [String(m.id), m]));
  const updatedJson = nextJson.map((p) => {
    const m = manifestById.get(String(p.id));
    if (!m) return p;
    const imgPath = `/images/products/readymade-bases/${m.category}/${m.slug}.webp`;
    const dbVars: any[] = Array.isArray(p.variants) ? p.variants : [];
    const inStockLabels = dbVars.filter((v) => v.inStock).map((v) => v.size);
    return {
      ...p,
      image: imgPath,
      images: [imgPath],
      disciplines: ["home-fragrance", "perfumery-attar"],
      fragranceNotes: {
        top: m.topNote,
        heart: m.heartNote,
        base: m.baseNote,
      },
      usageLevels: {
        Brand: "House of Ekora (In-House R&D Formulation)",
        Format:
          m.category === "reed"
            ? "Ready to use — just pour & insert reed sticks"
            : m.category === "car"
            ? "Ready to use — fill car hanging diffuser"
            : "Ready to use — Honey Attar (Thick, Goopy) & Plain Attar (Thin, Quick-Absorbing)",
        "Available Packs": inStockLabels.length > 0 ? inStockLabels.join(" • ") : "Out of Stock (Made to Order on Request)",
      },
    };
  });

  const tmpPath = `${productsJsonPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(updatedJson, null, 2), "utf8");
  fs.renameSync(tmpPath, productsJsonPath);
  console.log(`Updated products.json (${count} items total; ${manifest.length} Readymade Bases synced).`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Rebuild failed:", e);
    process.exit(1);
  });
