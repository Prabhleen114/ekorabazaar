import { findCatalogJsonProductById, getCatalogJsonProducts } from './catalog-json';

export function getMockProducts() {
  return getCatalogJsonProducts();
}

export function getProductById(id: string) {
  return findCatalogJsonProductById(id);
}
