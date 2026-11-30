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
    expectedUserId?: string | null;
  }
): Promise<FinalizePaymentTxResult> {
  const { razorpayOrderId, razorpayPaymentId, expectedUserId } = params;

  const payment = await tx.payment.findUnique({
    where: { razorpayOrderId },
    include: { order: { include: { items: true } } },
  });

  if (!payment) {
    return {
      found: false,
      alreadyVerified: false,
      orderId: null,
      sellerId: null,
      userId: '',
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

  const itemCount = payment.order?.items?.length || 1;

  if (payment.status === PaymentStatus.CAPTURED) {
    return {
      found: true,
      alreadyVerified: true,
      paymentType: payment.type,
      orderId: payment.orderId,
      sellerId: payment.sellerId,
      userId: payment.userId,
      amount: payment.amount,
      itemCount,
    };
  }

  // Optimistic atomic state transition: only one worker can capture PENDING -> CAPTURED
  const lock = await tx.payment.updateMany({
    where: { id: payment.id, status: PaymentStatus.PENDING },
    data: {
      status: PaymentStatus.CAPTURED,
      razorpayPaymentId,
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
      amount: payment.amount,
      itemCount: 0,
    };
  }

  // Customer order finalization
  if (!payment.orderId || !payment.order) {
    throw new PaymentVerificationError(404, 'Associated order record not found.');
  }

  const order = payment.order;

  await tx.order.update({
    where: { id: order.id },
    data: {
      status: OrderStatus.PAID,
      paymentStatus: PaymentStatus.CAPTURED,
    },
  });

  await tx.orderStatusHistory.create({
    data: {
      orderId: order.id,
      status: OrderStatus.PAID,
    },
  });

  interface PricingSnapshotData {
    couponApplied?: boolean;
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
      await tx.couponUsage.create({
        data: {
          couponId: order.couponId,
          orderId: order.id,
          userId: payment.userId,
          customerEmail: customer?.email || addressSnapshot?.email || null,
          customerPhone: customer?.phone || addressSnapshot?.phone || null,
          discountApplied: order.discount || 0,
        },
      });
      await tx.coupon.update({
        where: { id: order.couponId },
        data: { usageCount: { increment: 1 } },
      });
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
            await tx.ekoraPointsLedger.update({
              where: { id: row.id },
              data: { remaining: avail - take },
            });
            allocations.push({ earnRowId: row.id, points: take });
            remainingToDebit -= take;
          }
        }

        const redeemRow = await tx.ekoraPointsLedger.create({
          data: {
            userId: payment.userId,
            orderId: order.id,
            type: 'redeem',
            status: 'completed',
            points: -pointsToRedeem,
            remaining: 0,
            idempotencyKey: `redeem_${order.id}`,
            note: `Redeemed on order ${order.id}`,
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
        await tx.ekoraPointsLedger.create({
          data: {
            userId: payment.userId,
            orderId: order.id,
            type: 'earn',
            status: 'available',
            points: pointsEarned,
            remaining: pointsEarned,
            issuedAt: new Date(),
            idempotencyKey: `earn_${order.id}`,
            note: `Earned on order ${order.id}`,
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
  source: 'website' | 'checkout_callback' | 'razorpay_webhook';
}) {
  const { result, razorpayOrderId, razorpayPaymentId, source } = params;
  if (!result.found || result.paymentType !== PaymentType.CUSTOMER_ORDER || !result.orderId) {
    return;
  }

  await markCustomerLeadsConverted({
    orderId: result.orderId,
    customerId: result.userId,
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
