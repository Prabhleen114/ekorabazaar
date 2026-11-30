import prisma from '@/lib/db'
import { OrderStatus, PaymentStatus } from '@prisma/client'
import { upsertOrderLead } from '@/lib/leads-server'
import { invalidateCatalogCache } from '@/lib/catalog'

/**
 * Recovers reserved inventory for orders where payment was never completed.
 * Uses an atomic updateMany lock inside each transaction to prevent double-restoration.
 */
export async function restoreExpiredOrders(minutesThreshold = 30): Promise<number> {
  const thresholdDate = new Date(Date.now() - minutesThreshold * 60 * 1000)

  const expiredOrders = await prisma.order.findMany({
    where: {
      status: OrderStatus.PAYMENT_PENDING,
      createdAt: { lt: thresholdDate }
    },
    include: { items: true, payments: true }
  })

  let restoredCount = 0
  for (const order of expiredOrders) {
    try {
      const didRestore = await prisma.$transaction(async (tx) => {
        const lock = await tx.order.updateMany({
          where: {
            id: order.id,
            status: OrderStatus.PAYMENT_PENDING,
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
        await upsertOrderLead(order.id).catch(() => {})
      }
    } catch (err) {
      console.error(`Failed to restore expired order ${order.id}:`, err)
    }
  }

  if (restoredCount > 0) {
    invalidateCatalogCache()
  }

  return restoredCount
}
