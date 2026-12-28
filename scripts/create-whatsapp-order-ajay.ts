import dotenv from 'dotenv';
dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local', override: true });

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { OrderStatus, PaymentStatus, PaymentType, ShippingStatus } from '@prisma/client';
import prisma from '../src/lib/db';
import { computeInvoiceTaxBreakdown } from '../src/lib/hsn-gst';

const IDEMPOTENCY_KEY = 'manual_whatsapp_2026-12-29_interidajay_395000';
const PAYMENT_DATE = new Date('2026-12-29T00:04:00+05:30');

const CUSTOMER = {
  name: 'Ajay Monga',
  email: 'interidajay@gmail.com',
  phone: '+91 99923 73117',
};

const SHIPPING_ADDRESS = {
  name: 'Ajay Monga',
  fullName: 'Ajay Monga',
  email: 'interidajay@gmail.com',
  phone: '+91 99923 73117',
  line1: '001, MV PRIDE, BAGMANE CONSTELLATION BUSINESS PARK',
  line2: 'Goshala Rd, Ferns City, Doddanekkundi',
  addressLine1: '001, MV PRIDE, BAGMANE CONSTELLATION BUSINESS PARK',
  addressLine2: 'Goshala Rd, Ferns City, Doddanekkundi',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560048',
  country: 'India',
  shippingMethod: 'STANDARD',
};

const REQUESTED_ITEMS = [
  { productId: '8262', variantSize: '100 g / Standard Bottle', quantity: 1, expectedPriceINR: 900 },
  { productId: '8269', variantSize: '100 g / Standard Bottle', quantity: 1, expectedPriceINR: 700 },
  { productId: '8264', variantSize: '100 g / Standard Bottle', quantity: 1, expectedPriceINR: 700 },
  { productId: '8294', variantSize: '100 g / Standard Bottle', quantity: 1, expectedPriceINR: 900 },
  { productId: '8335', variantSize: '100 g / Standard Bottle', quantity: 1, expectedPriceINR: 750 },
] as const;

interface CatalogJsonProduct {
  id: string;
  name?: string;
  title?: string;
  category?: string;
  weightKg?: number;
  variants?: Array<{ size: string; price: number; weightKg?: number }>;
}

function loadVerifiedCatalogItems() {
  const catalogPath = path.resolve(process.cwd(), 'src/lib/data/products.json');
  const raw = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const products: CatalogJsonProduct[] = Array.isArray(raw) ? raw : raw.products || [];
  const byId = new Map(products.map((p) => [String(p.id), p]));

  return REQUESTED_ITEMS.map((req) => {
    const prod = byId.get(req.productId);
    if (!prod) {
      throw new Error(`Catalog product ${req.productId} not found in products.json`);
    }
    const variant = prod.variants?.find((v) => v.size === req.variantSize);
    if (!variant) {
      throw new Error(`Variant "${req.variantSize}" not found for product ${req.productId}`);
    }
    if (Number(variant.price) !== req.expectedPriceINR) {
      throw new Error(
        `Price mismatch for product ${req.productId}: catalog=${variant.price}, expected=${req.expectedPriceINR}`
      );
    }
    const baseTitle = prod.name || prod.title || `Product ${req.productId}`;
    const unitPricePaise = Math.round(req.expectedPriceINR * 100);
    const subtotalPaise = unitPricePaise * req.quantity;
    return {
      productId: String(prod.id),
      productNameSnapshot: `${baseTitle} — ${req.variantSize}`,
      baseTitle,
      category: prod.category || 'Fine Fragrances',
      variantSize: req.variantSize,
      weightKg: Number(variant.weightKg ?? prod.weightKg ?? 0.1),
      quantity: req.quantity,
      unitPriceINR: req.expectedPriceINR,
      priceSnapshot: unitPricePaise,
      subtotalPaise,
    };
  });
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const items = loadVerifiedCatalogItems();

  const subtotalPaise = items.reduce((s, i) => s + i.subtotalPaise, 0);
  const totalWeightKg = Math.round(items.reduce((s, i) => s + i.weightKg * i.quantity, 0) * 1000) / 1000;
  if (subtotalPaise !== 395000) {
    throw new Error(`Expected subtotal 395000 paise (INR 3950), got ${subtotalPaise}`);
  }

  const taxSummary = computeInvoiceTaxBreakdown({
    items: items.map((i) => ({
      name: i.productNameSnapshot,
      productId: i.productId,
      quantity: i.quantity,
      unitPricePaise: i.priceSnapshot,
      subtotalPaise: i.subtotalPaise,
      category: i.category,
    })),
    discountPaise: 0,
    shippingPaise: 0,
    state: SHIPPING_ADDRESS.state,
    country: SHIPPING_ADDRESS.country,
  });

  const existingPayment = await prisma.payment.findUnique({
    where: { webhookEventId: IDEMPOTENCY_KEY },
    include: {
      order: {
        include: {
          items: true,
          customer: { select: { id: true, email: true, name: true } },
          payments: true,
          statusHistory: true,
        },
      },
    },
  });

  if (existingPayment?.order) {
    console.log(
      JSON.stringify(
        {
          alreadyExists: true,
          orderId: existingPayment.order.id,
          paymentId: existingPayment.id,
          customerId: existingPayment.order.customerId,
          customerEmail: existingPayment.order.customer.email,
          status: existingPayment.order.status,
          paymentStatus: existingPayment.order.paymentStatus,
          totalPaise: existingPayment.order.total,
          itemCount: existingPayment.order.items.length,
        },
        null,
        2
      )
    );
    return;
  }

  const normalizedEmail = CUSTOMER.email.toLowerCase();
  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, name: true, googleId: true },
  });

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          idempotencyKey: IDEMPOTENCY_KEY,
          existingUser,
          willCreateUnclaimedGuest: !existingUser,
          subtotalPaise,
          taxPaise: taxSummary.totalTaxPaise,
          totalPaise: subtotalPaise,
          totalWeightKg,
          items: items.map((i) => ({
            productId: i.productId,
            title: i.productNameSnapshot,
            qty: i.quantity,
            pricePaise: i.priceSnapshot,
          })),
        },
        null,
        2
      )
    );
    return;
  }

  const created = await prisma.$transaction(async (tx) => {
    // Double-check idempotency inside transaction
    const existingInTx = await tx.payment.findUnique({
      where: { webhookEventId: IDEMPOTENCY_KEY },
      select: { id: true, orderId: true },
    });
    if (existingInTx?.orderId) {
      const order = await tx.order.findUnique({
        where: { id: existingInTx.orderId },
        include: { items: true, payments: true, customer: { select: { id: true, email: true, name: true } } },
      });
      return { alreadyExists: true, order, paymentId: existingInTx.id };
    }

    let customerUser = await tx.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, name: true },
    });
    let isUnclaimedGuest = false;

    if (!customerUser) {
      // Unclaimed guest placeholder; automatically linked once the customer verifies ownership of `normalizedEmail`
      isUnclaimedGuest = true;
      const guestEmail = `guest_${crypto.randomUUID()}@guest.ekorabazaar.local`;
      customerUser = await tx.user.create({
        data: {
          email: guestEmail,
          name: CUSTOMER.name,
          role: 'CUSTOMER',
        },
        select: { id: true, email: true, name: true },
      });
    }

    // Reuse matching saved address if present; otherwise create a new Address linked to customerUser
    let address = await tx.address.findFirst({
      where: {
        userId: customerUser.id,
        pincode: SHIPPING_ADDRESS.pincode,
        line1: SHIPPING_ADDRESS.line1,
      },
      select: { id: true },
    });

    if (!address) {
      const existingAddrCount = await tx.address.count({ where: { userId: customerUser.id } });
      address = await tx.address.create({
        data: {
          userId: customerUser.id,
          name: SHIPPING_ADDRESS.name,
          phone: SHIPPING_ADDRESS.phone,
          line1: SHIPPING_ADDRESS.line1,
          line2: SHIPPING_ADDRESS.line2,
          city: SHIPPING_ADDRESS.city,
          state: SHIPPING_ADDRESS.state,
          pincode: SHIPPING_ADDRESS.pincode,
          country: SHIPPING_ADDRESS.country,
          isDefault: existingAddrCount === 0,
        },
        select: { id: true },
      });
    }

    const pricingSnapshot = {
      tax: Math.round(taxSummary.totalTaxPaise) / 100,
      shipping: 0,
      grandTotal: subtotalPaise / 100,
      eligibleSubtotal: subtotalPaise / 100,
      couponCode: null,
      couponApplied: false,
      couponDiscount: 0,
      tierId: null,
      tierDiscount: 0,
      totalSavings: 0,
      items: items.map((i) => ({
        productId: i.productId,
        title: i.productNameSnapshot,
        price: i.unitPriceINR,
        quantity: i.quantity,
        weightKg: i.weightKg,
        isDigital: false,
        selectedSize: i.variantSize,
        selectedVariantId: null,
      })),
      shippingBreakdown: {
        method: 'STANDARD',
        country: 'India',
        totalWeightKg,
        billableWeightKg: totalWeightKg,
        shippingChargeINR: 0,
        customsPayableByBuyer: false,
      },
      manualPayment: {
        type: 'Manual Payment',
        method: 'Smart Hub HDFC',
        status: 'PAID',
        paidAt: PAYMENT_DATE.toISOString(),
        dateLabel: '29 December 2026',
        channel: 'WhatsApp',
        sourceLabel: 'WhatsApp Manual Order',
      },
    };

    const order = await tx.order.create({
      data: {
        customerId: customerUser.id,
        status: OrderStatus.PAID,
        paymentStatus: PaymentStatus.CAPTURED,
        shippingStatus: ShippingStatus.NOT_CREATED,
        subtotal: subtotalPaise,
        discount: 0,
        tax: taxSummary.totalTaxPaise,
        shipping: 0,
        total: subtotalPaise,
        currency: 'INR',
        razorpayOrderId: null,
        source: 'whatsapp',
        isSynthetic: false,
        addressId: address.id,
        addressSnapshot: { ...SHIPPING_ADDRESS, id: address.id },
        pricingSnapshot,
        createdAt: PAYMENT_DATE,
        items: {
          create: items.map((i) => ({
            productId: i.productId,
            productNameSnapshot: i.productNameSnapshot,
            priceSnapshot: i.priceSnapshot,
            quantity: i.quantity,
            subtotal: i.subtotalPaise,
            isGift: false,
          })),
        },
        statusHistory: {
          create: {
            status: OrderStatus.PAID,
            notes:
              'WhatsApp Manual Order — Paid manually via Smart Hub HDFC (29 December 2026). No payment gateway transaction initiated.',
            createdAt: PAYMENT_DATE,
          },
        },
      },
      include: {
        items: true,
        customer: { select: { id: true, email: true, name: true } },
      },
    });

    const payment = await tx.payment.create({
      data: {
        userId: customerUser.id,
        orderId: order.id,
        type: PaymentType.CUSTOMER_ORDER,
        provider: 'SMART_HUB_HDFC',
        amount: subtotalPaise,
        currency: 'INR',
        status: PaymentStatus.CAPTURED,
        razorpayOrderId: null,
        razorpayPaymentId: null,
        razorpaySignature: null,
        webhookEventId: IDEMPOTENCY_KEY,
        createdAt: PAYMENT_DATE,
      },
    });

    return {
      alreadyExists: false,
      isUnclaimedGuest,
      order,
      paymentId: payment.id,
      addressId: address.id,
    };
  });

  console.log(
    JSON.stringify(
      {
        alreadyExists: created.alreadyExists,
        isUnclaimedGuest: 'isUnclaimedGuest' in created ? created.isUnclaimedGuest : undefined,
        orderId: created.order?.id,
        paymentId: created.paymentId,
        addressId: 'addressId' in created ? created.addressId : undefined,
        customerId: created.order?.customerId,
        customerEmail: created.order?.customer.email,
        status: created.order?.status,
        paymentStatus: created.order?.paymentStatus,
        source: created.order?.source,
        totalPaise: created.order?.total,
        taxPaise: created.order?.tax,
        itemCount: created.order?.items.length,
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error('Failed to create WhatsApp manual order:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
