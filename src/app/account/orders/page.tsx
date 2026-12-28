'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Package, LogOut, ChevronDown, ChevronUp, CheckCircle2, Circle } from 'lucide-react'
import {
  getCustomerFacingOrderStatus,
  getOrderSourceLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  getPaymentTypeLabel,
  isManualPaymentProvider,
} from '@/lib/orders'
import CustomerOrderTracking from '@/components/CustomerOrderTracking'
import { normalizeProductTitle } from '@/lib/product-title'

const TIMELINE_STEPS = [
  'PAYMENT_PENDING',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'IN_TRANSIT',
  'DELIVERED'
]

function getTimelineIndex(status: string) {
  const idx = TIMELINE_STEPS.indexOf(status)
  // If it's cancelled or refunded, we might not want to show the standard timeline, or just stop at the first few.
  return idx
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    fetchOrders()
  }, [])

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/account/orders')
      if (res.status === 401 || res.status === 403) {
        router.push('/login')
        return
      }
      const data = await res.json()
      setOrders(data.orders || [])
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    const { notifyCartUpdated } = await import('@/lib/guest-cart')
    notifyCartUpdated()
    router.push('/')
    router.refresh()
  }

  function orderStatusClass(status: string): string {
    if (status === 'PAID')            return 'bg-green-100 text-green-800'
    if (status === 'PAYMENT_PENDING') return 'bg-yellow-100 text-yellow-800'
    if (status === 'CANCELLED')       return 'bg-red-100 text-red-800'
    if (status === 'PROCESSING')      return 'bg-blue-100 text-blue-800'
    if (status === 'SHIPPED')         return 'bg-indigo-100 text-indigo-800'
    if (status === 'IN_TRANSIT')      return 'bg-purple-100 text-purple-800'
    if (status === 'DELIVERED')       return 'bg-green-100 text-green-800'
    if (status === 'REFUND_INITIATED')return 'bg-orange-100 text-orange-800'
    if (status === 'REFUNDED')        return 'bg-red-100 text-red-800'
    return 'bg-gray-100 text-gray-600'
  }

  if (loading) return <div className="min-h-screen p-8 text-center">Loading orders...</div>

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold font-serif flex items-center gap-3">
          <Package className="w-8 h-8 text-brand-orange" />
          My Orders
        </h1>
        <button onClick={handleLogout} className="text-brand-charcoal/60 hover:text-red-500 flex items-center gap-2">
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-brand-linen shadow-sm">
          <Package className="w-12 h-12 text-brand-charcoal/20 mx-auto mb-4" />
          <h2 className="text-xl font-medium mb-2">No orders yet</h2>
          <p className="text-brand-charcoal/60 mb-6">When you place orders, they will appear here.</p>
          <Link href="/shop" className="bg-brand-charcoal text-white px-4 md:px-6 py-3 rounded-xl">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map(order => {
            const isExpanded = expandedOrderId === order.id
            const currentIdx = getTimelineIndex(order.status)
            const isCancelled = order.status === 'CANCELLED' || order.status === 'REFUND_INITIATED' || order.status === 'REFUNDED'
            
            // Map history events for timeline
            const historyMap = new Map<string, string>() // status -> date string
            if (order.statusHistory) {
              order.statusHistory.forEach((h: any) => {
                // Keep the earliest date for each status
                if (!historyMap.has(h.status)) {
                  historyMap.set(h.status, new Date(h.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))
                }
              })
            }
            // Fallback for Order Placed
            if (!historyMap.has('PAYMENT_PENDING')) {
              historyMap.set('PAYMENT_PENDING', new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))
            }

            return (
            <div key={order.id} className="bg-white rounded-2xl border border-brand-linen shadow-sm overflow-hidden transition-all">
              <div 
                className="bg-brand-bg px-4 md:px-6 py-4 border-b border-brand-linen flex flex-wrap justify-between items-center gap-4 cursor-pointer hover:bg-gray-50"
                onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
              >
                <div>
                  <p className="text-xs text-brand-charcoal/60 font-bold uppercase tracking-wider mb-1">Order #</p>
                  <p className="font-mono text-sm font-semibold">{order.id.split('-')[0]}</p>
                  {String(order.source || '').toLowerCase() === 'whatsapp' && (
                    <span className="inline-flex mt-1 px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {getOrderSourceLabel(order.source)}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-xs text-brand-charcoal/60 font-bold uppercase tracking-wider mb-1">Total</p>
                  <p className="font-medium">₹{(order.total / 100).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-brand-charcoal/60 font-bold uppercase tracking-wider mb-1">Status</p>
                  <span className={`inline-flex px-2 py-1 text-xs font-bold rounded uppercase ${orderStatusClass(order.status)}`}>
                    {getCustomerFacingOrderStatus(order.status)}
                  </span>
                </div>
                <div className="text-right flex items-center gap-2">
                  <span className="text-sm font-medium text-brand-orange">{isExpanded ? 'Hide Details' : 'View Details'}</span>
                  {isExpanded ? <ChevronUp className="w-5 h-5 text-brand-orange" /> : <ChevronDown className="w-5 h-5 text-brand-orange" />}
                </div>
              </div>

              {isExpanded && (
                <div className="p-6">
                  {/* Timeline Section */}
                  <div className="mb-8 p-6 bg-gray-50 rounded-xl border border-gray-100">
                    <h3 className="text-lg font-bold text-gray-900 mb-6">Order Timeline</h3>
                    <div className="space-y-6">
                      {isCancelled ? (
                        <div className="flex gap-4">
                           <div className="flex flex-col items-center">
                             <CheckCircle2 className="w-6 h-6 text-red-500 bg-white rounded-full" />
                           </div>
                           <div className="pt-0.5">
                             <p className="font-semibold text-red-600">{getCustomerFacingOrderStatus(order.status)}</p>
                             <p className="text-sm text-gray-500">
                               {historyMap.get(order.status) || new Date(order.updatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                             </p>
                           </div>
                        </div>
                      ) : (
                        TIMELINE_STEPS.map((step, idx) => {
                          const isCompleted = idx <= currentIdx
                          const isActive = idx === currentIdx
                          const isFuture = idx > currentIdx
                          const timestamp = historyMap.get(step)

                          return (
                            <div key={step} className="flex gap-4 relative">
                              {idx !== TIMELINE_STEPS.length - 1 && (
                                <div className={`absolute top-6 left-3 w-0.5 h-full -ml-px ${isCompleted && !isActive ? 'bg-brand-orange' : 'bg-gray-200'}`} />
                              )}
                              <div className="flex flex-col items-center relative z-10">
                                {isCompleted ? (
                                  <CheckCircle2 className={`w-6 h-6 bg-white rounded-full ${isActive ? 'text-brand-orange' : 'text-brand-orange'}`} />
                                ) : (
                                  <Circle className="w-6 h-6 text-gray-300 bg-white rounded-full" />
                                )}
                              </div>
                              <div className="pt-0.5 pb-2">
                                <p className={`font-semibold ${isCompleted ? 'text-gray-900' : 'text-gray-400'}`}>
                                  {getCustomerFacingOrderStatus(step as any)}
                                </p>
                                {isCompleted && timestamp && (
                                  <p className="text-sm text-gray-500 mt-0.5">{timestamp}</p>
                                )}
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>
                  </div>

                  {/* Items list */}
                  <h3 className="text-sm font-bold uppercase tracking-wider mb-4 text-brand-charcoal/70">Items</h3>
                  <div className="space-y-4">
                    {order.items.map((item: any) => (
                      <div key={item.id} className="flex justify-between items-center border-b border-brand-linen/50 pb-4 last:border-0 last:pb-0 gap-4">
                        <div>
                          <Link href={`/products/${item.productId}`} className="font-semibold hover:text-brand-orange block">
                            {normalizeProductTitle(item.productNameSnapshot)}
                          </Link>
                          <p className="text-sm text-brand-charcoal/70 mt-1">
                            Qty: {item.quantity} &times; ₹{(Number(item.priceSnapshot || 0) / 100).toLocaleString('en-IN')}
                          </p>
                          {item.productId && !String(item.productId).startsWith("sample-pack-") && !String(item.productId).startsWith("class-") && (
                            <div className="flex flex-wrap items-center gap-2 mt-1.5">
                              <Link
                                href={`/products/${item.productId}`}
                                className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded hover:bg-amber-100"
                              >
                                Reorder 50 ml &rarr;
                              </Link>
                              <Link
                                href={`/products/${item.productId}`}
                                className="text-[11px] font-semibold text-stone-800 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded hover:bg-stone-200"
                              >
                                Upgrade 100 ml Bulk &rarr;
                              </Link>
                            </div>
                          )}
                        </div>
                        <div className="font-medium">₹{(item.subtotal / 100).toLocaleString()}</div>
                      </div>
                    ))}
                  </div>

                  {/* Coupon Discount if applied */}
                  {order.discount > 0 && (
                    <div className="flex justify-between items-center text-sm text-emerald-700 bg-emerald-50 px-4 py-2.5 rounded-xl border border-emerald-200 mt-4">
                      <span className="font-medium">Coupon Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
                      <span className="font-bold">-₹{(order.discount / 100).toLocaleString('en-IN')}</span>
                    </div>
                  )}

                  {/* Payment & Summary */}
                  {(() => {
                    const latestPayment = Array.isArray(order.payments) && order.payments.length > 0 ? order.payments[0] : null
                    const isManual = isManualPaymentProvider(latestPayment?.provider)
                    const paymentStatusDisplay = getPaymentStatusLabel(
                      latestPayment?.status || order.paymentStatus,
                      latestPayment?.provider
                    )
                    const paymentMethodDisplay = getPaymentMethodLabel(latestPayment?.provider, order.pricingSnapshot)
                    const paymentTypeDisplay = getPaymentTypeLabel(latestPayment?.provider, order.pricingSnapshot)
                    const paymentDateRaw = latestPayment?.createdAt || order.createdAt
                    const paymentDateDisplay = paymentDateRaw
                      ? new Date(paymentDateRaw).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                          timeZone: 'Asia/Kolkata',
                        })
                      : null

                    return (
                      <div className="mt-6 pt-6 border-t border-brand-linen grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                        <div className="space-y-1.5">
                          <h3 className="text-sm font-bold uppercase tracking-wider mb-2 text-brand-charcoal/70">Payment</h3>
                          <p className="text-brand-charcoal/80">
                            <span className="font-medium text-brand-charcoal">Status:</span>{' '}
                            <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                              paymentStatusDisplay === 'Paid' || paymentStatusDisplay === 'CAPTURED'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-gray-100 text-gray-700'
                            }`}>
                              {paymentStatusDisplay}
                            </span>
                          </p>
                          <p className="text-brand-charcoal/80">
                            <span className="font-medium text-brand-charcoal">Method:</span> {paymentMethodDisplay}
                          </p>
                          {isManual && (
                            <p className="text-brand-charcoal/80">
                              <span className="font-medium text-brand-charcoal">Type:</span> {paymentTypeDisplay}
                            </p>
                          )}
                          {String(order.source || '').toLowerCase() === 'whatsapp' && (
                            <p className="text-brand-charcoal/80">
                              <span className="font-medium text-brand-charcoal">Order Source:</span> {getOrderSourceLabel(order.source)}
                            </p>
                          )}
                          {paymentDateDisplay && (
                            <p className="text-brand-charcoal/80">
                              <span className="font-medium text-brand-charcoal">Payment Date:</span> {paymentDateDisplay}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1 sm:text-right self-end">
                          <p className="text-brand-charcoal/70">Subtotal: ₹{(Number(order.subtotal || 0) / 100).toLocaleString('en-IN')}</p>
                          {Number(order.shipping || 0) > 0 && (
                            <p className="text-brand-charcoal/70">Shipping: ₹{(Number(order.shipping) / 100).toLocaleString('en-IN')}</p>
                          )}
                          <p className="text-base font-bold text-brand-charcoal pt-1">
                            Grand Total: ₹{(Number(order.total || 0) / 100).toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>
                    )
                  })()}

                  {/* Address */}
                  {order.addressSnapshot && (
                    <div className="mt-6 pt-6 border-t border-brand-linen">
                      <h3 className="text-sm font-bold uppercase tracking-wider mb-2 text-brand-charcoal/70">Delivery Address</h3>
                      <p className="font-medium">{order.addressSnapshot.name}</p>
                      <p className="text-sm text-brand-charcoal/80 mt-1">{order.addressSnapshot.line1}</p>
                      {order.addressSnapshot.line2 && <p className="text-sm text-brand-charcoal/80">{order.addressSnapshot.line2}</p>}
                      <p className="text-sm text-brand-charcoal/80">{order.addressSnapshot.city}, {order.addressSnapshot.state} {order.addressSnapshot.pincode}</p>
                      <p className="text-sm text-brand-charcoal/80 mt-1">Phone: {order.addressSnapshot.phone}</p>
                    </div>
                  )}

                  {/* Multi-Shipment Tracking Details */}
                  <CustomerOrderTracking order={order} />
                  {(!Array.isArray(order.shipments) || order.shipments.length === 0) &&
                    !order.awbCode &&
                    !order.trackingUrl &&
                    (!order.shippingStatus || order.shippingStatus === 'NOT_CREATED') &&
                    !isCancelled && (
                      <div className="mt-5 pt-5 border-t border-brand-linen">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
                          Shipment Tracking
                        </h3>
                        <p className="text-sm text-brand-charcoal/60">
                          Tracking details will appear here once your order is dispatched.
                        </p>
                      </div>
                    )}
                </div>
              )}
            </div>
          )})}
        </div>
      )}
    </div>
  )
}
