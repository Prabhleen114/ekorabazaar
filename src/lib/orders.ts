import { OrderStatus } from '@prisma/client'

export function getCustomerFacingOrderStatus(status: OrderStatus): string {
  switch (status) {
    case 'PAYMENT_PENDING':
      return 'Order Placed'
    case 'PAID':
      return 'Order Confirmed'
    case 'PROCESSING':
      return 'Preparing Order'
    case 'SHIPPED':
      return 'Shipped'
    case 'IN_TRANSIT':
      return 'In Transit'
    case 'DELIVERED':
      return 'Delivered'
    case 'CANCELLED':
      return 'Cancelled'
    case 'REFUND_INITIATED':
      return 'Refund Initiated'
    case 'REFUNDED':
      return 'Refunded'
    default:
      return status
  }
}

export function isManualPaymentProvider(provider?: string | null): boolean {
  const norm = String(provider || '').trim().toUpperCase()
  return norm !== '' && norm !== 'RAZORPAY'
}

export function getOrderSourceLabel(source?: string | null): string {
  const norm = String(source || '').trim().toLowerCase()
  if (norm === 'whatsapp') return 'WhatsApp Manual Order'
  if (norm === 'website' || norm === '') return 'Website'
  return source || 'Website'
}

function getManualPaymentMeta(pricingSnapshot?: unknown): Record<string, unknown> | null {
  if (!pricingSnapshot || typeof pricingSnapshot !== 'object') return null
  const snap = pricingSnapshot as Record<string, unknown>
  return snap.manualPayment && typeof snap.manualPayment === 'object'
    ? (snap.manualPayment as Record<string, unknown>)
    : null
}

export function getPaymentMethodLabel(provider?: string | null, pricingSnapshot?: unknown): string {
  const meta = getManualPaymentMeta(pricingSnapshot)
  if (typeof meta?.method === 'string' && meta.method.trim()) {
    return meta.method.trim()
  }
  const norm = String(provider || '').trim().toUpperCase()
  if (norm === 'SMART_HUB_HDFC' || norm === 'MANUAL_SMART_HUB_HDFC') return 'Smart Hub HDFC'
  if (norm === 'RAZORPAY' || norm === '') return 'Razorpay'
  return norm.replace(/_/g, ' ')
}

export function getPaymentTypeLabel(provider?: string | null, pricingSnapshot?: unknown): string {
  const meta = getManualPaymentMeta(pricingSnapshot)
  if (typeof meta?.type === 'string' && meta.type.trim()) {
    return meta.type.trim()
  }
  return isManualPaymentProvider(provider) ? 'Manual Payment' : 'Online Payment'
}

export function getPaymentStatusLabel(status?: string | null, provider?: string | null): string {
  const norm = String(status || '').trim().toUpperCase()
  if (norm === 'CAPTURED') return isManualPaymentProvider(provider) ? 'Paid' : 'CAPTURED'
  return status || 'PENDING'
}
