export interface NavLeafLink {
  label: string;
  href: string;
  badge?: string;
}

export interface NavNestedGroup {
  heading?: string;
  links: NavLeafLink[];
}

export interface NavCategoryLink extends NavLeafLink {
  /** Optional Tier-2 nested groups revealed on demand via the chevron disclosure toggle. */
  subgroups?: NavNestedGroup[];
}

export interface NavCategoryColumn {
  heading: string;
  links: NavCategoryLink[];
}

export interface NavCategoryItem {
  id: string;
  label: string;
  href: string;
  isPrimaryButton?: boolean;
  isAccentText?: boolean;
  hasMegaMenu: boolean;
  tagline?: string;
  startingBadge?: string;
  ctaLabel?: string;
  columns?: NavCategoryColumn[];
  popularLinks?: NavLeafLink[];
}

import { DISCOVERY_CUES, NAV_TAXONOMY_GROUPS } from "@/lib/catalogue-taxonomy-config";

const FINE_FRAGRANCE_SUBGROUPS: NavNestedGroup[] = [
  {
    heading: "By Profile",
    links: [
      { label: "Masculine", href: "/shop?category=Fine%20Fragrances&audience=Masculine" },
      { label: "Feminine", href: "/shop?category=Fine%20Fragrances&audience=Feminine" },
      { label: "Unisex", href: "/shop?category=Fine%20Fragrances&audience=Unisex" },
    ],
  },
  {
    heading: "By Collection",
    links: [
      { label: "Designer Inspired", href: "/shop?category=Fine%20Fragrances&style=Designer" },
      { label: "Niche", href: "/shop?category=Fine%20Fragrances&style=Niche" },
      { label: "Signature", href: "/shop?category=Fine%20Fragrances&style=Signature" },
    ],
  },
];

const EXPANSION_FORMULATION_SUBGROUPS: NavNestedGroup[] = [
  {
    heading: "Personal Care & Formulation",
    links: [
      { label: "1. Attar Making", href: "/wholesale/attar-perfume-bottles" },
      { label: "2. Body Butter Making", href: "/wholesale/raw-butters-carrier-oils" },
      { label: "3. Shampoo Making", href: "/wholesale/haircare-wash-bases" },
      { label: "4. Conditioner Making", href: "/wholesale/haircare-wash-bases" },
      { label: "5. Body Scrub Making", href: "/wholesale/body-facial-scrubs" },
      { label: "6. Hair Mask Making", href: "/wholesale/haircare-wash-bases" },
      { label: "7. Clay Mask Making", href: "/wholesale/herbal-powders-botanicals" },
      { label: "8. Shower Gel Making", href: "/wholesale/haircare-wash-bases" },
    ],
  },
  {
    heading: "Scent, Bath & Lip Systems",
    links: [
      { label: "9. Room Fragrance", href: "/wholesale/diffuser-bottles-reed-sticks" },
      { label: "10. Bakhoor", href: "/wholesale/essential-oils" },
      { label: "11. Solid Perfume", href: "/wholesale/candle-waxes-additives" },
      { label: "12. Bath Salts", href: "/wholesale/dry-flowers-and-clays" },
      { label: "13. Perfumery Chemicals", href: "/wholesale/perfume-bases" },
      { label: "14. Cosmetic Formulation", href: "/wholesale/cosmetic-formulation-actives" },
      { label: "15. Lip Care", href: "/wholesale/food-grade-flavor-oils" },
    ],
  },
];

const APPLICATION_CUE_LINKS: NavLeafLink[] = DISCOVERY_CUES.slice(0, 9).map((cue) => ({
  label: cue,
  href: `/shop?cue=${encodeURIComponent(cue)}`,
}));

const DOMAIN_EXPLORATION_SUBGROUPS: NavNestedGroup[] = NAV_TAXONOMY_GROUPS.slice(0, 8).map((group) => ({
  heading: group.label,
  links: group.domains.map((dom) => ({
    label: dom,
    href: `/shop?auditDomain=${encodeURIComponent(dom)}`,
  })),
}));

export const NAV_CATEGORIES: NavCategoryItem[] = [
  {
    id: "all-materials",
    label: "All Materials",
    href: "/shop",
    isPrimaryButton: true,
    hasMegaMenu: true,
    tagline: "Browse India's vetted B2B raw material, formulation, fragrance & mould catalogue",
    ctaLabel: "Browse Full Catalogue",
    columns: [
      {
        heading: "Shop by Material & Ingredient",
        links: [
          {
            label: "Raw Butters, Carrier & Essential Oils",
            href: "/wholesale/raw-butters-carrier-oils",
            subgroups: DOMAIN_EXPLORATION_SUBGROUPS.slice(0, 4),
          },
          { label: "Candle Waxes, Soy & Beeswax", href: "/wholesale/candle-waxes-additives" },
          { label: "Cosmetic Actives, Surfactants & Preservatives", href: "/wholesale/cosmetic-formulation-actives", badge: "R&D" },
          { label: "Fragrance & Fine Perfume Oils", href: "/wholesale/fine-fragrances" },
          { label: "Herbal Powders, Clays & Botanicals", href: "/wholesale/herbal-powders-botanicals" },
          { label: "Micas, Dyes & Liquid Colourants", href: "/wholesale/colour-surface-design" },
        ],
      },
      {
        heading: "Shop by Industry",
        links: [
          { label: "Candle Making & Home Fragrance", href: "/wholesale/candle-making-supplies" },
          { label: "Cosmetics, Skin & Hair Care Brands", href: "/wholesale/skincare-body-bases" },
          { label: "Fine Perfumery & Attar Houses", href: "/wholesale/perfumery-raw-materials" },
          { label: "Artisanal Soap & Bath Ateliers", href: "/wholesale/artisan-soap-bases" },
          { label: "Resin & Eco-Stone Casting Studios", href: "/wholesale/eco-resin-stone-moulds" },
          { label: "Confectionery & Fondant Bakers", href: "/wholesale/chocolate-candy-moulds" },
        ],
      },
      {
        heading: "Shop by Application",
        links: APPLICATION_CUE_LINKS.map((l) => ({
          label: l.label,
          href: l.href,
        })),
      },
      {
        heading: "Packaging, Moulds & Studio Gear",
        links: [
          { label: "Precision Silicone Moulds", href: "/wholesale/silicone-baking-molds" },
          { label: "Glass Jars, Bottles & Atomizers", href: "/wholesale/candle-jars-containers" },
          { label: "Boxes, Pouches & Warning Labels", href: "/wholesale/packaging-boxes-mailers" },
          { label: "Metal Urlis & Craft Decor", href: "/wholesale/decor-accessories" },
          { label: "Studio Pitchers, Melters & Scales", href: "/wholesale/studio-equipment" },
        ],
      },
    ],
    popularLinks: [
      { label: "Ready-to-Ship In-Stock", href: "/shop?inStockOnly=true" },
      { label: "Sample & Trial Packs", href: "/samples" },
      { label: "DIY & Starter Kits", href: "/wholesale/diy-starter-kits" },
      { label: "Calculators", href: "/tools/fragrance-load-calculator" },
      { label: "House of Ekora Scents", href: "/shop?q=House%20of%20Ekora" },
    ],
  },
  {
    id: "candles-wax",
    label: "Candles & Wax",
    href: "/wholesale/candle-making-supplies",
    hasMegaMenu: true,
    tagline: "Waxes, sustainers, cotton & wooden wicks, throw-tested oils, jars & pillar moulds",
    ctaLabel: "Shop Candle Making Supplies",
    columns: [
      {
        heading: "Waxes, Additives & Colour",
        links: [
          { label: "Candle Waxes & Additives", href: "/wholesale/candle-waxes-additives", badge: "Soy · Beeswax" },
          { label: "Soy, Beeswax & Coconut Blends", href: "/shop?auditDomain=Candle%20making" },
          { label: "Candle Dyes, Pigments & Glitters", href: "/wholesale/colour-surface-design" },
          { label: "Micas & Mineral Shimmer", href: "/wholesale/micas-pigments" },
          { label: "Candle Fragrance Oils", href: "/wholesale/candle-fragrance-oils" },
        ],
      },
      {
        heading: "Wicks, Jars & Decor",
        links: [
          { label: "Wick Systems & Hardware", href: "/wholesale/wick-systems-hardware" },
          { label: "Glass Candle Jars & Containers", href: "/wholesale/candle-jars-containers" },
          { label: "Metal Containers & Tins", href: "/wholesale/metal-containers-tins" },
          { label: "Urli Bowls & Diya Decor", href: "/wholesale/urli-diya-decor" },
        ],
      },
      {
        heading: "Candle Moulds & Equipment",
        links: [
          { label: "Candle & Pillar Moulds", href: "/wholesale/candle-pillar-moulds" },
          { label: "Floral & Botanical Moulds", href: "/wholesale/floral-botanical-moulds" },
          { label: "Heart & Wedding Moulds", href: "/wholesale/heart-wedding-moulds" },
          { label: "Pouring Pitchers & Melters", href: "/wholesale/mixing-pouring-tools" },
          { label: "Warning Stickers & Labels", href: "/wholesale/stickers-labels" },
        ],
      },
    ],
    popularLinks: [
      { label: "Soy Wax 464 & Flakes", href: "/shop?q=Soy%20Wax" },
      { label: "Pre-Tabbed Cotton Wicks", href: "/wholesale/wick-systems-hardware" },
      { label: "Fragrance Load Calculator", href: "/tools/fragrance-load-calculator" },
      { label: "Candle Warning Labels", href: "/wholesale/stickers-labels" },
    ],
  },
  {
    id: "soap-cosmetics",
    label: "Soap & Cosmetics",
    href: "/wholesale/cosmetic-formulation-actives",
    hasMegaMenu: true,
    tagline: "Cold-pressed oils, raw shea & mango butters, melt & pour bases, hydrosols, actives & surfactants",
    ctaLabel: "Shop Cosmetic & Soap Materials",
    columns: [
      {
        heading: "Bases & Cosmetic Formulation",
        links: [
          { label: "Formulation Actives, Emulsifiers & Preservatives", href: "/wholesale/cosmetic-formulation-actives", badge: "B2B R&D" },
          { label: "Skincare & Body Bases", href: "/wholesale/skincare-body-bases" },
          { label: "Artisan Soap Bases", href: "/wholesale/artisan-soap-bases" },
          { label: "Haircare & Wash Bases", href: "/wholesale/haircare-wash-bases" },
          { label: "Body & Facial Scrubs", href: "/wholesale/body-facial-scrubs" },
          { label: "Lip Care & Food-Grade Flavours", href: "/wholesale/food-grade-flavor-oils" },
        ],
      },
      {
        heading: "Botanicals, Oils & Clays",
        links: [
          { label: "Raw Butters & Carrier Oils", href: "/wholesale/raw-butters-carrier-oils" },
          { label: "Steam-Distilled Essential Oils", href: "/wholesale/essential-oils" },
          { label: "Hydrosols & Floral Waters", href: "/wholesale/hydrosols-floral-waters" },
          { label: "Water-Soluble Botanical Extracts", href: "/wholesale/botanical-extracts" },
          { label: "Herbal Powders & Clays", href: "/wholesale/herbal-powders-botanicals" },
          { label: "Dry Flowers & Natural Clays", href: "/wholesale/dry-flowers-and-clays" },
        ],
      },
      {
        heading: "By Product-Making Requirement",
        links: [
          {
            label: "15 Formulation Applications",
            href: "/wholesale/cosmetic-formulation-actives",
            badge: "Formulations",
            subgroups: EXPANSION_FORMULATION_SUBGROUPS,
          },
          { label: "Soap Fragrance Oils", href: "/wholesale/soap-making-fragrance-oils" },
          { label: "Cosmetic Fragrance Oils", href: "/wholesale/skin-safe-fragrances" },
          { label: "Soap & Bar Moulds", href: "/wholesale/soap-bar-moulds" },
          { label: "Soap Cutters & Bevelers", href: "/wholesale/soap-making-tools" },
        ],
      },
    ],
    popularLinks: [
      { label: "Raw African Shea Butter", href: "/shop?q=Shea%20Butter" },
      { label: "Emulsifiers & Preservatives", href: "/wholesale/cosmetic-formulation-actives" },
      { label: "Triple Butter Soap Base", href: "/shop?q=Triple%20Butter%20Soap%20Base" },
      { label: "Botanical Extracts", href: "/wholesale/botanical-extracts" },
    ],
  },
  {
    id: "fragrance-attars",
    label: "Fragrance",
    href: "/wholesale/perfumery-raw-materials",
    hasMegaMenu: true,
    tagline: "Fine fragrance concentrates, EDP/attar carriers, House of Ekora blends & perfumery glassware",
    ctaLabel: "Shop Perfumery & Oils",
    columns: [
      {
        heading: "Perfume & Fragrance Oils",
        links: [
          { label: "Fine Fragrances", href: "/wholesale/fine-fragrances", subgroups: FINE_FRAGRANCE_SUBGROUPS },
          { label: "Classic Fragrance Oils", href: "/wholesale/fragrance-oils" },
          { label: "Perfume Fragrance Oils", href: "/wholesale/perfume-fragrance-oils" },
          { label: "Essential Oils", href: "/wholesale/essential-oils" },
          { label: "Aromatherapy Oils", href: "/wholesale/aromatherapy-oils" },
        ],
      },
      {
        heading: "Bases, Attars & Solvents",
        links: [
          { label: "Perfume Bases", href: "/wholesale/perfume-bases", badge: "Alcohol · DPG" },
          { label: "Ready-Made Attars", href: "/wholesale/ready-to-use-attars" },
          { label: "Scented Reed Diffuser Bases", href: "/wholesale/scented-reed-diffuser-bases" },
          { label: "Car Diffuser Bases", href: "/wholesale/car-diffuser-bases" },
          { label: "Aroma Chemicals & Fixatives", href: "/shop?auditDomain=Perfume%20%26%20attar" },
        ],
      },
      {
        heading: "Bottles & Home Scents",
        links: [
          { label: "Attar & Perfume Glass Bottles", href: "/wholesale/attar-perfume-bottles" },
          { label: "Diffuser Bottles & Reed Sticks", href: "/wholesale/diffuser-bottles-reed-sticks" },
          { label: "Car Hanging Diffusers", href: "/wholesale/car-hanging-diffusers" },
          { label: "Fragrance Load Calculator", href: "/tools/fragrance-load-calculator" },
        ],
      },
    ],
    popularLinks: [
      { label: "House of Ekora R&D", href: "/wholesale/ready-to-use-attars" },
      { label: "EDP Alcohol Fixative Base", href: "/wholesale/perfume-bases" },
      { label: "10ml Roll-On Vials", href: "/wholesale/attar-perfume-bottles" },
      { label: "Custom Formulation", href: "https://wa.me/919041500605?text=Hi%20Ekora!%20I%27m%20interested%20in%20a%20custom%20fragrance%20formulation." },
    ],
  },
  {
    id: "moulds-resin",
    label: "Moulds & Resin",
    href: "/wholesale/silicone-baking-molds",
    hasMegaMenu: true,
    tagline: "Precision silicone moulds for candles, soap, eco-stone, Jesmonite, resin & confectionery",
    ctaLabel: "Browse All Silicone Moulds",
    columns: [
      {
        heading: "Mould Categories",
        links: [
          { label: "Candle & Pillar Moulds", href: "/wholesale/candle-pillar-moulds" },
          { label: "Eco-Resin & Stone Moulds", href: "/wholesale/eco-resin-stone-moulds" },
          { label: "Resin Art & Casting Moulds", href: "/wholesale/resin-art-casting-moulds" },
          { label: "Soap & Bar Moulds", href: "/wholesale/soap-bar-moulds" },
          { label: "Culinary & Fondant Moulds", href: "/wholesale/culinary-fondant-moulds" },
          { label: "Festive & Holiday Molds", href: "/wholesale/festive-holiday-molds" },
          { label: "General Silicone Moulds", href: "/wholesale/general-silicone-moulds" },
        ],
      },
      {
        heading: "Audited Design Collections",
        links: [
          { label: "Floral & Botanical Moulds", href: "/wholesale/floral-botanical-moulds", badge: "Popular" },
          { label: "Vase, Planter & Holder Moulds", href: "/wholesale/vase-planter-holder-moulds" },
          { label: "Tray, Dish & Coaster Moulds", href: "/wholesale/tray-coaster-moulds" },
          { label: "Devotional & Idol Moulds", href: "/wholesale/devotional-idol-moulds" },
          { label: "Heart & Wedding Moulds", href: "/wholesale/heart-wedding-moulds" },
          { label: "Animal & Nature Moulds", href: "/wholesale/animal-nature-moulds" },
          { label: "Jewellery & Keychain Moulds", href: "/wholesale/jewellery-keychain-moulds" },
          { label: "Chocolate & Candy Moulds", href: "/wholesale/chocolate-candy-moulds" },
        ],
      },
      {
        heading: "Casting Powders & Finishes",
        links: [
          { label: "Resin & Concrete Craft", href: "/wholesale/resin-concrete-craft" },
          { label: "Micas, Pigments & Foils", href: "/wholesale/colour-surface-design" },
          { label: "Stones, Shells & Inlays", href: "/wholesale/decor-accessories" },
          { label: "DIY & Starter Kits", href: "/wholesale/diy-starter-kits" },
          { label: "Studio Equipment", href: "/wholesale/studio-equipment" },
        ],
      },
    ],
    popularLinks: [
      { label: "Peony & Rose Moulds", href: "/wholesale/floral-botanical-moulds" },
      { label: "Ribbed Jar & Planter Moulds", href: "/wholesale/vase-planter-holder-moulds" },
      { label: "Eco Casting Powder", href: "/wholesale/resin-concrete-craft" },
      { label: "Ganesh & Diya Moulds", href: "/wholesale/devotional-idol-moulds" },
    ],
  },
  {
    id: "containers-packaging",
    label: "Jars & Packaging",
    href: "/wholesale/candle-jars-containers",
    hasMegaMenu: true,
    tagline: "Glass jars, frosted cosmetic tubs, metal tins, shipping boxes, potli pouches, labels & brass urlis",
    ctaLabel: "Shop Containers & Packaging",
    columns: [
      {
        heading: "Jars, Bottles & Closures",
        links: [
          { label: "Candle Jars & Containers", href: "/wholesale/candle-jars-containers" },
          { label: "Cosmetic Jars & Bottles", href: "/wholesale/cosmetic-jars-bottles" },
          { label: "Attar & Perfume Bottles", href: "/wholesale/attar-perfume-bottles" },
          { label: "Metal Containers & Tins", href: "/wholesale/metal-containers-tins" },
          { label: "Lids, Caps & Closures", href: "/wholesale/lids-caps-closures" },
        ],
      },
      {
        heading: "Boxes, Bags & Brand Labels",
        links: [
          { label: "Packaging Boxes & Mailers", href: "/wholesale/packaging-boxes-mailers" },
          { label: "Gift Bags & Pouches", href: "/wholesale/gift-bags-pouches" },
          { label: "Stickers & Warning Labels", href: "/wholesale/stickers-labels" },
          { label: "Bulk Packaging & Containers", href: "/wholesale/packaging-containers" },
        ],
      },
      {
        heading: "Festive Vessels & Decor",
        links: [
          { label: "Decor & Accessories", href: "/wholesale/decor-accessories" },
          { label: "Urli Bowls & Diya Decor", href: "/wholesale/urli-diya-decor" },
        ],
      },
    ],
    popularLinks: [
      { label: "Amber Dropper Bottles", href: "/wholesale/cosmetic-jars-bottles" },
      { label: "Brass Urli Vessels", href: "/wholesale/urli-diya-decor" },
      { label: "Warning Stickers", href: "/wholesale/stickers-labels" },
      { label: "Mailer Gift Boxes", href: "/wholesale/packaging-boxes-mailers" },
    ],
  },
  {
    id: "sample-packs",
    label: "Samples",
    href: "/samples",
    hasMegaMenu: true,
    startingBadge: "Trial Lots",
    tagline: "Test fragrance throw, cosmetic actives & casting compatibility before scaling bulk orders",
    ctaLabel: "Open Sample Pack Builder",
    columns: [
      {
        heading: "Studio Trial & Starter Packs",
        links: [
          { label: "5x Fragrance Sample Builder", href: "/samples", badge: "Builder" },
          { label: "DIY & Starter Kits", href: "/wholesale/diy-starter-kits" },
          { label: "Ready-Made Attars", href: "/wholesale/ready-to-use-attars" },
          { label: "Essential Oil Trial Sizes", href: "/wholesale/essential-oils" },
        ],
      },
      {
        heading: "Formulator Calculators & Guides",
        links: [
          { label: "Fragrance Load Calculator", href: "/tools/fragrance-load-calculator" },
          { label: "Candle Batch Costing Tool", href: "/tools/batch-cost-and-test-log" },
          { label: "Wholesale Buying Guides", href: "/guides" },
        ],
      },
    ],
  },
  {
    id: "bulk-wholesale",
    label: "Bulk Supply",
    href: "/shop?inStockOnly=true",
    isAccentText: true,
    hasMegaMenu: true,
    tagline: "Factory-direct INR slabs, GST B2B tax invoices & verified pan-India studio procurement",
    ctaLabel: "Browse All In-Stock Bulk Supply",
    columns: [
      {
        heading: "High-Volume Supply Lines",
        links: [
          { label: "Ready-to-Ship In-Stock Catalogue", href: "/shop?inStockOnly=true", badge: "Verified Stock" },
          { label: "Candle Making Bulk Raw Materials", href: "/wholesale/candle-making-supplies" },
          { label: "Cosmetic Actives & Preservatives", href: "/wholesale/cosmetic-formulation-actives" },
          { label: "Fine Perfumery & Attar Bulk", href: "/wholesale/perfumery-raw-materials" },
          { label: "Workshop Equipment & Melters", href: "/wholesale/studio-equipment" },
        ],
      },
      {
        heading: "Shop by Audited Material Domain",
        links: [
          { label: "Moulds & Casting Cavities", href: "/shop?auditDomain=Moulds" },
          { label: "Fragrance & Perfume Oils", href: "/shop?auditDomain=Fragrance%20oils" },
          { label: "Botanicals & Natural Oils", href: "/shop?auditDomain=Botanicals%20%26%20natural%20oils" },
          { label: "Bottles & Containers", href: "/shop?auditDomain=Bottles%20%26%20containers" },
          { label: "Formulation Ingredients", href: "/shop?auditDomain=Formulation%20ingredients" },
        ],
      },
    ],
    popularLinks: [
      { label: "In-Stock Catalogue", href: "/shop?inStockOnly=true" },
      { label: "Custom Sourcing Concierge", href: "https://wa.me/919041500605?text=Hi%20Ekora!%20I%20need%20a%20bulk%20wholesale%20quote." },
      { label: "Guides & FAQs", href: "/faq" },
    ],
  },
];
