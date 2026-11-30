import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/db';
import { verifyWebhookSignature } from '@/lib/razorpay';
import { PaymentStatus, OrderStatus, ShippingStatus } from '@prisma/client';
import { logPaymentFail } from '@/lib/server-ci';
import { restoreExpiredOrders } from '@/lib/orders-server';
import { upsertOrderLead } from '@/lib/leads-server';
import { invalidateCatalogCache } from '@/lib/catalog';
import {
  finalizeRazorpayPaymentTx,
  runPostOrderCaptureSideEffects,
} from '@/lib/checkout-finalizer';
import { GET as customerIntelligenceCronGet } from '@/customer-intelligence/api/cron/route';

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

    let restoredStockOnFail = false;

    const txResult = await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({
        data: {
          eventId,
          eventType: event.event,
          payload: JSON.stringify(paymentEntity || refundEntity || event.payload || {}),
          processed: true,
        },
      });

      if (event.event === 'payment.captured' || event.event === 'order.paid') {
        const razorpayOrderId = paymentEntity?.order_id;
        const razorpayPaymentId = paymentEntity?.id;
        if (!razorpayOrderId || !razorpayPaymentId) {
          return { capturedResult: null, failedOrderId: null };
        }
        const capturedResult = await finalizeRazorpayPaymentTx(tx, {
          razorpayOrderId,
          razorpayPaymentId,
        });
        return { capturedResult, failedOrderId: null };
      }

      if (event.event === 'payment.failed') {
        const razorpayOrderId = paymentEntity?.order_id;
        if (!razorpayOrderId) {
          return { capturedResult: null, failedOrderId: null };
        }

        const payment = await tx.payment.findUnique({
          where: { razorpayOrderId },
          include: { order: { include: { items: true } } },
        });

        if (payment) {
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

          if (payment.orderId && payment.order) {
            const cancelLock = await tx.order.updateMany({
              where: { id: payment.orderId, status: OrderStatus.PAYMENT_PENDING },
              data: {
                paymentStatus: PaymentStatus.FAILED,
                status: OrderStatus.CANCELLED,
                cancellationReason: 'Payment failed via gateway webhook',
              },
            });
            if (cancelLock.count === 1) {
              await tx.orderStatusHistory.create({
                data: { orderId: payment.orderId, status: OrderStatus.CANCELLED },
              });
              for (const item of payment.order.items) {
                await tx.product.update({
                  where: { id: item.productId },
                  data: { stock: { increment: item.quantity } },
                }).catch(() => {});
              }
              restoredStockOnFail = true;
            }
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
        const refundAmount = Number(refundEntity?.amount || paymentEntity?.amount_refunded || 0);
        if (paymentIdRef) {
          const payment = await tx.payment.findFirst({
            where: { razorpayPaymentId: paymentIdRef },
            include: { order: true },
          });
          if (payment?.orderId && payment.order) {
            const isFullRefund =
              event.event === 'refund.processed' ||
              event.event === 'payment.refunded' ||
              refundAmount >= payment.order.total;

            await tx.payment.update({
              where: { id: payment.id },
              data: { status: PaymentStatus.REFUNDED },
            });

            const nextOrderStatus = isFullRefund
              ? OrderStatus.REFUNDED
              : OrderStatus.REFUND_INITIATED;
            await tx.order.update({
              where: { id: payment.orderId },
              data: {
                paymentStatus: PaymentStatus.REFUNDED,
                status: nextOrderStatus,
              },
            });
            await tx.orderStatusHistory.create({
              data: { orderId: payment.orderId, status: nextOrderStatus },
            });
          }
        }
        return { capturedResult: null, failedOrderId: null };
      }

      return { capturedResult: null, failedOrderId: null };
    });

    if (restoredStockOnFail) {
      invalidateCatalogCache();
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
    const awb = payload.awb;
    const status = payload.current_status || payload.status;

    if (!shipmentId || !status) {
      return NextResponse.json({ error: 'Missing shipment_id or status' }, { status: 400 });
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ shipmentId: shipmentId }, ...(awb ? [{ awbCode: awb }] : [])],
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
    if (order.shippingStatus === ShippingStatus.CANCELLED) {
      return NextResponse.json({
        success: true,
        message: 'Ignored webhook for cancelled shipment',
      });
    }

    if (newShippingStatus !== order.shippingStatus || newOrderStatus !== order.status) {
      await prisma.order.update({
        where: { id: order.id },
        data: {
          shippingStatus: newShippingStatus,
          status: newOrderStatus,
          shippedAt,
          deliveredAt,
        },
      });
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

export async function handleCronRestoreExpired(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      console.error('Cron Restore Expired: CRON_SECRET is not configured');
      return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
    }

    if (!authHeader || !timingSafeEqualStr(authHeader, `Bearer ${cronSecret}`)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const restoredCount = await restoreExpiredOrders(30);
    return NextResponse.json({
      success: true,
      restoredCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Cron restore expired orders error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function handleCronIntelligence(req: NextRequest) {
  return customerIntelligenceCronGet(req);
}
