import prisma from '@/lib/db';
import { razorpay } from '@/lib/razorpay';
import { invalidateCatalogCache } from '@/lib/catalog';
import {
  finalizeRazorpayPaymentTx,
  runPostOrderCaptureSideEffects,
} from '@/lib/checkout-finalizer';
import { OrderStatus, PaymentStatus } from '@prisma/client';

const globalForReconcile = globalThis as unknown as {
  __ekoraRzpReconcile?: {
    lastBatchAt: number;
    inflightBatch: Promise<{ checked: number; captured: number }> | null;
    orderCheckedAt: Map<string, number>;
  };
};

function getReconcileState() {
  if (!globalForReconcile.__ekoraRzpReconcile) {
    globalForReconcile.__ekoraRzpReconcile = {
      lastBatchAt: 0,
      inflightBatch: null,
      orderCheckedAt: new Map(),
    };
  }
  return globalForReconcile.__ekoraRzpReconcile;
}

interface RazorpayPaymentEntity {
  id: string;
  entity?: string;
  amount: number;
  currency?: string;
  status: string;
  captured?: boolean;
  order_id?: string;
  created_at?: number;
  amount_refunded?: number;
  error_description?: string | null;
  error_reason?: string | null;
  error_code?: string | null;
}

function isMatchingRazorpayPayment(
  p: RazorpayPaymentEntity,
  rzpOrderId: string,
  expectedAmount: number,
  expectedCurrency: string
): boolean {
  if (!p?.id || p.order_id !== rzpOrderId) {
    return false;
  }
  const amount = Number(p.amount);
  if (!Number.isFinite(amount) || amount !== expectedAmount) {
    return false;
  }
  const currency = typeof p.currency === 'string' ? p.currency.trim().toUpperCase() : '';
  if (!currency || currency !== expectedCurrency.trim().toUpperCase()) {
    return false;
  }
  return true;
}

/**
 * Queries Razorpay authoritatively for a single order's payments and reconciles
 * any captured payment into our database idempotently.
 */
export async function reconcileRazorpayOrderById(
  orderId: string,
  options?: { force?: boolean }
): Promise<{
  checked: boolean;
  captured: boolean;
  razorpayPaymentId?: string;
  status?: string;
}> {
  if (!razorpay || typeof razorpay.orders?.fetchPayments !== 'function') {
    return { checked: false, captured: false };
  }

  const state = getReconcileState();
  const now = Date.now();
  const prevCheck = state.orderCheckedAt.get(orderId) || 0;
  if (!options?.force && now - prevCheck < 15_000) {
    return { checked: false, captured: false };
  }
  state.orderCheckedAt.set(orderId, now);
  if (state.orderCheckedAt.size > 500) {
    state.orderCheckedAt.clear();
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      paymentStatus: true,
      total: true,
      currency: true,
      razorpayOrderId: true,
      payments: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          razorpayOrderId: true,
          razorpayPaymentId: true,
        },
      },
    },
  });

  if (!order) {
    return { checked: false, captured: false };
  }

  const rzpOrderId =
    order.razorpayOrderId ||
    order.payments.find((p) => Boolean(p.razorpayOrderId))?.razorpayOrderId ||
    null;

  if (!rzpOrderId) {
    return { checked: false, captured: false };
  }

  // Already captured/refunded in DB — only heal Order.status if it's stuck in PAYMENT_PENDING
  const dbCaptured = order.payments.find(
    (p) => p.status === PaymentStatus.CAPTURED || p.status === PaymentStatus.REFUNDED
  );
  if (dbCaptured) {
    if (order.status === OrderStatus.PAYMENT_PENDING) {
      const txRes = await prisma.$transaction((tx) =>
        finalizeRazorpayPaymentTx(tx, {
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: dbCaptured.razorpayPaymentId || 'reconciled_db_capture',
        })
      );
      if (txRes.found) {
        await runPostOrderCaptureSideEffects({
          result: txRes,
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: dbCaptured.razorpayPaymentId || '',
          source: 'razorpay_reconcile',
        });
      }
      return { checked: true, captured: true, razorpayPaymentId: dbCaptured.razorpayPaymentId || undefined };
    }
    return { checked: true, captured: true, razorpayPaymentId: dbCaptured.razorpayPaymentId || undefined };
  }

  let rzpPaymentsResp: { items?: RazorpayPaymentEntity[] } | null = null;
  try {
    rzpPaymentsResp = (await razorpay.orders.fetchPayments(rzpOrderId)) as {
      items?: RazorpayPaymentEntity[];
    };
  } catch (err) {
    console.warn(`Razorpay fetchPayments failed for order ${order.id} (${rzpOrderId}):`, err);
    return { checked: false, captured: false };
  }

  const rawItems = Array.isArray(rzpPaymentsResp?.items) ? rzpPaymentsResp.items : [];
  // Sort newest attempts first when created_at is available
  const items = [...rawItems].sort(
    (a, b) => Number(b.created_at || 0) - Number(a.created_at || 0)
  );
  const expectedCurrency = String(order.currency || 'INR').toUpperCase();
  const validItems = items.filter((p) =>
    isMatchingRazorpayPayment(p, rzpOrderId, order.total, expectedCurrency)
  );

  const capturedPayment = validItems.find(
    (p) =>
      p.status === 'captured' ||
      (p.captured === true && p.status !== 'refunded' && p.status !== 'failed')
  );

  if (capturedPayment) {
    const txRes = await prisma.$transaction((tx) =>
      finalizeRazorpayPaymentTx(tx, {
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: capturedPayment.id,
        expectedAmount: Number(capturedPayment.amount),
        expectedCurrency: capturedPayment.currency || expectedCurrency,
      })
    );
    if (txRes.found) {
      await runPostOrderCaptureSideEffects({
        result: txRes,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: capturedPayment.id,
        source: 'razorpay_reconcile',
      });
      if (!txRes.alreadyVerified) {
        invalidateCatalogCache();
      }
    }
    return {
      checked: true,
      captured: true,
      razorpayPaymentId: capturedPayment.id,
      status: 'captured',
    };
  }

  // Handle already-refunded payment attempt that missed webhook confirmation
  const refundedPayment = validItems.find((p) => p.status === 'refunded');
  if (refundedPayment) {
    const didRefundReconcile = await prisma.$transaction(async (tx) => {
      const targetOrderStatus =
        order.status === OrderStatus.CANCELLED ? OrderStatus.CANCELLED : OrderStatus.REFUNDED;
      const payLock = await tx.payment.updateMany({
        where: {
          razorpayOrderId: rzpOrderId,
          status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED, PaymentStatus.CAPTURED] },
        },
        data: {
          status: PaymentStatus.REFUNDED,
          razorpayPaymentId: refundedPayment.id,
          failureReason: null,
        },
      });
      await tx.order.updateMany({
        where: {
          id: order.id,
          OR: [
            { paymentStatus: { not: PaymentStatus.REFUNDED } },
            { status: OrderStatus.PAYMENT_PENDING },
          ],
        },
        data: {
          paymentStatus: PaymentStatus.REFUNDED,
          status: targetOrderStatus,
        },
      });
      if (payLock.count > 0) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: targetOrderStatus,
            notes: 'Reconciled refunded Razorpay payment',
          },
        });
      }
      return payLock.count > 0;
    });

    if (didRefundReconcile) {
      const { upsertOrderLead, markCustomerLeadsConverted } = await import('@/lib/leads-server');
      if (order.status === OrderStatus.CANCELLED) {
        await upsertOrderLead(order.id).catch(() => {});
      } else {
        await markCustomerLeadsConverted({ orderId: order.id }).catch(() => {});
      }
    }

    return {
      checked: true,
      captured: true,
      razorpayPaymentId: refundedPayment.id,
      status: 'refunded',
    };
  }

  // Leave in-flight authorized/created payments pending until captured or failed
  const hasAuthorized = validItems.some((p) => p.status === 'authorized');
  if (hasAuthorized) {
    return {
      checked: true,
      captured: false,
      status: 'authorized',
    };
  }

  // No captured/refunded/authorized payment on Razorpay; record failure reason on PENDING rows only
  const failedAttempt = validItems.find((p) => p.status === 'failed');
  if (failedAttempt && order.status === OrderStatus.PAYMENT_PENDING) {
    const failureMsg =
      failedAttempt.error_description ||
      failedAttempt.error_reason ||
      failedAttempt.error_code ||
      'Payment failed on Razorpay';
    await prisma.payment
      .updateMany({
        where: {
          razorpayOrderId: rzpOrderId,
          status: PaymentStatus.PENDING,
        },
        data: {
          status: PaymentStatus.FAILED,
          failureReason: failureMsg,
        },
      })
      .catch(() => {});
  }

  return {
    checked: true,
    captured: false,
    status: validItems[0]?.status || items[0]?.status || 'created',
  };
}

/**
 * Reconciles recent PAYMENT_PENDING orders (and recently auto-expired CANCELLED orders
 * whose paymentStatus is still PENDING) against Razorpay so missed webhooks or
 * UPI-intent drop-offs never leave a paid order stuck as unpaid/incomplete.
 */
export async function reconcilePendingOrdersWithRazorpay(options?: {
  limit?: number;
  force?: boolean;
}): Promise<{ checked: number; captured: number }> {
  if (!razorpay || typeof razorpay.orders?.fetchPayments !== 'function') {
    return { checked: 0, captured: 0 };
  }

  const state = getReconcileState();
  const now = Date.now();
  if (!options?.force && now - state.lastBatchAt < 45_000) {
    return { checked: 0, captured: 0 };
  }
  if (state.inflightBatch) {
    return state.inflightBatch;
  }

  const limit = Math.min(50, Math.max(1, options?.limit ?? 15));
  const recentExpiryCutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);

  state.inflightBatch = (async () => {
    let checked = 0;
    let captured = 0;
    try {
      const candidates = await prisma.order.findMany({
        where: {
          isSynthetic: false,
          razorpayOrderId: { not: null },
          OR: [
            { status: OrderStatus.PAYMENT_PENDING },
            {
              status: OrderStatus.CANCELLED,
              paymentStatus: PaymentStatus.PENDING,
              createdAt: { gte: recentExpiryCutoff },
              cancellationReason: { contains: 'timeout', mode: 'insensitive' },
            },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: { id: true },
      });

      for (const candidate of candidates) {
        const res = await reconcileRazorpayOrderById(candidate.id, { force: options?.force });
        if (res.checked) checked++;
        if (res.captured) captured++;
      }
      state.lastBatchAt = Date.now();
    } catch (err) {
      console.error('reconcilePendingOrdersWithRazorpay error:', err);
    } finally {
      state.inflightBatch = null;
    }
    return { checked, captured };
  })();

  return state.inflightBatch;
}
