import fs from 'fs';
import path from 'path';
import { getCanonicalProductId } from '@/lib/product-redirects';

export type CatalogJsonItem = Record<string, unknown>;

const globalForCatalogJson = globalThis as unknown as {
  __ekoraCatalogJsonCache?: {
    items: CatalogJsonItem[];
    byId: Map<string, CatalogJsonItem>;
    linkedChildToParent: Map<string, string>;
    linkedParentToChildren: Map<string, string[]>;
    linkedChildIds: Set<string>;
  };
};

function loadCatalogJsonCache(): {
  items: CatalogJsonItem[];
  byId: Map<string, CatalogJsonItem>;
  linkedChildToParent: Map<string, string>;
  linkedParentToChildren: Map<string, string[]>;
  linkedChildIds: Set<string>;
} {
  if (!globalForCatalogJson.__ekoraCatalogJsonCache) {
    const filePath = path.join(/*turbopackIgnore: true*/ process.cwd(), 'src', 'lib', 'data', 'products.json');
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    const items: CatalogJsonItem[] = Array.isArray(parsed) ? parsed : [];
    const byId = new Map<string, CatalogJsonItem>();
    const linkedChildToParent = new Map<string, string>();
    const linkedParentToChildren = new Map<string, string[]>();
    const linkedChildIds = new Set<string>();

    for (const item of items) {
      if (item && item.id !== undefined && item.id !== null) {
        const parentId = String(item.id);
        byId.set(parentId, item);
        if (Array.isArray(item.variants) && item.variants.length > 0) {
          const children: string[] = [];
          for (const v of item.variants as Array<Record<string, unknown>>) {
            if (v?.id !== undefined && v?.id !== null) {
              const childId = String(v.id);
              if (childId && childId !== parentId) {
                children.push(childId);
                linkedChildIds.add(childId);
                if (!linkedChildToParent.has(childId)) {
                  linkedChildToParent.set(childId, parentId);
                }
              }
            }
          }
          if (children.length > 0) {
            linkedParentToChildren.set(parentId, Array.from(new Set(children)));
          }
        }
      }
    }
    globalForCatalogJson.__ekoraCatalogJsonCache = {
      items,
      byId,
      linkedChildToParent,
      linkedParentToChildren,
      linkedChildIds,
    };
  }
  return globalForCatalogJson.__ekoraCatalogJsonCache;
}

/**
 * Lazily reads and caches products.json on the server so API routes and pages
 * that never touch the catalog do not parse or bundle the 11+ MB JSON payload.
 */
export function getCatalogJsonProducts(): CatalogJsonItem[] {
  return loadCatalogJsonCache().items;
}

/**
 * O(1) lookup for a catalog JSON item by product ID.
 */
export function findCatalogJsonProductById(id: string | number): CatalogJsonItem | null {
  if (id === undefined || id === null) return null;
  const rawId = String(id);
  const cache = loadCatalogJsonCache();
  return cache.byId.get(rawId) || cache.byId.get(getCanonicalProductId(rawId)) || null;
}

/**
 * Returns all product IDs that belong to a parent product as linked variant rows in products.json.
 */
export function getLinkedVariantChildIds(): Set<string> {
  return loadCatalogJsonCache().linkedChildIds;
}

/**
 * Returns the parent product ID for a linked child variant ID, or null if not a child variant.
 */
export function getLinkedVariantParentId(childId: string | number): string | null {
  if (childId === undefined || childId === null) return null;
  return loadCatalogJsonCache().linkedChildToParent.get(String(childId)) || null;
}

/**
 * Returns linked child variant product IDs belonging to a parent product ID.
 */
export function getLinkedVariantChildIdsForParent(parentId: string | number): string[] {
  if (parentId === undefined || parentId === null) return [];
  return loadCatalogJsonCache().linkedParentToChildren.get(String(parentId)) || [];
}
