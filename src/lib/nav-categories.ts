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

import { DISCOVERY_CUES, NAV_TAXONOMY_GROUPS, SUPPLY_GROUPS } from "@/lib/catalogue-taxonomy-config";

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
      { label: "Oriental & Oud", href: "/shop?category=Fine%20Fragrances&style=Oriental" },
    ],
  },
  {
    heading: "By Season",
    links: [
      { label: "Spring", href: "/shop?category=Fine%20Fragrances&season=Spring" },
      { label: "Summer", href: "/shop?category=Fine%20Fragrances&season=Summer" },
      { label: "Autumn", href: "/shop?category=Fine%20Fragrances&season=Autumn" },
      { label: "Winter", href: "/shop?category=Fine%20Fragrances&season=Winter" },
    ],
  },
];

const PERFUME_BASE_COMBINED_LINKS: NavLeafLink[] = [
  { label: "All Perfume & Diffuser Bases", href: "/shop?category=Perfume%20%26%20Diffuser%20Bases" },
  { label: "Reed Diffuser Bases", href: "/shop?category=Perfume%20%26%20Diffuser%20Bases&baseType=reed" },
  { label: "Car Diffuser Bases", href: "/shop?category=Perfume%20%26%20Diffuser%20Bases&baseType=car" },
  { label: "Attar Bases", href: "/shop?category=Perfume%20%26%20Diffuser%20Bases&baseType=attar" },
  { label: "Alcohol Base & Solvents", href: "/shop?category=Perfume%20%26%20Diffuser%20Bases&baseType=solvents" },
];

const REED_BASE_SUBLINKS: NavLeafLink[] = [
  { label: "Unscented Reed Base", href: "/products/8048", badge: "House of Ekora" },
  { label: "Scented Reed Diffuser Bases", href: "/shop?category=Scented%20Reed%20Diffuser%20Bases", badge: "House of Ekora" },
];

const CAR_BASE_SUBLINKS: NavLeafLink[] = [
  { label: "Unscented Car Freshener Base", href: "/products/8049", badge: "House of Ekora" },
  { label: "Ready-to-Use Car Diffuser Bases", href: "/shop?category=Car%20Diffuser%20Bases", badge: "House of Ekora" },
];

const ATTAR_BASE_SUBLINKS: NavLeafLink[] = [
  { label: "Pure Natural Attar Base", href: "/products/8047", badge: "House of Ekora" },
  { label: "Ready-to-Use Attars", href: "/shop?category=Ready-to-Use%20Attars", badge: "House of Ekora" },
];

const ALCOHOL_SOLVENT_SUBLINKS: NavLeafLink[] = [
  { label: "Premium Alcohol Base (Fixatives)", href: "/products/8050" },
  { label: "DPG (Dipropylene Glycol)", href: "/products/617", badge: "House of Ekora" },
  { label: "Perfumer's Base", href: "/products/6337" },
  { label: "Ethanol (Perfumer's Alcohol)", href: "/products/790" },
];

const EXPANSION_PRIORITY_LINKS: NavLeafLink[] = [
  { label: "1. Attar making (Blends, carriers, rollers)", href: "/shop?category=Ready-to-Use%20Attars" },
  { label: "2. Body butter making (Mango, kokum, shea, jars)", href: "/shop?category=Skincare%20%26%20Body%20Bases" },
  { label: "3. Shampoo making (Bases, additives, pumps)", href: "/shop?category=Haircare%20%26%20Wash%20Bases" },
  { label: "4. Conditioner making (Bases & actives)", href: "/shop?category=Haircare%20%26%20Wash%20Bases&q=conditioner" },
  { label: "5. Body scrub making (Scrubs, exfoliants, tubs)", href: "/shop?category=Body%20%26%20Facial%20Scrubs" },
  { label: "6. Hair mask making (Butters, treatment jars)", href: "/shop?category=Haircare%20%26%20Wash%20Bases&q=mask" },
  { label: "7. Clay mask making (Clays, botanicals, jars)", href: "/shop?category=Dry%20Flowers%20and%20Clays" },
  { label: "8. Shower gel making (Wash bases & fragrances)", href: "/shop?category=Haircare%20%26%20Wash%20Bases&q=shower" },
  { label: "9. Room fragrance (Reeds, bases, vessels)", href: "/shop?category=Scented%20Reed%20Diffuser%20Bases" },
  { label: "10. Bakhoor & incense supplies", href: "/shop?category=Essential%20Oils" },
  { label: "11. Solid perfume (Waxes, carriers, tins)", href: "/shop?category=Candle%20Waxes%20%26%20Additives" },
  { label: "12. Bath salts & foot soaks", href: "/shop?category=Dry%20Flowers%20and%20Clays" },
  { label: "13. Perfumery chemicals & fixatives", href: "/shop?category=Perfume%20Bases" },
  { label: "14. Cosmetic formulation (Emulsifiers & preservatives)", href: "/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals" },
  { label: "15. Lip care (Butters, waxes & tins)", href: "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils" },
];

const PURPOSE_FRAGRANCE_LINKS: NavLeafLink[] = [
  { label: "Fine fragrances — Start your perfume brand", href: "/shop?category=Fine%20Fragrances" },
  { label: "Classic fragrance oils — Create signature scents", href: "/shop?category=Fragrance%20Oils" },
  { label: "Candle fragrance oils — Make scented candles", href: "/shop?category=Fragrance%20Oils&department=Scent%20%26%20Flavor%20Lab" },
  { label: "Soap fragrance oils — Make scented soaps", href: "/shop?category=Skin%20Safe%20Fragrances" },
  { label: "Cosmetic fragrance oils — Customise body & hair", href: "/shop?category=Skin%20Safe%20Fragrances&q=cosmetic" },
  { label: "Ready-made attars — Fill, label and sell", href: "/shop?category=Ready-to-Use%20Attars" },
  { label: "Perfume bases — Blend your own perfume", href: "/shop?category=Perfume%20Bases" },
];

const CUSTOM_FORMULATION_WHATSAPP: NavLeafLink = {
  label: "Custom Formulation on WhatsApp",
  href: "https://wa.me/919041500605?text=Hi%20Ekora!%20I%20am%20interested%20in%20a%20custom%20fragrance%20or%20base%20formulation.%20Please%20share%20MOQ%20and%20pricing.",
};

export const NAV_CATEGORIES: NavCategoryItem[] = [
  {
    id: "all",
    label: "All products",
    href: "/shop",
    isPrimaryButton: true,
    hasMegaMenu: true,
    tagline: "Factory-direct raw bases, scents, pigments, moulds & packaging for Indian craft brands.",
    startingBadge: "Wholesale Factory Direct",
    ctaLabel: "Browse Full Catalog",
    columns: [
      {
        heading: "Bases & Raw Materials",
        links: [
          { label: "Candle Waxes & Additives", href: "/shop?category=Candle%20Waxes%20%26%20Additives" },
          { label: "Artisan Soap Bases", href: "/shop?category=Artisan%20Soap%20Bases" },
          { label: "Skincare & Body Bases", href: "/shop?category=Skincare%20%26%20Body%20Bases" },
          { label: "Haircare & Wash Bases", href: "/shop?category=Haircare%20%26%20Wash%20Bases" },
          { label: "Body & Facial Scrubs", href: "/shop?category=Body%20%26%20Facial%20Scrubs" },
          { label: "Raw Butters & Carrier Oils", href: "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils" },
          { label: "Cosmetic Preservatives & Chemicals", href: "/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals" },
          { label: "Dry Flowers and Clays", href: "/shop?category=Dry%20Flowers%20and%20Clays" },
          { label: "Dried Botanicals & Additives", href: "/shop?category=Dried%20Botanicals%20%26%20Additives" },
          { label: "Micas & Pigments", href: "/shop?category=Micas%20%26%20Pigments" },
          { label: "Candle & Soap Making", href: "/shop?category=Candle%20%26%20Soap%20Making" },
        ],
      },
      {
        heading: "Scents, Flavours & Bases",
        links: [
          {
            label: "Fine Fragrances",
            href: "/shop?category=Fine%20Fragrances",
            badge: "New",
            subgroups: FINE_FRAGRANCE_SUBGROUPS,
          },
          { label: "Fragrance Oils", href: "/shop?category=Fragrance%20Oils" },
          { label: "Skin Safe Fragrances", href: "/shop?category=Skin%20Safe%20Fragrances" },
          { label: "Essential Oils", href: "/shop?category=Essential%20Oils" },
          { label: "Food-Grade Flavor Oils", href: "/shop?category=Food-Grade%20Flavor%20Oils" },
          {
            label: "Scent by Business Goal",
            href: "/samples",
            subgroups: [{ heading: "Choose Your Purpose", links: PURPOSE_FRAGRANCE_LINKS }],
          },
          { label: "Hydrosols & Floral Waters", href: "/shop?category=Hydrosols%20%26%20Floral%20Waters" },
          {
            label: "Perfume & Diffuser Bases",
            href: "/shop?category=Perfume%20%26%20Diffuser%20Bases",
            subgroups: [
              {
                heading: "Compare Scented & Unscented",
                links: PERFUME_BASE_COMBINED_LINKS,
              },
              {
                heading: "Alcohol & Solvents",
                links: ALCOHOL_SOLVENT_SUBLINKS,
              },
            ],
          },
          {
            label: "Perfume Bases",
            href: "/shop?category=Perfume%20Bases",
            subgroups: [
              { heading: "Scent Goals by Application", links: PURPOSE_FRAGRANCE_LINKS },
            ],
          },
          { label: "Scented Reed Diffuser Bases", href: "/shop?category=Scented%20Reed%20Diffuser%20Bases" },
          { label: "Car Diffuser Bases", href: "/shop?category=Car%20Diffuser%20Bases" },
          { label: "Ready-to-Use Attars", href: "/shop?category=Ready-to-Use%20Attars" },
          {
            label: "Start a Product Line (15 Goals)",
            href: "/shop",
            subgroups: [{ heading: "Expansion Priorities 1–15", links: EXPANSION_PRIORITY_LINKS }],
          },
        ],
      },
      {
        heading: "Moulds & Craft Forms",
        links: [
          { label: "Candle & Pillar Moulds", href: "/shop?category=Candle%20%26%20Pillar%20Moulds&sort=price_asc" },
          { label: "Soap & Bar Moulds", href: "/shop?category=Soap%20%26%20Bar%20Moulds&sort=price_asc" },
          { label: "Eco-Resin & Stone Moulds", href: "/shop?category=Eco-Resin%20%26%20Stone%20Moulds&sort=price_asc" },
          { label: "Resin Art & Casting Moulds", href: "/shop?category=Resin%20Art%20%26%20Casting%20Moulds&sort=price_asc" },
          { label: "Culinary & Fondant Moulds", href: "/shop?category=Culinary%20%26%20Fondant%20Moulds&sort=price_asc" },
          { label: "Cake & Chocolate Decorating", href: "/shop?category=Cake%20%26%20Chocolate%20Decorating&sort=price_asc" },
          { label: "Silicone & Baking Molds", href: "/shop?category=Silicone%20%26%20Baking%20Molds&sort=price_asc" },
          { label: "Storage & Trays", href: "/shop?category=Storage%20%26%20Trays&sort=price_asc" },
          { label: "Festive & Holiday Moulds", href: "/shop?category=Festive%20%26%20Holiday%20Molds&sort=price_asc" },
          { label: "General Silicone Moulds", href: "/shop?category=General%20Silicone%20Moulds&sort=price_asc" },
          { label: "Resin & Concrete Craft", href: "/shop?category=Resin%20%26%20Concrete%20Craft" },
        ],
      },
      {
        heading: "Vessels, Tools & Packing",
        links: [
          { label: "Candle Jars & Containers", href: "/shop?category=Candle%20Jars%20%26%20Containers" },
          { label: "Metal Containers & Tins", href: "/shop?category=Metal%20Containers%20%26%20Tins" },
          { label: "Attar & Perfume Bottles", href: "/shop?category=Attar%20%26%20Perfume%20Bottles" },
          { label: "Diffuser Bottles & Reed Sticks", href: "/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks" },
          { label: "Car Hanging Diffusers", href: "/shop?category=Car%20Hanging%20Diffusers" },
          { label: "Cosmetic Jars & Bottles", href: "/shop?category=Cosmetic%20Jars%20%26%20Bottles" },
          { label: "Packaging Boxes & Mailers", href: "/shop?category=Packaging%20Boxes%20%26%20Mailers" },
          { label: "Packaging & Containers", href: "/shop?category=Packaging%20%26%20Containers" },
          { label: "Lids, Caps & Closures", href: "/shop?category=Lids%2C%20Caps%20%26%20Closures" },
          { label: "Gift Bags & Pouches", href: "/shop?category=Gift%20Bags%20%26%20Pouches" },
          { label: "Stickers & Labels", href: "/shop?category=Stickers%20%26%20Labels" },
          { label: "Wick Systems & Hardware", href: "/shop?category=Wick%20Systems%20%26%20Hardware" },
          { label: "Soap Making Tools", href: "/shop?category=Soap%20Making%20Tools" },
          { label: "Studio Equipment", href: "/shop?category=Studio%20Equipment" },
        ],
      },
      {
        heading: "Shop by Supply (Final Taxonomy)",
        links: NAV_TAXONOMY_GROUPS.map((g) => ({ label: g.label, href: g.href })),
      },
      {
        heading: "Shop by Supply (6 Groups)",
        links: SUPPLY_GROUPS.map((g) => ({ label: g.label, href: g.href })),
      },
      {
        heading: "Shop by Project (13 Cues)",
        links: DISCOVERY_CUES.map((cue) => ({
          label: cue,
          href: `/shop?cue=${encodeURIComponent(cue)}`,
        })),
      },
    ],
    popularLinks: [
      { label: "In-Stock Fast Dispatch", href: "/shop?inStockOnly=true" },
      CUSTOM_FORMULATION_WHATSAPP,
    ],
  },
  {
    id: "candles",
    label: "Candles",
    href: "/shop?discipline=candle-studio",
    hasMegaMenu: true,
    tagline: "Everything you need to pour, scent, colour, wick, and package artisan candles.",
    startingBadge: "Candle Studio",
    ctaLabel: "Shop All Candle Supplies",
    columns: [
      {
        heading: "Wax, Scents & Colour",
        links: [
          { label: "Candle Waxes & Additives", href: "/shop?category=Candle%20Waxes%20%26%20Additives" },
          { label: "Fragrance Oils", href: "/shop?category=Fragrance%20Oils" },
          { label: "Essential Oils", href: "/shop?category=Essential%20Oils" },
          { label: "Micas & Pigments", href: "/shop?category=Micas%20%26%20Pigments" },
          { label: "Dry Flowers and Clays", href: "/shop?category=Dry%20Flowers%20and%20Clays" },
          { label: "Dried Botanicals & Additives", href: "/shop?category=Dried%20Botanicals%20%26%20Additives" },
        ],
      },
      {
        heading: "Moulds, Wicks & Vessels",
        links: [
          { label: "Candle & Pillar Moulds", href: "/shop?category=Candle%20%26%20Pillar%20Moulds" },
          { label: "Wick Systems & Hardware", href: "/shop?category=Wick%20Systems%20%26%20Hardware" },
          { label: "Candle Jars & Containers", href: "/shop?category=Candle%20Jars%20%26%20Containers" },
          { label: "Metal Containers & Tins", href: "/shop?category=Metal%20Containers%20%26%20Tins" },
        ],
      },
      {
        heading: "Equipment & Guides",
        links: [
          { label: "Studio Equipment", href: "/shop?category=Studio%20Equipment" },
          { label: "Packaging Boxes & Mailers", href: "/shop?category=Packaging%20Boxes%20%26%20Mailers" },
          { label: "Fragrance Load Calculator", href: "/tools/fragrance-load-calculator", badge: "Free Tool" },
          { label: "Candle Making Guide", href: "/guides/candle-making-supplies" },
        ],
      },
    ],
  },
  {
    id: "soap",
    label: "Soap & bath",
    href: "/shop?discipline=soap-atelier",
    hasMegaMenu: true,
    tagline: "Melt & pour soap bases, hair & skincare bases, skin-safe fragrances, micas and cutters.",
    startingBadge: "Soap & Bath Atelier",
    ctaLabel: "Shop All Soap & Bath",
    columns: [
      {
        heading: "Bases & Active Ingredients",
        links: [
          { label: "Artisan Soap Bases", href: "/shop?category=Artisan%20Soap%20Bases" },
          {
            label: "Skincare & Haircare Bases",
            href: "/shop?category=Skincare%20%26%20Body%20Bases",
            subgroups: [
              {
                links: [
                  { label: "Skincare & Body Bases", href: "/shop?category=Skincare%20%26%20Body%20Bases" },
                  { label: "Haircare & Wash Bases", href: "/shop?category=Haircare%20%26%20Wash%20Bases" },
                  { label: "Body & Facial Scrubs", href: "/shop?category=Body%20%26%20Facial%20Scrubs" },
                ],
              },
            ],
          },
          { label: "Raw Butters & Carrier Oils", href: "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils" },
          { label: "Cosmetic Preservatives & Chemicals", href: "/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals" },
        ],
      },
      {
        heading: "Fragrances, Colour & Moulds",
        links: [
          { label: "Skin Safe Fragrances", href: "/shop?category=Skin%20Safe%20Fragrances", badge: "IFRA Safe" },
          { label: "Essential Oils", href: "/shop?category=Essential%20Oils" },
          { label: "Hydrosols & Floral Waters", href: "/shop?category=Hydrosols%20%26%20Floral%20Waters" },
          { label: "Micas & Pigments", href: "/shop?category=Micas%20%26%20Pigments" },
          { label: "Soap & Bar Moulds", href: "/shop?category=Soap%20%26%20Bar%20Moulds" },
        ],
      },
      {
        heading: "Cutters, Packing & Recipes",
        links: [
          { label: "Soap Making Tools", href: "/shop?category=Soap%20Making%20Tools" },
          { label: "Cosmetic Jars & Bottles", href: "/shop?category=Cosmetic%20Jars%20%26%20Bottles" },
          { label: "Stickers & Labels", href: "/shop?category=Stickers%20%26%20Labels" },
          { label: "Free Soap Formulations", href: "/formulations" },
        ],
      },
    ],
  },
  {
    id: "perfume",
    label: "Perfume & oils",
    href: "/shop?department=Scent%20%26%20Flavor%20Lab",
    hasMegaMenu: true,
    tagline: "Fine fragrances, aroma & essential oils, unscented perfume bases, solvents, ready-to-use blends and glass flacons.",
    startingBadge: "Scent & Perfumery Lab",
    ctaLabel: "Shop All Perfumes & Oils",
    columns: [
      {
        heading: "Oils & Fine Fragrances",
        links: [
          {
            label: "Fine Fragrances",
            href: "/shop?category=Fine%20Fragrances",
            badge: "New",
            subgroups: FINE_FRAGRANCE_SUBGROUPS,
          },
          {
            label: "Fragrance Oils",
            href: "/shop?category=Fragrance%20Oils",
            subgroups: [
              {
                links: [
                  { label: "All Fragrance Oils", href: "/shop?category=Fragrance%20Oils" },
                  { label: "Skin Safe Fragrances", href: "/shop?category=Skin%20Safe%20Fragrances" },
                ],
              },
            ],
          },
          { label: "Essential Oils", href: "/shop?category=Essential%20Oils" },
          { label: "Hydrosols & Floral Waters", href: "/shop?category=Hydrosols%20%26%20Floral%20Waters" },
          { label: "Food-Grade Flavor Oils", href: "/shop?category=Food-Grade%20Flavor%20Oils" },
          {
            label: "Scent by Business Goal",
            href: "/samples",
            subgroups: [{ heading: "Choose Your Purpose", links: PURPOSE_FRAGRANCE_LINKS }],
          },
        ],
      },
      {
        heading: "Perfume & Diffuser Bases",
        links: [
          {
            label: "All Perfume & Diffuser Bases",
            href: "/shop?category=Perfume%20%26%20Diffuser%20Bases",
          },
          {
            label: "Reed Diffuser Bases",
            href: "/shop?category=Perfume%20%26%20Diffuser%20Bases&baseType=reed",
            subgroups: [{ links: REED_BASE_SUBLINKS }],
          },
          {
            label: "Car Diffuser Bases",
            href: "/shop?category=Perfume%20%26%20Diffuser%20Bases&baseType=car",
            subgroups: [{ links: CAR_BASE_SUBLINKS }],
          },
          {
            label: "Attar Bases",
            href: "/shop?category=Perfume%20%26%20Diffuser%20Bases&baseType=attar",
            subgroups: [{ links: ATTAR_BASE_SUBLINKS }],
          },
          {
            label: "Alcohol Base & Solvents",
            href: "/shop?category=Perfume%20%26%20Diffuser%20Bases&baseType=solvents",
            subgroups: [{ links: ALCOHOL_SOLVENT_SUBLINKS }],
          },
        ],
      },
      {
        heading: "Bottles, Reeds & Lab Tools",
        links: [
          { label: "Attar & Perfume Bottles", href: "/shop?category=Attar%20%26%20Perfume%20Bottles" },
          { label: "Diffuser Bottles & Reed Sticks", href: "/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks" },
          { label: "Car Hanging Diffusers", href: "/shop?category=Car%20Hanging%20Diffusers" },
          { label: "Fragrance Load Calculator", href: "/tools/fragrance-load-calculator", badge: "Free Tool" },
          { label: "Fragrance Oils Guide", href: "/guides/fragrance-oils" },
        ],
      },
    ],
    popularLinks: [CUSTOM_FORMULATION_WHATSAPP],
  },
  {
    id: "moulds",
    label: "Moulds",
    href: "/shop?department=Precision%20Studio%20Moulds&sort=price_asc",
    hasMegaMenu: true,
    tagline: "Tear-resistant platinum & studio silicone moulds for candles, soap, resin, gypsum, trays and confections.",
    startingBadge: "Precision Studio Moulds",
    ctaLabel: "View All Moulds",
    columns: [
      {
        heading: "By Craft",
        links: [
          { label: "All Studio Moulds", href: "/shop?department=Precision%20Studio%20Moulds&sort=price_asc" },
          { label: "Candle & Pillar Moulds", href: "/shop?category=Candle%20%26%20Pillar%20Moulds&sort=price_asc" },
          { label: "Soap & Bar Moulds", href: "/shop?category=Soap%20%26%20Bar%20Moulds&sort=price_asc" },
          { label: "Eco-Resin & Stone Moulds", href: "/shop?category=Eco-Resin%20%26%20Stone%20Moulds&sort=price_asc" },
          { label: "Resin Art & Casting Moulds", href: "/shop?category=Resin%20Art%20%26%20Casting%20Moulds&sort=price_asc" },
          {
            label: "Culinary & Baking Moulds",
            href: "/shop?category=Culinary%20%26%20Fondant%20Moulds&sort=price_asc",
            subgroups: [
              {
                links: [
                  { label: "Culinary & Fondant Moulds", href: "/shop?category=Culinary%20%26%20Fondant%20Moulds&sort=price_asc" },
                  { label: "Cake & Chocolate Decorating", href: "/shop?category=Cake%20%26%20Chocolate%20Decorating&sort=price_asc" },
                  { label: "Silicone & Baking Molds", href: "/shop?category=Silicone%20%26%20Baking%20Molds&sort=price_asc" },
                ],
              },
            ],
          },
        ],
      },
      {
        heading: "By Shape & Theme",
        links: [
          { label: "Storage & Trays", href: "/shop?category=Storage%20%26%20Trays&sort=price_asc" },
          { label: "Festive & Holiday Moulds", href: "/shop?category=Festive%20%26%20Holiday%20Molds&sort=price_asc" },
          { label: "General Silicone Moulds", href: "/shop?category=General%20Silicone%20Moulds&sort=price_asc" },
        ],
      },
    ],
  },
  {
    id: "packing",
    label: "Jars & packing",
    href: "/shop?department=Vessels%20%26%20Packaging%20Studio",
    hasMegaMenu: true,
    tagline: "Clear & frosted glass jars, roll-on bottles, tins, mailer boxes, closures and branding labels.",
    startingBadge: "Vessels & Packaging",
    ctaLabel: "Shop All Jars & Packing",
    columns: [
      {
        heading: "Vessels & Containers",
        links: [
          {
            label: "Candle Vessels",
            href: "/shop?category=Candle%20Jars%20%26%20Containers",
            subgroups: [
              {
                links: [
                  { label: "Candle Jars & Containers", href: "/shop?category=Candle%20Jars%20%26%20Containers" },
                  { label: "Metal Containers & Tins", href: "/shop?category=Metal%20Containers%20%26%20Tins" },
                ],
              },
            ],
          },
          {
            label: "Perfume & Diffuser Vessels",
            href: "/shop?category=Attar%20%26%20Perfume%20Bottles",
            subgroups: [
              {
                links: [
                  { label: "Attar & Perfume Bottles", href: "/shop?category=Attar%20%26%20Perfume%20Bottles" },
                  { label: "Diffuser Bottles & Reed Sticks", href: "/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks" },
                  { label: "Car Hanging Diffusers", href: "/shop?category=Car%20Hanging%20Diffusers" },
                ],
              },
            ],
          },
          { label: "Cosmetic Jars & Bottles", href: "/shop?category=Cosmetic%20Jars%20%26%20Bottles" },
        ],
      },
      {
        heading: "Boxes, Bags & Labels",
        links: [
          { label: "Packaging Boxes & Mailers", href: "/shop?category=Packaging%20Boxes%20%26%20Mailers" },
          { label: "Lids, Caps & Closures", href: "/shop?category=Lids%2C%20Caps%20%26%20Closures" },
          { label: "Gift Bags & Pouches", href: "/shop?category=Gift%20Bags%20%26%20Pouches" },
          { label: "Stickers & Labels", href: "/shop?category=Stickers%20%26%20Labels" },
        ],
      },
    ],
  },
  {
    id: "starter-kits",
    label: "Starter kits",
    href: "/classes",
    isAccentText: true,
    hasMegaMenu: false,
  },
  {
    id: "fragrance-samples",
    label: "Sample Packs",
    href: "/samples",
    isAccentText: true,
    hasMegaMenu: false,
  },
  {
    id: "new-arrivals",
    label: "New arrivals",
    href: "/shop?sort=new",
    hasMegaMenu: false,
  },
];
