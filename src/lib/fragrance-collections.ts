import { ALL_CATEGORIES } from "@/lib/categories";

export interface WholesaleCategoryDefinition {
  slug: string;
  label: string;
  id: string;
  /** Additional category names whose products belong in this collection */
  includeCategories?: string[];
  /** Optional title/keyword filter tokens to curate intent-specific landing pages */
  titleMatchPatterns?: string[];
  /** Optional verified taxonomy audit filter (server-side via catalogue-audit-map.json) */
  auditDomain?: string;
  auditSubdomain?: string;
  /** Custom SEO title (used directly without overwriting, or trimmed cleanly for layout template) */
  seoTitle?: string;
  seoDescription?: string;
  h1?: string;
  heroIntro?: string;
  isVirtualIntent?: boolean;
  isFragranceRelated?: boolean;
  isTaxonomyGrowth?: boolean;
}

export const FRAGRANCE_PRIORITY_SLUGS = [
  "fine-fragrances",
  "perfume-fragrance-oils",
  "fragrance-oils",
  "essential-oils",
  "perfume-bases",
  "scented-reed-diffuser-bases",
  "car-diffuser-bases",
  "ready-to-use-attars",
  "candle-fragrance-oils",
  "soap-making-fragrance-oils",
  "skin-safe-fragrances",
  "aromatherapy-oils",
  "hydrosols-floral-waters",
  "food-grade-flavor-oils",
  "attar-perfume-bottles",
  "diffuser-bottles-reed-sticks",
  "car-hanging-diffusers",
] as const;

export const FRAGRANCE_INTENT_COLLECTIONS: WholesaleCategoryDefinition[] = [
  {
    slug: "perfume-fragrance-oils",
    label: "Perfume Fragrance Oils",
    id: "Perfume Fragrance Oils",
    includeCategories: ["Skin Safe Fragrances", "Fragrance Oils", "Essential Oils", "Perfume Bases", "Attar & Perfume Bottles"],
    titleMatchPatterns: [
      "perfume",
      "edp",
      "edt",
      "attar",
      "oudh",
      "oud",
      "musk",
      "amber",
      "sandal",
      "rose",
      "jasmine",
      "mogra",
      "neroli",
      "skin",
      "ethanol",
      "dpg",
      "dipropylene",
    ],
    seoTitle: "Perfume Fragrance Oils Wholesale India | Attar & Fine Fragrance Oils",
    seoDescription:
      "Buy concentrated perfume fragrance oils, fine attar blends, perfumer's alcohol bases, and DPG solvents online in India. Trial vials & wholesale pack sizes with GST invoicing on Ekora Bazaar.",
    h1: "Perfume Fragrance Oils & Fine Blending Supplies in India",
    heroIntro:
      "Source concentrated perfume oils, skin-safe aroma blends, perfumer's alcohol carriers, and attar vials for Eau de Parfum (EDP), Eau de Toilette (EDT), and roll-on perfume production in India.",
    isVirtualIntent: true,
    isFragranceRelated: true,
  },
  {
    slug: "candle-fragrance-oils",
    label: "Candle Fragrance Oils",
    id: "Candle Fragrance Oils",
    includeCategories: ["Fragrance Oils", "Skin Safe Fragrances"],
    titleMatchPatterns: ["candle", "wax melt", "soy", "paraffin", "vanilla", "oudh", "coffee", "cinnamon", "lavender", "rose", "amber"],
    seoTitle: "Candle Fragrance Oils Wholesale India | Soy & Paraffin Wax Scents",
    seoDescription:
      "Shop high-flashpoint candle fragrance oils formulated for soy wax, coconut wax, paraffin candles, and wax melts in India. Trial sizes to bulk 1 Litre packs on Ekora Bazaar.",
    h1: "Candle Fragrance Oils Wholesale in India",
    heroIntro:
      "Browse concentrated fragrance oils built for strong cold and hot scent throw in soy wax, paraffin, beeswax, and wax melt formulations across India.",
    isVirtualIntent: true,
    isFragranceRelated: true,
  },
  {
    slug: "soap-making-fragrance-oils",
    label: "Soap Making Fragrance Oils",
    id: "Soap Making Fragrance Oils",
    includeCategories: ["Skin Safe Fragrances", "Fragrance Oils"],
    titleMatchPatterns: ["skin safe", "skin & candle safe", "cp stable", "soap", "cosmetic"],
    seoTitle: "Soap Making Fragrance Oils Wholesale India | Melt & Pour & CP Stable",
    seoDescription:
      "Buy skin-safe soap making fragrance oils and cold-process stable aroma blends online in India. Ideal for melt-and-pour soap bases, handmade bars, and bath products on Ekora Bazaar.",
    h1: "Soap Making Fragrance Oils Wholesale in India",
    heroIntro:
      "Discover skin-safe and cold-process stable fragrance oils selected for melt-and-pour glycerin soaps, artisan cold-process bars, body washes, and bath scrubs.",
    isVirtualIntent: true,
    isFragranceRelated: true,
  },
  {
    slug: "aromatherapy-oils",
    label: "Aromatherapy Oils",
    id: "Aromatherapy Oils",
    includeCategories: ["Essential Oils", "Hydrosols & Floral Waters"],
    titleMatchPatterns: ["aromatherapy", "essential oil", "lavender", "eucalyptus", "peppermint", "tea tree", "frankincense", "vetiver", "chamomile", "rosemary", "bergamot"],
    seoTitle: "Aromatherapy Essential Oils Wholesale India | Diffuser & Wellness Oils",
    seoDescription:
      "Source concentrated pure essential oils and floral distillates for aromatherapy diffusers, spa blends, wellness brands, and natural personal care across India.",
    h1: "Aromatherapy Oils & Botanical Extracts in India",
    heroIntro:
      "Explore steam-distilled and cold-pressed botanical essential oils curated for diffusers, massage carrier blends, aromatherapy candles, and natural wellness studios.",
    isVirtualIntent: true,
    isFragranceRelated: true,
  },
];

export const CORE_CATEGORY_SEO_OVERRIDES: Record<string, Partial<WholesaleCategoryDefinition>> = {
  "fine-fragrances": {
    seoTitle: "Fine Fragrances Wholesale India | 400+ Designer & Oriental Oils",
    seoDescription:
      "Shop 404 wholesale Fine Fragrance Oils in India — Masculine, Feminine, Unisex, Designer-inspired, Oriental, Oud & seasonal collections in 100 g and 1 Kg packs (Standard Bottle or Aluminum Can) with GST invoicing on Ekora Bazaar.",
    h1: "Fine Fragrances — Designer-Inspired & Oriental Oils",
    heroIntro:
      "Explore 404 concentrated Fine Fragrance Oils organized by Masculine, Feminine, and Unisex profiles, seasons (Spring, Summer, Autumn, Winter), and Designer or Oriental collections in 100 g and 1 Kg studio packs (Standard Bottle or Aluminum Can).",
    isFragranceRelated: true,
  },
  "fragrance-oils": {
    seoTitle: "Buy Fragrance Oils Online in India | Wholesale Candles, Soaps & Perfumes",
    seoDescription:
      "Shop wholesale fragrance oils in India for candles, wax melts, reed diffusers, soaps, and DIY home fragrance. Transparent INR pack pricing, MOQ from 1 unit, and GST invoicing.",
    h1: "Wholesale Fragrance Oils in India — Candles, Soaps & Diffusers",
    heroIntro:
      "Source concentrated fragrance oils in trial sizes (15ml–100ml) and bulk studio packs (500ml–1 Litre+) from verified Indian suppliers with transparent INR pricing and GST invoices.",
    isFragranceRelated: true,
  },
  "skin-safe-fragrances": {
    seoTitle: "Skin-Safe Fragrance Oils India | Soap, Lotion & Perfume Grade Scents",
    seoDescription:
      "Buy skin-safe fragrance oils and CP-stable blends for handmade soaps, lotions, body butters, roll-on perfumes, and bath products in India on Ekora Bazaar.",
    h1: "Skin-Safe Fragrance Oils for Soaps, Cosmetics & Perfumes",
    heroIntro:
      "Browse skin-safe and cold-process stable fragrance compounds formulated for rinse-off soaps, bath care, leave-on emulsions, and fine perfume blending.",
    isFragranceRelated: true,
  },
  "essential-oils": {
    seoTitle: "Buy Essential Oils Wholesale in India | 100% Pure Botanical Distillates",
    seoDescription:
      "Wholesale pure essential oils in India including lavender, tea tree, peppermint, eucalyptus, sandalwood, neroli, and citrus oils for aromatherapy, soap, and cosmetics.",
    h1: "Pure Essential Oils Wholesale in India",
    heroIntro:
      "Source botanical essential oils in India across herbal, floral, citrus, resin, and woody scent profiles for aromatherapy, skincare, soap making, and perfumery.",
    isFragranceRelated: true,
  },
  "perfume-bases": {
    seoTitle: "Perfume Bases Wholesale India | Reed, Attar, Car & Fixative Alcohol Bases",
    seoDescription:
      "Buy wholesale unscented reed diffuser base, pure natural attar base, car freshener base, DPG, perfumer's base, and premium alcohol base with fixatives in India on Ekora Bazaar.",
    h1: "Perfume Bases, Diffuser Carriers & Perfumery Solvents",
    heroIntro:
      "Source unscented reed diffuser bases, pure natural attar bases, car freshener bases, high-purity DPG, and premium alcohol bases with fixatives — simply add your fragrance oil. Custom formulations available on WhatsApp.",
    isFragranceRelated: true,
  },
  "scented-reed-diffuser-bases": {
    seoTitle: "Scented Reed Diffuser Bases by House of Ekora | Ready to Pour",
    seoDescription:
      "Shop House of Ekora R&D ready-to-use scented reed diffuser bases in 50 ml (₹250), 100 ml (₹385), 250 ml (₹950), 500 ml (₹1,730) & 1 Litre studio packs. Just pour and insert reed sticks.",
    h1: "House of Ekora — Ready-to-Use Scented Reed Diffuser Bases",
    heroIntro:
      "Pre-formulated in-house R&D reed diffuser blends from House of Ekora, ready for immediate bottling in 50 ml, 100 ml, 250 ml, 500 ml & 1 Litre studio packs. Complete olfactory notes listed per scent.",
    isFragranceRelated: true,
  },
  "car-diffuser-bases": {
    seoTitle: "Car Diffuser Bases by House of Ekora | Ready-to-Fill Refills",
    seoDescription:
      "Shop House of Ekora R&D ready-to-use car hanging diffuser bases in 10 ml samples (₹135), 100 ml (₹450), 500 ml & 5×100 ml bundles (₹1,850). Engineered for refillable wooden-cap glass car perfume bottles across India.",
    h1: "House of Ekora — Ready-to-Use Car Diffuser Bases",
    heroIntro:
      "Pre-formulated in-house R&D car perfume blends from House of Ekora, ready to fill directly into hanging wooden-cap diffuser bottles with 10 ml trial samples, 100 ml refills & 5-pack bundles.",
    isFragranceRelated: true,
  },
  "ready-to-use-attars": {
    seoTitle: "Ready-to-Use Attars by House of Ekora | Honey & Plain Non-Alcoholic Blends",
    seoDescription:
      "Buy House of Ekora R&D ready-to-use non-alcoholic fine attars in Honey Attar (thick goopy) and Plain Attar (thin quick-absorbing) textures — 10 ml sample (₹156), 50 ml (₹300), 100 ml (₹520) & 500 ml (₹2,270).",
    h1: "House of Ekora — Ready-to-Use Fine Attars",
    heroIntro:
      "In-house R&D non-alcoholic attar formulations by House of Ekora available in both Honey Attar (thick goopy texture) and Plain Attar (thin quick-absorbing texture) across 10 ml samples up to 500 ml packs.",
    isFragranceRelated: true,
  },
  "hydrosols-floral-waters": {
    seoTitle: "Floral Hydrosols & Distilled Waters Wholesale India | Cosmetic Grade",
    seoDescription:
      "Shop bulk steam-distilled hydrosols and floral waters in India — rose, lavender, neroli, geranium, peppermint, tea tree, and rosemary waters for skincare formulations.",
    isFragranceRelated: true,
  },
  "food-grade-flavor-oils": {
    seoTitle: "Food-Grade Flavor Oils Wholesale India | Lip Balm & Confectionery Flavors",
    seoDescription:
      "Buy food-grade flavor oils in India for DIY lip balms, lip glosses, candy, baking, and confectionery applications on Ekora Bazaar.",
    isFragranceRelated: true,
  },
  "cosmetic-jars-bottles": {
    seoTitle: "Cosmetic Jars & Bottles Wholesale India | Cream, Serum & Body Butter Jars",
    seoDescription:
      "Source wholesale frosted glass cream jars, dropper serum bottles, mist pumps, and body butter tubs with compatible seals and labels across India on Ekora Bazaar.",
    h1: "Cosmetic Jars, Dropper Bottles & Skincare Packaging Wholesale",
    heroIntro:
      "Bulk apothecary dropper bottles, matte frosted cream jars, body butter tubs, and mist atomizers engineered for skincare studios, balm makers, and personal care brands across India.",
  },
  "attar-perfume-bottles": {
    seoTitle: "Attar & Glass Perfume Bottles Wholesale India | Roll-Ons & Atomizers",
    seoDescription:
      "Source wholesale glass perfume bottles, 6 ml–12 ml roll-on attar vials, EDP fine-mist atomizers, and House of Ekora carrier bases across India on Ekora Bazaar.",
    h1: "Attar Bottles, Roll-On Vials & Fine Perfume Glassware Wholesale",
    isFragranceRelated: true,
  },
  "diffuser-bottles-reed-sticks": {
    seoTitle: "Diffuser Bottles & Reed Sticks Wholesale India | Ekora Bazaar",
    seoDescription:
      "Buy heavy-base glass reed diffuser bottles, high-absorbency rattan & fibre diffuser sticks, and ready-to-pour House of Ekora reed bases in bulk on Ekora Bazaar.",
    h1: "Reed Diffuser Bottles, Rattan & Fibre Sticks Wholesale",
    isFragranceRelated: true,
  },
  "car-hanging-diffusers": {
    seoTitle: "Car Hanging Diffusers & Perfume Bottles Wholesale India | Ekora Bazaar",
    seoDescription:
      "Source refillable glass car hanging diffuser bottles, beechwood dome-lid air freshener pendants, and House of Ekora car fragrance refills in bulk across India.",
    h1: "Car Hanging Diffuser Bottles, Wooden Lids & Refills Wholesale",
    isFragranceRelated: true,
  },
  "candle-soap-making": {
    includeCategories: ["Candle Waxes & Additives", "Wick Systems & Hardware", "Artisan Soap Bases", "Soap Making Tools"],
    seoTitle: "Candle & Soap Making Raw Materials Wholesale India | Ekora Bazaar",
    seoDescription:
      "Shop verified wholesale candle waxes, braided wicks, melt & pour soap bases, and cutting tools in India for craft studios and small-batch makers.",
    h1: "Candle & Soap Making Raw Materials Wholesale",
  },
  "dried-botanicals-additives": {
    includeCategories: ["Dry Flowers and Clays", "Raw Butters & Carrier Oils"],
    seoTitle: "Dried Botanicals, Herbs & Natural Clays Wholesale India | Ekora Bazaar",
    seoDescription:
      "Source dried flowers, herbal powders, botanical extracts, and mineral clays for artisanal soap, skincare, and potpourri formulation.",
    h1: "Dried Botanicals, Plant Powders & Natural Clays Wholesale",
  },
  "decor-accessories": {
    seoTitle: "Metal Urli Bowls, Diya Holders & Craft Accessories Wholesale India | Ekora Bazaar",
    seoDescription:
      "Source wholesale brass-finish urli bowls, diya stands, tealight holders, semi-precious tumbled stones, sea shells, and decorative embellishments on Ekora Bazaar.",
    h1: "Metal Urlis, Candle Holders, Stones & Craft Accessories Wholesale",
    heroIntro:
      "Stock finished decorative vessels, festive metal urli bowls, pillar candle stands, agate stones, natural shells, and studio finishing hardware curated for gift hamper brands, candle makers, and resin artists.",
  },
  "diy-starter-kits": {
    seoTitle: "DIY Casting Kits, Candle & Art Activity Sets Wholesale India | Ekora Bazaar",
    seoDescription:
      "Buy wholesale DIY concrete casting kits, beginner studio sets, and craft activity packs for workshops, corporate gifting, and creative studios across India.",
    h1: "DIY Casting Kits & Studio Activity Packs Wholesale",
    heroIntro:
      "Turnkey craft activity kits and beginner casting boxes ready for workshops, festive gifting hampers, and starter maker studios.",
  },
};

/**
 * Extra categories actively used by published products in PostgreSQL / taxonomy.ts
 * that were omitted from ALL_CATEGORIES, causing 404 product breadcrumbs.
 */
export const EXTENDED_TAXONOMY_CATEGORIES: WholesaleCategoryDefinition[] = [
  { slug: "festive-holiday-molds", label: "Festive & Holiday Molds", id: "Festive & Holiday Molds" },
  {
    slug: "candle-soap-making",
    label: "Candle & Soap Making",
    id: "Candle & Soap Making",
    includeCategories: ["Candle Waxes & Additives", "Wick Systems & Hardware", "Artisan Soap Bases", "Soap Making Tools"],
    seoTitle: "Candle & Soap Making Raw Materials Wholesale India | Ekora Bazaar",
    seoDescription:
      "Shop verified wholesale candle waxes, braided wicks, melt & pour soap bases, and cutting tools in India for craft studios and small-batch makers.",
    h1: "Candle & Soap Making Raw Materials Wholesale",
  },
  {
    slug: "dried-botanicals-additives",
    label: "Dried Botanicals & Additives",
    id: "Dried Botanicals & Additives",
    includeCategories: ["Dry Flowers and Clays", "Raw Butters & Carrier Oils"],
    seoTitle: "Dried Botanicals, Herbs & Natural Clays Wholesale India | Ekora Bazaar",
    seoDescription:
      "Source dried flowers, herbal powders, botanical extracts, and mineral clays for artisanal soap, skincare, and potpourri formulation.",
    h1: "Dried Botanicals, Plant Powders & Natural Clays Wholesale",
  },
  { slug: "resin-concrete-craft", label: "Resin & Concrete Craft", id: "Resin & Concrete Craft" },
  { slug: "storage-trays", label: "Storage & Trays", id: "Storage & Trays" },
  { slug: "silicone-baking-molds", label: "Silicone & Baking Molds", id: "Silicone & Baking Molds" },
  { slug: "packaging-containers", label: "Packaging & Containers", id: "Packaging & Containers" },
  { slug: "cake-chocolate-decorating", label: "Cake & Chocolate Decorating", id: "Cake & Chocolate Decorating" },
];

/**
 * Phase 4 — High-intent commercial B2B wholesale landing pages derived from the
 * 23-domain / 206 domain–subdomain SKU audit (beyond candles, soaps & perfumery).
 * Excludes held internal domains (Industrial chemicals, Pet grooming, Identity review).
 */
export const TAXONOMY_GROWTH_COLLECTIONS: WholesaleCategoryDefinition[] = [
  {
    slug: "urli-diya-decor",
    label: "Urli Bowls & Diya Decor",
    id: "Urli Bowls & Diya Decor",
    auditDomain: "Decor & accessories",
    auditSubdomain: "Urlis & diyas",
    seoTitle: "Wholesale Urli Bowls & Diyas India | Festive & Wedding Decor Bulk",
    seoDescription:
      "Source wholesale brass-finish urli bowls, lotus diyas, floating tea-light vessels & festive candle holders for Diwali hampers, weddings & corporate gifting across India.",
    h1: "Wholesale Urli Bowls, Diyas & Festive Decor Vessels",
    heroIntro:
      "Stock metal urli bowls, decorative lotus diyas, and tea-light holders tailored for Indian festive hampers, wedding return gifts, hospitality styling, and candle studios with transparent INR pricing and GST invoicing.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "devotional-idol-moulds",
    label: "Devotional & Idol Moulds",
    id: "Devotional & Idol Moulds",
    auditDomain: "Moulds",
    auditSubdomain: "Devotional figures",
    seoTitle: "Devotional & Idol Silicone Moulds Wholesale India | Ganesh, Lakshmi & Diya",
    seoDescription:
      "Buy wholesale silicone moulds for Ganesh, Lakshmi, Shiva, Buddha & temple diya casting in wax, plaster, gypsum & resin. Studio packs & GST billing on Ekora Bazaar.",
    h1: "Devotional Idol & Temple Figurine Silicone Moulds Wholesale",
    heroIntro:
      "Explore flexible casting moulds shaped for Ganesh, Lakshmi, Buddha, Shivling, and festive temple motifs—built for wax, eco-resin, plaster of Paris, and cement decor studios preparing Diwali and gifting collections.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "tray-coaster-moulds",
    label: "Tray, Dish & Coaster Moulds",
    id: "Tray, Dish & Coaster Moulds",
    auditDomain: "Moulds",
    auditSubdomain: "Trays, dishes & coasters",
    seoTitle: "Tray & Coaster Silicone Moulds Wholesale India | Jesmonite & Resin",
    seoDescription:
      "Shop 200+ wholesale silicone tray, oval trinket dish & coaster moulds for epoxy resin, Jesmonite, concrete & gypsum homeware studios in India.",
    h1: "Wholesale Tray, Trinket Dish & Coaster Moulds",
    heroIntro:
      "Source ribbed oval dishes, scalloped bowls, terrazzo coaster sets, and vanity tray moulds suited for Jesmonite, eco-casting powder, concrete, and glossy epoxy resin homeware brands.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "vase-planter-holder-moulds",
    label: "Vase, Planter & Holder Moulds",
    id: "Vase, Planter & Holder Moulds",
    auditDomain: "Moulds",
    auditSubdomain: "Vessels & holders",
    seoTitle: "Vase, Planter & Candle Holder Moulds Wholesale India | Bulk Casting",
    seoDescription:
      "Browse 490+ wholesale silicone moulds for vases, planters, tealight holders & lidded trinket jars. Built for eco-resin, concrete, gypsum & candle studios.",
    h1: "Wholesale Vase, Planter, Jar & Candle Holder Moulds",
    heroIntro:
      "Scale home-decor and vessel production with nearly 500 vase, planter, fluted jar, and candle holder moulds suited for gypsum, cement, eco-resin, and wax casting lines across India.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "floral-botanical-moulds",
    label: "Floral & Botanical Moulds",
    id: "Floral & Botanical Moulds",
    auditDomain: "Moulds",
    auditSubdomain: "Flowers & foliage",
    seoTitle: "Flower & Botanical Silicone Moulds Wholesale India | Peony, Rose & Lotus",
    seoDescription:
      "Shop 760+ wholesale flower silicone moulds including peony, rose, lotus, sunflower, daisy & leaf embeds for candles, wax melts, soaps & resin art.",
    h1: "Wholesale Flower, Peony, Rose & Botanical Silicone Moulds",
    heroIntro:
      "Discover Ekora Bazaar's largest sculptural mould library—peonies, roses, lotus blooms, succulents, and botanical leaves for bouquet candles, wax sachets, artisan soaps, and casting studios.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "jewellery-keychain-moulds",
    label: "Jewellery & Keychain Moulds",
    id: "Jewellery & Keychain Moulds",
    auditDomain: "Moulds",
    auditSubdomain: "Jewellery & charms",
    seoTitle: "Resin Jewellery & Keychain Moulds Wholesale India | Earrings & Charms",
    seoDescription:
      "Buy wholesale epoxy resin jewellery, pendant, bangle, earring & keychain silicone moulds for handmade accessory brands and craft studios in India.",
    h1: "Wholesale Resin Jewellery, Pendant & Keychain Moulds",
    heroIntro:
      "Source compact multi-cavity silicone moulds for earrings, pendants, charms, beads, and custom resin keychains—designed for glossy demoulding and small-batch gifting brands.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "chocolate-candy-moulds",
    label: "Chocolate & Candy Moulds",
    id: "Chocolate & Candy Moulds",
    auditDomain: "Moulds",
    auditSubdomain: "Chocolate & candy designs",
    seoTitle: "Chocolate & Candy Moulds Wholesale India | Bars, Bonbons & Confectionery",
    seoDescription:
      "Source wholesale chocolate bar, bonbon, truffle & candy moulds for bakeries, chocolatiers & dessert studios in India. Transparent INR pricing & GST invoice.",
    h1: "Wholesale Chocolate Bar, Bonbon & Candy Moulds",
    heroIntro:
      "Browse chocolate bar, praline, truffle, and confectionery cavity moulds suited for boutique bakeries and home chocolatiers. Confirm food-contact documentation per SKU before commercial production.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "herbal-powders-botanicals",
    label: "Herbal Powders & Plant Botanicals",
    id: "Herbal Powders & Plant Botanicals",
    auditDomain: "Botanicals & natural oils",
    auditSubdomain: "Plant powders & herbs",
    seoTitle: "Herbal & Botanical Powders Wholesale India | Cosmetic & Soap Grade",
    seoDescription:
      "Buy wholesale herbal powders, natural clays, ubtan botanicals & dried plant herbs for handmade soaps, face packs, hair masks & clean beauty formulation in India.",
    h1: "Wholesale Herbal Powders, Botanicals & Natural Formulating Herbs",
    heroIntro:
      "Source cosmetic-grade plant powders and dried botanicals used in artisan soaps, clay masks, hair ubtans, and herbal personal-care blends—in stock with low MOQ and pan-India GST dispatch.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "botanical-extracts",
    label: "Botanical Extracts Wholesale",
    id: "Botanical Extracts Wholesale",
    auditDomain: "Botanicals & natural oils",
    auditSubdomain: "Botanical extracts",
    seoTitle: "Cosmetic Botanical Extracts Wholesale India | Skincare & Haircare Actives",
    seoDescription:
      "Source bulk botanical extracts for serums, creams, shampoos, body washes & herbal cosmetic formulations across India. Request COA/TDS & GST invoice.",
    h1: "Wholesale Botanical Extracts for Skincare & Haircare Formulation",
    heroIntro:
      "Formulate face washes, serums, hair tonics, and lotions with water- and oil-compatible botanical extracts available in studio trial packs and bulk cosmetic manufacturing quantities.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "mixing-pouring-tools",
    label: "Mixing, Filling & Pouring Tools",
    id: "Mixing, Filling & Pouring Tools",
    auditDomain: "Tools & equipment",
    auditSubdomain: "Mixing, filling & pouring",
    seoTitle: "Wax Pouring Jugs, Beakers & Studio Mixing Tools Wholesale India",
    seoDescription:
      "Buy wholesale silicone measuring cups, stainless pouring pitchers, funnels & studio mixing equipment for candle, soap, resin & skincare batch production.",
    h1: "Wholesale Mixing, Measuring, Filling & Pouring Equipment",
    heroIntro:
      "Equip your production table with graduated silicone measuring jugs, heat-ready pouring pitchers, pipettes, and funnels built for repeatable candle, soap, fragrance, and cosmetic batching.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "heart-wedding-moulds",
    label: "Heart & Wedding Favour Moulds",
    id: "Heart & Wedding Favour Moulds",
    auditDomain: "Moulds",
    auditSubdomain: "Hearts & weddings",
    seoTitle: "Heart & Wedding Favour Moulds Wholesale India | Return Gift Casting",
    seoDescription:
      "Shop 240+ wholesale heart, rose-heart, bow & bridal silicone moulds for wedding return gifts, Valentine collections, scented candles & soaps in India.",
    h1: "Wholesale Heart, Bridal & Wedding Favour Silicone Moulds",
    heroIntro:
      "Create custom wedding hampers, engagement favours, and Valentine launches with over 240 heart, couple, bow, and floral emblem moulds ready for wax, soap, plaster, and resin studios.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "animal-nature-moulds",
    label: "Animal & Nature Moulds",
    id: "Animal & Nature Moulds",
    auditDomain: "Moulds",
    auditSubdomain: "Animals & insects",
    seoTitle: "Animal & Nature Silicone Moulds Wholesale India | Teddy, Butterfly & More",
    seoDescription:
      "Explore 250+ wholesale teddy bear, butterfly, bee, bird & wildlife silicone moulds for baby shower favours, novelty candles, soaps & craft casting.",
    h1: "Wholesale Animal, Butterfly & Wildlife Silicone Moulds",
    heroIntro:
      "Produce baby shower favours, nursery decor, and novelty gifting lines with 250+ bear, butterfly, owl, bee, and animal-themed silicone moulds designed for easy studio demoulding.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "cosmetic-formulation-actives",
    label: "Formulation Actives, Emulsifiers & Preservatives",
    id: "Formulation Actives, Emulsifiers & Preservatives",
    auditDomain: "Formulation ingredients",
    seoTitle: "Cosmetic Formulation Actives, Emulsifiers & Preservatives Wholesale India",
    seoDescription:
      "Source wholesale cosmetic actives, surfactants, emulsifiers, humectants, rheology thickeners, and broad-spectrum preservatives for skincare & haircare R&D in India.",
    h1: "Wholesale Cosmetic Formulation Actives, Surfactants & Preservatives",
    heroIntro:
      "Build stable emulsions, serums, cleansers, and shampoos with vetted formulation actives, emulsifying waxes, surfactants, and preservatives available in lab trial and bulk lots.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "colour-surface-design",
    label: "Micas, Dyes, Pigments & Foil Finishes",
    id: "Micas, Dyes, Pigments & Foil Finishes",
    auditDomain: "Colour & surface design",
    seoTitle: "Candle Dyes, Mica Pigments, Resin Colours & Metallic Foils Wholesale India",
    seoDescription:
      "Buy liquid & block candle dyes, pearlescent mica powders, mineral pigments, glow powders, metallic foils, and UV transfer decals wholesale on Ekora Bazaar.",
    h1: "Wholesale Candle Dyes, Micas, Pigments & Surface Finishes",
    heroIntro:
      "Color wax, soap, epoxy resin, and eco-casting pieces cleanly with oil-soluble candle dyes, cosmetic micas, pigment pastes, glow powders, and leafing foils.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "candle-making-supplies",
    label: "Candle Making Raw Materials & Hardware",
    id: "Candle Making Raw Materials & Hardware",
    includeCategories: ["Candle Waxes & Additives", "Wick Systems & Hardware", "Candle Jars & Containers"],
    seoTitle: "Candle Making Raw Materials Wholesale India | Wax, Wicks & Jars",
    seoDescription:
      "Complete B2B candle manufacturing supply in India — soy & beeswax, cotton & wooden wicks, metal sustainers, frosted jars, and heat-safe vessels.",
    h1: "Wholesale Candle Waxes, Wicks & Candle-Making Vessels",
    heroIntro:
      "Source tested candle waxes, pre-tabbed wicks, sustainers, and heat-ready glass or tin vessels in one streamlined wholesale procurement workflow.",
    isTaxonomyGrowth: true,
  },
  {
    slug: "perfumery-raw-materials",
    label: "Fine Perfumery & Attar Raw Materials",
    id: "Fine Perfumery & Attar Raw Materials",
    includeCategories: ["Fine Fragrances", "Perfume Bases", "Attar & Perfume Bottles", "Ready-to-Use Attars"],
    seoTitle: "Perfumery Raw Materials, Bases & Glass Flacons Wholesale India | Ekora Bazaar",
    seoDescription:
      "Source bulk fine fragrance concentrates, EDP/EDT fixative bases, non-alcoholic attar bases, roll-on vials, and atomizer flacons in India.",
    h1: "Fine Perfumery Concentrates, Fixative Bases & Glass Flacons Wholesale",
    heroIntro:
      "Everything independent attar houses and fragrance brands need to blend, mature, and bottle signature EDP, EDT, and roll-on lines in transparent Indian Rupee slabs.",
    isFragranceRelated: true,
    isTaxonomyGrowth: true,
  },
];

export const TAXONOMY_GROWTH_CROSS_LINKS = [
  { label: "Urli Bowls & Diyas", href: "/wholesale/urli-diya-decor" },
  { label: "Devotional Idol Moulds", href: "/wholesale/devotional-idol-moulds" },
  { label: "Tray & Coaster Moulds", href: "/wholesale/tray-coaster-moulds" },
  { label: "Vase & Planter Moulds", href: "/wholesale/vase-planter-holder-moulds" },
  { label: "Floral & Botanical Moulds", href: "/wholesale/floral-botanical-moulds" },
  { label: "Jewellery & Keychain Moulds", href: "/wholesale/jewellery-keychain-moulds" },
  { label: "Chocolate & Candy Moulds", href: "/wholesale/chocolate-candy-moulds" },
  { label: "Herbal Powders & Herbs", href: "/wholesale/herbal-powders-botanicals" },
  { label: "Botanical Extracts", href: "/wholesale/botanical-extracts" },
  { label: "Mixing & Pouring Tools", href: "/wholesale/mixing-pouring-tools" },
  { label: "Heart & Wedding Moulds", href: "/wholesale/heart-wedding-moulds" },
  { label: "Animal & Nature Moulds", href: "/wholesale/animal-nature-moulds" },
];

export function slugifyCategory(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function getAllWholesaleDefinitions(): WholesaleCategoryDefinition[] {
  const core: WholesaleCategoryDefinition[] = ALL_CATEGORIES.map((c) => {
    const slug = slugifyCategory(c.label);
    const override = CORE_CATEGORY_SEO_OVERRIDES[slug] || {};
    return {
      slug,
      label: c.label,
      id: c.id,
      ...override,
    };
  });

  const existingSlugs = new Set(core.map((c) => c.slug));
  const merged = [...core];

  for (const intent of FRAGRANCE_INTENT_COLLECTIONS) {
    if (!existingSlugs.has(intent.slug)) {
      existingSlugs.add(intent.slug);
      merged.push(intent);
    }
  }

  for (const ext of EXTENDED_TAXONOMY_CATEGORIES) {
    if (!existingSlugs.has(ext.slug)) {
      existingSlugs.add(ext.slug);
      merged.push(ext);
    }
  }

  for (const growth of TAXONOMY_GROWTH_COLLECTIONS) {
    if (!existingSlugs.has(growth.slug)) {
      existingSlugs.add(growth.slug);
      merged.push(growth);
    }
  }

  return merged;
}

export function resolveWholesaleCategoryBySlug(slug: string): WholesaleCategoryDefinition | undefined {
  const norm = slugifyCategory(slug);
  return getAllWholesaleDefinitions().find(
    (item) => item.slug === norm || slugifyCategory(item.id) === norm
  );
}

export function resolveCategoryBreadcrumbSlug(categoryName: string | null | undefined): string | null {
  if (!categoryName) return null;
  const norm = slugifyCategory(categoryName);
  const found = resolveWholesaleCategoryBySlug(norm);
  return found ? found.slug : norm;
}

export const PERFUME_BASE_CATEGORY_NAMES = new Set([
  "Perfume Bases",
  "Scented Reed Diffuser Bases",
  "Car Diffuser Bases",
  "Ready-to-Use Attars",
]);

export function isPerfumeBaseCategoryName(category?: string | null): boolean {
  if (!category) return false;
  return PERFUME_BASE_CATEGORY_NAMES.has(category.trim());
}

export const PERFUME_BASE_CATEGORY_SLUGS = new Set([
  "perfume-bases",
  "scented-reed-diffuser-bases",
  "car-diffuser-bases",
  "ready-to-use-attars",
]);

export const FRAGRANCE_RELATED_CROSS_LINKS = [
  { label: "Fine Fragrances", href: "/wholesale/fine-fragrances" },
  { label: "Perfume Fragrance Oils", href: "/wholesale/perfume-fragrance-oils" },
  { label: "Perfume Bases", href: "/wholesale/perfume-bases" },
  { label: "Scented Reed Diffuser Bases", href: "/wholesale/scented-reed-diffuser-bases" },
  { label: "Car Diffuser Bases", href: "/wholesale/car-diffuser-bases" },
  { label: "Ready-to-Use Attars", href: "/wholesale/ready-to-use-attars" },
  { label: "Fragrance Oils", href: "/wholesale/fragrance-oils" },
  { label: "Essential Oils", href: "/wholesale/essential-oils" },
  { label: "Candle Fragrance Oils", href: "/wholesale/candle-fragrance-oils" },
  { label: "Soap Making Fragrance Oils", href: "/wholesale/soap-making-fragrance-oils" },
  { label: "Skin Safe Fragrances", href: "/wholesale/skin-safe-fragrances" },
  { label: "Aromatherapy Oils", href: "/wholesale/aromatherapy-oils" },
  { label: "Hydrosols & Floral Waters", href: "/wholesale/hydrosols-floral-waters" },
  { label: "Attar & Perfume Bottles", href: "/wholesale/attar-perfume-bottles" },
  { label: "Diffuser Bottles & Reed Sticks", href: "/wholesale/diffuser-bottles-reed-sticks" },
  { label: "Car Hanging Diffusers", href: "/wholesale/car-hanging-diffusers" },
  { label: "Fragrance Load Calculator", href: "/tools/fragrance-load-calculator" },
];
