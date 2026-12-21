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
import { RouteContext } from '../types';

function findCatalogItem(productId: string): Record<string, unknown> | null {
  return findCatalogJsonProductById(productId) || findVirtualOfferingCatalogItem(productId);
}

async function loadCatalogVariantDbMap(
  productIds: string[],
  existingProducts: Array<Record<string, unknown> | null | undefined> = []
): Promise<Map<string, Record<string, unknown>>> {
  const map = new Map<string, Record<string, unknown>>();
  for (const p of existingProducts) {
    if (p && p.id) {
      map.set(String(p.id), p);
    }
  }
  const linkedIds = new Set<string>();
  for (const pId of productIds) {
    const cat = findCatalogItem(pId);
    if (cat && Array.isArray(cat.variants)) {
      for (const v of cat.variants as Array<Record<string, unknown>>) {
        if (v?.id) {
          const vid = String(v.id);
          if (!map.has(vid)) {
            linkedIds.add(vid);
          }
        }
      }
    }
  }
  if (linkedIds.size > 0) {
    try {
      const rows = await prisma.product.findMany({
        where: { id: { in: Array.from(linkedIds) } },
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          tags: true,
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
          seller: { select: { accountStatus: true } },
        },
      });
      for (const row of rows) {
        map.set(String(row.id), row as unknown as Record<string, unknown>);
      }
    } catch (err) {
      console.warn('Variant DB lookup fallback in cart:', err);
    }
  }
  return map;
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

export async function handleGetCart(req: NextRequest) {
  try {
    const session = await requireCustomer();
    const cart = await prisma.cart.findUnique({
      where: { userId: session.userId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                description: true,
                category: true,
                tags: true,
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
                seller: { select: { accountStatus: true } },
              },
            },
          },
        },
      },
    });
    if (!cart) return NextResponse.json({ items: [], totalAmount: 0 });

    const variantCookies = readCartVariantsCookie(req);
    const productIds = cart.items.map((item) => String(item.productId));
    const variantDbMap = await loadCatalogVariantDbMap(
      productIds,
      cart.items.map((item) => item.product as unknown as Record<string, unknown>)
    );

    let totalAmount = 0;
    const items = cart.items.map((item) => {
      const productRecord = item.product as unknown as Record<string, unknown>;
      const catalogItem = findCatalogItem(item.productId);
      const selectedVariantLabel = variantCookies[String(item.productId)] || undefined;
      const pricing = resolveLineItemPricing({
        product: productRecord,
        catalogItem,
        variantLabel: selectedVariantLabel,
        quantity: item.quantity,
        variantDbMap,
      });

      const effectivePrice = pricing.unitPriceINR;
      const variantInStock = pricing.matchedVariant ? pricing.matchedVariant.inStock !== false : true;
      const isAvailable =
        item.product.status === ProductStatus.PUBLISHED &&
        item.product.isActive !== false &&
        item.product.stock >= item.quantity &&
        variantInStock &&
        effectivePrice > 0 &&
        (!item.product.seller || item.product.seller.accountStatus === SellerAccountStatus.ACTIVE);
      if (isAvailable) totalAmount += effectivePrice * item.quantity;

      const baseUnitINR = pricing.matchedVariant
        ? pricing.matchedVariant.price
        : normalizeProductBasePriceToINR(productRecord);
      const unitWeightKg = resolveItemUnitWeightKg({
        product: productRecord,
        catalogItem,
        variantLabel: pricing.matchedVariant?.size || selectedVariantLabel || null,
        packagingUnit: pricing.packagingUnit,
        variantDbMap,
      });

      return {
        ...item,
        variantLabel: pricing.matchedVariant?.size || selectedVariantLabel || undefined,
        packagingUnit: pricing.packagingUnit || undefined,
        unitWeightKg,
        effectivePrice,
        isAvailable,
        product: {
          ...item.product,
          title: pricing.displayTitle,
          price: baseUnitINR > 0 ? baseUnitINR : item.product.price,
          customerPrice: baseUnitINR > 0 ? baseUnitINR : item.product.customerPrice,
          _isINR: baseUnitINR > 0 ? true : undefined,
          currency: baseUnitINR > 0 ? 'INR' : undefined,
          wholesaleTiers: pricing.tiers,
          ...(catalogItem?.isGlass === true ? { isGlass: true } : {}),
        },
      };
    });
    return NextResponse.json({ items, totalAmount });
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

    let product = await prisma.product.findUnique({ where: { id: productId } });
    const catalogItem = findCatalogItem(String(productId));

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
      product = await prisma.product.upsert({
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
          wholesaleTiers: (Array.isArray(catalogItem.tiers) ? catalogItem.tiers : [])
            .filter((t: Record<string, unknown>) => t && Number(t.price) > 0)
            .map((t: Record<string, unknown>) => ({
              ...t,
              price: Math.round((Number(t.price) || 0) * 100),
            })),
        },
      });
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

    const variantMap = readCartVariantsCookie(req);
    const requestedVariant = typeof variantLabel === 'string' ? variantLabel.trim() : '';
    if (requestedVariant) {
      const variantDbMap = await loadCatalogVariantDbMap([String(productId)], [
        product as unknown as Record<string, unknown>,
      ]);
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
      variantMap[String(productId)] = matched?.size || requestedVariant;
    } else if (!update && variantLabel === null) {
      delete variantMap[String(productId)];
    }

    const cart = await prisma.cart.upsert({
      where: { userId: session.userId },
      create: { userId: session.userId },
      update: {},
    });

    const existingCartItem = await prisma.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId } },
      select: { quantity: true },
    });

    const targetQty = update ? quantity : (existingCartItem?.quantity || 0) + quantity;
    const MAX_CART_ITEM_QTY = 1000;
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

    await prisma.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId } },
      update: { quantity: targetQty },
      create: { cartId: cart.id, productId, quantity: targetQty },
    });

    const res = NextResponse.json({ success: true });
    return attachVariantCookie(res, variantMap);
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

    const cart = await prisma.cart.findUnique({ where: { userId: session.userId } });
    if (!cart) return NextResponse.json({ success: true });

    const variantMap = readCartVariantsCookie(req);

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
    } else {
      return NextResponse.json({ error: 'Missing itemId or productId to delete' }, { status: 400 });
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
    const { items = [] } = body;

    if (!Array.isArray(items)) {
      return NextResponse.json({ items: [], totalAmount: 0 });
    }

    const productIds = items.map((i: any) => String(i.productId)).filter(Boolean);
    if (productIds.length === 0) {
      return NextResponse.json({ items: [], totalAmount: 0 });
    }

    let products: any[] = [];
    try {
      products = await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          tags: true,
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
          seller: { select: { accountStatus: true } },
        },
      });
    } catch (dbErr) {
      console.warn('Prisma findMany fallback in guest cart:', dbErr);
    }

    const variantDbMap = await loadCatalogVariantDbMap(
      productIds,
      products as unknown as Array<Record<string, unknown>>
    );

    let totalAmount = 0;
    const populatedItems = items
      .map((reqItem: any) => {
        const productId = String(reqItem.productId);
        const dbProduct = products.find((p) => String(p.id) === productId) || null;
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

        const pricing = resolveLineItemPricing({
          product: dbProduct as unknown as Record<string, unknown> | null,
          catalogItem,
          variantLabel: rawVariantLabel,
          quantity,
          variantDbMap,
        });

        const effectivePrice = pricing.unitPriceINR;
        const variantInStock = pricing.matchedVariant ? pricing.matchedVariant.inStock !== false : true;
        const basePriceCheck = dbProduct
          ? normalizeProductBasePriceToINR(dbProduct)
          : Number(catalogItem?.price || 0);
        const isQuoteOnly = basePriceCheck <= 0 || effectivePrice <= 0;

        const isAvailable = dbProduct
          ? dbProduct.status === ProductStatus.PUBLISHED &&
            dbProduct.isActive !== false &&
            dbProduct.stock >= quantity &&
            variantInStock &&
            !isQuoteOnly &&
            effectivePrice > 0 &&
            (!dbProduct.seller || dbProduct.seller.accountStatus === SellerAccountStatus.ACTIVE)
          : !isQuoteOnly && effectivePrice > 0 && variantInStock;

        if (isAvailable) totalAmount += effectivePrice * quantity;

        const baseUnitINR = pricing.matchedVariant
          ? pricing.matchedVariant.price
          : basePriceCheck;

        const normalizedProduct = dbProduct
          ? {
              ...dbProduct,
              title: pricing.displayTitle,
              price: baseUnitINR > 0 ? baseUnitINR : dbProduct.price,
              customerPrice: baseUnitINR > 0 ? baseUnitINR : dbProduct.customerPrice,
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

        const resolvedVariantLabel = pricing.matchedVariant?.size || rawVariantLabel || undefined;
        const unitWeightKg = resolveItemUnitWeightKg({
          product: dbProduct as unknown as Record<string, unknown> | null,
          catalogItem,
          variantLabel: resolvedVariantLabel || null,
          packagingUnit: pricing.packagingUnit,
          variantDbMap,
        });

        return {
          id: `guest-${normalizedProduct.id}${resolvedVariantLabel ? `-${resolvedVariantLabel}` : ''}`,
          productId: normalizedProduct.id,
          variantLabel: resolvedVariantLabel,
          packagingUnit: pricing.packagingUnit || undefined,
          unitWeightKg,
          quantity,
          effectivePrice,
          isAvailable,
          product: normalizedProduct,
        };
      })
      .filter(Boolean);

    return NextResponse.json({ items: populatedItems, totalAmount });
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

    const productIds = items.map((i: any) => i.productId).filter(Boolean);

    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        status: ProductStatus.PUBLISHED,
      },
      include: {
        seller: { select: { accountStatus: true } },
      },
    });

    const validProducts = new Map(products.map((p) => [p.id, p]));

    const cart = await prisma.cart.upsert({
      where: { userId: session.userId },
      create: { userId: session.userId },
      update: {},
    });

    const variantMap = readCartVariantsCookie(req);

    for (const reqItem of items) {
      let product = validProducts.get(reqItem.productId);

      if (!product) {
        const catalogItem = findCatalogItem(String(reqItem.productId));
        if (catalogItem) {
          if (catalogItem.isQuoteOnly || Number(catalogItem.price) <= 0 || catalogItem.inStock === false) {
            continue;
          }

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
          product = await prisma.product.upsert({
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
              wholesaleTiers: (Array.isArray(catalogItem.tiers) ? catalogItem.tiers : [])
                .filter((t: Record<string, unknown>) => t && Number(t.price) > 0)
                .map((t: Record<string, unknown>) => ({
                  ...t,
                  price: Math.round((Number(t.price) || 0) * 100),
                })),
            },
            include: {
              seller: { select: { accountStatus: true } },
            },
          });

          validProducts.set(product.id, product);
        }
      }

      if (!product) continue;
      if (product.status !== ProductStatus.PUBLISHED || product.isActive === false) continue;
      if (product.seller && (product.seller as any).accountStatus !== SellerAccountStatus.ACTIVE)
        continue;
      if (product.price <= 0 || (product.customerPrice !== null && product.customerPrice <= 0))
        continue;

      const requestedQty = Math.max(1, parseInt(String(reqItem.quantity), 10) || 1);

      const existingItem = await prisma.cartItem.findUnique({
        where: { cartId_productId: { cartId: cart.id, productId: product.id } },
      });

      const newQty = existingItem ? existingItem.quantity + requestedQty : requestedQty;
      const finalQty = Math.min(newQty, product.stock);

      if (finalQty > 0) {
        await prisma.cartItem.upsert({
          where: { cartId_productId: { cartId: cart.id, productId: product.id } },
          update: { quantity: finalQty },
          create: { cartId: cart.id, productId: product.id, quantity: finalQty },
        });
        if (typeof reqItem.variantLabel === 'string' && reqItem.variantLabel.trim()) {
          variantMap[String(product.id)] = reqItem.variantLabel.trim();
        }
      }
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

    if (quantity > 1000) {
      return NextResponse.json({ error: 'Maximum allowed quantity is 1,000 units' }, { status: 400 });
    }

    const item = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true, product: true },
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
    return NextResponse.json({ success: true });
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

    const item = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true },
    });
    if (!item || item.cart.userId !== session.userId) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    await prisma.cartItem.delete({ where: { id: itemId } });
    const variantMap = readCartVariantsCookie(req);
    delete variantMap[String(item.productId)];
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
