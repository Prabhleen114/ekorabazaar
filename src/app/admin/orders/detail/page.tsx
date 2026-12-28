'use client'

import { Suspense, useEffect, useState, useCallback } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import ShippingActions from './ShippingActions'
import OrderStatusSelector from './OrderStatusSelector'
import OrderTrackingManager from './OrderTrackingManager'
import OrderAdminNotes from './OrderAdminNotes'
import OrderItemReviewShare from './OrderItemReviewShare'
import {
  getOrderSourceLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  getPaymentTypeLabel,
  isManualPaymentProvider,
} from '@/lib/orders'
import { computeInvoiceTaxBreakdown } from '@/lib/hsn-gst'
import { buildOrderInvoicePdf, downloadPdfBytes } from '@/lib/pdf-export'

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Convert paise (integer) to rupees string. Never returns NaN. */
function formatPaise(n: number | null | undefined): string {
  if (n == null) return 'N/A'
  const num = Number(n)
  if (isNaN(num)) return 'N/A'
  return 'Rs. ' + (num / 100).toFixed(2)
}

function orderStatusClass(status: string): string {
  if (status === 'PAID')            return 'bg-green-100 text-green-800'
  if (status === 'PAYMENT_PENDING') return 'bg-yellow-100 text-yellow-800'
  if (status === 'CAPTURED')        return 'bg-green-100 text-green-800'
  if (status === 'CANCELLED')       return 'bg-red-100 text-red-800'
  if (status === 'FAILED')          return 'bg-red-100 text-red-800'
  if (status === 'PENDING')         return 'bg-yellow-100 text-yellow-800'
  if (status === 'PROCESSING')      return 'bg-blue-100 text-blue-800'
  if (status === 'SHIPPED')         return 'bg-indigo-100 text-indigo-800'
  if (status === 'IN_TRANSIT')      return 'bg-purple-100 text-purple-800'
  if (status === 'DELIVERED')       return 'bg-green-100 text-green-800'
  if (status === 'REFUND_INITIATED')return 'bg-orange-100 text-orange-800'
  if (status === 'REFUNDED')        return 'bg-red-100 text-red-800'
  return 'bg-gray-100 text-gray-600'
}

// ─── Detail Component ─────────────────────────────────────────────────────────

function AdminOrderDetailContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const id = searchParams.get('id') || pathname.split('/').filter(Boolean).pop() || ''

  const [order,   setOrder]   = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  const fetchOrder = useCallback(() => {
    if (!id || id === 'detail') return
    setLoading(true)
    setError(null)
    fetch('/api/admin/orders/' + id, { cache: 'no-store' })
      .then(res => {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.json()
      })
      .then(data => setOrder(data.order))
      .catch(e => setError(String(e.message)))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    fetchOrder()
  }, [fetchOrder])

  if (loading) return <div className="p-8 text-gray-500">Loading order details...</div>

  if (error || !order) {
    return (
      <div className="p-8">
        <div className="bg-red-50 text-red-600 p-4 rounded mb-4">
          {error ? ('Error: ' + error) : 'Order not found.'}
        </div>
        <button
          onClick={() => router.push('/admin/orders')}
          className="text-orange-600 hover:underline text-sm font-medium"
        >
          Back to Orders
        </button>
      </div>
    )
  }

  const snap: Record<string, string> | null = order.addressSnapshot ?? null

  const customerName  = snap?.name  || 'N/A'
  const customerEmail = order.customer?.email || 'N/A'
  const customerPhone = snap?.phone || 'N/A'

  const payment = Array.isArray(order.payments) && order.payments.length > 0
    ? order.payments[0]
    : null

  const handleExportBill = () => {
    const items = (order.items ?? []).map((item: any) => ({
      name: String(item.productNameSnapshot || 'Product'),
      productId: String(item.productId || ''),
      quantity: Number(item.quantity || 1),
      unitPricePaise: Number(item.priceSnapshot || 0),
      subtotalPaise: Number(item.subtotal || 0),
    }))
    const taxSummary = computeInvoiceTaxBreakdown({
      items,
      discountPaise: Number(order.discount || 0),
      shippingPaise: Number(order.shipping || 0),
      state: snap?.state || '',
      country: snap?.country || 'India',
    })
    const shippingAddress = snap
      ? [
          snap.line1,
          snap.line2,
          [snap.city, snap.state, snap.pincode].filter(Boolean).join(', '),
          snap.country || 'India',
        ]
          .filter(Boolean)
          .join(', ')
      : 'No delivery address captured.'

    const isManual = isManualPaymentProvider(payment?.provider)
    const bytes = buildOrderInvoicePdf({
      orderId: String(order.id),
      invoiceDate: new Date(order.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      }),
      status: String(order.status),
      paymentId: payment?.razorpayPaymentId || null,
      razorpayOrderId: payment?.razorpayOrderId || order.razorpayOrderId || null,
      paymentMethod: isManual || payment?.provider ? getPaymentMethodLabel(payment?.provider, order.pricingSnapshot) : null,
      paymentType: isManual ? getPaymentTypeLabel(payment?.provider, order.pricingSnapshot) : null,
      orderSource: getOrderSourceLabel(order.source),
      sellerGstin: process.env.NEXT_PUBLIC_SELLER_GSTIN || undefined,
      buyerName: customerName,
      buyerBusinessName: snap?.businessName || null,
      buyerGstin: snap?.gstin || null,
      buyerEmail: snap?.email || customerEmail,
      buyerPhone: customerPhone,
      shippingAddress,
      placeOfSupply: taxSummary.placeOfSupply,
      isExport: taxSummary.isExport,
      isIntraState: taxSummary.isIntraState,
      principalGstRatePct: taxSummary.principalGstRatePct,
      items: taxSummary.lines,
      subtotalPaise: Number(order.subtotal || 0),
      discountPaise: Number(order.discount || 0),
      shippingPaise: Number(order.shipping || 0),
      shippingTaxablePaise: taxSummary.shippingTaxablePaise,
      shippingTaxPaise: taxSummary.shippingTaxPaise,
      totalTaxablePaise: taxSummary.totalTaxablePaise,
      cgstPaise: taxSummary.cgstPaise,
      sgstPaise: taxSummary.sgstPaise,
      igstPaise: taxSummary.igstPaise,
      totalTaxPaise: taxSummary.totalTaxPaise,
      totalPaise: Number(order.total || 0),
    })

    downloadPdfBytes(bytes, `Ekora-Bill-${String(order.id).slice(0, 8).toUpperCase()}.pdf`)
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">

      {/* Back + Header */}
      <div className="mb-6">
        <button
          onClick={() => router.push('/admin/orders')}
          className="text-orange-600 hover:underline text-sm font-medium mb-4 inline-block"
        >
          Back to Orders
        </button>

        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-gray-900 break-all">Order {order.id}</h1>
              {(() => {
                const sm = String(
                  order.shippingMethod ||
                  order.pricingSnapshot?.shippingBreakdown?.method ||
                  snap?.shippingMethod ||
                  (snap?.country && snap.country.trim().toLowerCase() !== 'india' ? 'INTERNATIONAL' : 'STANDARD')
                ).toUpperCase();
                if (sm === 'EXPRESS') {
                  return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-950 border border-amber-400">
                      EXPRESS PRIORITY SHIPPING
                    </span>
                  );
                }
                if (sm === 'INTERNATIONAL') {
                  return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-900 border border-purple-300">
                      INTERNATIONAL AIR EXPRESS
                    </span>
                  );
                }
                  return (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                      STANDARD SHIPPING
                    </span>
                  );
                })()}
              {String(order.source || '').toLowerCase() === 'whatsapp' && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                  {getOrderSourceLabel(order.source).toUpperCase()}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 mt-1">
              {new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'medium' })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBill}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              Export Bill (PDF)
            </button>
            <OrderStatusSelector
              orderId={order.id}
              currentStatus={order.status}
              paymentStatus={order.paymentStatus}
              onStatusUpdated={(updatedOrder) =>
                setOrder((prev: any) => (prev ? { ...prev, ...updatedOrder } : updatedOrder))
              }
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left column: Items + Totals ──────────────────────── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-4 border-b border-gray-100 bg-gray-50">
              <h2 className="font-semibold text-gray-900">Items Ordered</h2>
            </div>

            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 text-xs text-gray-500 uppercase tracking-wider">
                  <th className="p-4">Product</th>
                  <th className="p-4">Unit Price</th>
                  <th className="p-4">Qty</th>
                  <th className="p-4 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {(order.items ?? []).map((item: any) => {
                  const productName = item.productNameSnapshot || 'N/A'
                  const unitPrice   = formatPaise(item.priceSnapshot)
                  const lineTotal   = formatPaise(item.subtotal)
                  const qty         = item.quantity ?? 0

                  return (
                    <tr key={item.id} className="align-top">
                      <td className="p-4">
                        <div className="font-medium text-sm text-gray-900">{productName}</div>
                        <div className="text-xs text-gray-400 font-mono mt-0.5">{item.productId}</div>
                        <OrderItemReviewShare
                          orderId={order.id}
                          orderItemId={item.id}
                          productId={item.productId}
                          productName={productName}
                          existingReview={item.review || null}
                          existingToken={item.reviewToken || null}
                        />
                      </td>
                      <td className="p-4 text-sm text-gray-600">{unitPrice}</td>
                      <td className="p-4 text-sm text-gray-600">{qty}</td>
                      <td className="p-4 text-sm font-medium text-gray-900 text-right">{lineTotal}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {/* Order totals */}
            <div className="p-4 bg-gray-50 border-t border-gray-100 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Subtotal</span>
                <span className="font-medium">{formatPaise(order.subtotal)}</span>
              </div>
              {(() => {
                const snapPricing = order.pricingSnapshot as Record<string, any> | null
                const tierDiscPaise = Math.round((Number(order.tierDiscount ?? snapPricing?.tierDiscount ?? 0) || 0) * 100)
                const pointsDiscPaise = Math.round((Number(order.pointsDiscount ?? snapPricing?.points?.pointsDiscount ?? 0) || 0) * 100)
                const couponDiscPaise =
                  typeof snapPricing?.couponDiscount === 'number'
                    ? Math.round(snapPricing.couponDiscount * 100)
                    : Math.max(0, Number(order.discount || 0) - tierDiscPaise - pointsDiscPaise)
                const giftSku = snapPricing?.gift?.eligible ? snapPricing?.gift?.sku : null
                const hasBreakdown = tierDiscPaise > 0 || couponDiscPaise > 0 || pointsDiscPaise > 0
                if (!hasBreakdown && !(order.discount > 0) && !giftSku) return null
                if (!hasBreakdown && order.discount > 0) {
                  return (
                    <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                      <span>Order Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
                      <span>-{formatPaise(order.discount)}</span>
                    </div>
                  )
                }
                return (
                  <>
                    {tierDiscPaise > 0 && (
                      <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                        <span>Tier Discount</span>
                        <span>-{formatPaise(tierDiscPaise)}</span>
                      </div>
                    )}
                    {couponDiscPaise > 0 && (
                      <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                        <span>Coupon Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
                        <span>-{formatPaise(couponDiscPaise)}</span>
                      </div>
                    )}
                    {pointsDiscPaise > 0 && (
                      <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                        <span>Ekora Points {order.pointsRedeemed ? `(${order.pointsRedeemed} pts)` : ''}</span>
                        <span>-{formatPaise(pointsDiscPaise)}</span>
                      </div>
                    )}
                    {giftSku && (
                      <div className="flex justify-between text-sm text-amber-700 font-semibold">
                        <span>Free Gift</span>
                        <span>{giftSku}</span>
                      </div>
                    )}
                  </>
                )
              })()}
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">
                  Shipping (
                  {String(
                    order.shippingMethod ||
                    order.pricingSnapshot?.shippingBreakdown?.method ||
                    snap?.shippingMethod ||
                    'STANDARD'
                  ).toUpperCase()}
                  {typeof order.pricingSnapshot?.shippingBreakdown?.billableWeightKg === 'number'
                    ? ` · ${order.pricingSnapshot.shippingBreakdown.billableWeightKg} kg slab`
                    : ''}
                  )
                </span>
                <span className="font-medium">{formatPaise(order.shipping)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Tax</span>
                <span className="font-medium">{formatPaise(order.tax)}</span>
              </div>
              <div className="flex justify-between font-bold text-base pt-2 border-t border-gray-200">
                <span>Total</span>
                <span>{formatPaise(order.total)}</span>
              </div>
            </div>
          </div>

          {/* Multi-Shipment Tracking Management */}
          <OrderTrackingManager
            orderId={order.id}
            orderStatus={order.status}
            initialShipments={order.shipments || []}
            onUpdated={fetchOrder}
          />

          {/* Strictly Private Admin Notes */}
          <OrderAdminNotes
            orderId={order.id}
            initialNotes={order.adminNotes || []}
          />
        </div>

        {/* ── Right sidebar ─────────────────────────────────────── */}
        <div className="space-y-6">

          {/* Customer */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-4 border-b border-gray-100 bg-gray-50">
              <h2 className="font-semibold text-gray-900">Customer</h2>
            </div>
            <div className="p-4 text-sm space-y-3">
              {[
                { label: 'Name',  value: customerName  },
                { label: 'Email', value: customerEmail },
                { label: 'Phone', value: customerPhone },
                ...(snap?.businessName ? [{ label: 'Business Name', value: snap.businessName }] : []),
                ...(snap?.gstin ? [{ label: 'GSTIN', value: snap.gstin }] : []),
              ].map(({ label, value }) => (
                <div key={label}>
                  <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">{label}</div>
                  <div className="text-gray-900 font-medium break-all">{value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Delivery Address */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-4 border-b border-gray-100 bg-gray-50">
              <h2 className="font-semibold text-gray-900">Delivery Address</h2>
            </div>
            <div className="p-4 text-sm">
              {snap ? (
                <address className="not-italic text-gray-700 leading-relaxed space-y-1">
                  <div className="font-semibold text-gray-900">{snap.name || 'N/A'}</div>
                  {snap.line1 && <div>{snap.line1}</div>}
                  {snap.line2 && <div>{snap.line2}</div>}
                  <div>
                    {[snap.city, snap.state, snap.pincode].filter(Boolean).join(', ')}
                  </div>
                  {snap.country && <div>{snap.country}</div>}
                  {snap.phone && (
                    <div className="mt-2 text-gray-500">Phone: {snap.phone}</div>
                  )}
                </address>
              ) : (
                <p className="text-gray-500">No delivery address captured.</p>
              )}
            </div>
          </div>

          {/* Payment */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-4 border-b border-gray-100 bg-gray-50">
              <h2 className="font-semibold text-gray-900">Payment</h2>
            </div>
            <div className="p-4 text-sm space-y-3">
              {payment ? (() => {
                const isManual = isManualPaymentProvider(payment.provider)
                const paymentDateFormatted = payment.createdAt
                  ? new Date(payment.createdAt).toLocaleString('en-IN', {
                      dateStyle: isManual ? 'long' : 'medium',
                      ...(isManual ? {} : { timeStyle: 'short' as const }),
                      timeZone: 'Asia/Kolkata',
                    })
                  : null

                return (
                  <>
                    <div>
                      <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">Status</div>
                      <span className={'inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ' + orderStatusClass(payment.status)}>
                        {getPaymentStatusLabel(payment.status, payment.provider)}
                      </span>
                    </div>
                    <div>
                      <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">Payment Method</div>
                      <div className="font-medium text-gray-900">{getPaymentMethodLabel(payment.provider, order.pricingSnapshot)}</div>
                    </div>
                    {isManual && (
                      <div>
                        <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">Payment Type</div>
                        <div className="font-medium text-gray-900">{getPaymentTypeLabel(payment.provider, order.pricingSnapshot)}</div>
                      </div>
                    )}
                    <div>
                      <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">Order Source</div>
                      <div className="font-medium text-gray-900">{getOrderSourceLabel(order.source)}</div>
                    </div>
                    <div>
                      <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">Amount</div>
                      <div className="font-medium">{formatPaise(payment.amount)} {payment.currency || ''}</div>
                    </div>
                    {(!isManual || payment.razorpayOrderId) && (
                      <div>
                        <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">Razorpay Order ID</div>
                        <div className="font-mono text-xs text-gray-600 break-all">{payment.razorpayOrderId || 'N/A'}</div>
                      </div>
                    )}
                    {(!isManual || payment.razorpayPaymentId) && (
                      <div>
                        <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">Razorpay Payment ID</div>
                        <div className="font-mono text-xs text-gray-600 break-all">{payment.razorpayPaymentId || 'N/A'}</div>
                      </div>
                    )}
                    {paymentDateFormatted && (
                      <div>
                        <div className="text-gray-400 text-xs uppercase tracking-wider mb-0.5">
                          {isManual ? 'Payment Date' : 'Payment Time'}
                        </div>
                        <div className="text-gray-700">{paymentDateFormatted}</div>
                      </div>
                    )}
                  </>
                )
              })() : (
                <p className="text-gray-500">No payment record found.</p>
              )}
            </div>
          </div>

          <ShippingActions 
            orderId={order.id} 
            status={order.shippingStatus} 
            awb={order.awbCode} 
            courier={order.courierName} 
            shiprocketId={order.shiprocketOrderId} 
            shipmentId={order.shipmentId} 
          />

        </div>
      </div>
    </div>
  )
}

export default function AdminOrderDetailPage() {
  return (
    <Suspense fallback={<div className="p-8 text-gray-500">Loading order details...</div>}>
      <AdminOrderDetailContent />
    </Suspense>
  )
}
