import auditMapData from "@/lib/data/catalogue-audit-map.json";

export interface ProductAuditMeta {
  domain: string;
  subdomain: string;
  discoveryCues: string[];
  reviewFlags: string[];
}

export interface SupplyGroupConfig {
  id: string;
  label: string;
  href: string;
  domains: string[];
}

/**
 * Compact 6-group "Shop by supply" top-level architecture from Ekora-Catalogue-Audit.html.
 * Excludes "Pet grooming" (internal hold until range verified) and "Identity review" (hold queue).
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

export const HELD_INTERNAL_DOMAINS = new Set(["Pet grooming", "Identity review"]);

export const PUBLIC_AUDIT_DOMAINS: string[] = (auditMapData.domains as string[]).filter(
  (d) => Boolean(d) && !HELD_INTERNAL_DOMAINS.has(d)
);

export const DISCOVERY_CUES: string[] = (auditMapData.cues as string[]) || [];

type CompactEntry = [number, number, number[], number[]];

const BY_ID = auditMapData.byId as unknown as Record<string, CompactEntry>;
const DOMAINS = auditMapData.domains as string[];
const SUBDOMAINS = auditMapData.subdomains as string[];
const CUES = auditMapData.cues as string[];
const REVIEWS = auditMapData.reviews as string[];

export function getAuditMetaForProduct(productId: string | number | null | undefined): ProductAuditMeta | null {
  if (productId === null || productId === undefined) return null;
  const entry = BY_ID[String(productId)];
  if (!entry) return null;
  return {
    domain: DOMAINS[entry[0]] || "",
    subdomain: SUBDOMAINS[entry[1]] || "",
    discoveryCues: (entry[2] || []).map((idx) => CUES[idx]).filter(Boolean),
    reviewFlags: (entry[3] || []).map((idx) => REVIEWS[idx]).filter(Boolean),
  };
}

export function getSubdomainsForAuditDomain(domain?: string | null): string[] {
  if (!domain) return [];
  const target = domain.trim().toLowerCase();
  const counts = new Map<string, number>();
  for (const entry of Object.values(BY_ID)) {
    const dom = DOMAINS[entry[0]] || "";
    if (dom.toLowerCase() !== target) continue;
    const sub = SUBDOMAINS[entry[1]] || "";
    if (sub) counts.set(sub, (counts.get(sub) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([s]) => s);
}

export interface CatalogueAuditAdminSummary {
  snapshot: string;
  totalAudited: number;
  domainCounts: Record<string, number>;
  cueCounts: Record<string, number>;
  reviewCounts: Record<string, number>;
  identityReviewIds: string[];
  petGroomingIds: string[];
  sitemapOnlyCount: number;
}

export function getCatalogueAuditSummary(): CatalogueAuditAdminSummary {
  return {
    snapshot: auditMapData.snapshot,
    totalAudited: auditMapData.totalAudited,
    domainCounts: auditMapData.domainCounts as Record<string, number>,
    cueCounts: auditMapData.cueCounts as Record<string, number>,
    reviewCounts: auditMapData.reviewCounts as Record<string, number>,
    identityReviewIds: auditMapData.identityReviewIds as string[],
    petGroomingIds: auditMapData.petGroomingIds as string[],
    sitemapOnlyCount: (auditMapData.sitemapOnlyIds as string[]).length,
  };
}
