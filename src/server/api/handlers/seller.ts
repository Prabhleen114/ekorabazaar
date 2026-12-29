import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import prisma from '@/lib/db';
import { requireAuth, requireSeller, requireSellerOwnership } from '@/lib/auth';
import { getSession } from '@/lib/session';
import * as razorpayLib from '@/lib/razorpay';
import {
  PaymentType,
  PaymentStatus,
  SellerApplicationStatus,
  SellerAccountStatus,
  ProductStatus,
} from '@prisma/client';
import { supabaseServer, isSupabaseConfigured } from '@/lib/supabase';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { roundPrice, roundTiersWithDiscountPriority } from '@/lib/pricing-rounding';
import { normalizeProductBasePriceToINR } from '@/lib/pricing';
import { invalidateCatalogCache } from '@/lib/catalog';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { RouteContext, handleAuthError } from '../types';

const SELLER_ONBOARDING_FEE = parseInt(process.env.SELLER_ONBOARDING_FEE || '49900', 10);

export async function handleSellerPaymentCreateOrder(_req: NextRequest) {
  try {
    const session = await requireAuth();

    const seller = await prisma.seller.findUnique({
      where: { userId: session.userId! },
    });

    if (!seller) {
      return NextResponse.json(
        { error: 'Seller application not found. Complete application first.' },
        { status: 400 }
      );
    }

    if (
      seller.applicationStatus !== SellerApplicationStatus.DRAFT &&
      seller.applicationStatus !== SellerApplicationStatus.REJECTED
    ) {
      return NextResponse.json({ error: 'Invalid application status for payment.' }, { status: 400 });
    }

    let getClient: (() => typeof razorpayLib.razorpay) | undefined;
    let getKeyId: (() => string | null) | undefined;
    try {
      getClient = (razorpayLib as Record<string, unknown>).getRazorpayClient as typeof getClient;
    } catch {}
    try {
      getKeyId = (razorpayLib as Record<string, unknown>).getRazorpayKeyId as typeof getKeyId;
    } catch {}
    const activeRazorpay = typeof getClient === 'function' ? getClient() : razorpayLib.razorpay;
    const activeRazorpayKeyId =
      typeof getKeyId === 'function' ? getKeyId() : process.env.RAZORPAY_KEY_ID?.trim() || null;

    if (!activeRazorpay) {
      console.error('[SELLER_PAYMENT] Payment gateway is not configured');
      return NextResponse.json(
        { error: 'Payment gateway is temporarily unavailable.' },
        { status: 503 }
      );
    }

    const options = {
      amount: SELLER_ONBOARDING_FEE,
      currency: 'INR',
      receipt: `seller_reg_${seller.id.substring(0, 10)}_${Date.now()}`,
    };

    const order = await activeRazorpay.orders.create(options);
    const rzpOrderId = order.id;

    const payment = await prisma.payment.create({
      data: {
        userId: session.userId!,
        sellerId: seller.id,
        amount: SELLER_ONBOARDING_FEE,
        currency: 'INR',
        type: PaymentType.SELLER_ONBOARDING,
        status: PaymentStatus.PENDING,
        razorpayOrderId: rzpOrderId,
      },
    });

    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      razorpayOrderId: rzpOrderId,
      ...(activeRazorpayKeyId ? { razorpayKeyId: activeRazorpayKeyId } : {}),
      currency: 'INR',
      amount: SELLER_ONBOARDING_FEE,
    });
  } catch (error: any) {
    console.error('Create Seller Payment Order Error:', error);
    if (error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleSellerPaymentConfirmPayment(req: NextRequest) {
  try {
    const session = await requireAuth();

    const body = await req.json();
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = body;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json({ error: 'Missing Razorpay payment parameters.' }, { status: 400 });
    }

    const isValid = razorpayLib.verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid payment signature.' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { razorpayOrderId },
      });

      if (!payment) {
        throw new Error('Payment record not found.');
      }

      if (payment.userId !== session.userId) {
        throw new Error('Unauthorized payment manipulation.');
      }

      if (payment.status === PaymentStatus.CAPTURED) {
        return { alreadyVerified: true, payment };
      }

      const updatedPaymentResult = await tx.payment.updateMany({
        where: { id: payment.id, status: PaymentStatus.PENDING },
        data: {
          status: PaymentStatus.CAPTURED,
          razorpayPaymentId,
        },
      });

      if (updatedPaymentResult.count === 0) {
        return { alreadyVerified: true, payment };
      }

      if (payment.sellerId) {
        await tx.seller.update({
          where: { id: payment.sellerId },
          data: {
            applicationStatus: SellerApplicationStatus.UNDER_REVIEW,
          },
        });
      }

      return { alreadyVerified: false, payment };
    });

    return NextResponse.json({ success: true, message: 'Payment verified successfully.', result });
  } catch (error: unknown) {
    console.error('Verify Seller Payment Error:', error);
    const msg = error instanceof Error ? error.message : '';
    if (
      msg === 'UNAUTHORIZED' ||
      msg === 'Unauthorized payment manipulation.'
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handlePostSellerProduct(req: NextRequest) {
  try {
    const session = await requireSeller();
    const body = await req.json().catch(() => ({}));
    const { title, description, category, price, stock, moq, imageUrl, wholesaleTiers } = body;

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    if (price === undefined || isNaN(parseInt(price, 10)) || parseInt(price, 10) <= 0) {
      return NextResponse.json({ error: 'Valid price is required' }, { status: 400 });
    }

    const seller = await prisma.seller.findUnique({ where: { id: session.sellerId! } });
    if (!seller || seller.accountStatus !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'Your account must be active to create products.' },
        { status: 403 }
      );
    }

    // Parse incoming price cleanly: only divide by 100 when payload explicitly sets isPaise: true
    const rawPriceNum = typeof price === 'number' ? price : parseFloat(String(price));
    const priceRupees = body.isPaise === true ? rawPriceNum / 100 : rawPriceNum;

    const roundedPriceRupees = Math.round(roundPrice(priceRupees));
    const finalPriceRupees = Math.max(1, roundedPriceRupees);

    // Bulk quantity pricing has been removed platform-wide.
    const product = await prisma.product.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        category: category?.trim() || null,
        price: finalPriceRupees,
        stock: stock !== undefined ? parseInt(stock, 10) : 0,
        moq: moq !== undefined ? parseInt(moq, 10) : 1,
        imageUrl: imageUrl || null,
        wholesaleTiers: undefined,
        sellerId: session.sellerId!,
        source: 'SELLER',
        status: ProductStatus.PENDING_APPROVAL,
      },
    });

    return NextResponse.json({ success: true, product });
  } catch (error: any) {
    console.error('Create Seller Product Error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handlePatchSellerProductById(req: NextRequest, { params }: RouteContext) {
  try {
    await requireSeller();
    const { productId } = await params;
    if (!productId) {
      return NextResponse.json({ error: 'Missing productId' }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const { title, description, category, price, stock, moq, imageUrl, wholesaleTiers } = body;

    const product = await prisma.product.findUnique({ where: { id: productId } });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    if (!product.sellerId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await requireSellerOwnership(product.sellerId);

    const seller = await prisma.seller.findUnique({ where: { id: product.sellerId! } });
    if (!seller || seller.accountStatus !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'Your account must be active to edit products.' },
        { status: 403 }
      );
    }

    if (stock !== undefined && (isNaN(parseInt(stock, 10)) || parseInt(stock, 10) < 0)) {
      return NextResponse.json(
        { error: 'Stock must be a valid non-negative number.' },
        { status: 400 }
      );
    }
    if (moq !== undefined && (isNaN(parseInt(moq, 10)) || parseInt(moq, 10) <= 0)) {
      return NextResponse.json({ error: 'MOQ must be a valid positive number.' }, { status: 400 });
    }
    if (price !== undefined && (isNaN(parseInt(price, 10)) || parseInt(price, 10) <= 0)) {
      return NextResponse.json(
        { error: 'Price must be a valid positive number.' },
        { status: 400 }
      );
    }

    const updateData: any = {
      ...(title && { title: title.trim() }),
      ...(description !== undefined && { description: description?.trim() || null }),
      ...(category !== undefined && { category: category?.trim() || null }),
      ...(stock !== undefined && { stock: parseInt(stock, 10) }),
      ...(moq !== undefined && { moq: parseInt(moq, 10) }),
      ...(imageUrl !== undefined && { imageUrl: imageUrl || null }),
      // Bulk quantity pricing has been removed platform-wide.
      ...(wholesaleTiers !== undefined && { wholesaleTiers: null }),
    };

    if (product.status === ProductStatus.REJECTED) {
      updateData.status = ProductStatus.PENDING_APPROVAL;
      updateData.rejectionReason = null;
    }

    let roundedNewPriceRupees = undefined;
    if (price !== undefined) {
      const rawPriceNum = typeof price === 'number' ? price : parseFloat(String(price));
      const priceRupees = body.isPaise === true ? rawPriceNum / 100 : rawPriceNum;
      roundedNewPriceRupees = Math.max(1, Math.round(roundPrice(priceRupees)));
    }

    if (roundedNewPriceRupees !== undefined && roundedNewPriceRupees !== product.price) {
      const newPrice = roundedNewPriceRupees;

      if (product.status === ProductStatus.DRAFT || product.status === ProductStatus.REJECTED) {
        updateData.price = newPrice;
      } else {
        await prisma.priceChangeRequest.updateMany({
          where: { productId: product.id, status: 'PENDING' },
          data: { status: 'REJECTED', adminComment: 'Superseded by new request' },
        });

        await prisma.priceChangeRequest.create({
          data: {
            productId: product.id,
            sellerId: product.sellerId!,
            oldPrice: product.price,
            requestedPrice: newPrice,
          },
        });
      }
    }

    const updatedProduct = await prisma.product.update({
      where: { id: productId },
      data: updateData,
    });

    invalidateCatalogCache();
    try {
      revalidatePath(`/products/${productId}`);
      revalidatePath('/shop');
    } catch {}
    return NextResponse.json({ success: true, product: updatedProduct });
  } catch (error: any) {
    console.error('Edit Seller Product Error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handlePostSellerProductSubmit(_req: NextRequest, { params }: RouteContext) {
  try {
    await requireSeller();
    const { productId } = await params;
    if (!productId) {
      return NextResponse.json({ error: 'Missing productId' }, { status: 400 });
    }

    const product = await prisma.product.findUnique({ where: { id: productId } });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    if (!product.sellerId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await requireSellerOwnership(product.sellerId);

    const seller = await prisma.seller.findUnique({ where: { id: product.sellerId! } });
    if (!seller || seller.accountStatus !== 'ACTIVE') {
      return NextResponse.json(
        { error: 'Your account must be active to submit products.' },
        { status: 403 }
      );
    }

    if (product.status !== ProductStatus.DRAFT) {
      return NextResponse.json(
        { error: 'Only DRAFT products can be submitted for approval.' },
        { status: 400 }
      );
    }

    if (!product.title || product.price <= 0) {
      return NextResponse.json(
        { error: 'Product is incomplete and cannot be submitted.' },
        { status: 400 }
      );
    }

    const updatedProduct = await prisma.product.update({
      where: { id: productId },
      data: {
        status: ProductStatus.PENDING_APPROVAL,
      },
    });

    return NextResponse.json({ success: true, product: updatedProduct });
  } catch (error: any) {
    console.error('Submit Seller Product Error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handlePostSellerUploadImage(req: NextRequest) {
  try {
    const session = await requireSeller();

    if (!isSupabaseConfigured) {
      return NextResponse.json(
        { error: 'Image upload is not configured yet. Please contact the administrator.' },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Image must be less than 5MB' }, { status: 400 });
    }

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Only JPG, JPEG, PNG, and WEBP files are allowed.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const magicBytes = buffer.slice(0, 12);
    const isJpeg = magicBytes[0] === 0xff && magicBytes[1] === 0xd8 && magicBytes[2] === 0xff;
    const isPng =
      magicBytes[0] === 0x89 &&
      magicBytes[1] === 0x50 &&
      magicBytes[2] === 0x4e &&
      magicBytes[3] === 0x47;
    const isWebp =
      magicBytes[0] === 0x52 &&
      magicBytes[1] === 0x49 &&
      magicBytes[2] === 0x46 &&
      magicBytes[3] === 0x46 &&
      magicBytes[8] === 0x57 &&
      magicBytes[9] === 0x45 &&
      magicBytes[10] === 0x42 &&
      magicBytes[11] === 0x50;
    if (!isJpeg && !isPng && !isWebp) {
      return NextResponse.json(
        { error: 'File content does not match a valid image format.' },
        { status: 400 }
      );
    }

    const derivedExt = isJpeg ? 'jpg' : isPng ? 'png' : 'webp';
    const derivedMime = isJpeg ? 'image/jpeg' : isPng ? 'image/png' : 'image/webp';
    const timestamp = Date.now();
    const random = crypto.randomUUID().slice(0, 8);
    const filePath = `${session.sellerId}/${timestamp}-${random}.${derivedExt}`;

    const { error: uploadError } = await supabaseServer.storage
      .from('product-images')
      .upload(filePath, buffer, {
        contentType: derivedMime,
        upsert: false,
      });

    if (uploadError) {
      console.error('Supabase storage upload error:', uploadError);
      return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
    }

    const {
      data: { publicUrl },
    } = supabaseServer.storage.from('product-images').getPublicUrl(filePath);

    return NextResponse.json({
      success: true,
      url: publicUrl,
    });
  } catch (error: any) {
    console.error('Upload product image error:', error);
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handlePostSellerApplication(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitResult = rateLimit(`seller-app:${ip}`, { limit: 10, windowMs: 15 * 60 * 1000 });
    if (!limitResult.success) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${limitResult.reset} seconds.` },
        { status: 429, headers: { 'Retry-After': String(limitResult.reset) } }
      );
    }

    const session = await getSession();
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid application payload' }, { status: 400 });
    }

    const brandName = typeof body.brandName === 'string' ? body.brandName.trim().slice(0, 150) : '';
    const legalName = typeof body.legalName === 'string' && body.legalName.trim()
      ? body.legalName.trim().slice(0, 150)
      : (typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 150) : brandName);
    const address = typeof body.address === 'string' ? body.address.trim().slice(0, 500) : '';
    const gstNumber = typeof body.gstNumber === 'string' ? body.gstNumber.trim().toUpperCase().slice(0, 20) : '';
    const panNumber = typeof body.panNumber === 'string' ? body.panNumber.trim().toUpperCase().slice(0, 20) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : null;
    const phone = typeof body.mobile === 'string' ? body.mobile.trim().slice(0, 20) : (typeof body.phone === 'string' ? body.phone.trim().slice(0, 20) : null);
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 100) : null;
    const state = typeof body.state === 'string' ? body.state.trim().slice(0, 100) : null;
    const pincode = typeof body.pinCode === 'string' ? body.pinCode.trim().slice(0, 12) : (typeof body.pincode === 'string' ? body.pincode.trim().slice(0, 12) : null);

    if (!brandName || !address) {
      return NextResponse.json({ error: 'Brand name and business address are required.' }, { status: 400 });
    }

    let currentUserId = session?.userId;

    if (!currentUserId) {
      if (!email || !password || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          { error: 'Valid email and password are required to create your account.' },
          { status: 400 }
        );
      }
      if (password.length < 8 || password.length > 256) {
        return NextResponse.json(
          { error: 'Password must be between 8 and 256 characters.' },
          { status: 400 }
        );
      }

      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        return NextResponse.json(
          { error: 'An account with this email already exists. Please log in.' },
          { status: 409 }
        );
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const newUser = await prisma.user.create({
        data: {
          email,
          passwordHash,
          name: fullName,
          phone,
          businessName: brandName,
          // Keep CUSTOMER role until admin approves the seller account
          role: 'CUSTOMER',
        },
      });

      currentUserId = newUser.id;
    }

    const existingSeller = await prisma.seller.findUnique({
      where: { userId: currentUserId },
      select: { id: true, applicationStatus: true },
    });

    const preserveStatus =
      existingSeller &&
      (existingSeller.applicationStatus === SellerApplicationStatus.APPROVED ||
        existingSeller.applicationStatus === SellerApplicationStatus.UNDER_REVIEW ||
        existingSeller.applicationStatus === SellerApplicationStatus.SUBMITTED);

    const seller = await prisma.seller.upsert({
      where: { userId: currentUserId },
      update: {
        brandName,
        ...(preserveStatus ? {} : { applicationStatus: SellerApplicationStatus.DRAFT }),
      },
      create: {
        id: `EKO-SELL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        userId: currentUserId,
        brandName,
        applicationStatus: SellerApplicationStatus.DRAFT,
        accountStatus: SellerAccountStatus.DISABLED,
      },
    });

    const sanitizeDocUrl = (val: unknown): string | null => {
      if (typeof val !== 'string') return null;
      const trimmed = val.trim().slice(0, 500);
      if (!trimmed) return null;
      try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'https:' ? parsed.toString() : null;
      } catch {
        return null;
      }
    };

    const documentUrls = {
      gstCertificateUrl: sanitizeDocUrl(body.gstCertificateUrl),
      panCardUrl: sanitizeDocUrl(body.panCardUrl),
      aadhaarCardUrl: sanitizeDocUrl(body.aadhaarCardUrl),
      businessLogoUrl: sanitizeDocUrl(body.businessLogoUrl),
      profilePhotoUrl: sanitizeDocUrl(body.profilePhotoUrl),
      catalogueUrl: sanitizeDocUrl(body.catalogueUrl),
    };

    const gstStatus = gstNumber ? 'PENDING_VERIFICATION' : 'NOT_SUBMITTED';

    await prisma.sellerBusiness.upsert({
      where: { sellerId: seller.id },
      update: {
        legalName: legalName || brandName,
        tradeName: brandName,
        address,
        city,
        state,
        pincode,
        gstin: gstNumber || panNumber || '',
        gstStatus,
        documentUrls,
      },
      create: {
        sellerId: seller.id,
        legalName: legalName || brandName,
        tradeName: brandName,
        businessType: gstNumber ? 'REGISTERED' : 'INDIVIDUAL',
        address,
        city,
        state,
        pincode,
        gstin: gstNumber || panNumber || '',
        gstStatus,
        documentUrls,
      },
    });

    return NextResponse.json({
      success: true,
      sellerId: seller.id,
      status: seller.applicationStatus,
    });
  } catch (error: any) {
    console.error('Seller Application API Error:', error);
    if (error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleGetSellerApplication(_req: NextRequest) {
  try {
    const session = await requireAuth();

    const seller = await prisma.seller.findUnique({
      where: { userId: session.userId! },
      include: { businessDetails: true },
    });

    if (!seller) {
      return NextResponse.json({ error: 'Seller application not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, application: seller });
  } catch (error: any) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// 9. GET /api/seller/overview
// ---------------------------------------------------------------------------
export async function handleGetSellerOverview(_req: NextRequest) {
  try {
    const session = await requireSeller();
    if (!session.sellerId) {
      return NextResponse.json({ error: 'Forbidden: Seller account required' }, { status: 403 });
    }

    const seller = await prisma.seller.findUnique({
      where: { id: session.sellerId },
      include: {
        businessDetails: true,
        _count: { select: { products: true, payments: true } }
      }
    });

    if (!seller) {
      return NextResponse.json({ error: 'Seller not found' }, { status: 404 });
    }

    const publishedProductsCount = await prisma.product.count({
      where: {
        sellerId: session.sellerId,
        status: 'PUBLISHED'
      }
    });

    return NextResponse.json({
      seller,
      publishedProductsCount,
    });
  } catch (error: any) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// 10. GET /api/seller/orders
// ---------------------------------------------------------------------------
export async function handleGetSellerOrders(_req: NextRequest) {
  try {
    const session = await requireSeller();
    if (!session.sellerId) {
      return NextResponse.json({ error: 'Forbidden: Seller account required' }, { status: 403 });
    }

    const seller = await prisma.seller.findUnique({
      where: { id: session.sellerId }
    });

    if (!seller) {
      return NextResponse.json({ error: 'Seller not found' }, { status: 404 });
    }

    if (seller.accountStatus !== 'ACTIVE') {
      return NextResponse.json({
        locked: true,
        accountStatus: seller.accountStatus,
        orders: []
      });
    }

    const orderItems = await prisma.orderItem.findMany({
      where: { sellerId: session.sellerId },
      select: {
        id: true,
        orderId: true,
        productId: true,
        productNameSnapshot: true,
        priceSnapshot: true,
        quantity: true,
        subtotal: true,
        createdAt: true,
        order: {
          select: {
            id: true,
            status: true,
            shippingStatus: true,
            awbCode: true,
            courierName: true,
            trackingUrl: true,
            createdAt: true,
            shippedAt: true,
            deliveredAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ locked: false, orders: orderItems });
  } catch (error: any) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// 11. GET /api/seller/products
// ---------------------------------------------------------------------------
export async function handleGetSellerProducts(_req: NextRequest) {
  try {
    const session = await requireSeller();
    if (!session.sellerId) {
      return NextResponse.json({ error: 'Forbidden: Seller account required' }, { status: 403 });
    }

    const seller = await prisma.seller.findUnique({
      where: { id: session.sellerId },
      include: { products: { orderBy: { createdAt: 'desc' } } }
    });

    if (!seller) {
      return NextResponse.json({ error: 'Seller not found' }, { status: 404 });
    }

    if (seller.accountStatus !== 'ACTIVE') {
      return NextResponse.json({
        locked: true,
        accountStatus: seller.accountStatus,
        products: []
      });
    }

    return NextResponse.json({ locked: false, products: seller.products });
  } catch (error: any) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// 12. GET /api/seller/products/:productId
// ---------------------------------------------------------------------------
export async function handleGetSellerProductById(_req: NextRequest, { params }: RouteContext) {
  try {
    const session = await requireSeller();
    if (!session.sellerId) {
      return NextResponse.json({ error: 'Forbidden: Seller account required' }, { status: 403 });
    }
    const { productId } = await params;

    const product = await prisma.product.findUnique({
      where: { id: productId }
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    if (product.sellerId !== session.sellerId) {
      return NextResponse.json({ error: 'Forbidden: You do not own this resource' }, { status: 403 });
    }

    return NextResponse.json({ product });
  } catch (error: any) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// 13. DELETE /api/seller/products/:productId
// ---------------------------------------------------------------------------
export async function handleDeleteSellerProductById(_req: NextRequest, { params }: RouteContext) {
  try {
    const session = await requireSeller();
    if (!session.sellerId) {
      return NextResponse.json({ error: 'Forbidden: Seller account required' }, { status: 403 });
    }
    const { productId } = await params;

    const product = await prisma.product.findUnique({
      where: { id: productId }
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    if (product.sellerId !== session.sellerId) {
      return NextResponse.json({ error: 'Forbidden: You do not own this resource' }, { status: 403 });
    }

    await prisma.product.delete({ where: { id: productId } });
    invalidateCatalogCache();

    invalidateCatalogCache();
    try {
      revalidatePath(`/products/${productId}`);
      revalidatePath('/shop');
    } catch {}

    return NextResponse.json({ success: true });
  } catch (error: any) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// 14. GET /api/seller/profile
// ---------------------------------------------------------------------------
export async function handleGetSellerProfile(_req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!session.sellerId) {
      return NextResponse.json({ error: 'Forbidden: Seller account required' }, { status: 403 });
    }

    const seller = await prisma.seller.findUnique({
      where: { id: session.sellerId },
      include: {
        businessDetails: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            businessName: true,
            role: true,
          },
        },
      },
    });

    if (!seller) {
      return NextResponse.json({ error: 'Seller not found' }, { status: 404 });
    }

    return NextResponse.json({ seller });
  } catch (error: any) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

