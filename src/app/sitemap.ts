import type { MetadataRoute } from 'next';
import prisma from '@/lib/db';
import { ProductStatus } from '@prisma/client';
import { getAllWholesaleDefinitions, WholesaleCategoryDefinition } from '@/lib/fragrance-collections';
import { getCatalogJsonProducts } from '@/lib/catalog-json';
import { isDeprecatedProductId } from '@/lib/product-redirects';
import { getDeletedProductIds } from '@/lib/deleted-products';
import { getAuditMetaForProduct, isHeldOrRestrictedAuditItem } from '@/lib/catalogue-audit';
import { normalizeProductBasePriceToINR } from '@/lib/pricing';
import fs from 'fs';
import path from 'path';

const BASE_URL = 'https://ekorabazaar.in';
export const revalidate = 3600;



export async function generateSitemaps() {
  return [
    { id: 'static' },
    { id: 'categories' },
    { id: 'products' },
    { id: 'guides' },
    { id: 'blog' },
    { id: 'stores' },
    { id: 'formulations' }
  ];
}

async function getCategoriesWithProducts() {
  const definitions = getAllWholesaleDefinitions();
  const finalCategories: { cat: WholesaleCategoryDefinition; lastModified?: Date }[] = [];

  const dbCategoryLatest = new Map<string, Date>();
  const dbProductLastMod = new Map<string, Date>();
  try {
    const [grouped, latestRows] = await Promise.all([
      prisma.product.groupBy({
        by: ['category'],
        where: {
          status: ProductStatus.PUBLISHED,
          isActive: true,
          category: { not: null },
          OR: [{ sellerId: null }, { seller: { accountStatus: 'ACTIVE' } }],
        },
        _max: { updatedAt: true },
      }),
      prisma.product.findMany({
        where: {
          status: ProductStatus.PUBLISHED,
          isActive: true,
          price: { gt: 0 },
          OR: [{ sellerId: null }, { seller: { accountStatus: 'ACTIVE' } }],
        },
        select: { id: true, updatedAt: true },
      }),
    ]);
    for (const row of grouped) {
      if (row.category && row._max?.updatedAt) {
        const key = row.category.toLowerCase();
        const prev = dbCategoryLatest.get(key);
        if (!prev || row._max.updatedAt > prev) {
          dbCategoryLatest.set(key, row._max.updatedAt);
        }
      }
    }
    for (const row of latestRows) {
      const pid = String(row.id);
      if (!isDeprecatedProductId(pid) && !isHeldOrRestrictedAuditItem(pid)) {
        dbProductLastMod.set(pid, row.updatedAt);
      }
    }
  } catch (err) {
    console.warn("Could not batch-load sitemap categories from DB:", err);
  }

  const jsonProducts = getCatalogJsonProducts() as Array<{ id?: unknown; category?: unknown; price?: unknown }>;
  const jsonCategorySet = new Set<string>();
  const auditScopeLatest = new Map<string, Date>();
  const auditScopeHasItem = new Set<string>();

  for (const p of jsonProducts) {
    const pid = p.id !== undefined && p.id !== null ? String(p.id) : '';
    if (typeof p.category === 'string' && p.category.trim()) {
      jsonCategorySet.add(p.category.toLowerCase());
    }
    if (!pid || isDeprecatedProductId(pid) || isHeldOrRestrictedAuditItem(pid)) continue;
    const meta = getAuditMetaForProduct(pid);
    if (!meta) continue;
    const domKey = `dom:${meta.domain.toLowerCase()}`;
    const subKey = `sub:${meta.domain.toLowerCase()}::${meta.subdomain.toLowerCase()}`;
    auditScopeHasItem.add(domKey);
    auditScopeHasItem.add(subKey);
    const dt = dbProductLastMod.get(pid);
    if (dt) {
      const prevD = auditScopeLatest.get(domKey);
      if (!prevD || dt > prevD) auditScopeLatest.set(domKey, dt);
      const prevS = auditScopeLatest.get(subKey);
      if (!prevS || dt > prevS) auditScopeLatest.set(subKey, dt);
    }
  }

  for (const cat of definitions) {
    if (cat.auditDomain || cat.auditSubdomain) {
      const scopeKey = cat.auditSubdomain
        ? `sub:${(cat.auditDomain || '').toLowerCase()}::${cat.auditSubdomain.toLowerCase()}`
        : `dom:${(cat.auditDomain || '').toLowerCase()}`;
      if (auditScopeHasItem.has(scopeKey)) {
        finalCategories.push({ cat, lastModified: auditScopeLatest.get(scopeKey) });
      }
      continue;
    }

    const categoryNames = cat.includeCategories && cat.includeCategories.length > 0
      ? cat.includeCategories
      : [cat.id];
    const categoryNamesLower = categoryNames.map((name) => name.toLowerCase());

    let latestFromDb: Date | undefined;
    for (const key of categoryNamesLower) {
      const dt = dbCategoryLatest.get(key);
      if (dt && (!latestFromDb || dt > latestFromDb)) {
        latestFromDb = dt;
      }
    }

    if (latestFromDb) {
      finalCategories.push({ cat, lastModified: latestFromDb });
      continue;
    }

    const hasStatic =
      categoryNamesLower.some((key) => jsonCategorySet.has(key)) ||
      jsonCategorySet.has(cat.label.toLowerCase());
    if (hasStatic) {
      finalCategories.push({ cat });
    }
  }
  return finalCategories;
}

export default async function sitemap(props: { id: string | Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const id = await Promise.resolve(props.id);

  if (id === 'static') {
    const staticRoutes: {
      path: string;
      priority: number;
      changeFrequency: 'daily' | 'weekly' | 'monthly';
    }[] = [
      { path: '', priority: 1.0, changeFrequency: 'daily' },
      { path: '/shop', priority: 0.9, changeFrequency: 'daily' },
      { path: '/samples', priority: 0.85, changeFrequency: 'weekly' },
      { path: '/guides', priority: 0.8, changeFrequency: 'weekly' },
      { path: '/blog', priority: 0.8, changeFrequency: 'weekly' },
      { path: '/about', priority: 0.8, changeFrequency: 'monthly' },
      { path: '/contact', priority: 0.7, changeFrequency: 'monthly' },
      { path: '/classes', priority: 0.8, changeFrequency: 'weekly' },
      { path: '/tools/fragrance-load-calculator', priority: 0.8, changeFrequency: 'monthly' },
      { path: '/tools/soap-lye-calculator', priority: 0.8, changeFrequency: 'monthly' },
      { path: '/tools/batch-cost-and-test-log', priority: 0.8, changeFrequency: 'monthly' },
      { path: '/sell', priority: 0.8, changeFrequency: 'weekly' },
      { path: '/sell/how-it-works', priority: 0.7, changeFrequency: 'weekly' },
      { path: '/sell/categories', priority: 0.7, changeFrequency: 'weekly' },
      { path: '/sell/why-ekora', priority: 0.7, changeFrequency: 'weekly' },
      { path: '/sell/platform', priority: 0.7, changeFrequency: 'weekly' },
      { path: '/sell/faq', priority: 0.6, changeFrequency: 'monthly' },
      { path: '/faq', priority: 0.7, changeFrequency: 'monthly' },
      { path: '/creator-guidelines', priority: 0.5, changeFrequency: 'monthly' },
      { path: '/shipping-policy', priority: 0.5, changeFrequency: 'monthly' },
      { path: '/private-label', priority: 0.85, changeFrequency: 'weekly' },
      { path: '/reselling', priority: 0.85, changeFrequency: 'weekly' },
      { path: '/export', priority: 0.8, changeFrequency: 'weekly' },
      { path: '/privacy', priority: 0.3, changeFrequency: 'monthly' },
      { path: '/terms', priority: 0.3, changeFrequency: 'monthly' },
      { path: '/refund-policy', priority: 0.3, changeFrequency: 'monthly' },
    ];

    const { getAllPosts } = await import('@/lib/blog');
    const latestBlogIso = getAllPosts()
      .map((p) => p.frontmatter.updatedAt || p.frontmatter.publishedAt)
      .filter((d) => Boolean(d) && !Number.isNaN(Date.parse(d)))
      .sort((a, b) => Date.parse(b) - Date.parse(a))[0];

    return staticRoutes.map((route) => {
      const entry: MetadataRoute.Sitemap[number] = {
        url: `${BASE_URL}${route.path}`,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
      };
      if (route.path === '/blog' && latestBlogIso) {
        entry.lastModified = new Date(latestBlogIso);
      }
      return entry;
    });
  }

  if (id === 'categories') {
    const activeCats = await getCategoriesWithProducts();
    return activeCats.map(({ cat, lastModified }) => {
      const route: any = {
        url: `${BASE_URL}/wholesale/${cat.slug}`,
        changeFrequency: 'weekly',
        priority: cat.isFragranceRelated ? 0.95 : 0.9,
      };
      if (lastModified) route.lastModified = lastModified;
      return route;
    });
  }

  if (id === 'guides') {
    const activeCats = await getCategoriesWithProducts();
    const { getAllGuideDefinitions, getGuideContentBySlug } = await import('@/lib/guides');
    const lastModBySlug = new Map(activeCats.map(({ cat, lastModified }) => [cat.slug, lastModified]));

    return getAllGuideDefinitions()
      .filter((def) => Boolean(getGuideContentBySlug(def.slug)))
      .map((def) => {
        const custom = getGuideContentBySlug(def.slug);
        const route: any = {
          url: `${BASE_URL}/guides/${def.slug}`,
          changeFrequency: 'monthly',
          priority: 0.8,
        };
        const lastModified = custom?.frontmatter.updatedAt
          ? new Date(custom.frontmatter.updatedAt)
          : lastModBySlug.get(def.slug);
        if (lastModified) route.lastModified = lastModified;
        return route;
      });
  }

  if (id === 'products') {
    const deletedIds = await getDeletedProductIds();
    const seen = new Set<string>();
    const routes: MetadataRoute.Sitemap = [];

    // Query ALL canonical published active products directly from PostgreSQL so
    // normalizeProductCore() storefront dedup never drops valid HTTP-200 product URLs.
    try {
      const dbRows = await prisma.product.findMany({
        where: {
          status: ProductStatus.PUBLISHED,
          isActive: true,
          price: { gt: 0 },
          OR: [{ sellerId: null }, { seller: { accountStatus: 'ACTIVE' } }],
        },
        select: {
          id: true,
          price: true,
          customerPrice: true,
          source: true,
          updatedAt: true,
        },
      });
      for (const row of dbRows) {
        const pid = String(row.id);
        if (seen.has(pid) || isDeprecatedProductId(pid) || deletedIds.has(pid)) continue;
        if (isHeldOrRestrictedAuditItem(pid)) continue;
        const priceInr = normalizeProductBasePriceToINR(row);
        if (priceInr <= 0) continue;
        seen.add(pid);
        routes.push({
          url: `${BASE_URL}/products/${pid}`,
          lastModified: row.updatedAt,
          changeFrequency: 'weekly',
          priority: 0.8,
        });
      }
      if (routes.length > 0) {
        return routes;
      }
    } catch (err) {
      console.warn("Could not load products sitemap from DB, falling back to products.json:", err);
    }

    for (const p of getCatalogJsonProducts() as Array<{ id?: unknown; price?: unknown }>) {
      const pid = p?.id !== undefined && p?.id !== null ? String(p.id) : '';
      if (!pid || seen.has(pid) || isDeprecatedProductId(pid) || deletedIds.has(pid)) continue;
      if (isHeldOrRestrictedAuditItem(pid)) continue;
      if (Number(p.price || 0) <= 0) continue;
      seen.add(pid);
      routes.push({
        url: `${BASE_URL}/products/${pid}`,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }

    return routes;
  }

  if (id === 'blog') {
    const { getAllPosts } = await import('@/lib/blog');
    const posts = getAllPosts();
    return posts.map((post) => {
      const dateStr = post.frontmatter.updatedAt || post.frontmatter.publishedAt;
      const parsedTime = dateStr ? Date.parse(dateStr) : Number.NaN;
      const entry: MetadataRoute.Sitemap[number] = {
        url: `${BASE_URL}/blog/${post.slug}`,
        changeFrequency: 'monthly' as const,
        priority: 0.7,
      };
      if (!Number.isNaN(parsedTime)) {
        entry.lastModified = new Date(parsedTime);
      }
      return entry;
    });
  }

  if (id === 'stores') {
    try {
      const { isIndexableStorefront } = await import('@/lib/storefront-visibility');
      const activeSellers = await prisma.seller.findMany({
        where: { accountStatus: 'ACTIVE' },
        include: {
          user: { select: { businessName: true } },
          products: {
            where: { status: ProductStatus.PUBLISHED, isActive: true },
            select: { id: true }
          }
        }
      });

      // Sitemap only when public & indexable (not a dev/test seller, and at least 3 published products)
      const indexable = activeSellers.filter((s) =>
        isIndexableStorefront({
          sellerId: s.id,
          brandName: s.brandName,
          businessName: s.user?.businessName,
          accountStatus: s.accountStatus,
          publishedProductCount: s.products.length,
        }),
      );
      return indexable.map(s => ({
        url: `${BASE_URL}/store/${s.id}`,
        lastModified: s.updatedAt,
        changeFrequency: 'weekly' as const,
        priority: 0.7,
      }));
    } catch (err) {
      console.warn("Could not load stores for sitemap:", err);
      return [];
    }
  }

  if (id === 'formulations') {
    const rawFormulations = (await import('@/lib/data/formulations.json')).default;
    let formulationsMtime: Date | undefined;
    try {
      const fPath = path.join(/*turbopackIgnore: true*/ process.cwd(), 'src', 'lib', 'data', 'formulations.json');
      if (fs.existsSync(/*turbopackIgnore: true*/ fPath)) {
        formulationsMtime = fs.statSync(fPath).mtime;
      }
    } catch {
      formulationsMtime = undefined;
    }

    const routes: MetadataRoute.Sitemap = [
      {
        url: `${BASE_URL}/formulations`,
        ...(formulationsMtime ? { lastModified: formulationsMtime } : {}),
        changeFrequency: 'weekly',
        priority: 0.8,
      },
    ];

    for (const item of rawFormulations) {
      const slug = item.url.split('/').pop() || '';
      if (slug) {
        routes.push({
          url: `${BASE_URL}/formulations/${slug}`,
          ...(formulationsMtime ? { lastModified: formulationsMtime } : {}),
          changeFrequency: 'monthly',
          priority: 0.7,
        });
      }
    }

    return routes;
  }

  return [];
}
