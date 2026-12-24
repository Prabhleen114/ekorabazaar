import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { ProductStatus } from "@prisma/client";
import { getCatalogJsonProducts } from "@/lib/catalog-json";
import { getDeletedProductIds } from "@/lib/deleted-products";
import { isDeprecatedProductId, getCanonicalProductId } from "@/lib/product-redirects";
import { normalizeProductBasePriceToINR } from "@/lib/pricing";
import { normalizeProductTitle } from "@/lib/product-title";
import { resolveCleanProductDescription } from "@/lib/product-description";
import { normalizeImageSrc } from "@/lib/image-optimization";
import { calculateWeightBasedShipping, resolveItemUnitWeightKg } from "@/lib/shipping";
import fs from "fs";
import path from "path";

export const revalidate = 3600;

const BASE_URL = "https://ekorabazaar.in";

function escapeXml(unsafe: string): string {
  return String(unsafe || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function stripControlChars(str: string): string {
  return String(str || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

function resolveFeedImageUrl(rawImg: string | null | undefined): string {
  const fallback = `${BASE_URL}/images/base-bottle.webp`;
  const img = (rawImg || "").trim();
  if (!img) return `${BASE_URL}/og-image.jpg`;
  if (img.startsWith("http://") || img.startsWith("https://")) return img;
  if (img.startsWith("/")) {
    const clean = decodeURIComponent(img.split("?")[0]).replace(/^\/+/, "");
    if (!clean.startsWith("images/")) {
      return `${BASE_URL}${normalizeImageSrc(img)}`;
    }
    const relImg = clean.slice("images/".length);
    const imagesRoot = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "images");
    const dp = path.join(/*turbopackIgnore: true*/ imagesRoot, relImg);
    const webp = dp.replace(/\.png$/i, ".webp");
    if (fs.existsSync(dp) || fs.existsSync(webp)) {
      return `${BASE_URL}${normalizeImageSrc(img)}`;
    }
    return fallback;
  }
  return `${BASE_URL}/og-image.jpg`;
}

export async function GET() {
  const seenIds = new Set<string>();
  const excludedDbIds = new Set<string>();
  const deletedIds = await getDeletedProductIds();
  const feedItems: Array<{
    id: string;
    title: string;
    description: string;
    link: string;
    imageLink: string;
    availability: "in_stock" | "out_of_stock";
    priceInr: number;
    shippingInr: number;
    brand: string;
    productType: string;
  }> = [];

  try {
    const dbProducts = await prisma.product.findMany({
      where: {
        status: ProductStatus.PUBLISHED,
        isActive: true,
        price: { gt: 0 },
        OR: [{ sellerId: null }, { seller: { accountStatus: "ACTIVE" } }],
      },
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        price: true,
        customerPrice: true,
        source: true,
        status: true,
        isActive: true,
        stock: true,
        weightKg: true,
        imageUrl: true,
        sellerId: true,
        seller: { select: { brandName: true, accountStatus: true } },
      },
      orderBy: [{ stock: "desc" }, { updatedAt: "desc" }],
    });

    const nonLiveRows = await prisma.product.findMany({
      where: {
        OR: [
          { status: { not: ProductStatus.PUBLISHED } },
          { isActive: false },
          { price: { lte: 0 } },
          { seller: { accountStatus: { not: "ACTIVE" } } },
        ],
      },
      select: { id: true },
    });

    for (const row of nonLiveRows) {
      const pid = String(row.id);
      excludedDbIds.add(pid);
      excludedDbIds.add(getCanonicalProductId(pid));
    }

    for (const p of dbProducts) {
      if (isDeprecatedProductId(p.id) || deletedIds.has(String(p.id))) {
        excludedDbIds.add(String(p.id));
        continue;
      }
      const canonicalId = getCanonicalProductId(p.id);
      const isLivePublic =
        p.status === ProductStatus.PUBLISHED &&
        p.isActive !== false &&
        (p.sellerId === null || p.seller?.accountStatus === "ACTIVE");

      const priceInr = normalizeProductBasePriceToINR(p);
      if (!isLivePublic || priceInr <= 0) {
        excludedDbIds.add(String(p.id));
        excludedDbIds.add(canonicalId);
        continue;
      }
      if (seenIds.has(canonicalId)) continue;

      seenIds.add(canonicalId);
      const rawBrand = p.seller?.brandName;
      const brand =
        rawBrand && rawBrand !== "Ekora Official Development" && rawBrand !== "Ekora Official Supplier"
          ? rawBrand
          : "Ekora Bazaar";
      const cleanTitle = normalizeProductTitle(stripControlChars(p.title));
      const desc = stripControlChars(
        resolveCleanProductDescription({
          title: cleanTitle,
          category: p.category,
          description: p.description,
        })
      );

      const unitWeightKg = resolveItemUnitWeightKg({
        product: p as unknown as Record<string, unknown>,
      });
      const shippingInr = calculateWeightBasedShipping({
        items: [{ weightKg: unitWeightKg, quantity: 1, weightIncludesGlass: true }],
        shippingMethod: "STANDARD",
        country: "India",
      }).shippingChargeINR;

      feedItems.push({
        id: canonicalId,
        title: cleanTitle,
        description: desc.slice(0, 4900),
        link: `${BASE_URL}/products/${canonicalId}`,
        imageLink: resolveFeedImageUrl(p.imageUrl),
        availability: p.stock > 0 ? "in_stock" : "out_of_stock",
        priceInr,
        shippingInr,
        brand,
        productType: p.category || "Wholesale Craft Supplies",
      });
    }
  } catch (err) {
    console.warn("Product feed DB fallback:", err);
  }

  // Append catalogProducts JSON items that were not in DB
  type FeedCatalogItem = {
    id: string | number;
    name?: string;
    title?: string;
    description?: string;
    category?: string;
    price?: number | string;
    isQuoteOnly?: boolean;
    inStock?: boolean;
    image?: string;
    imageUrl?: string;
  };
  for (const item of getCatalogJsonProducts() as FeedCatalogItem[]) {
    const pid = String(item.id);
    if (isDeprecatedProductId(pid) || deletedIds.has(pid)) continue;
    const canonicalId = getCanonicalProductId(pid);
    if (
      seenIds.has(canonicalId) ||
      excludedDbIds.has(pid) ||
      excludedDbIds.has(canonicalId) ||
      deletedIds.has(canonicalId)
    ) {
      continue;
    }

    const rawPrice = typeof item.price === "number" ? item.price : parseFloat(item.price || "0");
    if (isNaN(rawPrice) || rawPrice <= 0 || item.isQuoteOnly === true) continue;

    seenIds.add(canonicalId);
    const title = normalizeProductTitle(stripControlChars(item.name || item.title || ""), "");
    if (!title) continue;

    const desc = stripControlChars(
      resolveCleanProductDescription({
        title,
        category: item.category,
        description: item.description,
      })
    );

    const unitWeightKg = resolveItemUnitWeightKg({
      catalogItem: item as unknown as Record<string, unknown>,
    });
    const shippingInr = calculateWeightBasedShipping({
      items: [{ weightKg: unitWeightKg, quantity: 1, weightIncludesGlass: true }],
      shippingMethod: "STANDARD",
      country: "India",
    }).shippingChargeINR;

    feedItems.push({
      id: canonicalId,
      title,
      description: desc.slice(0, 4900),
      link: `${BASE_URL}/products/${canonicalId}`,
      imageLink: resolveFeedImageUrl(item.image || item.imageUrl),
      availability: item.inStock === false ? "out_of_stock" : "in_stock",
      priceInr: rawPrice,
      shippingInr,
      brand: "Ekora Bazaar",
      productType: item.category || "Wholesale Craft Supplies",
    });
  }

  const itemsXml = feedItems
    .map(
      (it) => `    <item>
      <g:id>${escapeXml(it.id)}</g:id>
      <title>${escapeXml(it.title)}</title>
      <description>${escapeXml(it.description)}</description>
      <link>${escapeXml(it.link)}</link>
      <g:image_link>${escapeXml(it.imageLink)}</g:image_link>
      <g:condition>new</g:condition>
      <g:availability>${it.availability}</g:availability>
      <g:price>${it.priceInr.toFixed(2)} INR</g:price>
      <g:brand>${escapeXml(it.brand)}</g:brand>
      <g:product_type>${escapeXml(it.productType)}</g:product_type>
      <g:shipping>
        <g:country>IN</g:country>
        <g:service>Standard Pan-India Delivery</g:service>
        <g:price>${it.shippingInr.toFixed(2)} INR</g:price>
      </g:shipping>
    </item>`
    )
    .join("\n");

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Ekora Bazaar Product Catalog</title>
    <link>${BASE_URL}</link>
    <description>Public B2B wholesale raw materials, fragrance oils, essential oils, candle waxes, soap bases, and silicone moulds catalog on Ekora Bazaar India.</description>
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(rssXml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
