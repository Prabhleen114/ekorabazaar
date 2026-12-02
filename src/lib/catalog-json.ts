import fs from 'fs';
import path from 'path';

export type CatalogJsonItem = Record<string, unknown>;

const globalForCatalogJson = globalThis as unknown as {
  __ekoraCatalogJsonCache?: {
    items: CatalogJsonItem[];
    byId: Map<string, CatalogJsonItem>;
  };
};

function loadCatalogJsonCache(): {
  items: CatalogJsonItem[];
  byId: Map<string, CatalogJsonItem>;
} {
  if (!globalForCatalogJson.__ekoraCatalogJsonCache) {
    const filePath = path.join(/*turbopackIgnore: true*/ process.cwd(), 'src', 'lib', 'data', 'products.json');
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    const items: CatalogJsonItem[] = Array.isArray(parsed) ? parsed : [];
    const byId = new Map<string, CatalogJsonItem>();
    for (const item of items) {
      if (item && item.id !== undefined && item.id !== null) {
        byId.set(String(item.id), item);
      }
    }
    globalForCatalogJson.__ekoraCatalogJsonCache = { items, byId };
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
  return loadCatalogJsonCache().byId.get(String(id)) || null;
}
