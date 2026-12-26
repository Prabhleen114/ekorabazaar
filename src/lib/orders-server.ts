import prisma from '@/lib/db'
import { OrderStatus, PaymentStatus } from '@prisma/client'
import { upsertOrderLead } from '@/lib/leads-server'
import { invalidateCatalogCache, revalidateCatalogProductPaths } from '@/lib/catalog'
import { reconcileRazorpayOrderById } from '@/lib/razorpay-reconcile'
import { releaseInventoryForOrderInTx } from '@/lib/inventory-ledger'

const globalForRestore = globalThis as unknown as {
  __ekoraRestoreExpiredInflight?: Promise<number> | null;
};

/**
 * Recovers reserved inventory for orders where payment was never completed.
 * Reconciles with Razorpay first so captured payments with missed webhooks are never cancelled.
 * Coalesces concurrent runs in-process and uses an atomic updateMany lock inside each transaction
 * to prevent double-restoration across retries or multiple workers.
 */
export async function restoreExpiredOrders(minutesThreshold = 30): Promise<number> {
  if (globalForRestore.__ekoraRestoreExpiredInflight) {
    return globalForRestore.__ekoraRestoreExpiredInflight;
  }

  const runPromise = (async () => {
    const thresholdDate = new Date(Date.now() - minutesThreshold * 60 * 1000)

    const expiredOrders = await prisma.order.findMany({
      where: {
        status: OrderStatus.PAYMENT_PENDING,
        paymentStatus: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
        createdAt: { lt: thresholdDate }
      },
      include: { items: true, payments: true }
    })

    let restoredCount = 0
    const restoredProductIds: string[] = []
    for (const order of expiredOrders) {
      try {
        // Never expire/cancel an order if DB or Razorpay shows payment was already captured/refunded
        const hasCapturedDbPayment = order.payments?.some(
          (p) => p.status === PaymentStatus.CAPTURED || p.status === PaymentStatus.REFUNDED
        )
        if (hasCapturedDbPayment) {
          await reconcileRazorpayOrderById(order.id, { force: true }).catch(() => {})
          continue
        }

        if (order.razorpayOrderId) {
          const reconciled = await reconcileRazorpayOrderById(order.id, { force: true }).catch(() => ({
            checked: false,
            captured: false,
          }))
          if (reconciled.captured) {
            continue
          }
        }

        const didRestore = await prisma.$transaction(async (tx) => {
          const lock = await tx.order.updateMany({
            where: {
              id: order.id,
              status: OrderStatus.PAYMENT_PENDING,
              paymentStatus: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
            },
            data: {
              status: OrderStatus.CANCELLED,
              cancellationReason: 'Payment timeout (auto-expired)'
            }
          })

          if (lock.count === 0) {
            return false
          }

          await tx.orderStatusHistory.create({
            data: {
              orderId: order.id,
              status: OrderStatus.CANCELLED,
            }
          })

          for (const item of order.items) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } }
            }).catch(() => {})
          }

          await releaseInventoryForOrderInTx(tx, {
            orderId: order.id,
            reason: 'ORDER_EXPIRED_AUTO_RELEASE',
          })

          for (const payment of order.payments) {
            if (payment.status === PaymentStatus.PENDING) {
              await tx.payment.updateMany({
                where: { id: payment.id, status: PaymentStatus.PENDING },
                data: { status: PaymentStatus.FAILED, failureReason: 'Payment window expired' }
              })
            }
          }

          return true
        })

        if (didRestore) {
          restoredCount++
          for (const item of order.items) {
            if (item.productId) restoredProductIds.push(String(item.productId))
          }
          await upsertOrderLead(order.id).catch(() => {})
        }
      } catch (err) {
        console.error(`Failed to restore expired order ${order.id}:`, err)
      }
    }

    if (restoredCount > 0) {
      invalidateCatalogCache()
      void revalidateCatalogProductPaths(restoredProductIds)
    }

    return restoredCount
  })();

  globalForRestore.__ekoraRestoreExpiredInflight = runPromise;
  try {
    return await runPromise;
  } finally {
    globalForRestore.__ekoraRestoreExpiredInflight = null;
  }
}
