import type { MetadataRoute } from 'next';
import prisma from '@/lib/db';
import { ProductStatus } from '@prisma/client';
import { getAllWholesaleDefinitions, WholesaleCategoryDefinition } from '@/lib/fragrance-collections';
import { getCatalogJsonProducts } from '@/lib/catalog-json';
import { isDeprecatedProductId } from '@/lib/product-redirects';
import { getDeletedProductIds } from '@/lib/deleted-products';
import { normalizeProductBasePriceToINR } from '@/lib/pricing';
import { normalizeProductTitle } from '@/lib/product-title';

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
  try {
    const grouped = await prisma.product.groupBy({
      by: ['category'],
      where: {
        status: ProductStatus.PUBLISHED,
        isActive: true,
        category: { not: null },
        OR: [{ sellerId: null }, { seller: { accountStatus: 'ACTIVE' } }],
      },
      _max: { updatedAt: true },
    });
    for (const row of grouped) {
      if (row.category && row._max?.updatedAt) {
        const key = row.category.toLowerCase();
        const prev = dbCategoryLatest.get(key);
        if (!prev || row._max.updatedAt > prev) {
          dbCategoryLatest.set(key, row._max.updatedAt);
        }
      }
    }
  } catch (err) {
    console.warn("Could not batch-load sitemap categories from DB:", err);
  }

  const jsonCategorySet = new Set<string>();
  for (const p of getCatalogJsonProducts() as Array<{ category?: unknown }>) {
    if (typeof p.category === 'string' && p.category.trim()) {
      jsonCategorySet.add(p.category.toLowerCase());
    }
  }

  for (const cat of definitions) {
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
    const routes: MetadataRoute.Sitemap = [];
    const seenDbIds = new Set<string>();
    const seenStrictSignatures = new Set<string>();
    const deletedIds = await getDeletedProductIds();
    const buildProductSignature = (
      title: string,
      rawImage: string | null | undefined,
      price: number,
      sellerId: string | null | undefined
    ): string => {
      const titleKey = normalizeProductTitle(title, '').trim().toLowerCase();
      if (!titleKey) return '';
      const sellerKey = sellerId || 'official';
      const imgKey = String(rawImage || '').trim().toLowerCase();
      if (imgKey && !imgKey.endsWith('/og-image.jpg')) {
        return `${titleKey}||${imgKey}||${sellerKey}`;
      }
      return `${titleKey}||${price}||${sellerKey}`;
    };

    try {
      const allDbProducts = await prisma.product.findMany({
        select: {
          id: true,
          title: true,
          imageUrl: true,
          stock: true,
          price: true,
          customerPrice: true,
          source: true,
          wholesaleTiers: true,
          status: true,
          isActive: true,
          sellerId: true,
          seller: { select: { accountStatus: true } },
          updatedAt: true,
        },
        orderBy: [{ stock: 'desc' }, { createdAt: 'asc' }],
      });

      for (const product of allDbProducts) {
        seenDbIds.add(product.id);
        const effectiveInrPrice = normalizeProductBasePriceToINR(product);
        const isPublic =
          product.status === ProductStatus.PUBLISHED &&
          product.isActive !== false &&
          effectiveInrPrice > 0 &&
          (product.sellerId === null || product.seller?.accountStatus === 'ACTIVE');

        if (!isPublic || isDeprecatedProductId(product.id) || deletedIds.has(String(product.id))) {
          continue;
        }
        const sig = buildProductSignature(
          String(product.title || ''),
          product.imageUrl,
          effectiveInrPrice,
          product.sellerId
        );
        if (sig) {
          if (seenStrictSignatures.has(sig)) continue;
          seenStrictSignatures.add(sig);
        }
        routes.push({
          url: `${BASE_URL}/products/${product.id}`,
          lastModified: product.updatedAt,
          changeFrequency: 'weekly',
          priority: 0.8,
        });
      }
    } catch (err) {
      console.warn("Could not load dynamic products for sitemap:", err);
    }

    // Fallback: append valid, buyable, non-duplicate products from products.json
    for (const p of getCatalogJsonProducts() as any[]) {
      const pid = String(p.id);
      if (seenDbIds.has(pid) || isDeprecatedProductId(pid) || deletedIds.has(pid)) continue;
      const rawPrice = typeof p.price === 'number' ? p.price : parseFloat(p.price || '0');
      if (p.isQuoteOnly === true || isNaN(rawPrice) || rawPrice <= 0) continue;

      const sig = buildProductSignature(
        String(p.name || p.title || ''),
        p.image || p.imageUrl,
        rawPrice,
        null
      );
      if (sig) {
        if (seenStrictSignatures.has(sig)) continue;
        seenStrictSignatures.add(sig);
      }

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
    const routes: MetadataRoute.Sitemap = [
      {
        url: `${BASE_URL}/formulations`,
        changeFrequency: 'weekly',
        priority: 0.8,
      },
    ];

    for (const item of rawFormulations) {
      const slug = item.url.split('/').pop() || '';
      if (slug) {
        routes.push({
          url: `${BASE_URL}/formulations/${slug}`,
          changeFrequency: 'monthly',
          priority: 0.7,
        });
      }
    }

    return routes;
  }

  return [];
}
