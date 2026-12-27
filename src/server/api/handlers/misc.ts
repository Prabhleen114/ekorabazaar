import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import prisma from '@/lib/db';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { findCatalogJsonProductById, getCatalogJsonProducts } from '@/lib/catalog-json';
import { getDeletedProductIds } from '@/lib/deleted-products';
import { isDeprecatedProductId } from '@/lib/product-redirects';
import { DEPARTMENTS } from '@/lib/taxonomy';
import { getAllWholesaleDefinitions } from '@/lib/fragrance-collections';
import { isHeldOrRestrictedAuditItem } from '@/lib/catalogue-audit';
import {
  sanitizeSearchQuery,
  expandQueryTokens,
  expandQueryTokenGroups,
  scoreProduct,
  autocorrectTokenGroups,
} from '@/lib/search';
import {
  computeCatalogFacets,
  filterAndSortCatalogProducts,
  ProductFilterParams,
  toProductCardDto,
} from '@/lib/product-filters';
import { getUnifiedCatalog } from '@/lib/catalog';
import { getPublicOrigin } from '@/lib/redirect';
import { getSession } from '@/lib/session';
import { validateBody, ValidateCouponSchema } from '@/lib/validation';
import {
  normalizeCouponCode,
  validateCouponEligibility,
} from '@/lib/coupons';
import { ProductStatus, Prisma } from '@prisma/client';
import { normalizeProductBasePriceToINR } from '@/lib/pricing';
import { normalizeProductTitle } from '@/lib/product-title';
import { RouteContext } from '../types';

// ==========================================
// 1. EVENTS HANDLER
// ==========================================
export async function handleEvents(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = rateLimit(`events:${ip}`, { limit: 60, windowMs: 60000 });
    if (!limitResult.success) {
      return NextResponse.json(
        { error: 'Too many event requests' },
        { status: 429, headers: { 'Retry-After': String(limitResult.reset) } }
      );
    }

    let body: any = null;
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('application/json') || contentType.includes('text/plain')) {
      const text = await req.text();
      if (text.length > 16384) {
        return NextResponse.json({ error: 'Event payload too large' }, { status: 413 });
      }
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          return NextResponse.json({ error: 'Invalid JSON event payload' }, { status: 400 });
        }
      }
    }

    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Empty event payload' }, { status: 400 });
    }

    const eventName = String(body.eventName || body.event_name || 'unknown_event').trim().slice(0, 64);
    const sessionId = String(body.sessionId || body.session_id || 'ses_anonymous').trim().slice(0, 128);
    const productId = body.productId || body.product_id ? String(body.productId || body.product_id).slice(0, 100) : null;
    const session = await getSession();
    const userId = session?.userId || null;
    const metadata = body.metadata && typeof body.metadata === 'object' ? body.metadata : body;

    let createdId: string | null = null;

    try {
      const created = await prisma.event.create({
        data: {
          eventName,
          sessionId,
          userId: userId || null,
          productId: productId || null,
          metadata: metadata,
        },
        select: { id: true },
      });
      createdId = created.id.toString();
    } catch (dbError: any) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[API /api/events DB Persistence Notice]:', dbError.message || dbError);
      }
    }

    return NextResponse.json({
      success: true,
      eventId: createdId,
      receivedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('Error processing event beacon:', err);
    return NextResponse.json({ error: 'Failed to log event' }, { status: 500 });
  }
}

// ==========================================
// 3. TRENDING HANDLER
// ==========================================
export async function handleTrending() {
  try {
    const clientEmail = process.env.GA_CLIENT_EMAIL;
    const privateKey = process.env.GA_PRIVATE_KEY?.replace(/\\n/g, '\n');
    const propertyId = process.env.GA4_PROPERTY_ID;

    if (clientEmail && privateKey && propertyId) {
      try {
        const { BetaAnalyticsDataClient } = await import('@google-analytics/data');
        const analyticsDataClient = new BetaAnalyticsDataClient({
          credentials: {
            client_email: clientEmail,
            private_key: privateKey,
          },
        });

        const [response] = await analyticsDataClient.runReport({
          property: `properties/${propertyId}`,
          dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }],
          dimensions: [{ name: 'pagePath' }],
          metrics: [{ name: 'screenPageViews' }],
          dimensionFilter: {
            filter: {
              fieldName: 'pagePath',
              stringFilter: { matchType: 'BEGINS_WITH', value: '/products/' },
            },
          },
          limit: 8,
        });

        const trendingPaths =
          response.rows?.map((row: any) => row.dimensionValues?.[0].value) || [];
        const trendingIds = trendingPaths
          .map((p: any) => p?.replace('/products/', '').split('?')[0])
          .filter(Boolean);

        const deletedIds = await getDeletedProductIds();
        const isLiveCatalogItem = (p: any) => {
          const pid = String(p?.id ?? '');
          return Boolean(pid && !deletedIds.has(pid) && !isDeprecatedProductId(pid));
        };

        if (trendingIds.length > 0) {
          const matched = trendingIds
            .map((id: string) => findCatalogJsonProductById(id))
            .filter((p: any): p is NonNullable<typeof p> => Boolean(p) && isLiveCatalogItem(p));
          if (matched.length >= 4) {
            return NextResponse.json(
              { trending: matched.slice(0, 6) },
              {
                headers: {
                  'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400',
                },
              }
            );
          }
        }
      } catch (gaError) {
        console.warn(
          'GA4 Analytics Data API query failed, falling back to curated bestsellers:',
          gaError
        );
      }
    }

    const deletedIds = await getDeletedProductIds();
    const isLiveFallbackItem = (p: any) => {
      const pid = String(p?.id ?? '');
      return Boolean(pid && !deletedIds.has(pid) && !isDeprecatedProductId(pid));
    };

    const fallbackIds = ['790', '904', '907', '905', '909', '910'];
    let curated = fallbackIds
      .map((id) => findCatalogJsonProductById(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p) && isLiveFallbackItem(p));
    if (curated.length < 4) {
      curated = getCatalogJsonProducts().filter(isLiveFallbackItem).slice(0, 6);
    }

    return NextResponse.json(
      { trending: curated.slice(0, 6) },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400',
        },
      }
    );
  } catch (_error: any) {
    return NextResponse.json(
      { trending: getCatalogJsonProducts().slice(0, 6) },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
        },
      }
    );
  }
}

// ==========================================
// 4. SEARCH SUGGESTIONS HANDLER
// ==========================================
export interface SuggestionItem {
  type: 'product' | 'category' | 'trending';
  label: string;
  href: string;
  category?: string;
  price?: number;
  image?: string;
  badge?: string;
  score?: number;
}

const TRENDING_B2B_SEARCHES: SuggestionItem[] = [
  { type: 'trending', label: 'Soy Wax 464 & Candle Wicks', href: '/wholesale/candle-making-supplies', badge: 'Candle Supply' },
  { type: 'trending', label: 'Cosmetic Actives, Emulsifiers & Preservatives', href: '/wholesale/cosmetic-formulation-actives', badge: 'Formulation' },
  { type: 'trending', label: 'Raw Butters & Carrier Oils', href: '/wholesale/raw-butters-carrier-oils', badge: 'Botanicals' },
  { type: 'trending', label: 'Fine Fragrances & Perfume Bases', href: '/wholesale/perfumery-raw-materials', badge: 'Perfumery' },
  { type: 'trending', label: 'Eco-Resin, Gypsum & Tray Moulds', href: '/wholesale/eco-resin-stone-moulds', badge: 'Resin & Stone' },
  { type: 'trending', label: 'Metal Urlis, Glass Jars & Packaging', href: '/wholesale/decor-accessories', badge: 'Packaging' },
];

const globalForSuggestions = globalThis as unknown as {
  __ekoraSearchSuggestionCache?: WeakMap<object, SuggestionItem[]>;
};

function getSuggestionCacheMap(): WeakMap<object, SuggestionItem[]> {
  if (!globalForSuggestions.__ekoraSearchSuggestionCache) {
    globalForSuggestions.__ekoraSearchSuggestionCache = new WeakMap();
  }
  return globalForSuggestions.__ekoraSearchSuggestionCache;
}

export function invalidateSearchSuggestionCache(): void {
  globalForSuggestions.__ekoraSearchSuggestionCache = new WeakMap();
}

const CATEGORY_SUGGESTIONS: SuggestionItem[] = (() => {
  const seenHrefs = new Set<string>();
  const items: SuggestionItem[] = [];
  for (const dept of DEPARTMENTS) {
    for (const sub of dept.subcategories) {
      const href = '/shop?category=' + encodeURIComponent(sub);
      if (!seenHrefs.has(href)) {
        seenHrefs.add(href);
        items.push({
          type: 'category',
          label: sub,
          href,
          category: dept.name,
          score: 12,
        });
      }
    }
  }
  for (const col of getAllWholesaleDefinitions()) {
    if (col.isTaxonomyGrowth) {
      const href = '/wholesale/' + col.slug;
      if (!seenHrefs.has(href)) {
        seenHrefs.add(href);
        items.push({
          type: 'category',
          label: col.label,
          href,
          category: col.auditDomain || 'Wholesale Collection',
          badge: 'Collection',
          score: 13,
        });
      }
    }
  }
  for (const [label, queryUrl, group] of [
    ['Calvin Klein (CK) Inspired Fine Fragrances', '/shop?category=Fine%20Fragrances&house=Calvin%20Klein', 'Fine Fragrances'],
    ['Bvlgari / Bulgari Inspired Fine Fragrances', '/shop?category=Fine%20Fragrances&house=Bvlgari', 'Fine Fragrances'],
    ['Dior Inspired Fine Fragrances', '/shop?category=Fine%20Fragrances&house=Dior', 'Fine Fragrances'],
    ['Chanel Inspired Fine Fragrances', '/shop?category=Fine%20Fragrances&house=Chanel', 'Fine Fragrances'],
    ['Gucci Inspired Fine Fragrances', '/shop?category=Fine%20Fragrances&house=Gucci', 'Fine Fragrances'],
    ['Burberry Inspired Fine Fragrances', '/shop?category=Fine%20Fragrances&house=Burberry', 'Fine Fragrances'],
    ['Body Butter Bases & Raw Butters', '/shop?category=Raw%20Butters%20%26%20Carrier%20Oils,Skincare%20%26%20Body%20Bases&q=butter', 'Personal Care'],
    ['Soap Cutters & Wire Slicers', '/wholesale/soap-making-tools', 'Tools & Machinery'],
    ['Reed Diffuser Bases, Bottles & Sticks', '/wholesale/diffuser-bottles-reed-sticks', 'Fragrance & Perfumery'],
    ['Cold Process Tested Fragrance Oils', '/shop?category=Fragrance%20Oils&compat=cp-tested', 'Fragrance & Perfumery'],
    ['Verified Food-Contact Baking & Chocolate Moulds', '/shop?auditDomain=Moulds&compat=food-contact', 'Moulds & Casting'],
  ] as const) {
    if (!seenHrefs.has(queryUrl)) {
      seenHrefs.add(queryUrl);
      items.push({
        type: 'category',
        label,
        href: queryUrl,
        category: group,
        badge: 'Collection',
        score: 14,
      });
    }
  }
  return items;
})();

/**
 * Builds the autocomplete suggestion index from the unified, deletion-filtered
 * catalog and memoizes by catalog array reference so admin deletions/rejections
 * are excluded immediately upon cache invalidation.
 */
async function buildSuggestionIndex(): Promise<SuggestionItem[]> {
  const { catalog } = await getUnifiedCatalog();
  const cacheMap = getSuggestionCacheMap();
  const cached = cacheMap.get(catalog);
  if (cached) {
    return cached;
  }

  const entries: SuggestionItem[] = [...CATEGORY_SUGGESTIONS];
  const seen = new Set<string>();

  for (const p of catalog) {
    const id = String(p.id);
    if (isDeprecatedProductId(id) || isHeldOrRestrictedAuditItem(id)) continue;
    const rawName = (p.name || '').trim();
    const name = rawName ? normalizeProductTitle(rawName) : '';
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    entries.push({
      type: 'product',
      label: name,
      href: '/products/' + id,
      category: p.category || undefined,
      price: typeof p.price === 'number' ? p.price : undefined,
      image: p.image || undefined,
      score: 5,
    });
  }

  cacheMap.set(catalog, entries);
  return entries;
}

export async function handleSearchSuggestions(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = rateLimit(`suggest:${ip}`, { limit: 90, windowMs: 60000 });
    if (!limitResult.success) {
      return NextResponse.json(
        { suggestions: [], trending: TRENDING_B2B_SEARCHES, error: 'Rate limit exceeded' },
        { status: 429, headers: { 'Retry-After': String(limitResult.reset) } }
      );
    }

    const { searchParams } = new URL(req.url);
    const rawQ = searchParams.get('q');

    const normalized = sanitizeSearchQuery(rawQ);

    if (!normalized || normalized.length < 2) {
      return NextResponse.json(
        { suggestions: [], trending: TRENDING_B2B_SEARCHES },
        { headers: { 'Cache-Control': 'public, s-maxage=300' } }
      );
    }

    const query = normalized.substring(0, 150).toLowerCase();
    const tokenGroups = expandQueryTokenGroups(query);
    const tokens = expandQueryTokens(query);

    const [index, deletedIds] = await Promise.all([
      buildSuggestionIndex(),
      getDeletedProductIds(),
    ]);

    const scored: Array<{ entry: SuggestionItem; score: number }> = [];

    for (const entry of index) {
      if (entry.type === 'product') {
        const pid = entry.href.replace('/products/', '');
        if (deletedIds.has(pid) || isDeprecatedProductId(pid)) continue;
      }
      const label = entry.label.toLowerCase();
      const cat = (entry.category || '').toLowerCase();

      const matchesAll = tokenGroups.every((group) =>
        group.some((token) => label.includes(token) || cat.includes(token))
      );

      if (!matchesAll) continue;

      let score = 0;

      if (label.startsWith(query)) score += 120;
      else if (label.includes(query)) score += 70;

      if (cat.includes(query)) score += 30;

      for (const token of tokens) {
        if (token.length < 2) continue;
        if (label.startsWith(token)) score += 25;
        else if (label.includes(token)) score += 10;
        if (cat.includes(token)) score += 8;
      }

      if (entry.type === 'category' && score > 0) score += 10;

      if (score > 0) {
        scored.push({ entry, score: score + (entry.score || 0) });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const topSuggestions = scored.slice(0, 8).map((s) => s.entry);

    try {
      const conditions: any[] = [
        Prisma.sql`p.status = 'PUBLISHED'`,
        Prisma.sql`p."isActive" = true`,
        Prisma.sql`(p."sellerId" IS NULL OR s."accountStatus" = 'ACTIVE')`,
      ];

      for (const group of tokenGroups) {
        const groupConds: any[] = [];
        for (const token of group) {
          const likePattern = `%${token}%`;
          groupConds.push(Prisma.sql`p.title ILIKE ${likePattern}`);
          if (token.length >= 4) {
            groupConds.push(Prisma.sql`strict_word_similarity(${token}, p.title) > 0.32`);
          }
        }
        if (groupConds.length > 0) {
          conditions.push(Prisma.sql`(${Prisma.join(groupConds, ' OR ')})`);
        }
      }

      const whereClause = Prisma.join(conditions, ' AND ');
      const dbMatchesRaw = await prisma.$queryRaw<any[]>`
        SELECT p.id, p.title, p.category, p.price, p."customerPrice", p."imageUrl", LEFT(p.description, 200) as description,
               strict_word_similarity(${normalized}, p.title) as db_score
        FROM "Product" p
        LEFT JOIN "Seller" s ON p."sellerId" = s.id
        WHERE ${whereClause}
        ORDER BY strict_word_similarity(${normalized}, p.title) DESC
        LIMIT 25
      `;

      const dbMatches = dbMatchesRaw.filter((row) => {
        const pid = String(row?.id ?? '');
        return Boolean(pid && !deletedIds.has(pid) && !isDeprecatedProductId(pid) && !isHeldOrRestrictedAuditItem(pid));
      });

      const dbTitles = dbMatches.map((p) => p.title || '');
      const correctedTokenGroups =
        dbTitles.length > 0 ? autocorrectTokenGroups(tokenGroups, dbTitles) : tokenGroups;

      const scoredDbMatches = dbMatches.map((p) => {
        const prod = {
          name: normalizeProductTitle(p.title),
          category: p.category,
          description: p.description || '',
          inStock: true,
        };
        return {
          row: p,
          score:
            scoreProduct(prod, normalized, correctedTokenGroups) +
            (p.db_score ? Number(p.db_score) * 100 : 0),
        };
      });
      scoredDbMatches.sort((a, b) => b.score - a.score);

      for (const { row } of scoredDbMatches.slice(0, 5)) {
        const productHref = '/products/' + row.id;
        if (!topSuggestions.some((s) => s.href === productHref)) {
          topSuggestions.push({
            type: 'product',
            label: normalizeProductTitle(row.title),
            href: productHref,
            category: row.category || undefined,
            price: Math.round(normalizeProductBasePriceToINR(row)),
            image: row.imageUrl || undefined,
            score: 0,
          });
        }
      }
    } catch (e) {
      console.error('DB suggestion query error:', e);
    }

    const seen = new Set<string>();
    const suggestions: SuggestionItem[] = [];
    for (const entry of topSuggestions.slice(0, 8)) {
      if (!seen.has(entry.href)) {
        seen.add(entry.href);
        suggestions.push({
          type: entry.type,
          label: entry.label,
          href: entry.href,
          category: entry.category,
          price: entry.price,
          image: entry.image,
          badge: entry.badge,
        });
      }
    }

    return NextResponse.json(
      { suggestions, trending: TRENDING_B2B_SEARCHES, query: normalized },
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600' } }
    );
  } catch (error) {
    console.error('Search suggestions error:', error);
    return NextResponse.json(
      { suggestions: [], trending: TRENDING_B2B_SEARCHES },
      { status: 500 }
    );
  }
}

// ==========================================
// 5. DOCS HANDLER
// ==========================================
const ALLOWED_DOC_TYPES: Record<string, string> = {
  coa: 'Certificate of Analysis (COA)',
  tds: 'Technical Data Sheet (TDS)',
  msds: 'Material Safety Data Sheet (MSDS / SDS)',
  ifra: 'IFRA 51st Amendment Conformity Certificate',
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getTrustedDocUrl(rawUrl: unknown, reqUrl: string): URL | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('//') || trimmed.includes('\\')) return null;

  if (trimmed.startsWith('/')) {
    try {
      return new URL(trimmed, reqUrl);
    } catch {
      return null;
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;

    const trustedOrigins = new Set<string>([
      'https://www.ekorabazaar.in',
      'https://ekorabazaar.in',
    ]);

    if (process.env.NEXT_PUBLIC_APP_URL) {
      try {
        trustedOrigins.add(new URL(process.env.NEXT_PUBLIC_APP_URL).origin);
      } catch {}
    }

    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        trustedOrigins.add(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin);
      } catch {}
    }

    if (trustedOrigins.has(parsed.origin)) {
      return parsed;
    }
  } catch {
    return null;
  }

  return null;
}

function buildHtmlResponse(
  docTitle: string,
  docType: string,
  productName: string,
  productId: string,
  productCategory: string
): NextResponse {
  const safeDocTitle = escapeHtml(docTitle);
  const safeProductName = escapeHtml(productName);
  const safeProductId = escapeHtml(productId);
  const safeProductCategory = escapeHtml(productCategory);

  const safeProductHref = /^[a-zA-Z0-9_\-]+$/.test(productId)
    ? `/products/${encodeURIComponent(productId)}`
    : '/shop';

  const waQuery = encodeURIComponent(
    `Hi, I would like to request batch technical documentation for ${productName} (SKU: ${productId})`
  );
  const mailSubject = encodeURIComponent(`Batch Document Request - ${productName}`);
  const mailBody = encodeURIComponent(
    `Product ID: ${productId}\nDocument Type: ${docType.toUpperCase()}\nBusiness Name:\nOrder ID (if placed):`
  );

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeDocTitle} Status - ${safeProductName} | Ekora Bazaar</title>
  <meta name="robots" content="noindex, nofollow">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1f2937; line-height: 1.6; padding: 40px 20px; background: #faf8f5; margin: 0; }
    .container { max-width: 640px; margin: 40px auto; background: #ffffff; border: 1px solid #e7e3dc; border-radius: 16px; padding: 36px; box-shadow: 0 4px 20px rgba(0,0,0,0.04); }
    .badge { display: inline-block; background: #fef3c7; color: #92400e; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 16px; }
    h1 { font-size: 22px; font-weight: 700; color: #111827; margin: 0 0 8px; }
    .meta-box { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px 18px; margin: 20px 0; font-size: 13px; }
    .meta-row { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .meta-row:last-child { margin-bottom: 0; }
    .meta-label { color: #6b7280; font-weight: 500; }
    .meta-val { color: #111827; font-weight: 600; }
    p { font-size: 14px; color: #4b5563; margin: 16px 0; }
    .notice { background: #fdfbf7; border-left: 3px solid #d9531e; padding: 12px 16px; border-radius: 4px; font-size: 13px; color: #4b5563; margin: 20px 0; }
    .actions { display: flex; gap: 12px; margin-top: 24px; flex-wrap: wrap; }
    .btn-primary { background: #d9531e; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 600; display: inline-block; }
    .btn-secondary { background: #f3f4f6; color: #1f2937; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-size: 13px; font-weight: 600; display: inline-block; }
    .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #9ca3af; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <span class="badge">Document Verification</span>
    <h1>${safeDocTitle}</h1>

    <div class="meta-box">
      <div class="meta-row">
        <span class="meta-label">Product / Material:</span>
        <span class="meta-val">${safeProductName}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">SKU / ID:</span>
        <span class="meta-val">${safeProductId}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Category:</span>
        <span class="meta-val">${safeProductCategory}</span>
      </div>
    </div>

    <div class="notice">
      <strong>Verification Policy:</strong> To ensure complete chemical and regulatory integrity, Ekora Bazaar provides verified, batch-specific documentation (including COA, Technical Data Sheets, and MSDS) directly with wholesale dispatch or upon commercial order verification. We do not generate synthetic or generic test data online.
    </div>

    <p>
      If you require lot-specific testing records, IFRA conformity thresholds, or technical formulation specifications for an active commercial order or bulk evaluation, please submit your inquiry directly to our verification desk:
    </p>

    <div class="actions">
      <a href="https://wa.me/919041500605?text=${waQuery}" class="btn-primary" target="_blank" rel="noopener noreferrer">Request via WhatsApp</a>
      <a href="mailto:ekorabazaar@gmail.com?subject=${mailSubject}&amp;body=${mailBody}" class="btn-secondary">Email Support</a>
      <a href="${safeProductHref}" class="btn-secondary">Back to Product</a>
    </div>

    <div class="footer">
      Ekora Bazaar B2B Sourcing Desk &bull; www.ekorabazaar.in
    </div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export async function handleDocs(req: NextRequest, { params }: RouteContext) {
  const ip = getClientIp(req);
  const limitResult = rateLimit(`docs:${ip}`, { limit: 60, windowMs: 60000 });
  if (!limitResult.success) {
    return NextResponse.json(
      { error: 'Too many document requests' },
      { status: 429, headers: { 'Retry-After': String(limitResult.reset) } }
    );
  }

  const { slug, type } = await params;

  const rawType = (type || '').toLowerCase().trim();
  if (!Object.prototype.hasOwnProperty.call(ALLOWED_DOC_TYPES, rawType)) {
    return buildHtmlResponse(
      'Technical Compliance Document',
      'DOC',
      'Document Not Found',
      'N/A',
      'Wholesale Raw Materials'
    );
  }

  const docType = rawType;
  const docTitle = ALLOWED_DOC_TYPES[docType];

  const rawSlug = (slug || '').replace(/\.pdf$/i, '').trim();
  const isValidSlug = Boolean(rawSlug && rawSlug.length <= 120 && !/[<>'"\\;`]/i.test(rawSlug));

  if (!isValidSlug) {
    return buildHtmlResponse(
      docTitle,
      docType,
      'Product Not Found',
      'Invalid Request',
      'Wholesale Raw Materials'
    );
  }

  const cleanSlug = rawSlug;

  let product: { id: string; name: string; category?: string; documentUrls?: any } | null = null;

  try {
    const dbProduct = await prisma.product.findUnique({
      where: { id: cleanSlug },
      select: { id: true, title: true, category: true, status: true },
    });
    if (dbProduct && dbProduct.status === ProductStatus.PUBLISHED) {
      product = {
        id: dbProduct.id,
        name: normalizeProductTitle(dbProduct.title),
        category: dbProduct.category || 'Wholesale Raw Materials',
        documentUrls: (dbProduct as any).documentUrls || null,
      };
    }
  } catch {}

  if (!product) {
    const staticItem = (getCatalogJsonProducts() as any[]).find(
      (p) =>
        String(p.id) === cleanSlug ||
        p.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-') === cleanSlug
    );
    if (staticItem) {
      product = {
        id: String(staticItem.id),
        name: normalizeProductTitle(staticItem.name || staticItem.title || 'Raw Material'),
        category: staticItem.category || 'Wholesale Raw Materials',
        documentUrls: staticItem.documentUrls || staticItem.documents || null,
      };
    }
  }

  if (
    product &&
    product.documentUrls &&
    typeof product.documentUrls === 'object' &&
    Object.prototype.hasOwnProperty.call(product.documentUrls, docType)
  ) {
    const candidateUrl = product.documentUrls[docType];
    const trustedUrl = getTrustedDocUrl(candidateUrl, getPublicOrigin(req));

    if (trustedUrl) {
      return NextResponse.redirect(trustedUrl);
    }
  }

  const productName = product ? product.name : cleanSlug.replace(/-/g, ' ');
  const productId = product ? product.id : cleanSlug;
  const productCategory = product?.category || 'Craft & Cosmetic Raw Materials';

  return buildHtmlResponse(docTitle, docType, productName, productId, productCategory);
}

// ==========================================
// 6. APPLY HANDLER
// ==========================================
export async function handleApply(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = rateLimit(`apply:${ip}`, { limit: 5, windowMs: 60000 });
    if (!limitResult.success) {
      return NextResponse.json(
        {
          error: `Too many submissions. Please wait ${limitResult.reset} seconds before trying again.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(limitResult.reset) },
        }
      );
    }

    const body = await req.json();
    const { name, handle, category, description, email, isCreator, isWholesale, source } = body;

    if (source === 'why-ekora-page') {
      if (!email) {
        return NextResponse.json({ error: 'Email is required' }, { status: 400 });
      }
    } else if (source === 'contact-page') {
      if (!name || !email || !description) {
        return NextResponse.json({ error: 'Name, email, and message are required' }, { status: 400 });
      }
    } else {
      if (!name || !handle || !category) {
        return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
      }
    }

    const leadData = {
      id: `app_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      name: typeof name === 'string' ? name.trim().slice(0, 120) : 'N/A',
      handle: typeof handle === 'string' ? handle.trim().slice(0, 120) : 'N/A',
      category: typeof category === 'string' ? category.trim().slice(0, 120) : 'N/A',
      description: typeof description === 'string' ? description.trim().slice(0, 2000) : 'N/A',
      email: typeof email === 'string' ? email.trim().slice(0, 254) : 'N/A',
      isCreator: isCreator !== undefined ? Boolean(isCreator) : true,
      isWholesale: isWholesale !== undefined ? Boolean(isWholesale) : false,
      source: typeof source === 'string' ? source.trim().slice(0, 64) : 'start-selling-page',
      timestamp: new Date().toISOString(),
    };

    // Persist submission durably in PostgreSQL instead of ephemeral filesystem
    try {
      await prisma.event.create({
        data: {
          eventName: leadData.source === 'contact-page' ? 'contact_inquiry' : 'seller_lead_apply',
          sessionId: leadData.id,
          metadata: leadData as any,
        },
      });
    } catch (dbErr) {
      console.error('Failed to persist application/inquiry in PostgreSQL:', dbErr);
    }

    const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '465');
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;

    if (smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        });

        const subject = `New Ekora Application: ${leadData.name || leadData.email}`;
        const textContent = `
New Application Received:
---------------------------
Source: ${leadData.source}
Name: ${leadData.name}
Instagram: ${leadData.handle}
Category: ${leadData.category}
Email: ${leadData.email}
Creator Interest: ${leadData.isCreator ? 'Yes' : 'No'}
Wholesale Interest: ${leadData.isWholesale ? 'Yes' : 'No'}
Description: ${leadData.description}
Timestamp: ${leadData.timestamp}
        `;

        await transporter.sendMail({
          from: `"Ekora Forms" <${smtpUser}>`,
          to: process.env.CONTACT_INQUIRY_EMAIL || process.env.ORDERS_SUPPORT_EMAIL || 'orders@ekorabazaar.in',
          subject: subject,
          text: textContent,
        });
      } catch (mailErr) {
        console.error('Nodemailer failed to send email:', mailErr);
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error('Application API error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ==========================================
// 7. PRODUCTS CATALOG HANDLER
// ==========================================
export async function handleProducts(req: NextRequest) {
  const ip = getClientIp(req);
  const limitResult = rateLimit(`products:${ip}`, { limit: 120, windowMs: 60000 });
  if (!limitResult.success) {
    return NextResponse.json(
      { error: 'Too many catalog requests' },
      { status: 429, headers: { 'Retry-After': String(limitResult.reset) } }
    );
  }

  const { searchParams } = new URL(req.url);

  const filterParams: ProductFilterParams = {
    q: searchParams.get('q'),
    category: searchParams.get('category'),
    department: searchParams.get('department'),
    discipline: searchParams.get('discipline'),
    auditDomain: searchParams.get('auditDomain') || searchParams.get('domain'),
    subdomain: searchParams.get('subdomain'),
    cue: searchParams.get('cue'),
    audience: searchParams.get('audience'),
    season: searchParams.get('season'),
    style: searchParams.get('style'),
    baseType: searchParams.get('baseType'),
    scentFormat: searchParams.get('scentFormat'),
    house: searchParams.get('house'),
    scentFamily: searchParams.get('scentFamily') || searchParams.get('family'),
    compat: searchParams.get('compat'),
    priceOption: searchParams.get('priceOption'),
    minPrice: searchParams.get('minPrice'),
    maxPrice: searchParams.get('maxPrice'),
    inStockOnly: searchParams.get('inStockOnly'),
    sort: searchParams.get('sort') || searchParams.get('sortBy') || searchParams.get('order'),
    page: searchParams.get('page') || '1',
    limit: searchParams.get('limit') || '48',
  };

  const { catalog: allProducts } = await getUnifiedCatalog();

  const result = filterAndSortCatalogProducts(allProducts, filterParams);
  const facets = computeCatalogFacets(allProducts, filterParams);
  const cardItems = result.items.map(toProductCardDto);
  const normalizedQ = sanitizeSearchQuery(filterParams.q);
  const searchTokens = normalizedQ ? expandQueryTokens(normalizedQ) : [];
  const hasSearch = Boolean(normalizedQ);
  const hasMore = result.page * result.limit < result.total;

  return NextResponse.json(
    {
      items: cardItems,
      products: cardItems,
      total: result.total,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
        hasMore,
      },
      facets,
      activeFilters: filterParams,
      meta: {
        query: normalizedQ,
        tokens: searchTokens,
        hasSearch,
      },
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600',
      },
    }
  );
}

// ==========================================
// 8. COUPONS VALIDATE HANDLER
// ==========================================
export async function handleCouponsValidate(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = rateLimit(`coupon:${ip}`, { limit: 20, windowMs: 60000 });
    if (!limitResult.success) {
      return NextResponse.json(
        {
          valid: false,
          error: `Too many coupon attempts. Please wait ${limitResult.reset} seconds.`,
        },
        { status: 429, headers: { 'Retry-After': String(limitResult.reset) } }
      );
    }

    const rawBody = await req.json();
    const validation = validateBody(ValidateCouponSchema, rawBody);
    if (!validation.success) {
      return NextResponse.json({ valid: false, error: validation.error }, { status: 400 });
    }

    const { code } = validation.data;
    const normalizedCode = normalizeCouponCode(code);

    let subtotalPaise = 0;
    if (validation.data.subtotalPaise !== undefined) {
      subtotalPaise = Math.round(validation.data.subtotalPaise);
    } else if (validation.data.subtotal !== undefined) {
      subtotalPaise = Math.round(validation.data.subtotal * 100);
    }

    const coupon = await prisma.coupon.findUnique({
      where: { code: normalizedCode },
    });

    if (!coupon) {
      return NextResponse.json(
        { valid: false, error: 'Invalid coupon code. Please check and try again.' },
        { status: 404 }
      );
    }

    let customerUsageCount = 0;
    const session = await getSession();
    if (session?.userId) {
      customerUsageCount = await prisma.couponUsage.count({
        where: { couponId: coupon.id, userId: session.userId },
      });
    }

    const eligibility = validateCouponEligibility(coupon, {
      subtotalPaise,
      usageCountForCustomer: session?.userId ? customerUsageCount : undefined,
    });

    if (!eligibility.valid) {
      return NextResponse.json({ valid: false, error: eligibility.error }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      coupon: {
        id: coupon.id,
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmountPaise: eligibility.discountPaise,
        discountAmountRupees: eligibility.discountPaise / 100,
        minOrderAmount: coupon.minOrderAmount,
        maxDiscountAmount: coupon.maxDiscountAmount,
      },
    });
  } catch (error: any) {
    console.error('Coupon validation error:', error);
    return NextResponse.json(
      { valid: false, error: 'Unable to validate coupon at this time.' },
      { status: 500 }
    );
  }
}
