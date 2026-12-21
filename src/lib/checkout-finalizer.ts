import crypto from 'crypto';
import prisma from '@/lib/db';
import {
  OrderStatus,
  PaymentStatus,
  PaymentType,
  Prisma,
  SellerApplicationStatus,
} from '@prisma/client';
import { markCustomerLeadsConverted } from '@/lib/leads-server';
import { logPurchase } from '@/lib/server-ci';

export class PaymentVerificationError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'PaymentVerificationError';
  }
}

export interface FinalizePaymentTxResult {
  found: boolean;
  alreadyVerified: boolean;
  paymentType?: PaymentType;
  orderId: string | null;
  sellerId: string | null;
  userId: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  amount: number;
  itemCount: number;
}

function sha256Hex(val: string | null | undefined): string | null {
  if (!val || !val.trim()) return null;
  return crypto.createHash('sha256').update(val.trim().toLowerCase()).digest('hex');
}

/**
 * Shared atomic, idempotent payment capture finalizer.
 * Used identically across:
 *  - POST /api/checkout/confirm-payment
 *  - POST /api/checkout/callback
 *  - POST /api/webhooks/razorpay (payment.captured / order.paid)
 */
export async function finalizeRazorpayPaymentTx(
  tx: Prisma.TransactionClient,
  params: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature?: string;
    expectedUserId?: string | null;
    expectedAmount?: number;
    expectedCurrency?: string;
  }
): Promise<FinalizePaymentTxResult> {
  const {
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    expectedUserId,
    expectedAmount,
    expectedCurrency,
  } = params;

  const payment = await tx.payment.findUnique({
    where: { razorpayOrderId },
    include: {
      order: {
        include: {
          items: true,
          customer: { select: { email: true, phone: true } },
        },
      },
    },
  });

  if (!payment) {
    return {
      found: false,
      alreadyVerified: false,
      orderId: null,
      sellerId: null,
      userId: '',
      customerEmail: null,
      customerPhone: null,
      amount: 0,
      itemCount: 0,
    };
  }

  if (
    expectedUserId &&
    payment.userId !== expectedUserId &&
    !payment.userId.startsWith('guest_')
  ) {
    throw new PaymentVerificationError(401, 'Unauthorized payment manipulation.');
  }

  // Ensure Razorpay order ID matches the linked internal order when present
  if (payment.order?.razorpayOrderId && payment.order.razorpayOrderId !== razorpayOrderId) {
    throw new PaymentVerificationError(400, 'Razorpay order mismatch.');
  }

  // Ensure payment amount & currency match internal payment/order records when supplied
  if (expectedAmount !== undefined) {
    if (
      !Number.isFinite(expectedAmount) ||
      expectedAmount !== payment.amount ||
      (payment.order && expectedAmount !== payment.order.total)
    ) {
      throw new PaymentVerificationError(400, 'Payment amount mismatch.');
    }
  }
  if (expectedCurrency !== undefined) {
    const normalizedExpectedCurrency = expectedCurrency.trim().toUpperCase();
    const paymentCurrency = String(payment.currency || 'INR').toUpperCase();
    const orderCurrency = payment.order ? String(payment.order.currency || 'INR').toUpperCase() : paymentCurrency;
    if (!normalizedExpectedCurrency || normalizedExpectedCurrency !== paymentCurrency || normalizedExpectedCurrency !== orderCurrency) {
      throw new PaymentVerificationError(400, 'Payment currency mismatch.');
    }
  }

  // Guard against reusing a Razorpay payment ID belonging to a different Payment row
  let conflictingPayment: { id: string } | null = null;
  try {
    if (typeof tx.payment?.findFirst === 'function') {
      conflictingPayment =
        (await tx.payment.findFirst({
          where: {
            razorpayPaymentId,
            id: { not: payment.id },
          },
          select: { id: true },
        })) || null;
    }
  } catch {
    conflictingPayment = null;
  }
  if (conflictingPayment) {
    throw new PaymentVerificationError(409, 'Payment ID is already linked to another payment record.');
  }

  const addrSnap = (payment.order?.addressSnapshot as { email?: string; phone?: string } | null) || null;
  const rawCustomerEmail = payment.order?.customer?.email || addrSnap?.email || null;
  const resolvedCustomerEmail =
    rawCustomerEmail &&
    rawCustomerEmail.startsWith('guest_') &&
    rawCustomerEmail.endsWith('@guest.ekorabazaar.local')
      ? addrSnap?.email || null
      : rawCustomerEmail;
  const resolvedCustomerPhone = addrSnap?.phone || payment.order?.customer?.phone || null;

  const itemCount = payment.order?.items?.length || 1;

  if (payment.status === PaymentStatus.CAPTURED || payment.status === PaymentStatus.REFUNDED) {
    // Heal out-of-sync order if payment was already captured/refunded but order stayed PAYMENT_PENDING
    if (
      payment.type === PaymentType.CUSTOMER_ORDER &&
      payment.orderId &&
      payment.order &&
      payment.order.status === OrderStatus.PAYMENT_PENDING
    ) {
      const targetOrderStatus =
        payment.status === PaymentStatus.REFUNDED ? OrderStatus.REFUNDED : OrderStatus.PAID;
      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          status: targetOrderStatus,
          paymentStatus: payment.status,
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: payment.orderId,
          status: targetOrderStatus,
          notes: 'Synced order status with existing captured payment',
        },
      });
    }

    return {
      found: true,
      alreadyVerified: true,
      paymentType: payment.type,
      orderId: payment.orderId,
      sellerId: payment.sellerId,
      userId: payment.userId,
      customerEmail: resolvedCustomerEmail,
      customerPhone: resolvedCustomerPhone,
      amount: payment.amount,
      itemCount,
    };
  }

  // Optimistic atomic state transition: allows recovering PENDING or FAILED (e.g., retry or delayed webhook) -> CAPTURED
  const lock = await tx.payment.updateMany({
    where: {
      id: payment.id,
      status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
    },
    data: {
      status: PaymentStatus.CAPTURED,
      razorpayPaymentId,
      ...(razorpaySignature ? { razorpaySignature } : {}),
      failureReason: null,
    },
  });

  if (lock.count === 0) {
    return {
      found: true,
      alreadyVerified: true,
      paymentType: payment.type,
      orderId: payment.orderId,
      sellerId: payment.sellerId,
      userId: payment.userId,
      customerEmail: resolvedCustomerEmail,
      customerPhone: resolvedCustomerPhone,
      amount: payment.amount,
      itemCount,
    };
  }

  if (payment.type === PaymentType.SELLER_ONBOARDING) {
    if (payment.sellerId) {
      await tx.seller.updateMany({
        where: {
          id: payment.sellerId,
          applicationStatus: { in: [SellerApplicationStatus.DRAFT, SellerApplicationStatus.REJECTED] },
        },
        data: { applicationStatus: SellerApplicationStatus.UNDER_REVIEW },
      });
    }
    return {
      found: true,
      alreadyVerified: false,
      paymentType: payment.type,
      orderId: payment.orderId,
      sellerId: payment.sellerId,
      userId: payment.userId,
      customerEmail: resolvedCustomerEmail,
      customerPhone: resolvedCustomerPhone,
      amount: payment.amount,
      itemCount: 0,
    };
  }

  // Customer order finalization
  if (!payment.orderId || !payment.order) {
    throw new PaymentVerificationError(404, 'Associated order record not found.');
  }

  const order = payment.order;
  const wasCancelled = order.status === OrderStatus.CANCELLED;
  const shouldPromoteToPaid =
    order.status === OrderStatus.PAYMENT_PENDING || order.status === OrderStatus.CANCELLED;

  if (shouldPromoteToPaid) {
    const orderLock = await tx.order.updateMany({
      where: {
        id: order.id,
        status: { in: [OrderStatus.PAYMENT_PENDING, OrderStatus.CANCELLED] },
      },
      data: {
        status: OrderStatus.PAID,
        paymentStatus: PaymentStatus.CAPTURED,
        ...(wasCancelled ? { cancellationReason: null } : {}),
      },
    });

    if (orderLock.count === 1) {
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: OrderStatus.PAID,
          ...(wasCancelled ? { notes: 'Recovered from CANCELLED after delayed payment capture' } : {}),
        },
      });

      // If order was previously cancelled (which restored stock), re-reserve available stock once safely
      if (wasCancelled && Array.isArray(order.items)) {
        for (const item of order.items) {
          try {
            const reReserved = await tx.product.updateMany({
              where: { id: item.productId, stock: { gte: item.quantity } },
              data: { stock: { decrement: item.quantity } },
            });
            if (reReserved.count === 0) {
              console.error(
                `[CHECKOUT_FINALIZER] Delayed capture stock shortfall: order=${order.id} product=${item.productId} qty=${item.quantity}`
              );
            }
          } catch (stockErr) {
            console.error(
              `[CHECKOUT_FINALIZER] Delayed capture stock re-decrement failed: order=${order.id} product=${item.productId}`,
              stockErr
            );
          }
        }
      }
    }
  } else if (order.paymentStatus !== PaymentStatus.CAPTURED && order.paymentStatus !== PaymentStatus.REFUNDED) {
    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: PaymentStatus.CAPTURED,
      },
    });
  }

  interface PricingSnapshotData {
    couponApplied?: boolean;
    couponDiscount?: number;
    points?: { pointsEarned?: number };
    gift?: { eligible?: boolean; sku?: string; mrp?: number };
  }
  interface AddressSnapshotData {
    email?: string;
    phone?: string;
    line1?: string;
    pincode?: string;
  }

  const pricingSnapshot = (order.pricingSnapshot as PricingSnapshotData | null) || null;
  const addressSnapshot = (order.addressSnapshot as AddressSnapshotData | null) || null;

  // Record coupon redemption ONLY when coupon was actually applied in the quote
  if (order.couponId && pricingSnapshot?.couponApplied !== false) {
    const existingUsage = await tx.couponUsage.findUnique({
      where: { orderId: order.id },
    });
    if (!existingUsage) {
      const customer = await tx.user.findUnique({
        where: { id: payment.userId },
        select: { email: true, phone: true },
      });
      const couponOnlyPaise =
        pricingSnapshot?.couponDiscount !== undefined
          ? Math.max(0, Math.round(Number(pricingSnapshot.couponDiscount) * 100))
          : order.discount || 0;
      await tx.couponUsage.create({
        data: {
          couponId: order.couponId,
          orderId: order.id,
          userId: payment.userId,
          customerEmail: customer?.email || addressSnapshot?.email || null,
          customerPhone: customer?.phone || addressSnapshot?.phone || null,
          discountApplied: couponOnlyPaise,
        },
      });
      const couponRecord = await tx.coupon.findUnique({
        where: { id: order.couponId },
        select: { maxUsageLimit: true },
      });
      if (couponRecord?.maxUsageLimit !== null && couponRecord?.maxUsageLimit !== undefined) {
        await tx.coupon.updateMany({
          where: { id: order.couponId, usageCount: { lt: couponRecord.maxUsageLimit } },
          data: { usageCount: { increment: 1 } },
        });
      } else {
        await tx.coupon.update({
          where: { id: order.couponId },
          data: { usageCount: { increment: 1 } },
        });
      }
    }
  }

  // Record Ekora Points debit / earn entries idempotently for registered customers
  if (!payment.userId.startsWith('guest_')) {
    const pointsToRedeem = Number(order.pointsRedeemed || 0);
    if (pointsToRedeem > 0) {
      const existingRedeem = await tx.ekoraPointsLedger
        .findUnique({ where: { idempotencyKey: `redeem_${order.id}` } })
        .catch(() => null);

      if (!existingRedeem) {
        let remainingToDebit = pointsToRedeem;
        const availableRows = await tx.ekoraPointsLedger.findMany({
          where: {
            userId: payment.userId,
            status: 'available',
            remaining: { gt: 0 },
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          orderBy: { createdAt: 'asc' },
        });

        const allocations: Array<{ earnRowId: bigint; points: number }> = [];
        for (const row of availableRows) {
          if (remainingToDebit <= 0) break;
          const avail = row.remaining || 0;
          const take = Math.min(avail, remainingToDebit);
          if (take > 0) {
            // Atomic conditional decrement prevents concurrent double-spend lost updates
            const dec = await tx.ekoraPointsLedger.updateMany({
              where: { id: row.id, remaining: { gte: take } },
              data: { remaining: { decrement: take } },
            });
            if (dec.count === 1) {
              allocations.push({ earnRowId: row.id, points: take });
              remainingToDebit -= take;
            }
          }
        }
        const actuallyDebited = pointsToRedeem - remainingToDebit;
        if (remainingToDebit > 0) {
          console.warn(
            `EkoraPoints short debit on order ${order.id}: requested=${pointsToRedeem}, debited=${actuallyDebited}`
          );
        }

        const redeemRow = await tx.ekoraPointsLedger.create({
          data: {
            userId: payment.userId,
            orderId: order.id,
            type: 'redeem',
            status: remainingToDebit > 0 ? 'partial' : 'completed',
            points: -actuallyDebited,
            remaining: 0,
            idempotencyKey: `redeem_${order.id}`,
            note: `Redeemed on order ${order.id}${remainingToDebit > 0 ? ` (short ${remainingToDebit} pts)` : ''}`,
          },
        });

        for (const alloc of allocations) {
          await tx.ekoraRedemptionAllocation.create({
            data: {
              redeemRowId: redeemRow.id,
              earnRowId: alloc.earnRowId,
              points: alloc.points,
            },
          });
        }
      }
    }

    const pointsEarned = Number(pricingSnapshot?.points?.pointsEarned || 0);
    if (pointsEarned > 0) {
      const existingEarn = await tx.ekoraPointsLedger
        .findUnique({ where: { idempotencyKey: `earn_${order.id}` } })
        .catch(() => null);

      if (!existingEarn) {
        const now = new Date();
        const releaseDays = 7;
        const expiryMonths = 6;
        const issuedAt = new Date(now.getTime() + releaseDays * 86_400_000);
        const expiresAt = new Date(issuedAt);
        expiresAt.setMonth(expiresAt.getMonth() + expiryMonths);
        await tx.ekoraPointsLedger.create({
          data: {
            userId: payment.userId,
            orderId: order.id,
            type: 'earn',
            status: 'pending',
            points: pointsEarned,
            remaining: pointsEarned,
            issuedAt,
            expiresAt,
            idempotencyKey: `earn_${order.id}`,
            note: `Earned on order ${order.id} (releases after ${releaseDays} days, expires in ${expiryMonths} months)`,
          },
        });
      }
    }
  }

  // Persist Free Gift Claim if qualified in checkout quote
  if (pricingSnapshot?.gift?.eligible && pricingSnapshot?.gift?.sku) {
    const existingGift = await tx.giftClaim
      .findFirst({ where: { orderId: order.id } })
      .catch(() => null);
    if (!existingGift) {
      const addressStr = addressSnapshot
        ? `${addressSnapshot.line1 || ''}|${addressSnapshot.pincode || ''}`
        : '';
      await tx.giftClaim.create({
        data: {
          campaign: 'checkout_milestone',
          userId: payment.userId.startsWith('guest_') ? null : payment.userId,
          phoneHash: sha256Hex(addressSnapshot?.phone),
          addressHash: sha256Hex(addressStr),
          orderId: order.id,
          giftSku: String(pricingSnapshot.gift.sku),
          giftMrp: Number(pricingSnapshot.gift.mrp || 0),
          status: 'claimed',
        },
      });
    }
  }

  // Clear purchased cart items for registered customer
  if (!payment.userId.startsWith('guest_')) {
    const cart = await tx.cart.findUnique({ where: { userId: payment.userId } });
    if (cart) {
      await tx.cartItem.deleteMany({
        where: {
          cartId: cart.id,
          productId: { in: order.items.map((i) => i.productId) },
        },
      });
    }
  }

  return {
    found: true,
    alreadyVerified: false,
    paymentType: payment.type,
    orderId: order.id,
    sellerId: payment.sellerId,
    userId: payment.userId,
    customerEmail: resolvedCustomerEmail,
    customerPhone: resolvedCustomerPhone,
    amount: payment.amount,
    itemCount,
  };
}

/**
 * Post-commit side effects for newly captured customer orders (leads, admin email, analytics).
 */
export async function runPostOrderCaptureSideEffects(params: {
  result: FinalizePaymentTxResult;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  source: 'website' | 'checkout_callback' | 'razorpay_webhook' | 'razorpay_reconcile';
  checkoutSessionKey?: string;
}) {
  const { result, razorpayOrderId, razorpayPaymentId, source, checkoutSessionKey } = params;
  if (!result.found || result.paymentType !== PaymentType.CUSTOMER_ORDER || !result.orderId) {
    return;
  }

  await markCustomerLeadsConverted({
    orderId: result.orderId,
    customerId: result.userId,
    customerEmail: result.customerEmail,
    customerPhone: result.customerPhone,
    checkoutSessionKey,
  }).catch(() => {});

  if (!result.alreadyVerified) {
    try {
      const { ensureAdminNotification } = await import('@/lib/email');
      await ensureAdminNotification(result.orderId);
    } catch (emailErr) {
      console.error('Failed to trigger admin notification:', emailErr);
    }

    logPurchase({
      orderId: result.orderId,
      amount: result.amount,
      itemCount: result.itemCount,
      customerId: result.userId,
      source,
    }).catch(() => {});

    if (source !== 'razorpay_webhook') {
      await prisma.event
        .create({
          data: {
            userId: result.userId,
            sessionId: `${source}_${result.orderId}`,
            eventName: 'purchase',
            metadata: {
              orderId: result.orderId,
              razorpayOrderId,
              razorpayPaymentId,
            },
          },
        })
        .catch(() => {});
    }
  }
}
