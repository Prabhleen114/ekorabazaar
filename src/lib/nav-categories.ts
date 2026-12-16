export interface NavCategoryLink {
  label: string;
  href: string;
  badge?: string;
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
  popularLinks?: NavCategoryLink[];
}

export const NAV_CATEGORIES: NavCategoryItem[] = [
  {
    id: "all",
    label: "All products",
    href: "/shop",
    isPrimaryButton: true,
    hasMegaMenu: true,
    tagline: "Factory-direct raw bases, scents, pigments, moulds & packaging for Indian craft brands.",
    startingBadge: "Over 4,000+ SKUs · Wholesale Slabs",
    ctaLabel: "Browse Full Catalog",
    columns: [
      {
        heading: "Waxes, Bases & Additives",
        links: [
          { label: "Candle Waxes & Additives", href: "/shop?category=Candle%20Waxes%20%26%20Additives" },
          { label: "Artisan Soap Bases", href: "/shop?category=Artisan%20Soap%20Bases" },
          { label: "Skincare & Body Bases", href: "/shop?category=Skincare%20%26%20Body%20Bases" },
          { label: "Haircare & Wash Bases", href: "/shop?category=Haircare%20%26%20Wash%20Bases" },
          { label: "Body & Facial Scrubs", href: "/shop?category=Body%20%26%20Facial%20Scrubs" },
          { label: "Raw Butters & Carrier Oils", href: "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils" },
          { label: "Cosmetic Preservatives & Chemicals", href: "/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals" },
        ],
      },
      {
        heading: "Scents, Moulds & Colours",
        links: [
          { label: "Fine Fragrances (404)", href: "/shop?category=Fine%20Fragrances", badge: "New" },
          { label: "Fragrance Oils", href: "/shop?category=Fragrance%20Oils", badge: "From ₹109" },
          { label: "Skin Safe Fragrances", href: "/shop?category=Skin%20Safe%20Fragrances" },
          { label: "Essential Oils", href: "/shop?category=Essential%20Oils" },
          { label: "Perfume Bases", href: "/shop?category=Perfume%20Bases", badge: "From ₹109" },
          { label: "Scented Reed Diffuser Bases", href: "/shop?category=Scented%20Reed%20Diffuser%20Bases", badge: "From ₹300" },
          { label: "Car Diffuser Bases", href: "/shop?category=Car%20Diffuser%20Bases", badge: "From ₹200" },
          { label: "Ready-to-Use Attars", href: "/shop?category=Ready-to-Use%20Attars", badge: "From ₹250" },
          { label: "Food-Grade Flavor Oils", href: "/shop?category=Food-Grade%20Flavor%20Oils" },
          { label: "Micas & Pigments", href: "/shop?category=Micas%20%26%20Pigments", badge: "From ₹27" },
          { label: "All Silicone Moulds", href: "/shop?department=Precision%20Studio%20Moulds&sort=price_asc", badge: "From ₹38" },
          { label: "Wick Systems & Hardware", href: "/shop?category=Wick%20Systems%20%26%20Hardware" },
        ],
      },
      {
        heading: "Jars, Bottles & Packaging",
        links: [
          { label: "Candle Jars & Containers", href: "/shop?category=Candle%20Jars%20%26%20Containers" },
          { label: "Attar & Perfume Bottles", href: "/shop?category=Attar%20%26%20Perfume%20Bottles" },
          { label: "Diffuser Bottles & Reed Sticks", href: "/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks" },
          { label: "Car Hanging Diffusers", href: "/shop?category=Car%20Hanging%20Diffusers" },
          { label: "Cosmetic Jars & Bottles", href: "/shop?category=Cosmetic%20Jars%20%26%20Bottles" },
          { label: "Metal Containers & Tins", href: "/shop?category=Metal%20Containers%20%26%20Tins" },
          { label: "Packaging Boxes & Mailers", href: "/shop?category=Packaging%20Boxes%20%26%20Mailers" },
        ],
      },
    ],
    popularLinks: [
      { label: "All Moulds: Low to High", href: "/shop?department=Precision%20Studio%20Moulds&sort=price_asc" },
      { label: "Gypsum Powder (₹110/kg)", href: "/shop?q=gypsum" },
      { label: "In-Stock Fast Dispatch", href: "/shop?inStockOnly=true" },
    ],
  },
  {
    id: "candles",
    label: "Candles",
    href: "/shop?discipline=candle-studio",
    hasMegaMenu: true,
    tagline: "Everything you need to pour, scent, colour, wick, and package artisan candles.",
    startingBadge: "Wax from ₹70 · Moulds from ₹38",
    ctaLabel: "Shop All Candle Supplies",
    columns: [
      {
        heading: "Wax, Scents & Colour",
        links: [
          { label: "Candle Waxes & Additives", href: "/shop?category=Candle%20Waxes%20%26%20Additives", badge: "Soy, Beeswax, Gel" },
          { label: "Fragrance Oils (Hot Throw)", href: "/shop?category=Fragrance%20Oils" },
          { label: "Essential Oils", href: "/shop?category=Essential%20Oils" },
          { label: "Micas & Pigments", href: "/shop?category=Micas%20%26%20Pigments" },
          { label: "Dried Botanicals & Additives", href: "/shop?category=Dried%20Botanicals%20%26%20Additives" },
        ],
      },
      {
        heading: "Moulds, Wicks & Vessels",
        links: [
          { label: "Candle & Pillar Moulds", href: "/shop?category=Candle%20%26%20Pillar%20Moulds" },
          { label: "Wick Systems & Hardware", href: "/shop?category=Wick%20Systems%20%26%20Hardware", badge: "Cotton & Wood" },
          { label: "Candle Jars & Containers", href: "/shop?category=Candle%20Jars%20%26%20Containers" },
          { label: "Metal Containers & Tins", href: "/shop?category=Metal%20Containers%20%26%20Tins" },
        ],
      },
      {
        heading: "Equipment & Studio Guides",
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
    tagline: "Transparent, goat milk, shea melt & pour bases, skin-safe fragrances, micas and cutters.",
    startingBadge: "Soap Moulds from ₹38",
    ctaLabel: "Shop All Soap & Bath",
    columns: [
      {
        heading: "Bases & Active Ingredients",
        links: [
          { label: "Artisan Soap Bases", href: "/shop?category=Artisan%20Soap%20Bases" },
          { label: "Skincare & Body Bases", href: "/shop?category=Skincare%20%26%20Body%20Bases" },
          { label: "Body & Facial Scrubs", href: "/shop?category=Body%20%26%20Facial%20Scrubs" },
          { label: "Haircare & Wash Bases", href: "/shop?category=Haircare%20%26%20Wash%20Bases" },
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
    tagline: "Concentrated candle, soap & fine fragrance oils, essential oils, hydrosols and glass flacons.",
    startingBadge: "Oils from ₹109",
    ctaLabel: "Shop All Perfumes & Oils",
    columns: [
      {
        heading: "Fragrances & Flavour Oils",
        links: [
          { label: "Fragrance Oils", href: "/shop?category=Fragrance%20Oils" },
          { label: "Skin Safe Fragrances", href: "/shop?category=Skin%20Safe%20Fragrances" },
          { label: "Essential Oils", href: "/shop?category=Essential%20Oils" },
          { label: "Perfume Bases", href: "/shop?category=Perfume%20Bases", badge: "From ₹109" },
          { label: "Scented Reed Diffuser Bases", href: "/shop?category=Scented%20Reed%20Diffuser%20Bases", badge: "From ₹300" },
          { label: "Car Diffuser Bases", href: "/shop?category=Car%20Diffuser%20Bases", badge: "From ₹200" },
          { label: "Ready-to-Use Attars", href: "/shop?category=Ready-to-Use%20Attars", badge: "From ₹250" },
          { label: "Food-Grade Flavor Oils", href: "/shop?category=Food-Grade%20Flavor%20Oils" },
          { label: "Hydrosols & Floral Waters", href: "/shop?category=Hydrosols%20%26%20Floral%20Waters" },
        ],
      },
      {
        heading: "Fine Fragrances",
        links: [
          { label: "All Fine Fragrances (404)", href: "/shop?category=Fine%20Fragrances", badge: "New" },
          { label: "Masculine", href: "/shop?category=Fine%20Fragrances&audience=Masculine" },
          { label: "Feminine", href: "/shop?category=Fine%20Fragrances&audience=Feminine" },
          { label: "Unisex", href: "/shop?category=Fine%20Fragrances&audience=Unisex" },
          { label: "Designer Inspired", href: "/shop?category=Fine%20Fragrances&style=Designer" },
          { label: "Oriental & Oud", href: "/shop?category=Fine%20Fragrances&style=Oriental" },
          { label: "Spring Scents", href: "/shop?category=Fine%20Fragrances&season=Spring" },
          { label: "Summer Scents", href: "/shop?category=Fine%20Fragrances&season=Summer" },
          { label: "Autumn Scents", href: "/shop?category=Fine%20Fragrances&season=Autumn" },
          { label: "Winter Scents", href: "/shop?category=Fine%20Fragrances&season=Winter" },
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
  },
  {
    id: "perfume-bases",
    label: "Perfume Bases",
    href: "/shop?category=Perfume%20Bases",
    hasMegaMenu: true,
    tagline: "Unscented bases (just add fragrance oil), solvents, and 21 ready-to-use scented blends for reed diffusers, car diffusers & attars.",
    startingBadge: "Bases from ₹109",
    ctaLabel: "Shop All Perfume Bases",
    columns: [
      {
        heading: "Unscented Bases & Solvents",
        links: [
          { label: "Reed Base (₹600/L)", href: "/products/8048", badge: "YK Naturals" },
          { label: "Car Freshener Base (₹700/L)", href: "/products/8049", badge: "YK Naturals" },
          { label: "Pure Natural Attar Base", href: "/products/8047", badge: "From ₹149" },
          { label: "Premium Alcohol Base (Fixatives)", href: "/products/8050", badge: "₹650/L" },
          { label: "DPG (Dipropylene Glycol)", href: "/products/617", badge: "YK Naturals" },
          { label: "Perfumer's Base", href: "/products/6337" },
          { label: "Ethanol (99% Perfumer's Alcohol)", href: "/products/790" },
        ],
      },
      {
        heading: "Ready-to-Use Scented Blends",
        links: [
          { label: "Scented Reed Diffuser Bases (21)", href: "/shop?category=Scented%20Reed%20Diffuser%20Bases", badge: "From ₹300" },
          { label: "Car Diffuser Bases (21)", href: "/shop?category=Car%20Diffuser%20Bases", badge: "From ₹200" },
          { label: "Ready-to-Use Attars (21)", href: "/shop?category=Ready-to-Use%20Attars", badge: "From ₹250" },
          { label: "All Unscented Perfume Bases", href: "/shop?category=Perfume%20Bases" },
          { label: "Diffuser Bottles & Reed Sticks", href: "/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks" },
          { label: "Car Hanging Diffusers", href: "/shop?category=Car%20Hanging%20Diffusers" },
        ],
      },
    ],
    popularLinks: [
      {
        label: "Custom Formulation on WhatsApp",
        href: "https://wa.me/919041500605?text=Hi%20Ekora!%20I%20am%20interested%20in%20a%20custom%20fragrance%20or%20base%20formulation.%20Please%20share%20MOQ%20and%20pricing.",
      },
    ],
  },
  {
    id: "moulds",
    label: "Moulds",
    href: "/shop?department=Precision%20Studio%20Moulds&sort=price_asc",
    hasMegaMenu: true,
    tagline: "Tear-resistant platinum & studio silicone moulds for candles, soap, resin, gypsum, trays and confections.",
    startingBadge: "All Moulds from ₹38",
    ctaLabel: "View All Moulds (Low to High)",
    columns: [
      {
        heading: "Shop Moulds by Craft",
        links: [
          { label: "All Studio Moulds (Low to High)", href: "/shop?department=Precision%20Studio%20Moulds&sort=price_asc", badge: "From ₹38" },
          { label: "Candle & Pillar Moulds", href: "/shop?category=Candle%20%26%20Pillar%20Moulds&sort=price_asc" },
          { label: "Soap & Bar Moulds", href: "/shop?category=Soap%20%26%20Bar%20Moulds&sort=price_asc" },
          { label: "Eco-Resin & Stone Moulds", href: "/shop?category=Eco-Resin%20%26%20Stone%20Moulds&sort=price_asc" },
          { label: "Culinary & Fondant Moulds", href: "/shop?category=Culinary%20%26%20Fondant%20Moulds&sort=price_asc" },
        ],
      },
      {
        heading: "Specialty & Tray Moulds",
        links: [
          { label: "Storage & Trays", href: "/shop?category=Storage%20%26%20Trays&sort=price_asc" },
          { label: "Festive & Holiday Molds", href: "/shop?category=Festive%20%26%20Holiday%20Molds&sort=price_asc" },
          { label: "Cake & Chocolate Decorating", href: "/shop?category=Cake%20%26%20Chocolate%20Decorating&sort=price_asc" },
          { label: "Silicone & Baking Molds", href: "/shop?category=Silicone%20%26%20Baking%20Molds&sort=price_asc" },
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
    startingBadge: "Packing from ₹5",
    ctaLabel: "Shop All Jars & Packing",
    columns: [
      {
        heading: "Vessels & Containers",
        links: [
          { label: "Candle Jars & Containers", href: "/shop?category=Candle%20Jars%20%26%20Containers" },
          { label: "Attar & Perfume Bottles", href: "/shop?category=Attar%20%26%20Perfume%20Bottles" },
          { label: "Diffuser Bottles & Reed Sticks", href: "/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks" },
          { label: "Car Hanging Diffusers", href: "/shop?category=Car%20Hanging%20Diffusers" },
          { label: "Cosmetic Jars & Bottles", href: "/shop?category=Cosmetic%20Jars%20%26%20Bottles" },
          { label: "Metal Containers & Tins", href: "/shop?category=Metal%20Containers%20%26%20Tins" },
        ],
      },
      {
        heading: "Boxes, Closures & Labels",
        links: [
          { label: "Packaging Boxes & Mailers", href: "/shop?category=Packaging%20Boxes%20%26%20Mailers" },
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
    id: "new-arrivals",
    label: "New arrivals",
    href: "/shop?sort=new",
    hasMegaMenu: false,
  },
];
