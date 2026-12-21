import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/db';
import { verifyWebhookSignature } from '@/lib/razorpay';
import { PaymentStatus, OrderStatus, ShippingStatus } from '@prisma/client';
import { logPaymentFail } from '@/lib/server-ci';
import { syncOrderLifecycleToCI } from '@/lib/ci-sync';
import { restoreExpiredOrders } from '@/lib/orders-server';
import { upsertOrderLead, markCustomerLeadsConverted } from '@/lib/leads-server';
import { reconcilePendingOrdersWithRazorpay } from '@/lib/razorpay-reconcile';
import { invalidateCatalogCache } from '@/lib/catalog';
import {
  PaymentVerificationError,
  finalizeRazorpayPaymentTx,
  runPostOrderCaptureSideEffects,
} from '@/lib/checkout-finalizer';

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function handleRazorpayWebhook(req: NextRequest) {
  try {
    const signature = req.headers.get('x-razorpay-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
    }

    const rawBody = await req.text();

    const isValid = verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const eventId = req.headers.get('x-razorpay-event-id') || event.id;

    if (!eventId) {
      return NextResponse.json({ error: 'Missing event ID' }, { status: 400 });
    }

    const paymentEntity = event?.payload?.payment?.entity || null;
    const orderEntity = event?.payload?.order?.entity || null;
    const refundEntity = event?.payload?.refund?.entity || null;

    const existingEvent = await prisma.webhookEvent.findUnique({
      where: { eventId },
    });

    if (existingEvent) {
      if ((event.event === 'payment.captured' || event.event === 'order.paid') && paymentEntity?.order_id) {
        const payment = await prisma.payment.findUnique({ where: { razorpayOrderId: paymentEntity.order_id } });
        if (payment && payment.orderId) {
          const { ensureAdminNotification } = await import('@/lib/email');
          await ensureAdminNotification(payment.orderId);
        }
      }
      return NextResponse.json({ success: true, message: 'Event already processed' });
    }

    let duplicateEvent = false;
    let refundedOrderInfo: { orderId: string; status: OrderStatus } | null = null;

    const sanitizedWebhookPayload = {
      eventId,
      eventType: String(event.event || ''),
      razorpayOrderId: paymentEntity?.order_id || orderEntity?.id || null,
      razorpayPaymentId: paymentEntity?.id || refundEntity?.payment_id || null,
      refundId: refundEntity?.id || null,
      amount: paymentEntity?.amount ?? refundEntity?.amount ?? orderEntity?.amount ?? null,
      currency: paymentEntity?.currency ?? orderEntity?.currency ?? null,
      status: paymentEntity?.status ?? refundEntity?.status ?? orderEntity?.status ?? null,
    };

    const txResult = await prisma.$transaction(async (tx) => {
      try {
        await tx.webhookEvent.create({
          data: {
            eventId,
            eventType: event.event,
            payload: sanitizedWebhookPayload as any,
            processed: true,
          },
        });
      } catch (createErr: any) {
        if (createErr?.code === 'P2002') {
          duplicateEvent = true;
          return { capturedResult: null, failedOrderId: null };
        }
        throw createErr;
      }

      if (event.event === 'payment.captured' || event.event === 'order.paid') {
        const razorpayOrderId = paymentEntity?.order_id;
        const razorpayPaymentId = paymentEntity?.id;
        if (!razorpayOrderId || !razorpayPaymentId) {
          return { capturedResult: null, failedOrderId: null };
        }
        if (orderEntity?.id && orderEntity.id !== razorpayOrderId) {
          console.warn('Razorpay webhook order.paid entity mismatch:', {
            orderEntityId: orderEntity.id,
            paymentOrderId: razorpayOrderId,
          });
          return { capturedResult: null, failedOrderId: null };
        }
        if (paymentEntity?.status !== 'captured' && paymentEntity?.captured !== true) {
          return { capturedResult: null, failedOrderId: null };
        }
        try {
          const capturedResult = await finalizeRazorpayPaymentTx(tx, {
            razorpayOrderId,
            razorpayPaymentId,
            expectedAmount:
              paymentEntity?.amount !== undefined ? Number(paymentEntity.amount) : undefined,
            expectedCurrency:
              typeof paymentEntity?.currency === 'string' ? paymentEntity.currency : undefined,
          });
          return { capturedResult, failedOrderId: null };
        } catch (verifyErr) {
          if (verifyErr instanceof PaymentVerificationError) {
            console.warn('Razorpay webhook payment verification rejected:', verifyErr.message);
            await tx.webhookEvent.update({
              where: { eventId },
              data: { processed: false },
            });
            return { capturedResult: null, failedOrderId: null };
          }
          throw verifyErr;
        }
      }

      if (event.event === 'payment.failed') {
        const razorpayOrderId = paymentEntity?.order_id;
        if (!razorpayOrderId) {
          return { capturedResult: null, failedOrderId: null };
        }

        const payment = await tx.payment.findUnique({
          where: { razorpayOrderId },
          include: { order: { include: { items: true, payments: true } } },
        });

        if (payment) {
          const orderHasPaidPayment = payment.order?.payments?.some(
            (p) => p.status === PaymentStatus.CAPTURED || p.status === PaymentStatus.REFUNDED
          );
          // Never downgrade an already captured or refunded payment/order (e.g. delayed failure from earlier attempt)
          if (
            payment.status === PaymentStatus.CAPTURED ||
            payment.status === PaymentStatus.REFUNDED ||
            payment.order?.paymentStatus === PaymentStatus.CAPTURED ||
            payment.order?.paymentStatus === PaymentStatus.REFUNDED ||
            orderHasPaidPayment ||
            (payment.order &&
              payment.order.status !== OrderStatus.PAYMENT_PENDING &&
              payment.order.status !== OrderStatus.CANCELLED)
          ) {
            return { capturedResult: null, failedOrderId: null };
          }

          await tx.payment.updateMany({
            where: { id: payment.id, status: PaymentStatus.PENDING },
            data: {
              status: PaymentStatus.FAILED,
              failureReason: paymentEntity?.error_description || paymentEntity?.error_code || 'Payment failed',
            },
          });

          logPaymentFail({
            orderId: payment.orderId || undefined,
            errorCode: paymentEntity?.error_code || 'PAYMENT_FAILED',
            errorDescription: paymentEntity?.error_description || undefined,
            amount: paymentEntity?.amount,
            customerId: payment.userId,
          }).catch(() => {});

          if (payment.orderId && payment.order && payment.order.status === OrderStatus.PAYMENT_PENDING) {
            // Mark paymentStatus FAILED while keeping Order in PAYMENT_PENDING so an immediate
            // in-modal retry can still succeed; restoreExpiredOrders(30) cancels unretried orders.
            await tx.order.updateMany({
              where: {
                id: payment.orderId,
                status: OrderStatus.PAYMENT_PENDING,
                paymentStatus: PaymentStatus.PENDING,
              },
              data: {
                paymentStatus: PaymentStatus.FAILED,
              },
            });
          }
        }
        return { capturedResult: null, failedOrderId: payment?.orderId || null };
      }

      if (
        event.event === 'refund.processed' ||
        event.event === 'refund.created' ||
        event.event === 'payment.refunded'
      ) {
        const paymentIdRef = refundEntity?.payment_id || paymentEntity?.id;
        const orderIdRef = paymentEntity?.order_id;
        const refundAmount = Number(refundEntity?.amount || paymentEntity?.amount_refunded || 0);
        if (paymentIdRef || orderIdRef) {
          const payment = await tx.payment.findFirst({
            where: paymentIdRef
              ? { razorpayPaymentId: paymentIdRef }
              : { razorpayOrderId: orderIdRef },
            include: { order: true },
          });
          if (payment?.orderId && payment.order) {
            const isRefundProcessed =
              event.event === 'refund.processed' || event.event === 'payment.refunded';
            const isFullRefund =
              isRefundProcessed && (refundAmount <= 0 || refundAmount >= payment.order.total);
            const isPartialRefund =
              refundAmount > 0 && refundAmount < payment.order.total;

            if (isFullRefund) {
              await tx.payment.update({
                where: { id: payment.id },
                data: { status: PaymentStatus.REFUNDED },
              });
            }

            // Preserve CANCELLED status; never prematurely mark partial refunds or refund.created as full REFUNDED
            const nextOrderStatus =
              payment.order.status === OrderStatus.CANCELLED
                ? OrderStatus.CANCELLED
                : isFullRefund
                ? OrderStatus.REFUNDED
                : OrderStatus.REFUND_INITIATED;
            await tx.order.update({
              where: { id: payment.orderId },
              data: {
                ...(isFullRefund ? { paymentStatus: PaymentStatus.REFUNDED } : {}),
                status: nextOrderStatus,
              },
            });
            await tx.orderStatusHistory.create({
              data: {
                orderId: payment.orderId,
                status: nextOrderStatus,
                notes: isPartialRefund
                  ? `Partial refund ${event.event}: ₹${(refundAmount / 100).toFixed(2)} of ₹${(payment.order.total / 100).toFixed(2)}`
                  : payment.order.status === OrderStatus.CANCELLED
                  ? 'Refund recorded on cancelled order'
                  : `Razorpay webhook: ${event.event}`,
              },
            });
            refundedOrderInfo = { orderId: payment.orderId, status: nextOrderStatus };
          }
        }
        return { capturedResult: null, failedOrderId: null };
      }

      return { capturedResult: null, failedOrderId: null };
    });

    if (duplicateEvent) {
      return NextResponse.json({ success: true, message: 'Event already processed' });
    }

    if (txResult?.capturedResult?.found) {
      await runPostOrderCaptureSideEffects({
        result: txResult.capturedResult,
        razorpayOrderId: paymentEntity?.order_id || '',
        razorpayPaymentId: paymentEntity?.id || '',
        source: 'razorpay_webhook',
      });
    }

    if (txResult?.failedOrderId) {
      await upsertOrderLead(txResult.failedOrderId).catch(() => {});
    }

    if (refundedOrderInfo) {
      const info: { orderId: string; status: OrderStatus } = refundedOrderInfo;
      if (info.status === OrderStatus.CANCELLED) {
        await upsertOrderLead(info.orderId).catch(() => {});
      } else {
        await markCustomerLeadsConverted({ orderId: info.orderId }).catch(() => {});
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Webhook Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleShiprocketWebhook(req: NextRequest) {
  try {
    const authHeader = req.headers.get('x-api-key');
    const webhookToken = process.env.SHIPROCKET_WEBHOOK_TOKEN;

    if (!webhookToken) {
      console.error('Shiprocket Webhook: Server missing SHIPROCKET_WEBHOOK_TOKEN config');
      return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
    }

    if (!authHeader || !timingSafeEqualStr(authHeader, webhookToken)) {
      console.warn('Shiprocket Webhook: Invalid token rejected');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await req.json();

    const shipmentId = payload.shipment_id ? String(payload.shipment_id) : null;
    const awb = payload.awb ? String(payload.awb) : null;
    const status = payload.current_status || payload.status;

    if ((!shipmentId && !awb) || !status) {
      return NextResponse.json({ error: 'Missing shipment_id/awb or status' }, { status: 400 });
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(shipmentId ? [{ shipmentId }] : []),
          ...(awb ? [{ awbCode: awb }] : []),
        ],
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found for given shipment' }, { status: 404 });
    }

    const statusUpper = status.toUpperCase();
    let newShippingStatus = order.shippingStatus;
    let newOrderStatus = order.status;
    let shippedAt = order.shippedAt;
    let deliveredAt = order.deliveredAt;

    if (statusUpper === 'SHIPPED' || statusUpper === 'DISPATCHED') {
      newShippingStatus = ShippingStatus.SHIPPED;
      newOrderStatus = OrderStatus.SHIPPED;
      if (!shippedAt) shippedAt = new Date();
    } else if (statusUpper === 'IN TRANSIT' || statusUpper === 'OUT FOR DELIVERY') {
      newShippingStatus = ShippingStatus.IN_TRANSIT;
      newOrderStatus = OrderStatus.IN_TRANSIT;
    } else if (statusUpper === 'DELIVERED') {
      newShippingStatus = ShippingStatus.DELIVERED;
      newOrderStatus = OrderStatus.DELIVERED;
      if (!deliveredAt) deliveredAt = new Date();
    } else if (statusUpper === 'CANCELED' || statusUpper === 'CANCELLED') {
      newShippingStatus = ShippingStatus.CANCELLED;
    } else if (
      statusUpper === 'EXCEPTION' ||
      statusUpper === 'RTO' ||
      statusUpper === 'UNDELIVERED' ||
      statusUpper === 'DESTROYED'
    ) {
      newShippingStatus = ShippingStatus.EXCEPTION;
    }

    if (
      order.shippingStatus === ShippingStatus.DELIVERED &&
      newShippingStatus !== ShippingStatus.DELIVERED
    ) {
      return NextResponse.json({
        success: true,
        message: 'Ignored older webhook for delivered order',
      });
    }
    if (
      order.shippingStatus === ShippingStatus.CANCELLED ||
      order.status === OrderStatus.CANCELLED ||
      order.status === OrderStatus.REFUNDED
    ) {
      return NextResponse.json({
        success: true,
        message: 'Ignored webhook for cancelled or refunded order',
      });
    }

    if (newShippingStatus !== order.shippingStatus || newOrderStatus !== order.status) {
      const updatedOrder = await prisma.order.update({
        where: { id: order.id },
        data: {
          shippingStatus: newShippingStatus,
          status: newOrderStatus,
          shippedAt,
          dispatchedAt: order.dispatchedAt || shippedAt,
          deliveredAt,
        },
      });
      const ciEvtType =
        newOrderStatus === OrderStatus.DELIVERED
          ? 'order.delivered'
          : newOrderStatus === OrderStatus.SHIPPED
          ? 'order.dispatched'
          : null;
      if (ciEvtType && updatedOrder) {
        const occurredAt = updatedOrder.updatedAt ? new Date(updatedOrder.updatedAt) : new Date();
        const createdAt = updatedOrder.createdAt ? new Date(updatedOrder.createdAt) : occurredAt;
        void syncOrderLifecycleToCI({
          event_type: ciEvtType,
          occurred_at: occurredAt.toISOString(),
          order: {
            external_order_id: updatedOrder.id,
            external_customer_id: updatedOrder.customerId,
            status: updatedOrder.status,
            total_inr: Math.round(Number(updatedOrder.total || 0)) / 100,
            order_source: updatedOrder.source || 'website',
            dispatched_at: updatedOrder.dispatchedAt ? new Date(updatedOrder.dispatchedAt).toISOString() : null,
            is_synthetic: Boolean(updatedOrder.isSynthetic),
            created_at: createdAt.toISOString(),
          },
        }).catch(() => {});
      }
    }

    // Sync matching OrderShipment rows if present
    await prisma.orderShipment.updateMany({
      where: {
        orderId: order.id,
        ...(awb ? { awbCode: awb } : {}),
      },
      data: {
        status: newShippingStatus,
        ...(shippedAt ? { shippedAt } : {}),
        ...(deliveredAt ? { deliveredAt } : {}),
      },
    }).catch(() => {});

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Shiprocket webhook error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

interface CronRestoreRunResult {
  reconciled: { checked: number; captured: number };
  restoredCount: number;
  timestamp: string;
}

const globalForCron = globalThis as unknown as {
  __ekoraCronRestoreInflight?: Promise<CronRestoreRunResult> | null;
};

export async function handleCronRestoreExpired(req: NextRequest) {
  try {
    if (req.method !== 'POST') {
      return NextResponse.json(
        { error: 'Method Not Allowed. Use POST.' },
        { status: 405, headers: { Allow: 'POST' } }
      );
    }

    const authHeader = req.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      console.error('Cron Restore Expired: CRON_SECRET is not configured');
      return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
    }

    if (!authHeader || !timingSafeEqualStr(authHeader, `Bearer ${cronSecret}`)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Coalesce overlapping retries/concurrent cron executions in-process while keeping DB transactions atomic
    if (globalForCron.__ekoraCronRestoreInflight) {
      const coalescedResult = await globalForCron.__ekoraCronRestoreInflight;
      return NextResponse.json({
        success: true,
        coalesced: true,
        ...coalescedResult,
      });
    }

    const runPromise = (async (): Promise<CronRestoreRunResult> => {
      const reconciled = await reconcilePendingOrdersWithRazorpay({
        limit: 25,
        force: true,
      }).catch(() => ({ checked: 0, captured: 0 }));
      const restoredCount = await restoreExpiredOrders(30);
      try {
        const leadsMod = await import('@/lib/leads-server');
        if (typeof leadsMod.syncLeadsFromExistingData === 'function') {
          await leadsMod.syncLeadsFromExistingData({
            force: true,
            reconcileWithRazorpay: false,
          });
        }
      } catch {
        // Best-effort lead reconciliation during cron execution
      }
      return {
        reconciled,
        restoredCount,
        timestamp: new Date().toISOString(),
      };
    })();

    globalForCron.__ekoraCronRestoreInflight = runPromise;
    try {
      const result = await runPromise;
      return NextResponse.json({
        success: true,
        ...result,
      });
    } finally {
      globalForCron.__ekoraCronRestoreInflight = null;
    }
  } catch (error: any) {
    console.error('Cron restore expired orders error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
