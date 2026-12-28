'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { OrderStatus } from '@prisma/client'
import { getCustomerFacingOrderStatus } from '@/lib/orders'

const VALID_STATUSES: OrderStatus[] = [
  'PAYMENT_PENDING', 'PAID', 'PROCESSING', 'SHIPPED',
  'IN_TRANSIT', 'DELIVERED', 'CANCELLED', 'REFUND_INITIATED', 'REFUNDED'
]

interface OrderStatusSelectorProps {
  orderId: string
  currentStatus: string
  paymentStatus?: string
  onStatusUpdated?: (order: Record<string, unknown>) => void
}

function formatStatusLabel(status: string): string {
  return VALID_STATUSES.includes(status as OrderStatus)
    ? getCustomerFacingOrderStatus(status as OrderStatus)
    : status
}

export default function OrderStatusSelector({
  orderId,
  currentStatus,
  paymentStatus,
  onStatusUpdated,
}: OrderStatusSelectorProps) {
  const router = useRouter()
  const submittingRef = useRef(false)
  const [loading, setLoading] = useState(false)
  const [pendingStatus, setPendingStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const showConfirm = pendingStatus !== null && pendingStatus !== currentStatus
  const displayedStatus = pendingStatus ?? currentStatus

  const handleUpdate = async () => {
    if (!pendingStatus || submittingRef.current || loading) return
    submittingRef.current = true
    setLoading(true)
    setError(null)
    setSuccess(null)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: pendingStatus })
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || `Failed to update status (HTTP ${res.status})`)
      }

      const nextStatus = typeof data.order?.status === 'string' ? data.order.status : pendingStatus
      setPendingStatus(null)
      setSuccess(
        typeof data.message === 'string' && data.message
          ? data.message
          : `Order status updated to ${formatStatusLabel(nextStatus)}.`
      )
      if (data.order && onStatusUpdated) {
        onStatusUpdated(data.order)
      } else {
        router.refresh()
        window.location.reload()
        return
      }
      router.refresh()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update status')
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  if (showConfirm && pendingStatus) {
    return (
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm mb-6 flex items-center justify-between gap-4">
        <div className="text-sm font-medium text-gray-800">
          Update order status to <span className="font-bold">{formatStatusLabel(pendingStatus)}</span>?
          {pendingStatus === 'REFUNDED' && paymentStatus !== 'REFUNDED' && (
            <span className="block text-xs font-normal text-amber-700 mt-1">
              Updates order status only — does not initiate a Razorpay refund.
            </span>
          )}
          {error && <span className="block text-red-500 mt-1">{error}</span>}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => { setPendingStatus(null); setError(null); }}
            disabled={loading}
            className="px-3 py-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 border border-gray-300 rounded-md bg-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpdate}
            disabled={loading}
            className="px-3 py-1.5 text-sm font-medium text-white bg-brand-orange hover:bg-brand-terracotta rounded-md disabled:opacity-50"
          >
            {loading ? 'Updating...' : 'Confirm'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-3">
        <select
          value={displayedStatus}
          disabled={loading}
          onChange={(e) => {
            const next = e.target.value
            setError(null)
            setSuccess(null)
            setPendingStatus(next !== currentStatus ? next : null)
          }}
          className="px-3 py-1.5 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-orange disabled:opacity-50"
        >
          {VALID_STATUSES.map(s => (
            <option key={s} value={s}>{getCustomerFacingOrderStatus(s)}</option>
          ))}
        </select>
      </div>
      {success && (
        <div role="status" className="text-xs font-medium text-emerald-700 max-w-xs text-right">
          {success}
        </div>
      )}
    </div>
  )
}
