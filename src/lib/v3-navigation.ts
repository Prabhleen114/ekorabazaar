export type V3LinkStatus = "live" | "resource" | "enquiry_only" | "awaiting_stock";

export interface V3LeafLink {
  id: string;
  label: string;
  href: string;
  status: V3LinkStatus;
  /** Optional note for audit reconciliation & Deliverable #6 */
  auditNote?: string;
}

export interface V3ProductGroup {
  id: string;
  heading: string;
  links: V3LeafLink[];
}

export interface V3Submenu {
  id: string;
  label: string;
  href: string;
  tagline: string;
  ctaLabel: string;
  groups: V3ProductGroup[];
}

export interface V3Department {
  id: string;
  label: string;
  href: string;
  tagline: string;
  submenus: V3Submenu[];
}

export interface V3UtilityLink {
  id: string;
  label: string;
  href: string;
  kind?: "link" | "academy";
}

export const V3_UTILITY_LINKS: V3UtilityLink[] = [
  { id: "new-arrivals", label: "New Arrivals", href: "/shop?sort=newest" },
  { id: "sample-packs", label: "Sample Packs", href: "/samples" },
  { id: "starter-kits", label: "Starter Kits", href: "/wholesale/diy-starter-kits" },
  { id: "academy", label: "Academy", href: "/guides", kind: "academy" },
  { id: "bulk-orders", label: "Bulk Orders", href: "/shop?inStockOnly=true" },
];

export const V3_ACADEMY_SECTIONS = [
  {
    heading: "Step-by-Step Guides",
    links: [
      { label: "All Raw Material Buying Guides", href: "/guides" },
      { label: "Candle Making Supplies Guide", href: "/guides/candle-making-supplies" },
      { label: "Candle Waxes & Melt Points", href: "/guides/candle-waxes-additives" },
      { label: "Soap Bases & Formulation Guide", href: "/guides/artisan-soap-bases" },
      { label: "Fragrance Oil Load & Throw", href: "/guides/fragrance-oils" },
      { label: "Haircare & Wash Bases Guide", href: "/guides/haircare-wash-bases" },
    ],
  },
  {
    heading: "Calculators & Studio Tools",
    links: [
      { label: "Fragrance Load & Wax Calculator", href: "/tools/fragrance-load-calculator" },
      { label: "Soap Lye & Batch Calculator", href: "/tools/soap-lye-calculator" },
      { label: "Batch Cost & Test Log", href: "/tools/batch-cost-and-test-log" },
      { label: "Studio Formulation Library", href: "/formulations" },
      { label: "Creator Guidelines & FAQ", href: "/creator-guidelines" },
    ],
  },
  {
    heading: "B2B Trade & Journal",
    links: [
      { label: "Studio Manufacturing Blog", href: "/blog" },
      { label: "Private Label & Bulk Enquiries", href: "/private-label" },
      { label: "Workshops & Classes", href: "/classes" },
      { label: "Frequently Asked Questions", href: "/faq" },
    ],
  },
] as const;

const live = (id: string, label: string, href: string, auditNote?: string): V3LeafLink => ({
  id,
  label,
  href,
  status: "live",
  ...(auditNote ? { auditNote } : {}),
});

const resource = (id: string, label: string, href: string, auditNote?: string): V3LeafLink => ({
  id,
  label,
  href,
  status: "resource",
  ...(auditNote ? { auditNote } : {}),
});

const enquiry = (id: string, label: string, href: string, auditNote?: string): V3LeafLink => ({
  id,
  label,
  href,
  status: "enquiry_only",
  ...(auditNote ? { auditNote } : {}),
});

const awaiting = (id: string, label: string, href: string, auditNote: string): V3LeafLink => ({
  id,
  label,
  href,
  status: "awaiting_stock",
  auditNote,
});

export const V3_NAV_DEPARTMENTS: V3Department[] = [
  // ---------------------------------------------------------------------------
  // 1. CANDLE MAKING (6 submenus)
  // ---------------------------------------------------------------------------
  {
    id: "candle-making",
    label: "Candle Making",
    href: "/wholesale/candle-making-supplies",
    tagline: "Waxes, wicks, fragrance oils, glass & metal vessels, moulds and melters",
    submenus: [
      {
        id: "cm-wax-additives",
        label: "Wax & Additives",
        href: "/wholesale/candle-waxes-additives",
        tagline: "Soy, paraffin, beeswax, coconut, gel wax and surface additives",
        ctaLabel: "Browse All Wax & Additives",
        groups: [
          {
            id: "cm-wax-types",
            heading: "Types of wax",
            links: [
              live("cm-soy-wax", "Soy wax", "/shop?subdomain=Soy%20waxes"),
              live("cm-paraffin-wax", "Paraffin wax", "/shop?subdomain=Paraffin%20waxes"),
              live("cm-beeswax", "Beeswax", "/shop?subdomain=Beeswax"),
              live("cm-coconut-wax", "Coconut wax", "/shop?subdomain=Coconut%20waxes"),
              live("cm-gel-wax", "Gel wax", "/shop?subdomain=Gel%20waxes"),
              live("cm-wax-blends", "Wax blends", "/shop?subdomain=Soy%20wax%20blends"),
            ],
          },
          {
            id: "cm-additives-finishes",
            heading: "Additives & finishes",
            links: [
              live("cm-wax-additives", "Wax additives", "/wholesale/candle-waxes-additives"),
              live("cm-candle-dyes", "Candle dyes", "/shop?subdomain=Candle%20dyes"),
              live("cm-decorative-finishes", "Decorative finishes", "/shop?subdomain=Candle%20decorative%20finishes"),
            ],
          },
          {
            id: "cm-wax-by-app",
            heading: "By application",
            links: [
              live("cm-container-candles", "Container candles", "/shop?cue=Candle%20making&subdomain=Soy%20waxes"),
              live("cm-pillar-candles", "Pillar candles", "/shop?cue=Candle%20making&subdomain=Paraffin%20waxes"),
              live("cm-wax-melts", "Wax melts", "/shop?auditDomain=Candle%20making&q=melt"),
              live("cm-tealights", "Tealights", "/shop?subdomain=Tealight%20cups%20%26%20vessels"),
            ],
          },
        ],
      },
      {
        id: "cm-wicks-accessories",
        label: "Wicks & Accessories",
        href: "/wholesale/wick-systems-hardware",
        tagline: "Pre-tabbed cotton & wooden wicks, sustainers, stickers and centring tools",
        ctaLabel: "Shop All Wicks & Hardware",
        groups: [
          {
            id: "cm-wicks",
            heading: "Wicks",
            links: [
              live("cm-cotton-wicks", "Cotton wicks", "/shop?subdomain=Cotton%20braided%20wicks"),
              live("cm-wooden-wicks", "Wooden wicks", "/shop?category=Wick%20Systems%20%26%20Hardware&q=wooden"),
              live("cm-pretabbed-wicks", "Pre-tabbed wicks", "/shop?category=Wick%20Systems%20%26%20Hardware&q=wick"),
            ],
          },
          {
            id: "cm-wick-accessories",
            heading: "Accessories",
            links: [
              live("cm-wick-holders", "Wick holders", "/shop?category=Wick%20Systems%20%26%20Hardware&q=holder"),
              live("cm-wick-stickers", "Wick stickers", "/shop?category=Wick%20Systems%20%26%20Hardware&q=sticker"),
              live("cm-wick-tabs", "Wick tabs", "/shop?category=Wick%20Systems%20%26%20Hardware&q=tab"),
              live("cm-wick-centring", "Wick centring tools", "/shop?subdomain=Wick%20centering%20tools"),
            ],
          },
        ],
      },
      {
        id: "cm-candle-fragrances",
        label: "Candle Fragrances",
        href: "/wholesale/candle-fragrance-oils",
        tagline: "Throw-tested candle & wax melt fragrance oils grouped by scent note",
        ctaLabel: "Shop Candle Fragrance Oils",
        groups: [
          {
            id: "cm-cf-oils",
            heading: "Fragrance oils",
            links: [
              live("cm-cf-all", "All candle fragrance oils", "/wholesale/candle-fragrance-oils"),
              live("cm-cf-melts", "Wax melt fragrances", "/shop?category=Fragrance%20Oils&cue=Candle%20making"),
            ],
          },
          {
            id: "cm-cf-scent",
            heading: "By scent",
            links: [
              live("cm-cf-floral", "Floral", "/shop?category=Fragrance%20Oils&scentFamily=Floral"),
              live("cm-cf-fruity", "Fruity", "/shop?category=Fragrance%20Oils&scentFamily=Fruity"),
              live("cm-cf-gourmand", "Gourmand", "/shop?category=Fragrance%20Oils&scentFamily=Gourmand"),
              live("cm-cf-woody", "Woody", "/shop?category=Fragrance%20Oils&scentFamily=Woody"),
              live("cm-cf-fresh", "Fresh", "/shop?category=Fragrance%20Oils&scentFamily=Fresh"),
            ],
          },
          {
            id: "cm-cf-resources",
            heading: "Resources",
            links: [
              resource("cm-cf-calc", "Fragrance load calculator", "/tools/fragrance-load-calculator"),
              resource("cm-cf-guide", "Fragrance oil guide", "/guides/fragrance-oils"),
            ],
          },
        ],
      },
      {
        id: "cm-candle-vessels",
        label: "Candle Vessels",
        href: "/wholesale/candle-jars-containers",
        tagline: "Primary destination for candle glass jars, tins, wooden bowls, urlis and cups",
        ctaLabel: "Shop All Candle Vessels",
        groups: [
          {
            id: "cm-cv-glass",
            heading: "Glass vessels",
            links: [
              live("cm-cv-glass-jars", "Glass candle jars", "/shop?subdomain=Glass%20candle%20jars"),
              live("cm-cv-decorative-jars", "Decorative glass jars", "/wholesale/candle-jars-containers"),
              live("cm-cv-jars-lids", "Jars with lids", "/shop?category=Candle%20Jars%20%26%20Containers&q=lid"),
            ],
          },
          {
            id: "cm-cv-other",
            heading: "Other vessels",
            links: [
              live("cm-cv-tins", "Metal tins", "/wholesale/metal-containers-tins"),
              live("cm-cv-wooden-bowls", "Wooden bowls", "/shop?subdomain=Wooden%20vessels"),
              live("cm-cv-urlis", "Urlis", "/wholesale/urli-diya-decor"),
              live("cm-cv-tealight-cups", "Tealight cups", "/shop?subdomain=Tealight%20cups%20%26%20vessels"),
            ],
          },
        ],
      },
      {
        id: "cm-candle-moulds",
        label: "Candle Moulds",
        href: "/wholesale/candle-pillar-moulds",
        tagline: "Silicone moulds for pillars, botanical sculptures, wax melts and scented sachets",
        ctaLabel: "Shop All Candle Moulds",
        groups: [
          {
            id: "cm-cm-shape",
            heading: "By shape",
            links: [
              live("cm-cm-pillar", "Pillar moulds", "/shop?subdomain=Pillars%20%26%20geometric%20shapes"),
              live("cm-cm-floral", "Floral moulds", "/wholesale/floral-botanical-moulds"),
              live("cm-cm-geometric", "Geometric moulds", "/shop?category=Candle%20%26%20Pillar%20Moulds&subdomain=Pillars%20%26%20geometric%20shapes"),
              live("cm-cm-devotional", "Devotional moulds", "/wholesale/devotional-idol-moulds"),
            ],
          },
          {
            id: "cm-cm-app",
            heading: "By application",
            links: [
              live("cm-cm-wax-melt", "Wax melt moulds", "/shop?category=Candle%20%26%20Pillar%20Moulds%2CSilicone%20%26%20Baking%20Molds&q=wax%20melt"),
              live("cm-cm-sachet", "Sachet moulds", "/shop?category=Candle%20%26%20Pillar%20Moulds%2CSilicone%20%26%20Baking%20Molds&q=sachet"),
              live("cm-cm-decorative", "Decorative candle moulds", "/wholesale/candle-pillar-moulds"),
            ],
          },
        ],
      },
      {
        id: "cm-equipment",
        label: "Equipment",
        href: "/wholesale/studio-equipment",
        tagline: "Wax melters, induction cooktops, pouring pitchers, heat guns and scales",
        ctaLabel: "Shop Candle Making Equipment",
        groups: [
          {
            id: "cm-eq-machinery",
            heading: "Machinery",
            links: [
              live("cm-eq-melters", "Wax melters", "/shop?subdomain=Wax%20and%20soap%20melters"),
              live("cm-eq-cooktops", "Induction cooktops", "/shop?category=Studio%20Equipment&q=induction"),
              live("cm-eq-heat-guns", "Heat guns", "/shop?subdomain=Heating%20tools"),
            ],
          },
          {
            id: "cm-eq-tools",
            heading: "Tools",
            links: [
              live("cm-eq-pitchers", "Pouring pitchers", "/wholesale/mixing-pouring-tools"),
              live("cm-eq-thermometers", "Thermometers", "/shop?subdomain=Scales%20%26%20thermometers"),
              live("cm-eq-scales", "Weighing scales", "/shop?category=Studio%20Equipment&q=scale"),
              live("cm-eq-trimmers", "Wick trimmers", "/shop?subdomain=Wick%20tools%20%26%20lighting"),
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 2. SOAP MAKING (4 submenus)
  // ---------------------------------------------------------------------------
  {
    id: "soap-making",
    label: "Soap Making",
    href: "/wholesale/artisan-soap-bases",
    tagline: "Distinct paths for Melt & Pour, Cold Process, Hot Process and Bath & Cleansing",
    submenus: [
      {
        id: "sm-melt-pour",
        label: "Melt & Pour",
        href: "/wholesale/artisan-soap-bases",
        tagline: "Glycerin, goat milk, shea & aloe bases, compatible colours, cutters and moulds",
        ctaLabel: "Shop Melt & Pour Soap Supplies",
        groups: [
          {
            id: "sm-mp-bases",
            heading: "Soap bases",
            links: [
              live("sm-mp-transparent", "Transparent glycerin bases", "/shop?category=Artisan%20Soap%20Bases&q=transparent"),
              live("sm-mp-goat", "Goat milk bases", "/shop?category=Artisan%20Soap%20Bases&q=goat"),
              live("sm-mp-shea", "Shea butter bases", "/shop?category=Artisan%20Soap%20Bases&q=shea"),
              live("sm-mp-aloe", "Aloe vera bases", "/shop?category=Artisan%20Soap%20Bases&q=aloe"),
              live("sm-mp-speciality", "Speciality soap bases", "/wholesale/artisan-soap-bases"),
            ],
          },
          {
            id: "sm-mp-additives",
            heading: "Fragrance & additives",
            links: [
              live("sm-mp-fragrance", "Soap fragrance oils", "/wholesale/soap-making-fragrance-oils"),
              live("sm-mp-colours", "Cosmetic colours", "/shop?subdomain=Soap%20%26%20cosmetic%20colours"),
              live("sm-mp-powders", "Botanical powders", "/wholesale/herbal-powders-botanicals"),
              live("sm-mp-clays", "Clays", "/shop?subdomain=Clays%20%26%20mineral%20powders"),
            ],
          },
          {
            id: "sm-mp-tools",
            heading: "Tools & packaging",
            links: [
              live("sm-mp-moulds", "Soap moulds", "/wholesale/soap-bar-moulds"),
              live("sm-mp-cutters", "Soap cutters", "/wholesale/soap-making-tools"),
              live("sm-mp-boxes", "Soap boxes", "/shop?subdomain=Soap%20boxes"),
              awaiting("sm-mp-shrink", "Shrink wraps", "/shop?q=shrink%20wrap", "No standalone shrink wrap film/bag SKUs in current catalogue"),
            ],
          },
        ],
      },
      {
        id: "sm-cold-process",
        label: "Cold Process",
        href: "/shop?cue=Soap%20making&auditDomain=Botanicals%20%26%20natural%20oils",
        tagline: "Carrier oils, plant butters, alkalis, clays, CP-tested fragrances and cutters",
        ctaLabel: "Browse Cold Process Materials",
        groups: [
          {
            id: "sm-cp-oils",
            heading: "Oils & butters",
            links: [
              live("sm-cp-coconut", "Coconut oil", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=coconut"),
              live("sm-cp-olive", "Olive oil", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=olive"),
              live("sm-cp-castor", "Castor oil", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=castor"),
              live("sm-cp-shea", "Shea butter", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=shea"),
              live("sm-cp-cocoa", "Cocoa butter", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=cocoa"),
            ],
          },
          {
            id: "sm-cp-ingredients",
            heading: "Formulation ingredients",
            links: [
              live("sm-cp-alkalis", "Soapmaking alkalis", "/shop?subdomain=pH%20adjusters%20%26%20alkalis"),
              live("sm-cp-clays", "Clays", "/shop?subdomain=Clays%20%26%20mineral%20powders"),
              live("sm-cp-botanicals", "Botanical additives", "/wholesale/herbal-powders-botanicals"),
              live("sm-cp-pigments", "Suitable pigments", "/shop?subdomain=Soap%20%26%20cosmetic%20colours"),
            ],
          },
          {
            id: "sm-cp-equipment",
            heading: "Fragrance & equipment",
            links: [
              live("sm-cp-fragrances", "CP-tested fragrance oils", "/shop?compat=cp-tested"),
              live("sm-cp-loaf-moulds", "Loaf moulds", "/shop?category=Soap%20%26%20Bar%20Moulds&q=loaf"),
              live("sm-cp-cutters", "Soap cutters", "/wholesale/soap-making-tools"),
              live("sm-cp-scales", "Weighing scales", "/shop?category=Studio%20Equipment&q=scale"),
              live("sm-cp-safety", "Safety equipment", "/shop?subdomain=Protective%20equipment"),
            ],
          },
        ],
      },
      {
        id: "sm-hot-process",
        label: "Hot Process",
        href: "/shop?subdomain=pH%20adjusters%20%26%20alkalis",
        tagline: "Carrier oils, plant butters, alkalis, clays and heating & cutting equipment",
        ctaLabel: "Browse Hot Process Materials",
        groups: [
          {
            id: "sm-hp-raw",
            heading: "Raw ingredients",
            links: [
              live("sm-hp-carrier-oils", "Carrier oils", "/shop?subdomain=Carrier%20oils"),
              live("sm-hp-plant-butters", "Plant butters", "/shop?subdomain=Plant%20butters"),
              live("sm-hp-alkalis", "Soapmaking alkalis", "/shop?subdomain=pH%20adjusters%20%26%20alkalis"),
            ],
          },
          {
            id: "sm-hp-additives",
            heading: "Additives",
            links: [
              awaiting("sm-hp-fragrances", "Verified HP-compatible fragrances", "/shop?compat=hp-tested", "No explicitly hot-process-tested fragrance oils in current catalogue; avoids unverified claims"),
              live("sm-hp-clays", "Clays", "/shop?subdomain=Clays%20%26%20mineral%20powders"),
              live("sm-hp-powders", "Botanical powders", "/wholesale/herbal-powders-botanicals"),
              live("sm-hp-colours", "Suitable colours", "/shop?subdomain=Soap%20%26%20cosmetic%20colours"),
            ],
          },
          {
            id: "sm-hp-tools",
            heading: "Production tools",
            links: [
              live("sm-hp-heating", "Heating equipment", "/shop?subdomain=Wax%20and%20soap%20melters"),
              live("sm-hp-mixing", "Mixing tools", "/wholesale/mixing-pouring-tools"),
              live("sm-hp-moulds", "Soap moulds", "/wholesale/soap-bar-moulds"),
              live("sm-hp-cutters", "Soap cutters", "/wholesale/soap-making-tools"),
            ],
          },
        ],
      },
      {
        id: "sm-bath-cleansing",
        label: "Bath & Cleansing",
        href: "/wholesale/haircare-wash-bases",
        tagline: "Body wash, hand wash, foaming bath butter, bath salts and bath accessories",
        ctaLabel: "Shop Bath & Cleansing Bases",
        groups: [
          {
            id: "sm-bc-bases",
            heading: "Ready-made bases",
            links: [
              live("sm-bc-body-wash", "Body wash bases", "/shop?subdomain=Hand%20%26%20body%20wash%20bases"),
              live("sm-bc-hand-wash", "Hand wash bases", "/shop?subdomain=Hand%20%26%20body%20wash%20bases&q=hand"),
              live("sm-bc-foaming-bath", "Foaming bath butter", "/shop?subdomain=Foaming%20bath%20%26%20whipped%20soap%20bases"),
            ],
          },
          {
            id: "sm-bc-products",
            heading: "Bath products",
            links: [
              live("sm-bc-salts", "Bath salts", "/shop?subdomain=Bath%20salts"),
              live("sm-bc-loofahs", "Loofahs", "/shop?subdomain=Bath%20accessories"),
              awaiting("sm-bc-saver-bags", "Soap saver bags", "/shop?subdomain=Soap%20saver%20bags", "Removed non-YK soap saver mesh bag listings during artisan-soap-bases cleanup"),
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 3. PERSONAL CARE (7 submenus)
  // ---------------------------------------------------------------------------
  {
    id: "personal-care",
    label: "Personal Care",
    href: "/wholesale/skincare-body-bases",
    tagline: "Application-oriented menus for Skincare, Body Butter, Lip Care, Haircare, Scrubs, Sun Care and Bath & Body",
    submenus: [
      {
        id: "pc-skincare",
        label: "Skincare",
        href: "/wholesale/skincare-body-bases",
        tagline: "Facial cleansers, gels, masks, serums, creams, lotions and actives",
        ctaLabel: "Shop Skincare Formulation Bases",
        groups: [
          {
            id: "pc-sk-facial",
            heading: "Facial care",
            links: [
              live("pc-sk-face-wash", "Face wash bases", "/shop?subdomain=Facial%20cleanser%20bases"),
              live("pc-sk-cleansing-milk", "Cleansing milk", "/shop?category=Skincare%20%26%20Body%20Bases&q=milk"),
              live("pc-sk-facial-gels", "Facial gels", "/shop?subdomain=Gels"),
              live("pc-sk-face-masks", "Face masks", "/shop?subdomain=Masks"),
            ],
          },
          {
            id: "pc-sk-treatments",
            heading: "Treatments",
            links: [
              live("pc-sk-serums", "Serum bases", "/shop?subdomain=Serum%20bases"),
              live("pc-sk-facial-oils", "Facial oils", "/shop?subdomain=Facial%20oils%20%26%20blends"),
              live("pc-sk-actives", "Cosmetic actives", "/shop?subdomain=Functional%20actives"),
            ],
          },
          {
            id: "pc-sk-moisturising",
            heading: "Moisturising",
            links: [
              live("pc-sk-cream-bases", "Cream bases", "/shop?category=Skincare%20%26%20Body%20Bases&q=cream"),
              live("pc-sk-lotion-bases", "Lotion bases", "/shop?category=Skincare%20%26%20Body%20Bases&q=lotion"),
              live("pc-sk-emulsifiers", "Emulsifiers", "/shop?subdomain=Emulsifiers%20%26%20structurants"),
              live("pc-sk-preservatives", "Preservatives", "/shop?subdomain=Preservatives"),
            ],
          },
        ],
      },
      {
        id: "pc-body-butter",
        label: "Body Butter",
        href: "/shop?subdomain=Creams%2C%20lotions%20%26%20butters",
        tagline: "Dedicated body butter sourcing: raw plant butters, ready bases, emollients and jars",
        ctaLabel: "Shop Body Butter Ingredients & Bases",
        groups: [
          {
            id: "pc-bb-raw",
            heading: "Raw butters",
            links: [
              live("pc-bb-shea", "Shea butter", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=shea"),
              live("pc-bb-cocoa", "Cocoa butter", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=cocoa"),
              live("pc-bb-mango", "Mango butter", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=mango"),
              live("pc-bb-other", "Other plant butters", "/shop?subdomain=Plant%20butters"),
            ],
          },
          {
            id: "pc-bb-bases",
            heading: "Ready-made bases",
            links: [
              live("pc-bb-butter-bases", "Body butter bases", "/shop?category=Skincare%20%26%20Body%20Bases&q=butter"),
              awaiting("pc-bb-whipped", "Whipped butter bases", "/shop?q=whipped%20butter", "No dedicated whipped butter base SKU currently listed; foaming bath butter available separately"),
              live("pc-bb-foaming", "Foaming bath butter", "/shop?subdomain=Foaming%20bath%20%26%20whipped%20soap%20bases"),
            ],
          },
          {
            id: "pc-bb-formulation",
            heading: "Formulation & packaging",
            links: [
              live("pc-bb-carrier-oils", "Carrier oils", "/shop?subdomain=Carrier%20oils"),
              live("pc-bb-emollients", "Emollients", "/shop?subdomain=Emollients"),
              live("pc-bb-fragrances", "Cosmetic fragrances", "/wholesale/skin-safe-fragrances"),
              live("pc-bb-jars", "Body butter jars", "/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=jar"),
            ],
          },
        ],
      },
      {
        id: "pc-lip-care",
        label: "Lip Care",
        href: "/shop?cue=Lip%20care",
        tagline: "Dedicated lip care bases, beeswax, plant butters, lip flavour oils and tubes",
        ctaLabel: "Shop All Lip Care Supplies",
        groups: [
          {
            id: "pc-lc-bases",
            heading: "Ready-made bases",
            links: [
              live("pc-lc-balm-bases", "Lip balm bases", "/shop?subdomain=Lip%20balm%20bases"),
              live("pc-lc-gloss-bases", "Lip gloss bases", "/shop?subdomain=Lip%20gloss%20bases"),
            ],
          },
          {
            id: "pc-lc-raw",
            heading: "Raw ingredients",
            links: [
              live("pc-lc-beeswax", "Beeswax", "/shop?subdomain=Beeswax"),
              live("pc-lc-butters", "Plant butters", "/shop?subdomain=Plant%20butters"),
              live("pc-lc-carrier-oils", "Carrier oils", "/shop?subdomain=Carrier%20oils"),
              awaiting("pc-lc-colours", "Lip-compatible colours", "/shop?category=Micas%20%26%20Pigments", "No colourants in the current catalogue declare explicit lip-safe suitability"),
            ],
          },
          {
            id: "pc-lc-packaging",
            heading: "Flavours & packaging",
            links: [
              live("pc-lc-flavours", "Lip flavour oils", "/shop?subdomain=Lip%20flavour%20oils"),
              live("pc-lc-tubes", "Lip balm tubes", "/shop?subdomain=Lip%20balm%20containers"),
              live("pc-lc-gloss-containers", "Lip gloss containers", "/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=lip"),
            ],
          },
        ],
      },
      {
        id: "pc-haircare",
        label: "Haircare & Shampoo",
        href: "/wholesale/haircare-wash-bases",
        tagline: "Shampoo & conditioner bases, surfactants, conditioning agents, hair oils and applicators",
        ctaLabel: "Shop Haircare & Shampoo Supplies",
        groups: [
          {
            id: "pc-hc-cleansing",
            heading: "Cleansing",
            links: [
              live("pc-hc-shampoo", "Shampoo bases", "/shop?subdomain=Shampoo%20bases"),
              live("pc-hc-surfactants", "Surfactants", "/shop?subdomain=Surfactants"),
            ],
          },
          {
            id: "pc-hc-conditioning",
            heading: "Conditioning",
            links: [
              live("pc-hc-conditioner", "Conditioner bases", "/shop?subdomain=Conditioner%20%26%20hair%20mask%20bases"),
              live("pc-hc-hair-mask", "Hair mask bases", "/shop?subdomain=Conditioner%20%26%20hair%20mask%20bases&q=mask"),
              live("pc-hc-cond-agents", "Conditioning agents", "/shop?subdomain=Conditioning%20agents"),
            ],
          },
          {
            id: "pc-hc-treatments",
            heading: "Treatments",
            links: [
              live("pc-hc-serum", "Hair serum bases", "/shop?subdomain=Hair%20serum%20bases"),
              live("pc-hc-hair-oils", "Hair oils", "/shop?subdomain=Hair%20oils%20%26%20blends"),
              live("pc-hc-herbal", "Herbal powders", "/wholesale/herbal-powders-botanicals"),
              live("pc-hc-applicators", "Hair oil applicators", "/shop?subdomain=Hair%20oil%20applicator%20bottles"),
            ],
          },
        ],
      },
      {
        id: "pc-scrubs",
        label: "Scrubs & Exfoliation",
        href: "/wholesale/body-facial-scrubs",
        tagline: "Body scrubs, facial scrubs, ubtan, exfoliating botanicals, clays and jars",
        ctaLabel: "Shop Scrubs & Exfoliants",
        groups: [
          {
            id: "pc-sc-products",
            heading: "Scrub products",
            links: [
              live("pc-sc-body", "Body scrubs", "/shop?category=Body%20%26%20Facial%20Scrubs&q=body"),
              live("pc-sc-facial", "Facial scrubs", "/shop?category=Body%20%26%20Facial%20Scrubs&q=face"),
              live("pc-sc-ubtan", "Ubtan", "/shop?subdomain=Scrubs%20%26%20ubtan"),
            ],
          },
          {
            id: "pc-sc-raw",
            heading: "Raw ingredients",
            links: [
              live("pc-sc-powders", "Botanical powders", "/wholesale/herbal-powders-botanicals"),
              live("pc-sc-clays", "Clays", "/shop?subdomain=Clays%20%26%20mineral%20powders"),
              live("pc-sc-exfoliants", "Exfoliating ingredients", "/wholesale/body-facial-scrubs"),
            ],
          },
          {
            id: "pc-sc-accessories",
            heading: "Accessories",
            links: [
              live("pc-sc-jars", "Cosmetic jars", "/wholesale/cosmetic-jars-bottles"),
              live("pc-sc-spatulas", "Spatulas", "/shop?category=Soap%20Making%20Tools%2CStudio%20Equipment&q=spatula"),
            ],
          },
        ],
      },
      {
        id: "pc-sun-care",
        label: "Sun Care",
        href: "/shop?category=Skincare%20%26%20Body%20Bases&q=sunscreen",
        tagline: "Substantiated sunscreen & UV-protection bases plus supporting formulation inputs",
        ctaLabel: "Browse Sun Care Base Candidates",
        groups: [
          {
            id: "pc-sun-formulation",
            heading: "Sun care formulation",
            links: [
              live("pc-sun-bases", "Sunscreen base candidates", "/shop?category=Skincare%20%26%20Body%20Bases&q=sunscreen"),
              live("pc-sun-uv", "UV-protection base candidates", "/shop?category=Skincare%20%26%20Body%20Bases&q=spf", "Only supplier-stated base specifications are shown; finished formulation SPF requires lab testing"),
            ],
          },
          {
            id: "pc-sun-supporting",
            heading: "Supporting ingredients",
            links: [
              live("pc-sun-emulsifiers", "Emulsifiers", "/shop?subdomain=Emulsifiers%20%26%20structurants"),
              live("pc-sun-emollients", "Emollients", "/shop?subdomain=Emollients"),
              live("pc-sun-preservatives", "Preservatives", "/shop?subdomain=Preservatives"),
            ],
          },
        ],
      },
      {
        id: "pc-bath-body",
        label: "Bath & Body",
        href: "/shop?auditDomain=Soap%20%26%20bath",
        tagline: "Ready-to-scent body wash, shower gel & hand wash bases, salts and bath gear",
        ctaLabel: "Shop Bath & Body Supplies",
        groups: [
          {
            id: "pc-bb2-wash",
            heading: "Wash & cleansing",
            links: [
              live("pc-bb2-body-wash", "Body wash bases", "/shop?subdomain=Hand%20%26%20body%20wash%20bases"),
              live("pc-bb2-shower-gel", "Shower gel bases", "/shop?category=Haircare%20%26%20Wash%20Bases&q=shower"),
              live("pc-bb2-hand-wash", "Hand wash bases", "/shop?subdomain=Hand%20%26%20body%20wash%20bases&q=hand"),
            ],
          },
          {
            id: "pc-bb2-products",
            heading: "Bath products",
            links: [
              live("pc-bb2-salts", "Bath salts", "/shop?subdomain=Bath%20salts"),
              live("pc-bb2-foaming", "Foaming bath bases", "/shop?subdomain=Foaming%20bath%20%26%20whipped%20soap%20bases"),
              live("pc-bb2-accessories", "Bath accessories", "/shop?subdomain=Bath%20accessories"),
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 4. INGREDIENTS (8 submenus)
  // ---------------------------------------------------------------------------
  {
    id: "ingredients",
    label: "Ingredients",
    href: "/wholesale/cosmetic-formulation-actives",
    tagline: "Independent ingredient-first discovery by raw material class and formulation function",
    submenus: [
      {
        id: "ing-oils-butters",
        label: "Oils & Butters",
        href: "/wholesale/raw-butters-carrier-oils",
        tagline: "Cold-pressed carrier oils, raw plant butters, plant waxes and infused oils",
        ctaLabel: "Shop Oils & Butters",
        groups: [
          {
            id: "ing-ob-carriers",
            heading: "Carrier oils",
            links: [
              live("ing-ob-almond", "Sweet almond oil", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=almond"),
              live("ing-ob-castor", "Castor oil", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=castor"),
              live("ing-ob-coconut", "Coconut oil", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=coconut"),
              live("ing-ob-jojoba", "Jojoba oil", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=jojoba"),
            ],
          },
          {
            id: "ing-ob-butters",
            heading: "Raw butters",
            links: [
              live("ing-ob-shea", "Shea butter", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=shea"),
              live("ing-ob-cocoa", "Cocoa butter", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=cocoa"),
              live("ing-ob-mango", "Mango butter", "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=mango"),
              live("ing-ob-speciality", "Speciality butters", "/shop?subdomain=Plant%20butters"),
            ],
          },
          {
            id: "ing-ob-other",
            heading: "Other natural materials",
            links: [
              live("ing-ob-waxes", "Plant waxes", "/shop?subdomain=Plant%20waxes%20%26%20structurants"),
              live("ing-ob-infused", "Infused oils", "/shop?subdomain=Carrier%20%26%20infused%20oils"),
            ],
          },
        ],
      },
      {
        id: "ing-botanicals-extracts",
        label: "Botanicals & Extracts",
        href: "/wholesale/herbal-powders-botanicals",
        tagline: "Micronised herbal, fruit, flower & root powders, soluble extracts and dried petals",
        ctaLabel: "Shop Botanicals & Extracts",
        groups: [
          {
            id: "ing-be-powders",
            heading: "Powders",
            links: [
              live("ing-be-herbal", "Herbal powders", "/wholesale/herbal-powders-botanicals"),
              live("ing-be-fruit", "Fruit powders", "/shop?category=Dry%20Flowers%20and%20Clays&q=fruit"),
              live("ing-be-flower", "Flower powders", "/shop?category=Dry%20Flowers%20and%20Clays&q=rose"),
              live("ing-be-root", "Root powders", "/shop?category=Dry%20Flowers%20and%20Clays&q=root"),
            ],
          },
          {
            id: "ing-be-extracts",
            heading: "Botanical extracts",
            links: [
              live("ing-be-water-ext", "Water-soluble extracts", "/wholesale/botanical-extracts"),
              live("ing-be-oil-ext", "Oil-soluble extracts", "/shop?subdomain=Botanical%20extracts"),
            ],
          },
          {
            id: "ing-be-dried",
            heading: "Dried botanicals",
            links: [
              live("ing-be-flowers", "Flowers", "/shop?subdomain=Dried%20flowers%20%26%20herbs"),
              live("ing-be-herbs", "Herbs", "/shop?subdomain=Plant%20powders%20%26%20herbs"),
              live("ing-be-decorative", "Decorative botanicals", "/wholesale/dried-botanicals-additives"),
            ],
          },
        ],
      },
      {
        id: "ing-clays-minerals",
        label: "Clays & Minerals",
        href: "/wholesale/dry-flowers-and-clays",
        tagline: "Kaolin, bentonite, French green clay, activated charcoal, mineral powders and salts",
        ctaLabel: "Shop Clays & Minerals",
        groups: [
          {
            id: "ing-cm-clays",
            heading: "Clays",
            links: [
              live("ing-cm-kaolin", "Kaolin clay", "/shop?category=Dry%20Flowers%20and%20Clays&q=kaolin"),
              live("ing-cm-bentonite", "Bentonite clay", "/shop?category=Dry%20Flowers%20and%20Clays&q=bentonite"),
              live("ing-cm-french-green", "French green clay", "/shop?category=Dry%20Flowers%20and%20Clays&q=french%20green"),
              live("ing-cm-other-clays", "Other cosmetic clays", "/shop?subdomain=Clays%20%26%20mineral%20powders"),
            ],
          },
          {
            id: "ing-cm-minerals",
            heading: "Minerals",
            links: [
              live("ing-cm-charcoal", "Charcoal", "/shop?category=Dry%20Flowers%20and%20Clays%2CCosmetic%20Preservatives%20%26%20Chemicals&q=charcoal"),
              live("ing-cm-mineral-powders", "Mineral powders", "/shop?subdomain=Mineral%20formulation%20powders"),
              live("ing-cm-bath-salts", "Bath salts", "/shop?subdomain=Bath%20salts"),
            ],
          },
        ],
      },
      {
        id: "ing-preservatives",
        label: "Preservatives",
        href: "/shop?subdomain=Preservatives",
        tagline: "Dedicated preservative systems, chelating agents and pH adjusters for water-based cosmetics",
        ctaLabel: "Shop All Preservatives",
        groups: [
          {
            id: "ing-pr-cosmetic",
            heading: "Cosmetic preservatives",
            links: [
              live("ing-pr-blends", "Preservative blends", "/shop?subdomain=Preservatives"),
              live("ing-pr-individual", "Individual preservatives", "/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals&q=sorbate"),
            ],
          },
          {
            id: "ing-pr-supporting",
            heading: "Supporting ingredients",
            links: [
              live("ing-pr-chelating", "Chelating agents", "/shop?subdomain=Chelating%20agents"),
              live("ing-pr-ph", "pH adjusters", "/shop?subdomain=pH%20adjusters%20%26%20alkalis"),
            ],
          },
          {
            id: "ing-pr-filters",
            heading: "Discovery filters",
            links: [
              live("ing-pr-f-formulation", "Suitable formulation type", "/shop?subdomain=Preservatives&cue=Skin%20%26%20body"),
              live("ing-pr-f-solubility", "Solubility", "/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals&q=sorbate"),
              resource("ing-pr-f-docs", "Supplier usage documentation", "/guides/cosmetic-preservatives-chemicals"),
            ],
          },
        ],
      },
      {
        id: "ing-functional",
        label: "Functional Ingredients",
        href: "/wholesale/cosmetic-formulation-actives",
        tagline: "Emulsifiers, thickeners, structurants, actives, humectants, emollients, surfactants & silicones",
        ctaLabel: "Shop Functional Ingredients",
        groups: [
          {
            id: "ing-fn-texture",
            heading: "Texture & stability",
            links: [
              live("ing-fn-emulsifiers", "Emulsifiers", "/shop?subdomain=Emulsifiers%20%26%20structurants"),
              live("ing-fn-thickeners", "Thickeners", "/shop?subdomain=Thickeners%20%26%20rheology"),
              live("ing-fn-structurants", "Structurants", "/shop?subdomain=Fatty%20acids%20and%20structurants"),
            ],
          },
          {
            id: "ing-fn-performance",
            heading: "Performance",
            links: [
              live("ing-fn-actives", "Functional actives", "/shop?subdomain=Functional%20actives"),
              live("ing-fn-humectants", "Humectants", "/shop?subdomain=Humectants%20%26%20moisturizers"),
              live("ing-fn-emollients", "Emollients", "/shop?subdomain=Emollients"),
            ],
          },
          {
            id: "ing-fn-cleansing",
            heading: "Cleansing & conditioning",
            links: [
              live("ing-fn-surfactants", "Surfactants", "/shop?subdomain=Surfactants"),
              live("ing-fn-conditioning", "Conditioning agents", "/shop?subdomain=Conditioning%20agents"),
              live("ing-fn-silicones", "Silicones", "/shop?subdomain=Silicones"),
            ],
          },
        ],
      },
      {
        id: "ing-essential-oils",
        label: "Essential Oils & Hydrosols",
        href: "/wholesale/essential-oils",
        tagline: "Steam-distilled essential oils and genuine floral & herbal hydrosol distillates",
        ctaLabel: "Shop Essential Oils & Hydrosols",
        groups: [
          {
            id: "ing-eo-oils",
            heading: "Essential oils",
            links: [
              live("ing-eo-floral", "Floral oils", "/shop?category=Essential%20Oils&scentFamily=Floral"),
              live("ing-eo-citrus", "Citrus oils", "/shop?category=Essential%20Oils&scentFamily=Citrus"),
              live("ing-eo-herbal", "Herbal oils", "/shop?category=Essential%20Oils&q=rosemary"),
              live("ing-eo-woody", "Woody oils", "/shop?category=Essential%20Oils&scentFamily=Woody"),
            ],
          },
          {
            id: "ing-eo-hydrosols",
            heading: "Hydrosols",
            links: [
              live("ing-eo-floral-waters", "Floral waters", "/wholesale/hydrosols-floral-waters"),
              live("ing-eo-distillates", "Herbal distillates", "/shop?subdomain=Hydrosols%20%26%20distillates"),
            ],
          },
        ],
      },
      {
        id: "ing-colours-pigments",
        label: "Colours & Pigments",
        href: "/wholesale/colour-surface-design",
        tagline: "Cosmetic-grade micas, liquid colours, candle dyes, resin pigments and metallics",
        ctaLabel: "Shop Colours & Pigments",
        groups: [
          {
            id: "ing-cp-cosmetic",
            heading: "Cosmetic colours",
            links: [
              live("ing-cp-micas", "Micas", "/wholesale/micas-pigments"),
              live("ing-cp-liquid", "Liquid colours", "/shop?subdomain=Soap%20%26%20cosmetic%20colours"),
              live("ing-cp-pigments", "Cosmetic pigments", "/shop?subdomain=Micas%20%26%20pigments"),
            ],
          },
          {
            id: "ing-cp-craft",
            heading: "Craft colours",
            links: [
              live("ing-cp-candle-dyes", "Candle dyes", "/shop?subdomain=Candle%20dyes"),
              live("ing-cp-resin-pigments", "Resin pigments", "/shop?subdomain=Casting%20colours"),
              live("ing-cp-metallic", "Metallic finishes", "/shop?subdomain=Metallic%20pigments"),
            ],
          },
        ],
      },
      {
        id: "ing-flavour-oils",
        label: "Flavour Oils",
        href: "/wholesale/food-grade-flavor-oils",
        tagline: "Lip-compatible flavour oils kept clearly distinct from verified food-grade flavours",
        ctaLabel: "Shop Flavour Oils",
        groups: [
          {
            id: "ing-fl-lip",
            heading: "Lip care",
            links: [
              live("ing-fl-lip-oils", "Lip flavour oils", "/shop?subdomain=Lip%20flavour%20oils"),
            ],
          },
          {
            id: "ing-fl-food",
            heading: "Food applications",
            links: [
              live("ing-fl-food-grade", "Verified food-grade flavour oils", "/wholesale/food-grade-flavor-oils", "Strictly curated for products declaring food-grade suitability"),
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 5. FRAGRANCE & PERFUMERY (7 submenus)
  // ---------------------------------------------------------------------------
  {
    id: "fragrance-perfumery",
    label: "Fragrance & Perfumery",
    href: "/wholesale/perfumery-raw-materials",
    tagline: "Unified Fragrance & Perfumery hub with independent navigation for Fine Fragrances, Functional Oils, Attars, Diffusers & Bottles",
    submenus: [
      {
        id: "fp-fine-fragrances",
        label: "Fine Fragrances",
        href: "/wholesale/fine-fragrances",
        tagline: "Filter inspired fine fragrance concentrates by profile, house, family, style & season",
        ctaLabel: "Explore Fine Fragrance Directory",
        groups: [
          {
            id: "fp-ff-profile",
            heading: "By profile",
            links: [
              live("fp-ff-masculine", "Masculine", "/shop?category=Fine%20Fragrances&audience=Masculine"),
              live("fp-ff-feminine", "Feminine", "/shop?category=Fine%20Fragrances&audience=Feminine"),
              live("fp-ff-unisex", "Unisex", "/shop?category=Fine%20Fragrances&audience=Unisex"),
            ],
          },
          {
            id: "fp-ff-collection",
            heading: "By collection",
            links: [
              live("fp-ff-designer", "Designer-inspired", "/shop?category=Fine%20Fragrances&style=Designer"),
              live("fp-ff-niche", "Niche-inspired", "/shop?category=Fine%20Fragrances&style=Niche"),
              live("fp-ff-oriental", "Oriental", "/shop?category=Fine%20Fragrances&scentFamily=Oriental"),
              live("fp-ff-oud", "Oud", "/shop?category=Fine%20Fragrances&scentFamily=Oud"),
              live("fp-ff-gourmand", "Gourmand", "/shop?category=Fine%20Fragrances&scentFamily=Gourmand"),
              live("fp-ff-aquatic", "Aquatic", "/shop?category=Fine%20Fragrances&scentFamily=Aquatic"),
            ],
          },
          {
            id: "fp-ff-season",
            heading: "By season",
            links: [
              live("fp-ff-spring", "Spring", "/shop?category=Fine%20Fragrances&season=Spring"),
              live("fp-ff-summer", "Summer", "/shop?category=Fine%20Fragrances&season=Summer"),
              live("fp-ff-monsoon", "Monsoon", "/shop?category=Fine%20Fragrances&season=Autumn"),
              live("fp-ff-winter", "Winter", "/shop?category=Fine%20Fragrances&season=Winter"),
              live("fp-ff-allseason", "All-season", "/wholesale/fine-fragrances"),
            ],
          },
          {
            id: "fp-ff-house",
            heading: "By reference house",
            links: [
              live("fp-ff-ck", "Calvin Klein", "/shop?category=Fine%20Fragrances&house=Calvin%20Klein"),
              live("fp-ff-bvlgari", "Bvlgari", "/shop?category=Fine%20Fragrances&house=Bvlgari"),
              live("fp-ff-dior", "Dior", "/shop?category=Fine%20Fragrances&house=Dior"),
              live("fp-ff-gucci", "Gucci", "/shop?category=Fine%20Fragrances&house=Gucci"),
              live("fp-ff-chanel", "Chanel", "/shop?category=Fine%20Fragrances&house=Chanel"),
              live("fp-ff-burberry", "Burberry", "/shop?category=Fine%20Fragrances&house=Burberry"),
              live("fp-ff-all-houses", "View all houses", "/wholesale/fine-fragrances"),
            ],
          },
        ],
      },
      {
        id: "fp-functional-oils",
        label: "Functional Fragrance Oils",
        href: "/wholesale/fragrance-oils",
        tagline: "Application-specific fragrance oils for cosmetics, candles and tested soap systems",
        ctaLabel: "Shop Functional Fragrance Oils",
        groups: [
          {
            id: "fp-fo-application",
            heading: "By application",
            links: [
              live("fp-fo-cosmetic", "Cosmetic fragrance oils", "/wholesale/skin-safe-fragrances"),
              live("fp-fo-candle", "Candle fragrance oils", "/wholesale/candle-fragrance-oils"),
              live("fp-fo-soap", "Soap fragrance oils", "/wholesale/soap-making-fragrance-oils"),
            ],
          },
          {
            id: "fp-fo-soap-compat",
            heading: "Soap compatibility",
            links: [
              live("fp-fo-cp", "CP-tested fragrances", "/shop?compat=cp-tested"),
              awaiting("fp-fo-hp", "HP-tested fragrances", "/shop?compat=hp-tested", "No verified HP-tested fragrances currently tagged"),
              awaiting("fp-fo-vanillin-free", "Vanillin-free fragrances", "/shop?compat=vanillin-free", "No verified vanillin-free disclosures available yet; avoids unverified skin/soap claims"),
            ],
          },
          {
            id: "fp-fo-discovery",
            heading: "Discovery",
            links: [
              live("fp-fo-families", "Scent families", "/shop?category=Fragrance%20Oils"),
              resource("fp-fo-samples", "Fragrance samples", "/samples"),
            ],
          },
        ],
      },
      {
        id: "fp-perfume-attar",
        label: "Perfume & Attar Bases",
        href: "/wholesale/perfume-bases",
        tagline: "Perfumer's alcohol, DPG & solvents, unscented attar bases and House of Ekora attars",
        ctaLabel: "Shop Perfume & Attar Bases",
        groups: [
          {
            id: "fp-pa-bases",
            heading: "Perfumery bases",
            links: [
              live("fp-pa-alcohol", "Perfumer’s alcohol", "/shop?category=Perfume%20Bases&q=alcohol"),
              live("fp-pa-plain-perfume", "Plain perfume bases", "/shop?subdomain=Perfume%20bases%20%26%20solvents"),
              live("fp-pa-dpg", "DPG & solvents", "/shop?subdomain=Perfume%20solvents%20%26%20diluents"),
            ],
          },
          {
            id: "fp-pa-attars",
            heading: "Attars",
            links: [
              live("fp-pa-plain-attar", "Plain attar bases", "/shop?subdomain=Attar%20bases"),
              live("fp-pa-ekora-attars", "House of Ekora ready-to-use attars", "/wholesale/ready-to-use-attars"),
              live("fp-pa-bulk-attars", "Bulk attars", "/shop?category=Ready-to-Use%20Attars&inStockOnly=true"),
            ],
          },
        ],
      },
      {
        id: "fp-reed-diffusers",
        label: "Reed Diffusers",
        href: "/wholesale/scented-reed-diffuser-bases",
        tagline: "Unscented diffuser bases, ready-to-fill reed blends, glass vessels, sticks and plugs",
        ctaLabel: "Shop Reed Diffuser Supplies",
        groups: [
          {
            id: "fp-rd-bases",
            heading: "Bases & blends",
            links: [
              live("fp-rd-plain", "Plain reed diffuser bases", "/shop?subdomain=Unscented%20diffuser%20bases"),
              live("fp-rd-ready", "Ready-to-use reed diffuser blends", "/shop?subdomain=Ready-to-use%20reed%20diffuser%20blends"),
            ],
          },
          {
            id: "fp-rd-containers",
            heading: "Containers",
            links: [
              live("fp-rd-bottles", "Reed diffuser bottles", "/shop?subdomain=Reed%20vessels%20%26%20sets"),
              live("fp-rd-sticks", "Reed sticks", "/shop?subdomain=Reed%20sticks"),
              live("fp-rd-caps", "Caps & plugs", "/wholesale/lids-caps-closures"),
            ],
          },
        ],
      },
      {
        id: "fp-car-fragrance",
        label: "Car Fragrance",
        href: "/wholesale/car-diffuser-bases",
        tagline: "Plain car diffuser bases, ready-to-use blends, hanging bottles and passive wooden diffusers",
        ctaLabel: "Shop Car Fragrance Supplies",
        groups: [
          {
            id: "fp-cf-bases",
            heading: "Bases & blends",
            links: [
              live("fp-cf-plain", "Plain car diffuser bases", "/shop?subdomain=Unscented%20diffuser%20bases"),
              live("fp-cf-ready", "Ready-to-use car diffuser blends", "/shop?subdomain=Ready-to-use%20car%20diffuser%20blends"),
            ],
          },
          {
            id: "fp-cf-formats",
            heading: "Diffuser formats",
            links: [
              live("fp-cf-hanging", "Hanging car diffusers", "/wholesale/car-hanging-diffusers"),
              awaiting("fp-cf-vent-clip", "Vent clip diffusers", "/shop?q=vent%20clip", "No dedicated vent-clip car diffuser hardware currently listed"),
              live("fp-cf-wooden", "Wooden diffusers", "/shop?subdomain=Passive%20wood%20diffusers"),
            ],
          },
        ],
      },
      {
        id: "fp-perfume-bottles",
        label: "Perfume Bottles",
        href: "/wholesale/attar-perfume-bottles",
        tagline: "Verified mini & full-size spray bottles, roll-on & decorative attar vials, atomisers and filling tools",
        ctaLabel: "Shop Perfume & Attar Bottles",
        groups: [
          {
            id: "fp-pb-spray",
            heading: "Spray bottles",
            links: [
              live("fp-pb-mini", "Mini perfume bottles", "/shop?compat=mini-bottle"),
              live("fp-pb-full", "Full-size perfume bottles", "/shop?compat=full-bottle"),
            ],
          },
          {
            id: "fp-pb-attar",
            heading: "Attar bottles",
            links: [
              live("fp-pb-rollon", "Roll-on bottles", "/shop?subdomain=Attar%20%26%20roll-on%20bottles"),
              live("fp-pb-decorative", "Decorative attar bottles", "/wholesale/attar-perfume-bottles"),
            ],
          },
          {
            id: "fp-pb-accessories",
            heading: "Accessories",
            links: [
              live("fp-pb-atomisers", "Atomisers", "/shop?subdomain=Spray%20bottles"),
              live("fp-pb-droppers", "Droppers", "/shop?subdomain=Droppers"),
              live("fp-pb-filling", "Filling tools", "/shop?subdomain=Pouring%20funnels"),
            ],
          },
        ],
      },
      {
        id: "fp-resources",
        label: "Fragrance Resources",
        href: "/samples",
        tagline: "Trial sample builder, IFRA load calculator, formulation guides and bulk sourcing support",
        ctaLabel: "Open Fragrance Resources",
        groups: [
          {
            id: "fp-res-discovery",
            heading: "Discovery",
            links: [
              resource("fp-res-samples", "Fragrance sample packs", "/samples"),
              resource("fp-res-guide", "Fragrance oil guide", "/guides/fragrance-oils"),
            ],
          },
          {
            id: "fp-res-tools",
            heading: "Formulation tools",
            links: [
              resource("fp-res-calc", "Fragrance load calculator", "/tools/fragrance-load-calculator"),
              resource("fp-res-formulations", "Formulation guides", "/formulations"),
            ],
          },
          {
            id: "fp-res-business",
            heading: "Business solutions",
            links: [
              enquiry("fp-res-bulk", "Bulk fragrance sourcing", "/private-label"),
              enquiry("fp-res-custom", "Custom formulation enquiries", "/contact"),
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 6. MOULDS & CASTING (4 submenus)
  // ---------------------------------------------------------------------------
  {
    id: "moulds-casting",
    label: "Moulds & Casting",
    href: "/wholesale/silicone-baking-molds",
    tagline: "Multi-dimensional discovery by Craft, Shape, Devotional & Festive themes and Casting Materials",
    submenus: [
      {
        id: "mc-by-craft",
        label: "By Craft",
        href: "/wholesale/candle-pillar-moulds",
        tagline: "Filter silicone moulds by compatible craft: candles, soaps, resin, concrete, gypsum & food-contact",
        ctaLabel: "Shop Moulds By Craft",
        groups: [
          {
            id: "mc-cr-personal",
            heading: "Personal care & candles",
            links: [
              live("mc-cr-candle", "Candle moulds", "/wholesale/candle-pillar-moulds"),
              live("mc-cr-soap", "Soap moulds", "/wholesale/soap-bar-moulds"),
              live("mc-cr-wax-melt", "Wax melt moulds", "/shop?category=Candle%20%26%20Pillar%20Moulds%2CSilicone%20%26%20Baking%20Molds&q=wax%20melt"),
            ],
          },
          {
            id: "mc-cr-casting",
            heading: "Casting",
            links: [
              live("mc-cr-resin", "Resin moulds", "/wholesale/resin-art-casting-moulds"),
              live("mc-cr-concrete", "Concrete moulds", "/wholesale/eco-resin-stone-moulds"),
              live("mc-cr-gypsum", "Gypsum moulds", "/shop?auditDomain=Resin%20%26%20mineral%20casting"),
            ],
          },
          {
            id: "mc-cr-culinary",
            heading: "Culinary",
            links: [
              live("mc-cr-chocolate", "Chocolate moulds", "/wholesale/chocolate-candy-moulds"),
              live("mc-cr-fondant", "Fondant moulds", "/wholesale/culinary-fondant-moulds"),
              live("mc-cr-food-contact", "Verified food-contact moulds", "/shop?compat=food-contact", "Restricted to culinary/food-contact verified categories"),
            ],
          },
        ],
      },
      {
        id: "mc-by-shape",
        label: "By Shape",
        href: "/wholesale/floral-botanical-moulds",
        tagline: "Explore audited mould geometry: nature, pillars, geometric bars, trays, coasters & jewellery",
        ctaLabel: "Browse All Mould Shapes",
        groups: [
          {
            id: "mc-sh-nature",
            heading: "Nature",
            links: [
              live("mc-sh-floral", "Floral", "/wholesale/floral-botanical-moulds"),
              live("mc-sh-animals", "Animals", "/wholesale/animal-nature-moulds"),
              live("mc-sh-marine", "Marine", "/shop?subdomain=Marine%20designs"),
              live("mc-sh-fruit", "Fruit", "/shop?subdomain=Fruit%20shapes"),
            ],
          },
          {
            id: "mc-sh-geometry",
            heading: "Geometry",
            links: [
              live("mc-sh-pillars", "Pillars", "/shop?subdomain=Pillars%20%26%20geometric%20shapes"),
              live("mc-sh-geometric", "Geometric", "/wholesale/candle-pillar-moulds"),
              live("mc-sh-bars", "Bars", "/shop?subdomain=Bars%20%26%20simple%20shapes"),
              live("mc-sh-letters", "Letters & numbers", "/shop?subdomain=Letters%20%26%20numbers"),
            ],
          },
          {
            id: "mc-sh-functional",
            heading: "Functional",
            links: [
              live("mc-sh-trays", "Trays", "/wholesale/tray-coaster-moulds"),
              live("mc-sh-coasters", "Coasters", "/shop?subdomain=Trays%2C%20dishes%20%26%20coasters"),
              live("mc-sh-vessels", "Vessels", "/wholesale/vase-planter-holder-moulds"),
              live("mc-sh-jewellery", "Jewellery", "/wholesale/jewellery-keychain-moulds"),
            ],
          },
        ],
      },
      {
        id: "mc-devotional-festive",
        label: "Devotional & Festive",
        href: "/wholesale/festive-holiday-molds",
        tagline: "Deities, spiritual symbols and Diwali, Christmas, Valentine's & wedding mould collections",
        ctaLabel: "Shop Devotional & Festive Moulds",
        groups: [
          {
            id: "mc-df-devotional",
            heading: "Devotional",
            links: [
              live("mc-df-deities", "Deities", "/wholesale/devotional-idol-moulds"),
              live("mc-df-symbols", "Spiritual symbols", "/shop?subdomain=Devotional%20figures"),
              live("mc-df-figures", "Devotional figures", "/shop?subdomain=Devotional%20figures"),
            ],
          },
          {
            id: "mc-df-occasions",
            heading: "Occasions",
            links: [
              live("mc-df-diwali", "Diwali", "/shop?category=Festive%20%26%20Holiday%20Molds&q=diwali"),
              live("mc-df-christmas", "Christmas", "/shop?category=Festive%20%26%20Holiday%20Molds&q=christmas"),
              live("mc-df-valentines", "Valentine’s", "/wholesale/heart-wedding-moulds"),
              live("mc-df-weddings", "Weddings", "/shop?subdomain=Hearts%20%26%20weddings"),
              live("mc-df-festive", "Festive designs", "/wholesale/festive-holiday-molds"),
            ],
          },
        ],
      },
      {
        id: "mc-casting-materials",
        label: "Casting Materials",
        href: "/wholesale/resin-concrete-craft",
        tagline: "Gypsum & mineral casting powders, resins, hardeners, sealers, pigments and RTV silicone",
        ctaLabel: "Shop Casting Materials",
        groups: [
          {
            id: "mc-mat-raw",
            heading: "Raw materials",
            links: [
              live("mc-mat-gypsum", "Gypsum powder", "/shop?subdomain=Mineral%20casting%20powders"),
              live("mc-mat-resins", "Resins & hardeners", "/shop?subdomain=Resins%20%26%20hardeners"),
            ],
          },
          {
            id: "mc-mat-finishing",
            heading: "Finishing",
            links: [
              live("mc-mat-sealers", "Sealers", "/shop?subdomain=Sealers%20%26%20finishes"),
              live("mc-mat-colours", "Casting colours", "/shop?subdomain=Casting%20colours"),
              live("mc-mat-mould-making", "Mould-making materials", "/shop?subdomain=Mould-making%20materials"),
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 7. PACKAGING (4 submenus)
  // ---------------------------------------------------------------------------
  {
    id: "packaging",
    label: "Packaging",
    href: "/wholesale/packaging-containers",
    tagline: "Cosmetic jars & bottles, pouches & soap wraps, mailer boxes, labels, stickers and gifting",
    submenus: [
      {
        id: "pk-cosmetic-containers",
        label: "Cosmetic Containers",
        href: "/wholesale/cosmetic-jars-bottles",
        tagline: "Cream & body butter jars, PET, pump & dropper bottles and lip tubes",
        ctaLabel: "Shop Cosmetic Containers",
        groups: [
          {
            id: "pk-cc-jars",
            heading: "Jars",
            links: [
              live("pk-cc-cream", "Cream jars", "/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=cream"),
              live("pk-cc-butter", "Body butter jars", "/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=jar"),
              live("pk-cc-cosmetic", "Cosmetic jars", "/shop?subdomain=Cosmetic%20containers"),
            ],
          },
          {
            id: "pk-cc-bottles",
            heading: "Bottles",
            links: [
              live("pk-cc-pet", "PET bottles", "/shop?subdomain=Spray%20bottles"),
              live("pk-cc-pump", "Pump bottles", "/shop?category=Cosmetic%20Jars%20%26%20Bottles%2CPackaging%20%26%20Containers&q=pump"),
              live("pk-cc-dropper", "Dropper bottles", "/shop?subdomain=Droppers"),
            ],
          },
          {
            id: "pk-cc-lip",
            heading: "Lip packaging",
            links: [
              live("pk-cc-lip-balm", "Lip balm tubes", "/shop?subdomain=Lip%20balm%20containers"),
              live("pk-cc-lip-gloss", "Lip gloss containers", "/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=lip"),
            ],
          },
        ],
      },
      {
        id: "pk-pouches-wraps",
        label: "Pouches & Wraps",
        href: "/wholesale/gift-bags-pouches",
        tagline: "Stand-up & zip-lock pouches, wraps and artisan soap wrapping sleeves",
        ctaLabel: "Shop Pouches & Wraps",
        groups: [
          {
            id: "pk-pw-pouches",
            heading: "Pouches",
            links: [
              live("pk-pw-standup", "Stand-up pouches", "/shop?category=Gift%20Bags%20%26%20Pouches%2CPackaging%20%26%20Containers&q=pouch"),
              awaiting("pk-pw-aluminium", "Aluminium pouches", "/shop?q=aluminium%20pouch", "No dedicated foil/aluminium pouch SKUs currently listed"),
              live("pk-pw-ziplock", "Zip-lock pouches", "/wholesale/gift-bags-pouches"),
            ],
          },
          {
            id: "pk-pw-wraps",
            heading: "Wraps",
            links: [
              awaiting("pk-pw-shrink", "Shrink wraps", "/shop?q=shrink%20wrap", "No shrink wrap film/sleeve SKUs in current catalogue"),
              awaiting("pk-pw-sealing", "Sealing films", "/shop?q=sealing%20film", "No standalone sealing film SKUs in current catalogue"),
              live("pk-pw-soap-wraps", "Soap wraps", "/shop?subdomain=Soap%20wraps"),
            ],
          },
        ],
      },
      {
        id: "pk-boxes-shipping",
        label: "Boxes & Shipping",
        href: "/wholesale/packaging-boxes-mailers",
        tagline: "Product boxes, soap boxes, window gift boxes, corrugated mailers and protective fillers",
        ctaLabel: "Shop Boxes & Shipping Supplies",
        groups: [
          {
            id: "pk-bs-boxes",
            heading: "Boxes",
            links: [
              live("pk-bs-product", "Product boxes", "/shop?subdomain=Product%20boxes%20%26%20wraps"),
              live("pk-bs-soap", "Soap boxes", "/shop?subdomain=Soap%20boxes"),
              live("pk-bs-gift", "Gift boxes", "/shop?subdomain=Window%20gift%20boxes"),
            ],
          },
          {
            id: "pk-bs-shipping",
            heading: "Shipping",
            links: [
              live("pk-bs-corrugated", "Corrugated boxes", "/shop?subdomain=Boxes%20%26%20mailers"),
              live("pk-bs-mailers", "Mailers", "/wholesale/packaging-boxes-mailers"),
              live("pk-bs-fillers", "Protective fillers", "/shop?subdomain=Fillers%20%26%20protection"),
            ],
          },
        ],
      },
      {
        id: "pk-labels-branding",
        label: "Labels & Branding",
        href: "/wholesale/stickers-labels",
        tagline: "Product labels, candle caution tags, brand stickers, gift bags and ribbons",
        ctaLabel: "Shop Labels & Branding",
        groups: [
          {
            id: "pk-lb-branding",
            heading: "Branding",
            links: [
              live("pk-lb-labels", "Product labels", "/shop?subdomain=Labels%20%26%20stickers"),
              live("pk-lb-stickers", "Stickers", "/wholesale/stickers-labels"),
              live("pk-lb-candle-tags", "Candle tags", "/shop?subdomain=Candle%20tags"),
            ],
          },
          {
            id: "pk-lb-gifting",
            heading: "Gifting",
            links: [
              live("pk-lb-bags", "Gift bags", "/wholesale/gift-bags-pouches"),
              live("pk-lb-ribbons", "Ribbons", "/shop?subdomain=Gift%20wrap%20%26%20ribbon"),
              live("pk-lb-wraps", "Gift wraps", "/shop?subdomain=Gift%20wrap%20%26%20ribbon"),
            ],
          },
        ],
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 8. TOOLS & MACHINERY (5 submenus)
  // ---------------------------------------------------------------------------
  {
    id: "tools-machinery",
    label: "Tools & Machinery",
    href: "/wholesale/studio-equipment",
    tagline: "Commercial workshop destination for heating equipment, soap cutters, measuring, casting vibrators & PPE",
    submenus: [
      {
        id: "tm-heating",
        label: "Heating Equipment",
        href: "/shop?subdomain=Wax%20and%20soap%20melters",
        tagline: "Commercial wax & soap melters, double boilers, induction cooktops and heat guns",
        ctaLabel: "Shop Heating Equipment",
        groups: [
          {
            id: "tm-he-melting",
            heading: "Melting",
            links: [
              live("tm-he-wax-melters", "Wax melters", "/shop?subdomain=Wax%20and%20soap%20melters"),
              live("tm-he-soap-melters", "Soap melters", "/shop?subdomain=Wax%20and%20soap%20melters"),
              live("tm-he-double-boilers", "Double boilers", "/shop?category=Studio%20Equipment&q=double%20boiler"),
            ],
          },
          {
            id: "tm-he-tools",
            heading: "Heating tools",
            links: [
              live("tm-he-induction", "Induction cooktops", "/shop?category=Studio%20Equipment&q=induction"),
              live("tm-he-heat-guns", "Heat guns", "/shop?subdomain=Heating%20tools"),
            ],
          },
        ],
      },
      {
        id: "tm-cutting-moulding",
        label: "Cutting & Moulding",
        href: "/wholesale/soap-making-tools",
        tagline: "Single-bar, multi-wire & crinkle soap cutters, bevelers and mould finishing tools",
        ctaLabel: "Shop Cutting & Moulding Tools",
        groups: [
          {
            id: "tm-cm-soap",
            heading: "Soap tools",
            links: [
              live("tm-cm-soap-cutters", "Soap cutters", "/wholesale/soap-making-tools"),
              live("tm-cm-multiwire", "Multi-wire cutters", "/shop?category=Soap%20Making%20Tools&q=wire"),
              live("tm-cm-crinkle", "Crinkle cutters", "/shop?category=Soap%20Making%20Tools&q=crinkle"),
            ],
          },
          {
            id: "tm-cm-craft",
            heading: "Craft tools",
            links: [
              live("tm-cm-mould-cutting", "Mould cutting tools", "/shop?subdomain=Soap%20%26%20wax%20cutting%20tools"),
              live("tm-cm-finishing", "Finishing tools", "/shop?subdomain=Mould%20care%20%26%20cutting"),
            ],
          },
        ],
      },
      {
        id: "tm-mixing-measuring",
        label: "Mixing & Measuring",
        href: "/wholesale/mixing-pouring-tools",
        tagline: "Precision scales, infrared/probe thermometers, measuring jugs, pitchers, funnels and dispensers",
        ctaLabel: "Shop Mixing & Measuring Tools",
        groups: [
          {
            id: "tm-mm-measuring",
            heading: "Measuring",
            links: [
              live("tm-mm-scales", "Weighing scales", "/shop?category=Studio%20Equipment&q=scale"),
              live("tm-mm-thermometers", "Thermometers", "/shop?subdomain=Scales%20%26%20thermometers"),
              live("tm-mm-jugs", "Measuring jugs", "/shop?subdomain=Mixing%20%26%20measuring"),
            ],
          },
          {
            id: "tm-mm-filling",
            heading: "Filling",
            links: [
              live("tm-mm-pitchers", "Pouring pitchers", "/wholesale/mixing-pouring-tools"),
              live("tm-mm-funnels", "Funnels", "/shop?subdomain=Pouring%20funnels"),
              live("tm-mm-dispensers", "Dispensers", "/shop?subdomain=Mixing%2C%20filling%20%26%20pouring"),
              live("tm-mm-mixing", "Mixing tools", "/shop?subdomain=Mixing%20%26%20finishing%20aids"),
            ],
          },
        ],
      },
      {
        id: "tm-casting-machinery",
        label: "Casting Machinery",
        href: "/shop?subdomain=Casting%20equipment",
        tagline: "Vacuum bubble removal chambers, concrete vibration tables and casting finishing machinery",
        ctaLabel: "Shop Casting Machinery",
        groups: [
          {
            id: "tm-ca-equipment",
            heading: "Equipment",
            links: [
              live("tm-ca-bubble", "Bubble removal machines", "/shop?category=Studio%20Equipment&q=vibrator"),
              live("tm-ca-vibrators", "Concrete vibrators", "/shop?category=Studio%20Equipment&q=vibrator"),
              live("tm-ca-finishing", "Finishing equipment", "/shop?subdomain=Casting%20equipment"),
            ],
          },
        ],
      },
      {
        id: "tm-workshop-essentials",
        label: "Workshop Essentials",
        href: "/shop?subdomain=Other%20workshop%20tools",
        tagline: "Nitrile gloves, safety gear, hot-melt glue guns, craft accessories and cleaning tools",
        ctaLabel: "Shop Workshop Essentials",
        groups: [
          {
            id: "tm-we-safety",
            heading: "Safety",
            links: [
              live("tm-we-gloves", "Gloves", "/shop?subdomain=Protective%20equipment"),
              live("tm-we-ppe", "Protective equipment", "/shop?subdomain=Protective%20equipment"),
            ],
          },
          {
            id: "tm-we-other",
            heading: "Other tools",
            links: [
              live("tm-we-glue-guns", "Glue guns", "/shop?subdomain=Adhesive%20tools"),
              live("tm-we-craft", "Craft accessories", "/shop?subdomain=Other%20workshop%20tools"),
              live("tm-we-cleaning", "Cleaning tools", "/shop?subdomain=Process%20solvents%20%26%20cleaners"),
            ],
          },
        ],
      },
    ],
  },
];

export function getPublicGroupLinks(group: V3ProductGroup): V3LeafLink[] {
  return group.links.filter((link) => link.status !== "awaiting_stock");
}

export function getPublicSubmenuGroups(submenu: V3Submenu): V3ProductGroup[] {
  return submenu.groups
    .map((g) => ({
      ...g,
      links: getPublicGroupLinks(g),
    }))
    .filter((g) => g.links.length > 0);
}

export function getAllV3LeafLinks(): Array<{
  department: string;
  submenu: string;
  group: string;
  link: V3LeafLink;
}> {
  const out: Array<{
    department: string;
    submenu: string;
    group: string;
    link: V3LeafLink;
  }> = [];
  for (const dept of V3_NAV_DEPARTMENTS) {
    for (const sub of dept.submenus) {
      for (const grp of sub.groups) {
        for (const link of grp.links) {
          out.push({
            department: dept.label,
            submenu: sub.label,
            group: grp.heading,
            link,
          });
        }
      }
    }
  }
  return out;
}
