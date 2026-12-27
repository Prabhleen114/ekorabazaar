import auditMapData from "@/lib/data/catalogue-audit-map.json";
import {
  DISCOVERY_CUES,
  HELD_INTERNAL_DOMAINS,
  NAV_TAXONOMY_GROUPS,
  PUBLIC_AUDIT_DOMAINS,
  SUPPLY_GROUPS,
  type SupplyGroupConfig,
} from "@/lib/catalogue-taxonomy-config";

export {
  DISCOVERY_CUES,
  HELD_INTERNAL_DOMAINS,
  NAV_TAXONOMY_GROUPS,
  PUBLIC_AUDIT_DOMAINS,
  SUPPLY_GROUPS,
  type SupplyGroupConfig,
};

export interface ProductAuditMeta {
  domain: string;
  subdomain: string;
  discoveryCues: string[];
  reviewFlags: string[];
}

type CompactEntry = [number, number, number[], number[]];

const BY_ID = auditMapData.byId as unknown as Record<string, CompactEntry>;
const DOMAINS = auditMapData.domains as string[];
const SUBDOMAINS = auditMapData.subdomains as string[];
const CUES = auditMapData.cues as string[];
const REVIEWS = auditMapData.reviews as string[];

// Precomputed O(1) lookup cache for domain -> sorted subdomains
const SUBDOMAINS_BY_DOMAIN_CACHE: Record<string, string[]> = (() => {
  const buckets = new Map<string, Map<string, number>>();
  for (const entry of Object.values(BY_ID)) {
    const dom = (DOMAINS[entry[0]] || "").trim().toLowerCase();
    const sub = SUBDOMAINS[entry[1]] || "";
    if (!dom || !sub) continue;
    let map = buckets.get(dom);
    if (!map) {
      map = new Map<string, number>();
      buckets.set(dom, map);
    }
    map.set(sub, (map.get(sub) || 0) + 1);
  }
  const out: Record<string, string[]> = {};
  for (const [dom, counts] of buckets.entries()) {
    out[dom] = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([s]) => s);
  }
  return out;
})();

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

export function isHeldOrRestrictedAuditItem(productId: string | number | null | undefined): boolean {
  const meta = getAuditMetaForProduct(productId);
  if (!meta) return false;
  if (meta.domain && HELD_INTERNAL_DOMAINS.has(meta.domain)) return true;
  if (meta.reviewFlags.some((f) => f === "Publication: HOLD")) return true;
  return false;
}

export function getSubdomainsForAuditDomain(domain?: string | null): string[] {
  if (!domain) return [];
  return SUBDOMAINS_BY_DOMAIN_CACHE[domain.trim().toLowerCase()] || [];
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
