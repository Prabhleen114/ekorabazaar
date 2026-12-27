import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireCustomer } from '@/lib/auth';
import { normalizeProductBasePriceToINR } from '@/lib/pricing';
import { normalizeProductTitle } from '@/lib/product-title';
import {
  findMatchingVariant,
  resolveLineItemPricing,
  resolveProductVariantsAndUnit,
} from '@/lib/variants';
import {
  CART_VARIANTS_COOKIE,
  readCartVariantsCookie,
  serializeCartVariantsCookie,
} from '@/lib/cart-variants-cookie';
import { ProductStatus, SellerAccountStatus } from '@prisma/client';
import { findCatalogJsonProductById } from '@/lib/catalog-json';
import { findVirtualOfferingCatalogItem } from '@/lib/studio-offerings';
import { resolveItemUnitWeightKg } from '@/lib/shipping';
import { computeServerQuoteForCart, loadLinkedVariantDbMap } from '@/lib/pricing/server-quote';
import { RouteContext } from '../types';

const MAX_CART_ITEM_QTY = 1000;

const CART_PRODUCT_SELECT = {
  id: true,
  title: true,
  category: true,
  imageUrl: true,
  price: true,
  customerPrice: true,
  mrp: true,
  stock: true,
  moq: true,
  weightKg: true,
  status: true,
  isActive: true,
  source: true,
  wholesaleTiers: true,
  excludedFromTiers: true,
  seller: { select: { accountStatus: true } },
} as const;

function canUseRawSql(): boolean {
  return typeof (prisma as any).$queryRaw === 'function' && !process.env.VITEST;
}

function findCatalogItem(productId: string): Record<string, unknown> | null {
  return findCatalogJsonProductById(productId) || findVirtualOfferingCatalogItem(productId);
}

function attachVariantCookie(res: NextResponse, variantMap: Record<string, string>): NextResponse {
  const serialized = serializeCartVariantsCookie(variantMap);
  const isEmpty = Object.keys(JSON.parse(serialized) as Record<string, string>).length === 0;
  res.cookies.set(CART_VARIANTS_COOKIE, serialized, {
    path: '/',
    httpOnly: false,
    sameSite: 'lax',
    maxAge: isEmpty ? 0 : 60 * 60 * 24 * 30,
  });
  return res;
}

function sqlRowToProductRecord(row: Record<string, any>): Record<string, any> {
  return {
    id: String(row.pId || row.id),
    title: row.title,
    category: row.category,
    imageUrl: row.imageUrl,
    price: Number(row.price),
    customerPrice: row.customerPrice !== null && row.customerPrice !== undefined ? Number(row.customerPrice) : null,
    mrp: row.mrp !== null && row.mrp !== undefined ? Number(row.mrp) : null,
    stock: Number(row.stock ?? 0),
    moq: Number(row.moq ?? 1),
    weightKg: row.weightKg !== null && row.weightKg !== undefined ? Number(row.weightKg) : null,
    status: row.status,
    isActive: row.isActive !== false,
    source: row.source,
    wholesaleTiers: row.wholesaleTiers,
    excludedFromTiers: Boolean(row.excludedFromTiers),
    seller: row.sellerAccountStatus ? { accountStatus: row.sellerAccountStatus } : null,
  };
}

function buildHydratedCartEntry(params: {
  itemId: string;
  productId: string;
  quantity: number;
  productRecord: Record<string, any> | null;
  catalogItem: Record<string, unknown> | null;
  selectedVariantLabel?: string;
  variantDbMap: Map<string, Record<string, unknown>>;
  createdAt?: unknown;
  updatedAt?: unknown;
}) {
  const {
    itemId,
    productId,
    quantity,
    productRecord,
    catalogItem,
    selectedVariantLabel,
    variantDbMap,
    createdAt,
    updatedAt,
  } = params;

  const pricing = resolveLineItemPricing({
    product: productRecord,
    catalogItem,
    variantLabel: selectedVariantLabel,
    quantity,
    variantDbMap,
  });

  const effectivePrice = pricing.unitPriceINR;
  const variantInStock = pricing.matchedVariant ? pricing.matchedVariant.inStock !== false : true;
  const basePriceCheck = productRecord
    ? normalizeProductBasePriceToINR(productRecord)
    : Number(catalogItem?.price || 0);
  const isQuoteOnly = basePriceCheck <= 0 || effectivePrice <= 0;

  const isAvailable = productRecord
    ? productRecord.status === ProductStatus.PUBLISHED &&
      productRecord.isActive !== false &&
      Number(productRecord.stock) >= quantity &&
      variantInStock &&
      !isQuoteOnly &&
      effectivePrice > 0 &&
      (!productRecord.seller || productRecord.seller.accountStatus === SellerAccountStatus.ACTIVE)
    : !isQuoteOnly && effectivePrice > 0 && variantInStock;

  const baseUnitINR = pricing.matchedVariant ? pricing.matchedVariant.price : basePriceCheck;
  const resolvedVariantLabel = pricing.matchedVariant?.size || selectedVariantLabel || undefined;
  const unitWeightKg = resolveItemUnitWeightKg({
    product: productRecord,
    catalogItem,
    variantLabel: resolvedVariantLabel || null,
    packagingUnit: pricing.packagingUnit,
    variantDbMap,
  });

  const normalizedProduct = productRecord
    ? {
        ...productRecord,
        id: String(productRecord.id || productId),
        title: pricing.displayTitle,
        price: baseUnitINR > 0 ? baseUnitINR : productRecord.price,
        customerPrice: baseUnitINR > 0 ? baseUnitINR : productRecord.customerPrice,
        _isINR: baseUnitINR > 0 ? true : undefined,
        currency: baseUnitINR > 0 ? 'INR' : undefined,
        wholesaleTiers: pricing.tiers,
        ...(catalogItem?.isGlass === true ? { isGlass: true } : {}),
      }
    : {
        id: String(catalogItem!.id),
        title: pricing.displayTitle,
        category: String(catalogItem!.category || ''),
        price: baseUnitINR,
        customerPrice: baseUnitINR,
        _isINR: true,
        currency: 'INR',
        stock: 500,
        status: ProductStatus.PUBLISHED,
        source: 'EKORA_OFFICIAL',
        imageUrl: String(catalogItem!.image || '/placeholder-product.svg'),
        wholesaleTiers: pricing.tiers,
        ...(catalogItem?.isGlass === true ? { isGlass: true } : {}),
        seller: { accountStatus: SellerAccountStatus.ACTIVE },
      };

  return {
    id: itemId,
    productId,
    ...(createdAt !== undefined ? { createdAt } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
    variantLabel: resolvedVariantLabel,
    packagingUnit: pricing.packagingUnit || undefined,
    unitWeightKg,
    quantity,
    effectivePrice,
    isAvailable,
    product: normalizedProduct,
  };
}

async function ensureCatalogProductInDb(catalogItem: Record<string, unknown>) {
  const officialUser = await prisma.user.upsert({
    where: { email: 'official@ekorabazaar.in' },
    update: {},
    create: { email: 'official@ekorabazaar.in', role: 'SELLER' },
  });
  const officialSeller = await prisma.seller.upsert({
    where: { id: 'EKO-OFFICIAL-01' },
    update: {},
    create: {
      id: 'EKO-OFFICIAL-01',
      userId: officialUser.id,
      brandName: 'Ekora Official Supplier',
      accountStatus: 'ACTIVE',
      applicationStatus: 'APPROVED',
    },
  });

  const rawPricePaise = Math.round(
    (typeof catalogItem.price === 'number'
      ? catalogItem.price
      : parseFloat(String(catalogItem.price || '0'))) * 100
  );

  const normalizedTiers = (Array.isArray(catalogItem.tiers) ? catalogItem.tiers : [])
    .filter((t: Record<string, unknown>) => t && Number(t.price) > 0)
    .map((t: Record<string, unknown>) => ({
      ...t,
      price: Math.round((Number(t.price) || 0) * 100),
      currency: 'PAISE',
    }));

  return prisma.product.upsert({
    where: { id: String(catalogItem.id) },
    update: {},
    create: {
      id: String(catalogItem.id),
      title: normalizeProductTitle(String(catalogItem.name || 'Untitled Product')),
      price: rawPricePaise,
      customerPrice: rawPricePaise,
      stock: 500,
      status: ProductStatus.PUBLISHED,
      sellerId: officialSeller.id,
      source: 'EKORA_OFFICIAL',
      category: String(catalogItem.category || 'General Silicone Moulds'),
      imageUrl: String(catalogItem.image || '/og-image.jpg'),
      wholesaleTiers: normalizedTiers,
    },
    select: CART_PRODUCT_SELECT,
  });
}

export async function handleGetCart(req: NextRequest) {
  try {
    const session = await requireCustomer();
    const url = new URL(req.url);
    const includeQuote =
      url.searchParams.get('includeQuote') === '1' ||
      url.searchParams.get('includeQuote') === 'true';

    let cartItemsRaw: Array<{
      id: string;
      productId: string;
      quantity: number;
      createdAt?: unknown;
      updatedAt?: unknown;
      product: Record<string, any>;
    }> = [];

    if (canUseRawSql()) {
      const rows = (await prisma.$queryRaw<Array<Record<string, any>>>`
        SELECT
          ci."id" AS "itemId",
          ci."productId" AS "productId",
          ci."quantity" AS "quantity",
          ci."createdAt" AS "createdAt",
          ci."updatedAt" AS "updatedAt",
          p."id" AS "pId",
          p."title",
          p."category",
          p."imageUrl",
          p."price",
          p."customerPrice",
          p."mrp",
          p."stock",
          p."moq",
          p."weightKg",
          p."status"::text AS "status",
          p."isActive",
          p."source",
          p."wholesaleTiers",
          p."excludedFromTiers",
          s."accountStatus"::text AS "sellerAccountStatus"
        FROM "Cart" c
        JOIN "CartItem" ci ON ci."cartId" = c."id"
        JOIN "Product" p ON p."id" = ci."productId"
        LEFT JOIN "Seller" s ON s."id" = p."sellerId"
        WHERE c."userId" = ${session.userId}
        ORDER BY ci."createdAt" ASC
      `) || [];

      cartItemsRaw = rows.map((r) => ({
        id: String(r.itemId),
        productId: String(r.productId),
        quantity: Number(r.quantity),
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        product: sqlRowToProductRecord(r),
      }));
    } else {
      const cart = await prisma.cart.findUnique({
        where: { userId: session.userId },
        include: {
          items: {
            include: {
              product: {
                select: CART_PRODUCT_SELECT,
              },
            },
          },
        },
      });
      if (cart?.items) {
        cartItemsRaw = cart.items.map((item) => ({
          id: String(item.id),
          productId: String(item.productId),
          quantity: item.quantity,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
          product: item.product as unknown as Record<string, any>,
        }));
      }
    }

    if (cartItemsRaw.length === 0) {
      return NextResponse.json(
        includeQuote ? { items: [], totalAmount: 0, quote: null } : { items: [], totalAmount: 0 }
      );
    }

    const variantCookies = readCartVariantsCookie(req);
    const productIds = cartItemsRaw.map((item) => item.productId);
    const dbProducts = cartItemsRaw.map((item) => item.product);
    const variantDbMap = await loadLinkedVariantDbMap(productIds, dbProducts, findCatalogItem);

    let totalAmount = 0;
    const items = cartItemsRaw.map((item) => {
      const catalogItem = findCatalogItem(item.productId);
      const selectedVariantLabel = variantCookies[item.productId] || undefined;
      const hydrated = buildHydratedCartEntry({
        itemId: item.id,
        productId: item.productId,
        quantity: item.quantity,
        productRecord: item.product,
        catalogItem,
        selectedVariantLabel,
        variantDbMap,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      });
      if (hydrated.isAvailable) {
        totalAmount += hydrated.effectivePrice * hydrated.quantity;
      }
      return hydrated;
    });

    let quote = undefined;
    if (includeQuote) {
      quote = await computeServerQuoteForCart({
        items: items.map((i) => ({
          productId: i.productId,
          variantLabel: i.variantLabel,
          title: i.product.title,
          price: i.effectivePrice,
          quantity: i.quantity,
        })),
        userId: session.userId,
        couponCode: url.searchParams.get('couponCode') || undefined,
        pointsRequested: Number(url.searchParams.get('pointsRequested') || '0') || 0,
        shippingMethod: url.searchParams.get('shippingMethod') || 'STANDARD',
        country: url.searchParams.get('country') || 'India',
        cookieVariants: variantCookies,
        preloadedProducts: dbProducts,
        preloadedVariantDbMap: variantDbMap,
        findCatalogItem,
      });
    }

    return NextResponse.json(
      includeQuote ? { items, totalAmount, quote } : { items, totalAmount }
    );
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('GET Cart Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handlePostCart(req: NextRequest) {
  try {
    const session = await requireCustomer();
    const body = await req.json();
    const { productId, quantity = 1, update = false, variantLabel } = body;

    if (!productId || typeof quantity !== 'number' || quantity <= 0 || !Number.isInteger(quantity)) {
      return NextResponse.json({ error: 'Invalid product or quantity' }, { status: 400 });
    }

    const pId = String(productId);
    const catalogItem = findCatalogItem(pId);
    const variantMap = readCartVariantsCookie(req);
    const requestedVariant = typeof variantLabel === 'string' ? variantLabel.trim() : '';

    // Fast 0ms pre-check against catalog metadata when variant is specified and catalog exists
    if (requestedVariant && catalogItem) {
      const catVariants = Array.isArray(catalogItem.variants) ? catalogItem.variants : [];
      const hasExternalVariant = catVariants.some(
        (v: any) => v?.id && String(v.id) !== pId
      );
      if (!hasExternalVariant && catVariants.length > 0) {
        const resolved = resolveProductVariantsAndUnit({
          product: null,
          catalogItem,
        });
        const matched = findMatchingVariant(resolved.variants, requestedVariant);
        if (matched && matched.inStock === false) {
          return NextResponse.json(
            { error: `Selected option "${matched.size}" is currently out of stock.` },
            { status: 400 }
          );
        }
        variantMap[pId] = matched?.size || requestedVariant;
      }
    }

    // Single-RTT atomic Postgres path for existing published products without uncached external sub-variants
    const useSingleSqlFastPath =
      canUseRawSql() &&
      (!requestedVariant ||
        (catalogItem !== null &&
          !(Array.isArray(catalogItem.variants) &&
            catalogItem.variants.some((v: any) => v?.id && String(v.id) !== pId))));

    if (useSingleSqlFastPath) {
      const newCartId = crypto.randomUUID();
      const newItemId = crypto.randomUUID();
      const rows = (await prisma.$queryRaw<Array<Record<string, any>>>`
        WITH target_product AS (
          SELECT
            p."id", p."title", p."category", p."imageUrl", p."price", p."customerPrice",
            p."mrp", p."stock", p."moq", p."weightKg", p."status"::text AS "status",
            p."isActive", p."source", p."wholesaleTiers", p."excludedFromTiers",
            s."accountStatus"::text AS "sellerAccountStatus"
          FROM "Product" p
          LEFT JOIN "Seller" s ON s."id" = p."sellerId"
          WHERE p."id" = ${pId}
          LIMIT 1
        ),
        valid_product AS (
          SELECT * FROM target_product
          WHERE "status" = 'PUBLISHED'
            AND "isActive" = true
            AND "price" > 0
            AND ("customerPrice" IS NULL OR "customerPrice" > 0)
        ),
        ensured_cart AS (
          INSERT INTO "Cart" ("id", "userId", "createdAt", "updatedAt")
          SELECT ${newCartId}, ${session.userId}, NOW(), NOW()
          WHERE EXISTS (SELECT 1 FROM valid_product)
          ON CONFLICT ("userId") DO UPDATE SET "updatedAt" = NOW()
          RETURNING "id"
        ),
        existing_item AS (
          SELECT ci."id", ci."quantity"
          FROM "CartItem" ci
          JOIN ensured_cart ec ON ec."id" = ci."cartId"
          WHERE ci."productId" = ${pId}
          LIMIT 1
        ),
        upserted_item AS (
          INSERT INTO "CartItem" ("id", "cartId", "productId", "quantity", "createdAt", "updatedAt")
          SELECT ${newItemId}, ec."id", vp."id", ${quantity}::int, NOW(), NOW()
          FROM ensured_cart ec
          CROSS JOIN valid_product vp
          WHERE ${quantity}::int <= ${MAX_CART_ITEM_QTY}
            AND vp."stock" >= ${quantity}::int
          ON CONFLICT ("cartId", "productId") DO UPDATE
            SET "quantity" = CASE
              WHEN ${Boolean(update)}::boolean THEN ${quantity}::int
              ELSE "CartItem"."quantity" + ${quantity}::int
            END,
            "updatedAt" = NOW()
          WHERE (
            CASE
              WHEN ${Boolean(update)}::boolean THEN ${quantity}::int
              ELSE "CartItem"."quantity" + ${quantity}::int
            END
          ) <= LEAST(COALESCE((SELECT "stock" FROM valid_product LIMIT 1), 0), ${MAX_CART_ITEM_QTY})
          RETURNING "CartItem"."id" AS "itemId", "CartItem"."quantity" AS "finalQty"
        )
        SELECT
          tp.*,
          (SELECT "quantity" FROM existing_item LIMIT 1) AS "existingQty",
          (SELECT "itemId" FROM upserted_item LIMIT 1) AS "itemId",
          (SELECT "finalQty" FROM upserted_item LIMIT 1) AS "finalQty"
        FROM target_product tp
      `) || [];

      if (rows.length > 0) {
        const row = rows[0];
        if (
          Number(row.price) <= 0 ||
          (row.customerPrice !== null && row.customerPrice !== undefined && Number(row.customerPrice) <= 0)
        ) {
          return NextResponse.json(
            { error: 'This product is available on quotation only. Please request a quote.' },
            { status: 400 }
          );
        }
        if (row.status !== ProductStatus.PUBLISHED || row.isActive === false) {
          return NextResponse.json({ error: 'Product not available' }, { status: 400 });
        }

        const existingQty = row.existingQty ? Number(row.existingQty) : 0;
        const attemptedQty = update ? quantity : existingQty + quantity;
        if (!row.itemId) {
          if (attemptedQty > MAX_CART_ITEM_QTY) {
            return NextResponse.json(
              { error: `Maximum ${MAX_CART_ITEM_QTY} units allowed per item. Contact us for bulk quotes.` },
              { status: 400 }
            );
          }
          return NextResponse.json(
            { error: `Only ${Number(row.stock)} units available (${existingQty} already in cart)` },
            { status: 400 }
          );
        }

        const productRecord = sqlRowToProductRecord(row);
        if (requestedVariant && !variantMap[pId]) {
          const resolved = resolveProductVariantsAndUnit({
            product: productRecord,
            catalogItem,
          });
          const matched = findMatchingVariant(resolved.variants, requestedVariant);
          variantMap[pId] = matched?.size || requestedVariant;
        } else if (!update && variantLabel === null) {
          delete variantMap[pId];
        }

        const variantDbMap = new Map<string, Record<string, unknown>>([[pId, productRecord]]);
        const hydratedItem = buildHydratedCartEntry({
          itemId: String(row.itemId),
          productId: pId,
          quantity: Number(row.finalQty),
          productRecord,
          catalogItem,
          selectedVariantLabel: variantMap[pId] || undefined,
          variantDbMap,
        });

        return attachVariantCookie(
          NextResponse.json({
            success: true,
            itemId: String(row.itemId),
            quantity: Number(row.finalQty),
            item: hydratedItem,
          }),
          variantMap
        );
      }
    }

    // Standard Prisma path (also handles Vitest mocks, external sub-variant checks, and first-time official catalog auto-seed)
    let [product, cart] = await Promise.all([
      prisma.product.findUnique({ where: { id: pId }, select: CART_PRODUCT_SELECT }),
      prisma.cart.upsert({
        where: { userId: session.userId },
        create: { userId: session.userId },
        update: {},
      }),
    ]);

    if (
      product &&
      (product.price <= 0 || (product.customerPrice !== null && product.customerPrice <= 0))
    ) {
      return NextResponse.json(
        { error: 'This product is available on quotation only. Please request a quote.' },
        { status: 400 }
      );
    }

    if (!product && catalogItem) {
      if (catalogItem.isQuoteOnly || Number(catalogItem.price) <= 0 || catalogItem.inStock === false) {
        return NextResponse.json(
          { error: 'This product is available on quotation only. Please request a quote.' },
          { status: 400 }
        );
      }
      product = await ensureCatalogProductInDb(catalogItem);
    }

    if (!product || product.status !== ProductStatus.PUBLISHED || product.isActive === false) {
      return NextResponse.json({ error: 'Product not available' }, { status: 400 });
    }
    if (product.price <= 0 || (product.customerPrice !== null && product.customerPrice <= 0)) {
      return NextResponse.json(
        { error: 'This product is available on quotation only. Please request a quote.' },
        { status: 400 }
      );
    }

    const variantDbMap = await loadLinkedVariantDbMap(
      [pId],
      [product as unknown as Record<string, unknown>],
      findCatalogItem
    );

    if (requestedVariant) {
      const resolved = resolveProductVariantsAndUnit({
        product: product as unknown as Record<string, unknown>,
        catalogItem,
        variantDbMap,
      });
      const matched = findMatchingVariant(resolved.variants, requestedVariant);
      if (matched && matched.inStock === false) {
        return NextResponse.json(
          { error: `Selected option "${matched.size}" is currently out of stock.` },
          { status: 400 }
        );
      }
      variantMap[pId] = matched?.size || requestedVariant;
    } else if (!update && variantLabel === null) {
      delete variantMap[pId];
    }

    const existingCartItem = await prisma.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId: pId } },
      select: { id: true, quantity: true },
    });

    const targetQty = update ? quantity : (existingCartItem?.quantity || 0) + quantity;
    if (targetQty > MAX_CART_ITEM_QTY) {
      return NextResponse.json(
        { error: `Maximum ${MAX_CART_ITEM_QTY} units allowed per item. Contact us for bulk quotes.` },
        { status: 400 }
      );
    }
    if (product.stock < targetQty) {
      return NextResponse.json(
        { error: `Only ${product.stock} units available (${existingCartItem?.quantity || 0} already in cart)` },
        { status: 400 }
      );
    }

    const savedCartItem = await prisma.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId: pId } },
      update: { quantity: targetQty },
      create: { cartId: cart.id, productId: pId, quantity: targetQty },
    });

    const hydratedItem = buildHydratedCartEntry({
      itemId: String(savedCartItem?.id || existingCartItem?.id || pId),
      productId: pId,
      quantity: targetQty,
      productRecord: product as unknown as Record<string, any>,
      catalogItem,
      selectedVariantLabel: variantMap[pId] || undefined,
      variantDbMap,
    });

    return attachVariantCookie(
      NextResponse.json({
        success: true,
        itemId: hydratedItem.id,
        quantity: targetQty,
        item: hydratedItem,
      }),
      variantMap
    );
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('POST Cart Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleDeleteCart(req: NextRequest) {
  try {
    const session = await requireCustomer();
    const url = new URL(req.url);
    const queryProductId = url.searchParams.get('productId');
    const queryItemId = url.searchParams.get('itemId');
    const queryClearAll = url.searchParams.get('clearAll') === 'true';

    const body = await req.json().catch(() => ({}));
    const itemId = body.itemId || queryItemId;
    const productId = body.productId || queryProductId;
    const clearAll = body.clearAll === true || queryClearAll;

    if (!itemId && !productId && !clearAll) {
      return NextResponse.json({ error: 'Missing itemId or productId to delete' }, { status: 400 });
    }

    const variantMap = readCartVariantsCookie(req);

    if (canUseRawSql()) {
      if (itemId) {
        const deleted = (await prisma.$queryRaw<Array<{ productId: string }>>`
          DELETE FROM "CartItem" ci
          USING "Cart" c
          WHERE ci."cartId" = c."id"
            AND c."userId" = ${session.userId}
            AND ci."id" = ${String(itemId)}
          RETURNING ci."productId"
        `) || [];
        for (const row of deleted) {
          delete variantMap[String(row.productId)];
        }
      } else if (productId) {
        await prisma.$queryRaw`
          DELETE FROM "CartItem" ci
          USING "Cart" c
          WHERE ci."cartId" = c."id"
            AND c."userId" = ${session.userId}
            AND ci."productId" = ${String(productId)}
        `;
        delete variantMap[String(productId)];
      } else if (clearAll) {
        await prisma.$queryRaw`
          DELETE FROM "CartItem" ci
          USING "Cart" c
          WHERE ci."cartId" = c."id"
            AND c."userId" = ${session.userId}
        `;
        for (const key of Object.keys(variantMap)) delete variantMap[key];
      }
      return attachVariantCookie(NextResponse.json({ success: true }), variantMap);
    }

    const cart = await prisma.cart.findUnique({ where: { userId: session.userId } });
    if (!cart) return NextResponse.json({ success: true });

    if (itemId) {
      const targetItem = await prisma.cartItem.findUnique({
        where: { id: itemId },
        select: { productId: true, cartId: true },
      });
      await prisma.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
      if (targetItem && targetItem.cartId === cart.id) {
        delete variantMap[String(targetItem.productId)];
      }
    } else if (productId) {
      await prisma.cartItem.deleteMany({ where: { productId, cartId: cart.id } });
      delete variantMap[String(productId)];
    } else if (clearAll) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
      for (const key of Object.keys(variantMap)) delete variantMap[key];
    }
    return attachVariantCookie(NextResponse.json({ success: true }), variantMap);
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('DELETE Cart Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleGuestCart(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      items = [],
      includeQuote = false,
      couponCode,
      pointsRequested = 0,
      shippingMethod = 'STANDARD',
      country = 'India',
    } = body;

    if (!Array.isArray(items)) {
      return NextResponse.json(
        includeQuote ? { items: [], totalAmount: 0, quote: null } : { items: [], totalAmount: 0 }
      );
    }

    const productIds = Array.from(new Set(items.map((i: any) => String(i.productId)).filter(Boolean)));
    if (productIds.length === 0) {
      return NextResponse.json(
        includeQuote ? { items: [], totalAmount: 0, quote: null } : { items: [], totalAmount: 0 }
      );
    }

    let products: any[] = [];
    try {
      products = await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: CART_PRODUCT_SELECT,
      });
    } catch (dbErr) {
      console.warn('Prisma findMany fallback in guest cart:', dbErr);
    }

    const productMap = new Map<string, Record<string, any>>();
    for (const p of products) {
      if (p?.id) productMap.set(String(p.id), p);
    }

    const variantDbMap = await loadLinkedVariantDbMap(
      productIds,
      products as unknown as Array<Record<string, unknown>>,
      findCatalogItem
    );

    let totalAmount = 0;
    const populatedItems = items
      .map((reqItem: any) => {
        const productId = String(reqItem.productId);
        const dbProduct = productMap.get(productId) || null;
        const catalogItem = findCatalogItem(productId);

        if (!dbProduct) {
          if (
            !catalogItem ||
            catalogItem.isQuoteOnly ||
            Number(catalogItem.price) <= 0 ||
            catalogItem.inStock === false
          ) {
            return null;
          }
        }

        const quantity = Math.max(1, parseInt(String(reqItem.quantity), 10) || 1);
        const rawVariantLabel =
          typeof reqItem.variantLabel === 'string' && reqItem.variantLabel.trim()
            ? reqItem.variantLabel.trim()
            : undefined;

        const hydrated = buildHydratedCartEntry({
          itemId: `guest-${productId}${rawVariantLabel ? `-${rawVariantLabel}` : ''}`,
          productId,
          quantity,
          productRecord: dbProduct,
          catalogItem,
          selectedVariantLabel: rawVariantLabel,
          variantDbMap,
        });
        hydrated.id = `guest-${hydrated.product.id}${hydrated.variantLabel ? `-${hydrated.variantLabel}` : ''}`;
        if (hydrated.isAvailable) {
          totalAmount += hydrated.effectivePrice * hydrated.quantity;
        }
        return hydrated;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    let quote = undefined;
    if (includeQuote) {
      if (populatedItems.length === 0) {
        quote = null;
      } else {
        quote = await computeServerQuoteForCart({
          items: populatedItems.map((i) => ({
            productId: i.productId,
            variantLabel: i.variantLabel,
            title: i.product.title,
            price: i.effectivePrice,
            quantity: i.quantity,
          })),
          userId: null,
          couponCode: typeof couponCode === 'string' ? couponCode : undefined,
          pointsRequested: Number(pointsRequested) || 0,
          shippingMethod,
          country,
          preloadedProducts: products,
          preloadedVariantDbMap: variantDbMap,
          findCatalogItem,
        });
      }
    }

    return NextResponse.json(
      includeQuote ? { items: populatedItems, totalAmount, quote } : { items: populatedItems, totalAmount }
    );
  } catch (error: any) {
    console.error('POST Guest Cart Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleSyncCart(req: NextRequest) {
  try {
    const session = await requireCustomer();
    const body = await req.json();
    const { items = [] } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: true });
    }

    const productIds = Array.from(new Set(items.map((i: any) => i.productId).filter(Boolean)));

    const [products, cart] = await Promise.all([
      prisma.product.findMany({
        where: {
          id: { in: productIds },
          status: ProductStatus.PUBLISHED,
        },
        select: CART_PRODUCT_SELECT,
      }),
      prisma.cart.upsert({
        where: { userId: session.userId },
        create: { userId: session.userId },
        update: {},
      }),
    ]);

    const validProducts = new Map(products.map((p) => [p.id, p]));
    const variantMap = readCartVariantsCookie(req);

    const resolvedSyncTargets: Array<{ product: any; requestedQty: number; variantLabel?: string }> = [];
    for (const reqItem of items) {
      let product = validProducts.get(reqItem.productId);
      if (!product) {
        const catalogItem = findCatalogItem(String(reqItem.productId));
        if (
          catalogItem &&
          !catalogItem.isQuoteOnly &&
          Number(catalogItem.price) > 0 &&
          catalogItem.inStock !== false
        ) {
          product = await ensureCatalogProductInDb(catalogItem);
          validProducts.set(product.id, product);
        }
      }

      if (!product) continue;
      if (product.status !== ProductStatus.PUBLISHED || product.isActive === false) continue;
      if (product.seller && product.seller.accountStatus !== SellerAccountStatus.ACTIVE) continue;
      if (product.price <= 0 || (product.customerPrice !== null && product.customerPrice <= 0)) continue;

      resolvedSyncTargets.push({
        product,
        requestedQty: Math.max(1, parseInt(String(reqItem.quantity), 10) || 1),
        variantLabel:
          typeof reqItem.variantLabel === 'string' && reqItem.variantLabel.trim()
            ? reqItem.variantLabel.trim()
            : undefined,
      });
    }

    if (resolvedSyncTargets.length > 0) {
      const targetIds = Array.from(new Set(resolvedSyncTargets.map((t) => String(t.product.id))));
      const existingItems = await prisma.cartItem.findMany({
        where: { cartId: cart.id, productId: { in: targetIds } },
        select: { productId: true, quantity: true },
      });
      const existingQtyMap = new Map<string, number>(
        existingItems.map((e) => [String(e.productId), e.quantity])
      );

      await Promise.all(
        resolvedSyncTargets.map(async ({ product, requestedQty, variantLabel }) => {
          const current = existingQtyMap.get(String(product.id)) || 0;
          const finalQty = Math.min(current + requestedQty, product.stock, MAX_CART_ITEM_QTY);
          existingQtyMap.set(String(product.id), finalQty);
          if (finalQty > 0) {
            await prisma.cartItem.upsert({
              where: { cartId_productId: { cartId: cart.id, productId: product.id } },
              update: { quantity: finalQty },
              create: { cartId: cart.id, productId: product.id, quantity: finalQty },
            });
            if (variantLabel) {
              variantMap[String(product.id)] = variantLabel;
            }
          }
        })
      );
    }

    return attachVariantCookie(NextResponse.json({ success: true }), variantMap);
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('POST Sync Cart Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handlePatchCartItem(req: NextRequest, { params }: RouteContext) {
  try {
    const session = await requireCustomer();
    const { itemId } = await params;
    const body = await req.json();
    const { quantity } = body;

    if (typeof quantity !== 'number' || quantity <= 0 || !Number.isInteger(quantity)) {
      return NextResponse.json({ error: 'Invalid quantity' }, { status: 400 });
    }

    if (quantity > MAX_CART_ITEM_QTY) {
      return NextResponse.json({ error: 'Maximum allowed quantity is 1,000 units' }, { status: 400 });
    }

    const variantCookies = readCartVariantsCookie(req);

    if (canUseRawSql()) {
      const rows = (await prisma.$queryRaw<Array<Record<string, any>>>`
        WITH found AS (
          SELECT
            ci."id",
            ci."productId",
            c."userId",
            p."id" AS "pId",
            p."title",
            p."category",
            p."imageUrl",
            p."price",
            p."customerPrice",
            p."mrp",
            p."stock",
            p."moq",
            p."weightKg",
            p."status"::text AS "status",
            p."isActive",
            p."source",
            p."wholesaleTiers",
            p."excludedFromTiers",
            s."accountStatus"::text AS "sellerAccountStatus"
          FROM "CartItem" ci
          JOIN "Cart" c ON c."id" = ci."cartId"
          JOIN "Product" p ON p."id" = ci."productId"
          LEFT JOIN "Seller" s ON s."id" = p."sellerId"
          WHERE ci."id" = ${itemId}
          LIMIT 1
        ),
        updated AS (
          UPDATE "CartItem" ci
          SET "quantity" = ${quantity}::int, "updatedAt" = NOW()
          FROM found f
          WHERE ci."id" = f."id"
            AND f."userId" = ${session.userId}
            AND f."stock" >= ${quantity}::int
          RETURNING ci."id" AS "updatedId", ci."quantity" AS "updatedQty"
        )
        SELECT f.*, u."updatedId", u."updatedQty"
        FROM found f
        LEFT JOIN updated u ON u."updatedId" = f."id"
      `) || [];

      if (rows.length === 0 || rows[0].userId !== session.userId) {
        return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      }
      const row = rows[0];
      if (!row.updatedId) {
        return NextResponse.json(
          { error: `Only ${Number(row.stock)} units available in stock` },
          { status: 400 }
        );
      }

      const productRecord = sqlRowToProductRecord(row);
      const pId = String(row.productId);
      const catalogItem = findCatalogItem(pId);
      const variantDbMap = new Map<string, Record<string, unknown>>([[pId, productRecord]]);
      const hydratedItem = buildHydratedCartEntry({
        itemId: String(row.updatedId),
        productId: pId,
        quantity,
        productRecord,
        catalogItem,
        selectedVariantLabel: variantCookies[pId] || undefined,
        variantDbMap,
      });

      return NextResponse.json({
        success: true,
        itemId,
        quantity,
        item: hydratedItem,
      });
    }

    const item = await prisma.cartItem.findUnique({
      where: { id: itemId },
      select: {
        id: true,
        productId: true,
        cart: { select: { userId: true } },
        product: { select: CART_PRODUCT_SELECT },
      },
    });
    if (!item || item.cart.userId !== session.userId) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    if (item.product && item.product.stock < quantity) {
      return NextResponse.json(
        { error: `Only ${item.product.stock} units available in stock` },
        { status: 400 }
      );
    }

    await prisma.cartItem.update({ where: { id: itemId }, data: { quantity } });

    let hydratedItem = undefined;
    if (item.product) {
      const pId = String(item.productId);
      const productRecord = item.product as unknown as Record<string, any>;
      const hydratedDbMap = new Map<string, Record<string, unknown>>([[pId, productRecord]]);
      hydratedItem = buildHydratedCartEntry({
        itemId,
        productId: pId,
        quantity,
        productRecord,
        catalogItem: findCatalogItem(pId),
        selectedVariantLabel: variantCookies[pId] || undefined,
        variantDbMap: hydratedDbMap,
      });
    }

    return NextResponse.json({
      success: true,
      itemId,
      quantity,
      ...(hydratedItem ? { item: hydratedItem } : {}),
    });
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('PATCH CartItem Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleDeleteCartItem(req: NextRequest, { params }: RouteContext) {
  try {
    const session = await requireCustomer();
    const { itemId } = await params;

    let deletedProductId: string | null = null;
    if (canUseRawSql()) {
      const rows = (await prisma.$queryRaw<Array<{ productId: string }>>`
        DELETE FROM "CartItem" ci
        USING "Cart" c
        WHERE ci."id" = ${itemId}
          AND ci."cartId" = c."id"
          AND c."userId" = ${session.userId}
        RETURNING ci."productId"
      `) || [];
      if (rows.length === 0) {
        return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      }
      deletedProductId = String(rows[0].productId);
    } else {
      const item = await prisma.cartItem.findUnique({
        where: { id: itemId },
        include: { cart: true },
      });
      if (!item || item.cart.userId !== session.userId) {
        return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      }
      await prisma.cartItem.delete({ where: { id: itemId } });
      deletedProductId = String(item.productId);
    }

    const variantMap = readCartVariantsCookie(req);
    if (deletedProductId) {
      delete variantMap[deletedProductId];
    }
    return attachVariantCookie(NextResponse.json({ success: true }), variantMap);
  } catch (error: any) {
    if (error.message === 'UNAUTHORIZED')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (error.message.startsWith('FORBIDDEN'))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    console.error('DELETE CartItem Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
