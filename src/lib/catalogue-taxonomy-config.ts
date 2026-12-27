/**
 * Lightweight, zero-JSON client-safe taxonomy configuration.
 * Keep ALL imports of `catalogue-audit-map.json` strictly server-side in `catalogue-audit.ts`
 * so BuyerNavbar and ShopClient never bundle the 220+ KB audit map into client JS.
 */

export interface SupplyGroupConfig {
  id: string;
  label: string;
  href: string;
  domains: string[];
}

export const HELD_INTERNAL_DOMAINS = new Set<string>([
  "Pet grooming",
  "Identity review",
  "Industrial chemicals",
]);

/**
 * Compact 6-group "Shop by supply" architecture.
 * Excludes held internal domains ("Pet grooming", "Identity review", "Industrial chemicals").
 */
export const SUPPLY_GROUPS: SupplyGroupConfig[] = [
  {
    id: "moulds",
    label: "Moulds",
    href: "/shop?auditDomain=Moulds&sort=price_asc",
    domains: ["Moulds"],
  },
  {
    id: "scent",
    label: "Scent",
    href: "/shop?department=Scent%20%26%20Flavor%20Lab",
    domains: ["Fragrance oils", "Perfume & attar", "Home & car fragrance"],
  },
  {
    id: "personal-care",
    label: "Personal Care",
    href: "/shop?auditDomain=Soap%20%26%20bath",
    domains: [
      "Soap & bath",
      "Skin & lip care",
      "Hair & scalp care",
      "Botanicals & natural oils",
      "Formulation ingredients",
    ],
  },
  {
    id: "making",
    label: "Making",
    href: "/shop?auditDomain=Candle%20making",
    domains: [
      "Candle making",
      "Resin & mineral casting",
      "Colour & surface design",
      "Tools & equipment",
      "DIY kits",
    ],
  },
  {
    id: "containers-packing",
    label: "Containers & Packing",
    href: "/shop?auditDomain=Bottles%20%26%20containers",
    domains: ["Bottles & containers", "Packaging & gifting"],
  },
  {
    id: "decor",
    label: "Decor & Accessories",
    href: "/shop?auditDomain=Decor%20%26%20accessories",
    domains: ["Decor & accessories"],
  },
];

/**
 * Final 10 public navigation groups from Ekora_SKU_Audit_FINAL.xlsx ("Navbar" sheet).
 * "Industrial chemicals" is excluded from public nav; "Pet grooming" stays held internally.
 */
export const NAV_TAXONOMY_GROUPS: SupplyGroupConfig[] = [
  {
    id: "moulds-casting",
    label: "Moulds & casting",
    href: "/shop?auditDomain=Moulds&sort=price_asc",
    domains: ["Moulds", "Resin & mineral casting"],
  },
  {
    id: "fragrance-perfumery",
    label: "Fragrance & perfumery",
    href: "/shop?auditDomain=Fragrance%20oils",
    domains: ["Fragrance oils", "Perfume & attar"],
  },
  {
    id: "ingredients-actives",
    label: "Ingredients & actives",
    href: "/shop?auditDomain=Botanicals%20%26%20natural%20oils",
    domains: ["Botanicals & natural oils", "Formulation ingredients"],
  },
  {
    id: "packaging-bottles",
    label: "Packaging & bottles",
    href: "/shop?auditDomain=Bottles%20%26%20containers",
    domains: ["Bottles & containers", "Packaging & gifting"],
  },
  {
    id: "colours-equipment",
    label: "Colours & equipment",
    href: "/shop?auditDomain=Colour%20%26%20surface%20design",
    domains: ["Colour & surface design", "Tools & equipment", "Paper & office supplies"],
  },
  {
    id: "soap-personal-care",
    label: "Soap & personal care",
    href: "/shop?auditDomain=Soap%20%26%20bath",
    domains: ["Soap & bath", "Skin & lip care", "Hair & scalp care", "Personal accessories"],
  },
  {
    id: "diy-decor-gifts",
    label: "DIY, decor & gifts",
    href: "/shop?auditDomain=Decor%20%26%20accessories",
    domains: ["DIY kits", "Decor & accessories"],
  },
  {
    id: "home-car-fragrance",
    label: "Home & car fragrance",
    href: "/shop?auditDomain=Home%20%26%20car%20fragrance",
    domains: ["Home & car fragrance"],
  },
  {
    id: "candle-wax",
    label: "Candle & wax",
    href: "/shop?auditDomain=Candle%20making",
    domains: ["Candle making"],
  },
  {
    id: "other-supplies",
    label: "Other supplies",
    href: "/shop?auditDomain=Botanical%20pantry",
    domains: ["Botanical pantry", "Electronics"],
  },
];

export const PUBLIC_AUDIT_DOMAINS: string[] = [
  "Botanical pantry",
  "Botanicals & natural oils",
  "Bottles & containers",
  "Candle making",
  "Colour & surface design",
  "DIY kits",
  "Decor & accessories",
  "Electronics",
  "Formulation ingredients",
  "Fragrance oils",
  "Hair & scalp care",
  "Home & car fragrance",
  "Moulds",
  "Packaging & gifting",
  "Paper & office supplies",
  "Perfume & attar",
  "Personal accessories",
  "Resin & mineral casting",
  "Skin & lip care",
  "Soap & bath",
  "Tools & equipment",
];

export const DISCOVERY_CUES: string[] = [
  "Skin & body",
  "Hair care",
  "Soap making",
  "Cake & confectionery",
  "Candle making",
  "Perfume & attar",
  "Gifts & events",
  "Festivals",
  "Jewellery & keychains",
  "Lip care",
  "Resin art",
  "Concrete & gypsum",
  "Home & car fragrance",
];
