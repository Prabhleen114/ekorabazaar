export type SampleScentFamily = "woody" | "fresh" | "floral" | "sweet";

export interface ClassSlotOption {
  id: string;
  label: string;
  shortLabel: string;
  mode: "Live Online" | "In-Studio";
  seatsLeft: number;
}

export interface StudioClassOffering {
  id: string;
  level: string;
  title: string;
  shortTitle: string;
  priceINR: number;
  durationSummary: string;
  includes: string[];
  designs: string[];
  matchingKitId: string;
  artworkKind: "foundations" | "bakery" | "drinks" | "festives";
  slots: ClassSlotOption[];
}

export interface StudioSupplyKitOffering {
  id: string;
  title: string;
  shortTitle: string;
  priceINR: number;
  weightKg: number;
  matchingClassId: string;
  artworkKind: "foundations" | "bakery" | "drinks" | "festives";
  items: string[];
}

export interface SamplePackOffering {
  id: string;
  count: 5 | 10;
  title: string;
  priceINR: number;
  compareAtINR: number;
  savingsINR: number;
  perBottleINR: number;
  weightKg: number;
  badge?: string;
}

export interface EligibleSampleOil {
  id: string;
  name: string;
  shortName: string;
  priceINR: number;
  size: string;
  family: SampleScentFamily;
  notes: string;
  cosmeticSafe: boolean;
  isBestSeller: boolean;
  gradeType?: "Concentrate" | "Ready-to-Fill" | "Carrier";
  scaleTiers?: Array<{ size: string; price: number }>;
}

export const SAMPLE_PACK_OFFERINGS: Record<5 | 10, SamplePackOffering> = {
  5: {
    id: "sample-pack-5-fragrances",
    count: 5,
    title: "Ekora 5 Fragrance Sample Set (5 × 15 ml)",
    priceINR: 444,
    compareAtINR: 545,
    savingsINR: 101,
    perBottleINR: 88.8,
    weightKg: 0.25,
  },
  10: {
    id: "sample-pack-10-fragrances",
    count: 10,
    title: "Ekora 10 Fragrance Sample Set (10 × 15 ml)",
    priceINR: 840,
    compareAtINR: 1090,
    savingsINR: 250,
    perBottleINR: 84,
    weightKg: 0.48,
    badge: "Best Value",
  },
};

export const STUDIO_CLASSES: StudioClassOffering[] = [
  {
    id: "class-level-1-foundations",
    level: "Level 1",
    title: "Foundations / Beginner Candle Class",
    shortTitle: "Foundations / Beginner",
    priceINR: 1800,
    durationSummary: "Practical session (2 hrs) + guided theory (1.5–2 hrs)",
    includes: [
      "Materials & tools guide",
      "Wax types & fragrance ratios",
      "Wick sizing basics",
      "Temperature control",
      "Pouring techniques",
      "Curing & burn testing",
      "Packaging basics",
    ],
    designs: [
      "Marble Jar Candle",
      "Skull Candle",
      "Shaded flowers",
      "Cloud Design Candle",
      "Diffuser melts",
    ],
    matchingKitId: "kit-level-1",
    artworkKind: "foundations",
    slots: [
      { id: "l1-mon-eve", label: "Mon, 28 Dec · 6:00 PM – 8:00 PM IST (Live Online)", shortLabel: "Mon · 6–8 PM", mode: "Live Online", seatsLeft: 6 },
      { id: "l1-wed-eve", label: "Wed, 30 Dec · 6:00 PM – 8:00 PM IST (Live Online)", shortLabel: "Wed · 6–8 PM", mode: "Live Online", seatsLeft: 5 },
      { id: "l1-fri-eve", label: "Fri, 1 Jan · 6:00 PM – 8:00 PM IST (Live Online)", shortLabel: "Fri · 6–8 PM", mode: "Live Online", seatsLeft: 7 },
      { id: "l1-sun-aft", label: "Sun, 27 Dec · 4:00 PM – 6:00 PM IST (Live Online)", shortLabel: "Sun · 4–6 PM", mode: "Live Online", seatsLeft: 4 },
    ],
  },
  {
    id: "class-level-2-bakery",
    level: "Level 2",
    title: "Intermediate — Bakery Candle Class",
    shortTitle: "Intermediate — Bakery",
    priceINR: 3200,
    durationSummary: "Guided theory (2–3 hrs) + practical session (4–5 hrs)",
    includes: [
      "Colour blending & wax colour theory",
      "Flash points & fragrance pairing",
      "Layering techniques",
      "Aesthetic balance",
      "Finishing food-style candles",
    ],
    designs: [
      "Cake with Icing and Toppings",
      "Croissant Candle",
      "Tiramisu Candle",
      "Bread Loaf",
    ],
    matchingKitId: "kit-level-2-bakery",
    artworkKind: "bakery",
    slots: [
      { id: "l2b-tue-eve", label: "Tue, 29 Dec · 6:00 PM – 8:00 PM IST (Live Online)", shortLabel: "Tue · 6–8 PM", mode: "Live Online", seatsLeft: 5 },
      { id: "l2b-thu-eve", label: "Thu, 31 Dec · 6:00 PM – 8:00 PM IST (Live Online)", shortLabel: "Thu · 6–8 PM", mode: "Live Online", seatsLeft: 7 },
      { id: "l2b-sun-aft", label: "Sun, 3 Jan · 4:00 PM – 6:00 PM IST (Live Online)", shortLabel: "Sun · 4–6 PM", mode: "Live Online", seatsLeft: 4 },
    ],
  },
  {
    id: "class-level-2-drinks",
    level: "Level 2",
    title: "Intermediate — Drinks Candle Class",
    shortTitle: "Intermediate — Drinks",
    priceINR: 3400,
    durationSummary: "Guided theory (2–3 hrs) + practical session (4–5 hrs)",
    includes: [
      "Advanced layering for liquid effects",
      "Gel wax manipulation",
      "Aesthetic balance & presentation",
      "Flash points & fragrance pairing",
    ],
    designs: [
      "Strawberry Chocolate Candle",
      "Mango Iced Matcha",
      "Iced Coffee Cappuccino",
      "Champagne Style Candle",
      "Thandai",
    ],
    matchingKitId: "kit-level-2-drinks",
    artworkKind: "drinks",
    slots: [
      { id: "l2d-wed-eve", label: "Wed, 30 Dec · 6:00 PM – 8:00 PM IST (Live Online)", shortLabel: "Wed · 6–8 PM", mode: "Live Online", seatsLeft: 5 },
      { id: "l2d-fri-eve", label: "Fri, 1 Jan · 6:00 PM – 8:00 PM IST (Live Online)", shortLabel: "Fri · 6–8 PM", mode: "Live Online", seatsLeft: 6 },
      { id: "l2d-sun-aft", label: "Sun, 27 Dec · 4:00 PM – 6:00 PM IST (Live Online)", shortLabel: "Sun · 4–6 PM", mode: "Live Online", seatsLeft: 4 },
    ],
  },
  {
    id: "class-level-2-indian-festives",
    level: "Level 2",
    title: "Intermediate — Indian Festives Candle Class",
    shortTitle: "Intermediate — Indian Festives",
    priceINR: 2200,
    durationSummary: "Guided theory (2–3 hrs) + practical session (3–4 hrs)",
    includes: [
      "Festive colour blending",
      "Gold leafing & embellishments",
      "Intricate mould pouring",
      "Traditional scent pairing",
    ],
    designs: [
      "Thandai",
      "Roshgulla",
      "Parle G in Chai",
      "Mithai Series: Ladoo, Kaju Katli, Jalebi",
      "Urli Mithai Plate",
    ],
    matchingKitId: "kit-level-2-indian-festives",
    artworkKind: "festives",
    slots: [
      { id: "l2f-mon-eve", label: "Mon, 28 Dec · 6:00 PM – 8:00 PM IST (Live Online)", shortLabel: "Mon · 6–8 PM", mode: "Live Online", seatsLeft: 7 },
      { id: "l2f-sat-eve", label: "Sat, 2 Jan · 6:00 PM – 8:00 PM IST (Live Online)", shortLabel: "Sat · 6–8 PM", mode: "Live Online", seatsLeft: 5 },
      { id: "l2f-sun-aft", label: "Sun, 10 Jan · 4:00 PM – 6:00 PM IST (Live Online)", shortLabel: "Sun · 4–6 PM", mode: "Live Online", seatsLeft: 4 },
    ],
  },
];

export const STUDIO_SUPPLY_KITS: StudioSupplyKitOffering[] = [
  {
    id: "kit-level-1",
    title: "Kit Level 1 — Beginner Candle Supply Kit",
    shortTitle: "Kit Level 1",
    priceINR: 3400,
    weightKg: 2.6,
    matchingClassId: "class-level-1-foundations",
    artworkKind: "foundations",
    items: [
      "1 KG SOY WAX",
      "1 KG PARAFFIN WAX",
      "Wicks as per design",
      "Wick sticker",
      "Colour packets — 7 pack",
      "Coffee fragrance — 30 ml",
      "Wick insertion tool",
      "Thermometer",
      "Stirrer",
      "Paper cups",
      "Skull mould",
      "Hearts mould",
      "Flower mould — 3",
      "Yankee jar — 1",
      "Glass jar — 1",
    ],
  },
  {
    id: "kit-level-2-bakery",
    title: "Kit Level 2 — Bakery Candle Supply Kit",
    shortTitle: "Kit Level 2 — Bakery",
    priceINR: 3400,
    weightKg: 2.7,
    matchingClassId: "class-level-2-bakery",
    artworkKind: "bakery",
    items: [
      "1 KG SOY WAX",
      "1 KG PARAFFIN WAX",
      "Wicks as per design",
      "Wick sticker",
      "Colour packets — 5 pack",
      "Coffee fragrance — 30 ml",
      "Wick insertion tool",
      "Thermometer",
      "Dropper",
      "Stirrer",
      "Paper cups",
      "Paint brush — 2",
      "Croissant mould",
      "Cake mould",
      "Strawberry mould",
      "Piping bag",
      "Chemical for Bread texture",
    ],
  },
  {
    id: "kit-level-2-drinks",
    title: "Kit Level 2 — Drinks Candle Supply Kit",
    shortTitle: "Kit Level 2 — Drinks",
    priceINR: 3400,
    weightKg: 2.8,
    matchingClassId: "class-level-2-drinks",
    artworkKind: "drinks",
    items: [
      "1 KG SOY WAX",
      "500 GM PARAFFIN WAX",
      "500 GM GEL WAX",
      "Wicks as per design",
      "Wick sticker",
      "Colour packets — 5 pack",
      "Coffee fragrance — 30 ml",
      "Wick insertion tool",
      "Thermometer",
      "Dropper",
      "Stirrer",
      "Paper cups",
      "Champagne glass — 1",
      "Mitti Kulhad — 1",
      "Strawberry Mould",
      "Long glass jar — 1",
      "Coffee Glass — 2",
    ],
  },
  {
    id: "kit-level-2-indian-festives",
    title: "Kit Level 2 — Indian Festivities Supply Kit",
    shortTitle: "Kit Level 2 — Festivities",
    priceINR: 3400,
    weightKg: 2.8,
    matchingClassId: "class-level-2-indian-festives",
    artworkKind: "festives",
    items: [
      "1 KG SOY WAX",
      "500 GM PARAFFIN WAX",
      "250 GM GEL WAX",
      "Wicks as per design",
      "Wick sticker",
      "Colour packets — 5 pack",
      "Coffee fragrance — 30 ml",
      "Wick insertion tool",
      "Thermometer",
      "Dropper",
      "Stirrer",
      "Paper cups",
      "24K Gold leafs",
      "Golden Urli — 1",
      "Mitti Kulhad — 1",
      "Glass Katori — 1",
      "Parle G mould",
      "Motichoor Ladoo Mould",
      "Jalebi Mould",
      "Kaju Katli Mould",
    ],
  },
];

export function isDigitalOfferingId(productId: string | number): boolean {
  const id = String(productId || "").trim();
  return STUDIO_CLASSES.some((c) => c.id === id);
}

export function formatSampleSelectionLabel(
  count: 5 | 10,
  oils: Pick<EligibleSampleOil, "shortName">[],
  meta?: { application?: string; monthlyVolume?: string }
): string {
  const names = oils.map((o) => o.shortName).join(", ");
  const suffix =
    meta?.application || meta?.monthlyVolume
      ? ` [${[meta?.application, meta?.monthlyVolume].filter(Boolean).join(" · ")}]`
      : "";
  return `${count}×15ml: ${names}${suffix}`.slice(0, 460);
}
