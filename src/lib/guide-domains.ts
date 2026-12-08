export type GuideDomainId =
  | "candle"
  | "soap"
  | "perfume-attar"
  | "reed-diffuser"
  | "chocolates"
  | "shampoo-base"
  | "cream-bases"
  | "resin-moulds"
  | "packaging-tools";

export interface GuideDomainConfig {
  id: GuideDomainId;
  label: string;
  shortLabel: string;
  lifesaverTagline: string;
  firstBatchTip: string;
}

export interface GuideCardEntry {
  slug: string;
  label: string;
  domainId: GuideDomainId;
  title: string;
  description: string;
  isCompletePlaybook: boolean;
  readingTimeMinutes?: number;
  searchKeywords: string;
}

export interface TopicBankLink {
  slug: string;
  title: string;
  level: "Beginner" | "Intermediate" | "Expert";
  num: number;
  domainId: GuideDomainId;
}

export const GUIDE_DOMAINS: GuideDomainConfig[] = [
  {
    id: "candle",
    label: "Candle Making",
    shortLabel: "Candles",
    lifesaverTagline:
      "Stop candles from tunnelling, smoking, frosting, or melting in 40°C+ Indian summers.",
    firstBatchTip: "Start with 1 kg container soy or paraffin + 20 pre-tabbed wicks.",
  },
  {
    id: "soap",
    label: "Soap Making",
    shortLabel: "Soaps",
    lifesaverTagline:
      "Prevent monsoon glycerin sweating, fragrance seizing, and soft low-lather bars.",
    firstBatchTip: "Cap MP fragrance at 1%–2% and wrap cooled bars within 45 minutes.",
  },
  {
    id: "perfume-attar",
    label: "Perfume & Attar",
    shortLabel: "Perfume & Attar",
    lifesaverTagline:
      "Match fine fragrance oils, pure essential oils, and leak-proof vials for EDP or roll-ons.",
    firstBatchTip: "Keep perfume oils in DPG/ethanol away from candle wax—they separate.",
  },
  {
    id: "reed-diffuser",
    label: "Reed Diffusers & Home Scent",
    shortLabel: "Reed Diffusers",
    lifesaverTagline:
      "Pick porous fibre sticks, safe indoor bases, and oils that actually throw scent.",
    firstBatchTip: "Use alcohol-free diffuser bases with 15%–25% oil load so reeds don't clog.",
  },
  {
    id: "chocolates",
    label: "Chocolates & Confectionery",
    shortLabel: "Chocolates",
    lifesaverTagline:
      "Choose food-safe moulds and oil-soluble flavours that never seize melted chocolate.",
    firstBatchTip: "Never use water-based essence or craft-only fragrance in chocolate or lip balms.",
  },
  {
    id: "shampoo-base",
    label: "Shampoo & Haircare Bases",
    shortLabel: "Shampoo Bases",
    lifesaverTagline:
      "Formulate gentle sulfate-free hair washes and scalp serums without thinning or separation.",
    firstBatchTip: "Test pH (5.0–5.5) and preservative compatibility before scaling beyond 500 g.",
  },
  {
    id: "cream-bases",
    label: "Cream, Lotion & Skincare Bases",
    shortLabel: "Cream & Skincare",
    lifesaverTagline:
      "Build stable creams, body butters, scrubs, and floral waters that won't grow mould.",
    firstBatchTip: "Any water-containing lotion or hydrosol needs broad-spectrum preservation.",
  },
  {
    id: "resin-moulds",
    label: "Resin, Jesmonite & Silicone Moulds",
    shortLabel: "Resin & Moulds",
    lifesaverTagline:
      "Avoid torn silicone cavities, cloudy pigments, and stuck castings on your first pour.",
    firstBatchTip: "Match Shore hardness and mirror finish to epoxy vs gypsum/Jesmonite.",
  },
  {
    id: "packaging-tools",
    label: "Packaging, Tins & Studio Setup",
    shortLabel: "Packaging & Tools",
    lifesaverTagline:
      "Pick heat-safe vessels, closures, and digital scales so batches stay consistent and intact.",
    firstBatchTip: "Buy a ₹310 thermometer and 0.1 g scale before upgrading any melter.",
  },
];

export const GUIDE_DOMAIN_MAP: Record<
  string,
  { domainId: GuideDomainId; title?: string; description: string; keywords?: string }
> = {
  // 1. Candle Making
  "candle-making-supplies": {
    domainId: "candle",
    description:
      "Build your first ₹1,750–₹2,100 candle kit without wasting money on mismatched wicks or novelty DIY sets.",
    keywords: "starter kit wax wick jar thermometer scale budget beginners",
  },
  "candle-waxes-additives": {
    domainId: "candle",
    description:
      "Compare soy, paraffin, beeswax, coconut, and gel melt points so candles don't slump in Indian heat or tunnel.",
    keywords: "soy 464 paraffin beeswax coconut gel stearic carnauba melt point",
  },
  "wick-systems-hardware": {
    domainId: "candle",
    description:
      "Match braided cotton strands or wooden wicks to jar width and run a 4-hour burn test that stops smoking.",
    keywords: "cotton braided wooden wick sustainer sticker holder trimmer mushrooming",
  },
  "candle-fragrance-oils": {
    domainId: "candle",
    title: "Candle Fragrance Oils: Get Strong Hot Throw Without Weeping",
    description:
      "Learn flash points, soy vs paraffin saturation limits (6%–12%), and add temperatures so scent actually fills the room.",
    keywords: "hot throw cold throw soy paraffin flash point curing sweating",
  },
  "candle-jars-containers": {
    domainId: "candle",
    title: "Candle Jars & Vessels: Avoid Thermal-Shock Cracks",
    description:
      "Check glass wall thickness, straight vs curved diameters, and lid seals so jars survive pouring and courier transit.",
    keywords: "glass jar frosted amber cork tumbler diameter heat safe",
  },
  "candle-pillar-moulds": {
    domainId: "candle",
    title: "Candle & Pillar Moulds: Clean Release for Sculptural Shapes",
    description:
      "Compare flexible silicone vs rigid polycarbonate moulds, wick threading, and wax shrinkage for crack-free pillars.",
    keywords: "pillar mould bubble cube silicone polycarbonate taper demould",
  },
  "festive-holiday-molds": {
    domainId: "candle",
    title: "Festive & Holiday Moulds: Plan Diwali & Gifting Batches Safely",
    description:
      "Avoid brittle edges and burnt corners when casting diyas, trees, and floral novelty candles in detailed cavities.",
    keywords: "diwali christmas diya holiday novelty decorative candle mould",
  },
  "candle-soap-making": {
    domainId: "candle",
    title: "Dual-Use Candle & Soap Casting Tools & Bases",
    description:
      "Know which moulds, pitchers, and pigments safely cross over between wax and soap—and which must stay strictly separate.",
    keywords: "casting powder tray pouring jug cross-over tools",
  },

  // 2. Soap Making
  "artisan-soap-bases": {
    domainId: "soap",
    description:
      "Compare transparent, goat milk, shea, and charcoal bases, prevent monsoon glycerin sweating, and dose scents safely at 1%–2%.",
    keywords: "melt and pour glycerin goat milk shea charcoal sweating sls free",
  },
  "soap-making-fragrance-oils": {
    domainId: "soap",
    title: "Soap Fragrance Oils: Stop Seizing, Ricing & Surprise Browning",
    description:
      "Understand vanillin browning, cold-process acceleration, and safe rinse-off limits before pouring your batch.",
    keywords: "cp stable seizing ricing vanillin browning melt and pour skin safe",
  },
  "soap-bar-moulds": {
    domainId: "soap",
    title: "Soap & Bar Moulds: Silicone Cavities vs Loaf Cutters",
    description:
      "Choose cavity weights (80 g–110 g), acrylic vs silicone loaves, and clean release habits that avoid torn edges.",
    keywords: "soap mould rectangle oval loaf cutter cavity weight",
  },
  "soap-making-tools": {
    domainId: "soap",
    title: "Soap Making Tools: Cutters, Thermometers & Shrink Wrap",
    description:
      "Pick the exact low-cost tools—like wave cutters, 99% alcohol spritzers, and wrap film—that make beginner bars look retail-ready.",
    keywords: "wire cutter wave cutter alcohol spray wrap thermometer",
  },
  "dried-botanicals-additives": {
    domainId: "soap",
    title: "Dried Botanicals & Clays: Avoid Mould & Drain Clogs",
    description:
      "Know why fresh flowers rot in soap, how clays affect lather, and safe percentages for botanicals in bars and scrubs.",
    keywords: "rose petals calendula multani mitti clay oats exfoliant mould",
  },

  // 3. Perfume & Attar
  "perfume-fragrance-oils": {
    domainId: "perfume-attar",
    title: "Perfume & Attar Oils: EDP vs Roll-On Dilution Ratios",
    description:
      "Learn how to pair fine aroma oils with 99% perfumer's alcohol or odourless DPG for clear, non-cloudy sprays and attars.",
    keywords: "edp edt extrait perfumer alcohol ethanol dpg maceration attar",
  },
  "fragrance-oils": {
    domainId: "perfume-attar",
    description:
      "Understand candle vs skin-safe vs perfume oil grades, IFRA limits, and simple at-home dilution & blotter tests.",
    keywords: "ifra category blotter dpg density dilution skin safe",
  },
  "attar-perfume-bottles": {
    domainId: "perfume-attar",
    title: "Attar Vials & Perfume Bottles: Leak-Proof Roll-Ons & Atomizers",
    description:
      "Compare crimp-neck vs screw-neck spray bottles, steel vs glass rollerballs, and amber protection for heat-sensitive oils.",
    keywords: "roll on bottle crimp atomizer spray vial glass cap leak",
  },
  "essential-oils": {
    domainId: "perfume-attar",
    title: "Pure Essential Oils: Spot Adulteration & Dilute Safely on Skin",
    description:
      "Check botanical Latin names, citrus phototoxicity warnings, and why ₹150 'pure rose oil' is always a red flag.",
    keywords: "steam distilled cold pressed lavender tea tree citrus phototoxic gc ms",
  },

  // 4. Reed Diffusers & Home Scent
  "diffuser-bottles-reed-sticks": {
    domainId: "reed-diffuser",
    title: "Reed Diffuser Bottles, Bases & Fibre Sticks: Stop Clogged Reeds",
    description:
      "Pair porous rattan and fibre reeds with heavy-base glass decanters so home fragrance diffuses evenly without evaporating overnight.",
    keywords: "reed sticks fibre rattan diffuser bottle oil ratio",
  },
  "car-hanging-diffusers": {
    domainId: "reed-diffuser",
    title: "Car Hanging Diffusers: Wooden Cap Wicking & Leak-Proof Glass Pendants",
    description:
      "Choose thick-walled hanging car perfume bottles, breathable beechwood caps, and tight silicone stopper plugs to prevent summer cabin leaks.",
    keywords: "car hanging diffuser bottle wooden cap rope vent clip air freshener",
  },
  "aromatherapy-oils": {
    domainId: "reed-diffuser",
    title: "Aromatherapy & Ultrasonic Diffuser Oils: Safe Indoor Blending",
    description:
      "Choose single-note botanical distillates for water diffusers and spa blends without irritating pets or breathing.",
    keywords: "ultrasonic water diffuser lavender eucalyptus peppermint spa",
  },
  "skin-safe-fragrances": {
    domainId: "reed-diffuser",
    title: "Skin-Safe Fragrance Blends: Reading IFRA Limits Before Mixing",
    description:
      "Verify rinse-off vs leave-on safety limits so your mists, body washes, and room sprays stay gentle on skin.",
    keywords: "ifra category 5a 9 leave on rinse off mist patch test",
  },

  // 5. Chocolates & Confectionery
  "food-grade-flavor-oils": {
    domainId: "chocolates",
    title: "Food-Grade Flavour Oils: Lip Balms, Chocolates & Confectionery",
    description:
      "Why water-based bakery essences seize melted chocolate—and how to dose oil-soluble food-grade flavours safely.",
    keywords: "chocolate lip balm candy confectionery oil soluble fssai seizing",
  },
  "culinary-fondant-moulds": {
    domainId: "chocolates",
    title: "Chocolate & Fondant Moulds: Polycarbonate vs Food-Grade Silicone",
    description:
      "Get glossy, snap-ready moulded chocolates and clean fondant toppers without chalky bloom or sticking.",
    keywords: "polycarbonate chocolate mold fondant food grade snap gloss",
  },
  "cake-chocolate-decorating": {
    domainId: "chocolates",
    title: "Cake & Chocolate Decorating Tools: Spatulas, Mats & Moulds",
    description:
      "Separate food-contact silicone spatulas and moulds from craft resin gear so flavours and hygiene stay uncompromised.",
    keywords: "spatula pastry fondant cake decorating food safe",
  },
  "silicone-baking-molds": {
    domainId: "chocolates",
    title: "Silicone Baking & Confectionery Moulds: Heat & Pinch Tests",
    description:
      "Run the white-pinch filler test on flexible silicone trays and check safe oven temperatures up to 220°C–230°C.",
    keywords: "baking tray food grade pinch test oven temperature silicone",
  },

  // 6. Shampoo & Haircare Bases
  "haircare-wash-bases": {
    domainId: "shampoo-base",
    title: "Shampoo & Haircare Bases: Sulfate-Free Wash & Scalp Serums",
    description:
      "Keep pre-made shampoo, conditioner, and scalp serum bases viscous and clear when adding botanicals or fragrance.",
    keywords: "shampoo base sulfate free conditioner hair serum viscosity salt curve",
  },
  "cosmetic-preservatives-chemicals": {
    domainId: "shampoo-base",
    title: "Cosmetic Preservatives & Solubilisers: Stop Mould in Water Bases",
    description:
      "Understand broad-spectrum preservative pH windows, Polysorbate 20 oil mixing, and why 'preservative-free' washes spoil fast.",
    keywords: "preservative phenoxyethanol polysorbate 20 solubiliser ph mould shelf life",
  },

  // 7. Cream, Lotion & Skincare Bases
  "skincare-body-bases": {
    domainId: "cream-bases",
    title: "Cream & Lotion Bases: Prevent Splitting & Bacteria in Warm Climates",
    description:
      "Choose between rich body butter bases and lightweight lotion bases—and learn cool-down limits (<45°C) for actives.",
    keywords: "cream base lotion base body butter emulsion split cool down",
  },
  "body-facial-scrubs": {
    domainId: "cream-bases",
    title: "Body & Facial Scrub Bases: Grit Size, Oil Balance & Jar Hygiene",
    description:
      "Pick gentle sugar/gel scrub bases that rinse clean without scratching skin or leaving bathroom floors dangerously slick.",
    keywords: "sugar scrub foaming gel scrub exfoliant facial body base",
  },
  "raw-butters-carrier-oils": {
    domainId: "cream-bases",
    title: "Raw Butters & Carrier Oils: Refined vs Unrefined & Rancidity Prevention",
    description:
      "Stop grainy shea butter textures, pair Vitamin E antioxidants, and compare shelf lives in 40°C Indian summers.",
    keywords: "shea mango cocoa butter almond jojoba oil cold pressed grainy",
  },
  "hydrosols-floral-waters": {
    domainId: "cream-bases",
    title: "Hydrosols & Floral Waters: Distillates vs Fragrance-Water Fakes",
    description:
      "Spot real steam-distilled rose/chamomile waters, preserve water phases properly, and keep bottles refrigerated.",
    keywords: "rose water hydrosol floral distillate toner mist preservative",
  },
  "cosmetic-jars-bottles": {
    domainId: "cream-bases",
    title: "Cosmetic Cream Jars & Pump Bottles: Airless vs Wide-Mouth Care",
    description:
      "Pick UV-protective amber glass or HDPE pumps so fingers don't contaminate water-based creams on the shelf.",
    keywords: "cream jar pump dropper bottle amber pet hdpe skincare packaging",
  },

  // 8. Resin, Jesmonite & Silicone Moulds
  "eco-resin-stone-moulds": {
    domainId: "resin-moulds",
    title: "Eco-Resin & Jesmonite Moulds: Thick-Wall Silicone for Trays & Planters",
    description:
      "Stop heavy gypsum and acrylic casting powders from bowing mould sides or trapping corner air bubbles.",
    keywords: "jesmonite gypsum concrete planter tray coaster silicone mould",
  },
  "resin-concrete-craft": {
    domainId: "resin-moulds",
    title: "Resin & Concrete Craft Materials: Mixing Ratios & Bubble Control",
    description:
      "Understand 3:1 eco-casting powder ratios vs 2:1 epoxy resin curing heat so castings set rock-hard without chalky dust.",
    keywords: "casting powder epoxy resin ratio bubbles curing heat concrete",
  },
  "micas-pigments": {
    domainId: "resin-moulds",
    title: "Micas, Oxides & Liquid Pigments: Match the Right Colorant to Your Medium",
    description:
      "Know when pearlescent mica shines (resin & soap) vs when it clogs (candle wicks) and when liquid oxides perform better.",
    keywords: "mica powder pigment liquid dye oxide bleed resistant",
  },
  "general-silicone-moulds": {
    domainId: "resin-moulds",
    title: "Multi-Purpose Silicone Moulds: Glossy vs Matte & Tear Resistance",
    description:
      "Inspect mould wall thickness, mirror polish, and why resin-used moulds must never be reused for food or soap.",
    keywords: "mirror finish silicone mould cross contamination care cleaning",
  },
  "storage-trays": {
    domainId: "resin-moulds",
    title: "Trays, Organisers & Craft Bases: Finishing & Sealing Tips",
    description:
      "Seal porous eco-stone trinket trays against water rings and choose durable decorative moulds that hold flat bottoms.",
    keywords: "trinket tray coaster sealer concrete organiser",
  },

  // 9. Packaging, Tins & Studio Setup
  "metal-containers-tins": {
    domainId: "packaging-tools",
    title: "Metal Tins & Containers: Rust-Resistant Linings for Travel Candles",
    description:
      "Check seam tightness and heat transfer on aluminium tins—tins conduct heat faster than glass and need smaller wicks.",
    keywords: "aluminium candle tin balm tin seam leak heat transfer",
  },
  "packaging-boxes-mailers": {
    domainId: "packaging-tools",
    title: "Shipping Boxes & Mailers: Survive Indian Couriers Without Breakage",
    description:
      "Choose 3-ply vs 5-ply corrugated boxes and snug partitions so glass candle jars survive multi-hub transit.",
    keywords: "corrugated box 3 ply 5 ply mailer breakage transit",
  },
  "packaging-containers": {
    domainId: "packaging-tools",
    title: "Protective Fillers, Honeycomb Wrap & Secondary Containers",
    description:
      "Layer honeycomb kraft paper and shreds cleanly around glass jars and attar vials without shifting inside cartons.",
    keywords: "honeycomb wrap paper shred filler courier protection",
  },
  "gift-bags-pouches": {
    domainId: "packaging-tools",
    title: "Gift Bags & Pouches: Festive Presentation Without Melted Scents",
    description:
      "Pair breathable jute/linen potlis or moisture-barrier pouches cleanly with shrink-wrapped soaps and boxed candles.",
    keywords: "potli jute pouch clear gift bag hamper return gift",
  },
  "stickers-labels": {
    domainId: "packaging-tools",
    title: "Stickers & Labels: Oil-Resistant Stock & Mandatory Safety Icons",
    description:
      "Avoid paper labels that stain from essential oils or peel off curved jars—plus essential candle and soap warning text.",
    keywords: "waterproof bopp sticker caution label net weight mrp",
  },
  "studio-equipment": {
    domainId: "packaging-tools",
    title: "Studio Equipment: Scales, Thermometers & Pouring Pitchers First",
    description:
      "What tools genuinely prevent ruined batches on day one (0.1 g scale, digital probe, pouring jug) vs what can wait.",
    keywords: "digital scale thermometer pouring jug induction melter dropper",
  },
};
