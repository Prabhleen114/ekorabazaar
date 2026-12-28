'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  getCustomerFacingOrderStatus,
  getOrderSourceLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  isManualPaymentProvider,
} from '@/lib/orders'

type TabStatus = 'ALL' | 'PAID' | 'PROCESSING' | 'SHIPPED' | 'IN_TRANSIT' | 'DELIVERED' | 'REFUND_INITIATED' | 'REFUNDED'
type ShippingFilter = 'ALL' | 'EXPRESS' | 'STANDARD' | 'INTERNATIONAL'

function resolveShippingMethodBadge(order: any): {
  method: 'EXPRESS' | 'STANDARD' | 'INTERNATIONAL';
  label: string;
  cls: string;
  weightKg: number | null;
} {
  const raw =
    order?.shippingMethod ||
    order?.pricingSnapshot?.shippingBreakdown?.method ||
    order?.addressSnapshot?.shippingMethod ||
    (order?.addressSnapshot?.country && String(order.addressSnapshot.country).trim().toLowerCase() !== 'india'
      ? 'INTERNATIONAL'
      : 'STANDARD');
  const method = String(raw).toUpperCase();
  const weightKg =
    typeof order?.billableWeightKg === 'number'
      ? order.billableWeightKg
      : typeof order?.pricingSnapshot?.shippingBreakdown?.billableWeightKg === 'number'
      ? order.pricingSnapshot.shippingBreakdown.billableWeightKg
      : null;

  if (method === 'EXPRESS') {
    return {
      method: 'EXPRESS',
      label: 'Express Priority',
      cls: 'bg-amber-100 text-amber-950 border border-amber-400 font-bold',
      weightKg,
    };
  }
  if (method === 'INTERNATIONAL') {
    return {
      method: 'INTERNATIONAL',
      label: 'International Air',
      cls: 'bg-purple-100 text-purple-900 border border-purple-300 font-semibold',
      weightKg,
    };
  }
  return {
    method: 'STANDARD',
    label: 'Standard',
    cls: 'bg-slate-100 text-slate-700 border border-slate-200 font-medium',
    weightKg,
  };
}

const TABS: { key: TabStatus; label: string }[] = [
  { key: 'ALL',              label: 'Confirmed Total' },
  { key: 'PAID',             label: 'Order Confirmed' },
  { key: 'PROCESSING',       label: 'Processing' },
  { key: 'SHIPPED',          label: 'Shipped' },
  { key: 'IN_TRANSIT',       label: 'In Transit' },
  { key: 'DELIVERED',        label: 'Delivered' },
  { key: 'REFUND_INITIATED', label: 'Refund Initiated' },
  { key: 'REFUNDED',         label: 'Refunded' },
]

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

export default function AdminOrdersPage() {
  const [orders,     setOrders]     = useState<any[]>([])
  
  // Initialize counts for all tabs
  const defaultCounts = TABS.reduce((acc, tab) => {
    acc[tab.key] = 0
    return acc
  }, {} as Record<string, number>)
  
  const [counts,     setCounts]     = useState<Record<string, number>>(defaultCounts)
  const [loading,    setLoading]    = useState(true)
  const [reconciling, setReconciling] = useState(false)
  const [reconcileNote, setReconcileNote] = useState('')
  const [errorMsg,   setErrorMsg]   = useState('')
  const [activeTab,  setActiveTab]  = useState<TabStatus>('ALL')
  const [shippingFilter, setShippingFilter] = useState<ShippingFilter>('ALL')
  const [expressCount, setExpressCount] = useState(0)
  const [page,       setPage]       = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  // Fetch counts once on mount
  useEffect(() => { fetchCounts() }, [])

  // Refetch orders whenever tab or shipping filter changes
  useEffect(() => { setPage(1); fetchOrders(1, activeTab, shippingFilter) }, [activeTab, shippingFilter])

  async function fetchCounts() {
    try {
      const res  = await fetch('/api/admin/orders?page=1&limit=1')
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setErrorMsg('Session expired or unauthorized. Please re-login.')
        }
        return
      }
      const data = await res.json()
      const c = { ...defaultCounts }
      if (data.statusCounts && typeof data.statusCounts === 'object') {
        Object.keys(c).forEach((k) => {
          if (typeof data.statusCounts[k] === 'number') {
            c[k] = data.statusCounts[k]
          }
        })
      }
      setCounts(c)
      if (typeof data.expressCount === 'number') {
        setExpressCount(data.expressCount)
      }
    } catch (e) { console.error(e) }
  }

  async function fetchOrders(pageNum: number, tab: TabStatus, shipping: ShippingFilter = shippingFilter) {
    setLoading(true)
    setErrorMsg('')
    try {
      const statusParam = tab !== 'ALL' ? ('&status=' + tab) : ''
      const shippingParam = shipping !== 'ALL' ? ('&shippingMethod=' + shipping) : ''
      const res  = await fetch('/api/admin/orders?page=' + pageNum + '&limit=20' + statusParam + shippingParam)
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error('Admin session expired. Please log in again.')
        }
        throw new Error('Failed to fetch orders from server.')
      }
      const data = await res.json()
      setOrders(data.orders || [])
      if (typeof data.expressCount === 'number') {
        setExpressCount(data.expressCount)
      }
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (err: any) { 
      console.error(err)
      setErrorMsg(err.message || 'Error loading orders')
    }
    finally { setLoading(false) }
  }

  function handleRefresh() { fetchCounts(); fetchOrders(page, activeTab, shippingFilter) }
  function goPage(p: number) { setPage(p); fetchOrders(p, activeTab, shippingFilter) }

  async function handleReconcilePayments() {
    setReconciling(true)
    setReconcileNote('')
    setErrorMsg('')
    try {
      const res = await fetch('/api/admin/orders/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 25 }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to reconcile payments.')
      }
      const data = await res.json()
      setReconcileNote(`Checked ${data.checked || 0} pending orders; ${data.captured || 0} captured payments reconciled.`)
      await Promise.all([fetchCounts(), fetchOrders(page, activeTab)])
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error reconciling payments')
    } finally {
      setReconciling(false)
    }
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={handleReconcilePayments}
            disabled={reconciling}
            className="px-4 py-2 bg-white border border-gray-300 text-gray-800 text-sm rounded hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            {reconciling ? 'Reconciling...' : 'Reconcile Payments'}
          </button>
          <button
            onClick={handleRefresh}
            className="px-4 py-2 bg-gray-900 text-white text-sm rounded hover:bg-black transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {reconcileNote && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {reconcileNote}
        </div>
      )}

      {errorMsg && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between">
          <span>{errorMsg}</span>
          <button 
            onClick={handleRefresh}
            className="underline font-bold hover:text-red-950 ml-4"
          >
            Retry
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 w-full">
        {TABS.map(tab => {
          const isActive = activeTab === tab.key
          const tabCls = isActive
            ? 'bg-gray-900 shadow-md text-white border-transparent'
            : 'bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-50 border-gray-200'
          const badgeCls = isActive
            ? 'bg-white text-gray-900'
            : 'bg-gray-100 text-gray-600'
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={'px-3 py-2 rounded-lg text-sm font-medium transition-all border ' + tabCls}
            >
              {tab.label}
              <span className={'ml-2 px-1.5 py-0.5 rounded-full text-xs font-bold ' + badgeCls}>
                {counts[tab.key]}
              </span>
            </button>
          )
        })}
      </div>

      {/* Shipping Method Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 mr-1">Shipping Tier:</span>
        {(
          [
            { key: 'ALL', label: 'All Tiers' },
            { key: 'EXPRESS', label: `Express Priority (${expressCount})` },
            { key: 'STANDARD', label: 'Standard' },
            { key: 'INTERNATIONAL', label: 'International' },
          ] as { key: ShippingFilter; label: string }[]
        ).map((item) => {
          const isSelected = shippingFilter === item.key
          const btnStyle = isSelected
            ? item.key === 'EXPRESS'
              ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
              : 'bg-gray-900 text-white border-gray-900'
            : item.key === 'EXPRESS' && expressCount > 0
              ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
              : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setShippingFilter(item.key)}
              className={'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ' + btnStyle}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Confirmed orders table">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100 text-sm font-medium text-gray-500">
                <th scope="col" className="p-4">Order ID</th>
                <th scope="col" className="p-4">Date</th>
                <th scope="col" className="p-4">Customer</th>
                <th scope="col" className="p-4">Amount</th>
                <th scope="col" className="p-4">Shipping Tier</th>
                <th scope="col" className="p-4">Status</th>
                <th scope="col" className="p-4">Shipments</th>
                <th scope="col" className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-gray-500">Loading orders...</td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-gray-500">
                    {activeTab === 'ALL'
                      ? 'No confirmed orders found.'
                      : 'No confirmed orders found with status "' + activeTab + '".'}
                  </td>
                </tr>
              ) : orders.map((order) => {
                const snap        = order.addressSnapshot as Record<string, string> | null
                const displayName = snap?.name || order.customer?.email || 'N/A'
                const subEmail    = snap?.name ? (order.customer?.email || '') : ''
                const totalINR    = (order.total / 100).toFixed(2)
                const shipFeeINR  = typeof order.shipping === 'number' ? (order.shipping / 100).toFixed(0) : null
                const shipCount   = order._count?.shipments || 0
                const shipBadge   = resolveShippingMethodBadge(order)
                return (
                  <tr
                    key={order.id}
                    className={
                      'border-b border-gray-50 hover:bg-gray-50 transition-colors ' +
                      (shipBadge.method === 'EXPRESS' ? 'bg-amber-50/40' : '')
                    }
                  >
                    <td className="p-4 font-mono text-xs text-gray-500">
                      <span title={order.id}>{order.id.substring(0, 8)}...</span>
                    </td>
                    <td className="p-4 text-sm text-gray-600 whitespace-nowrap">
                      {new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="p-4">
                      <div className="text-sm font-medium text-gray-900">{displayName}</div>
                      {subEmail && <div className="text-xs text-gray-500">{subEmail}</div>}
                      {String(order.source || '').toLowerCase() === 'whatsapp' && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {getOrderSourceLabel(order.source)}
                          </span>
                          {order.payments?.[0] && isManualPaymentProvider(order.payments[0].provider) && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                              {getPaymentMethodLabel(order.payments[0].provider, order.pricingSnapshot)} &middot; {getPaymentStatusLabel(order.payments[0].status, order.payments[0].provider)}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-sm font-semibold text-gray-900 whitespace-nowrap">Rs. {totalINR}</td>
                    <td className="p-4 whitespace-nowrap">
                      <span className={'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs ' + shipBadge.cls}>
                        {shipBadge.method === 'EXPRESS' && <span aria-hidden="true">⚡</span>}
                        {shipBadge.label}
                      </span>
                      {(shipFeeINR !== null || shipBadge.weightKg !== null) && (
                        <div className="text-[11px] text-gray-500 mt-1">
                          {shipFeeINR !== null ? `Rs. ${shipFeeINR}` : ''}
                          {shipFeeINR !== null && shipBadge.weightKg !== null ? ' · ' : ''}
                          {shipBadge.weightKg !== null ? `${shipBadge.weightKg} kg` : ''}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <span className={'inline-flex items-center px-2 py-1 rounded-full text-xs font-semibold ' + orderStatusClass(order.status)}>
                        {getCustomerFacingOrderStatus(order.status as any)}
                      </span>
                    </td>
                    <td className="p-4 text-xs">
                      {shipCount > 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
                          {shipCount} {shipCount === 1 ? 'Shipment' : 'Shipments'}
                        </span>
                      ) : (
                        <span className="text-gray-400">Not added</span>
                      )}
                    </td>
                    <td className="p-4">
                      <Link
                        href={'/admin/orders/' + order.id}
                        className="text-sm text-orange-600 hover:text-orange-800 font-medium"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center mt-6 gap-2">
          <button
            disabled={page === 1}
            onClick={() => goPage(page - 1)}
            className="px-4 py-2 border border-gray-200 rounded disabled:opacity-50 text-sm font-medium"
          >
            Previous
          </button>
          <span className="px-4 py-2 text-sm text-gray-600">Page {page} of {totalPages}</span>
          <button
            disabled={page === totalPages}
            onClick={() => goPage(page + 1)}
            className="px-4 py-2 border border-gray-200 rounded disabled:opacity-50 text-sm font-medium"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}
