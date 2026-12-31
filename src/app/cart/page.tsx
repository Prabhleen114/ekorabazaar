'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import BrandLogo from '@/components/BrandLogo'
import ProductImageClient from "@/components/ProductImageClient"
import { Minus, Plus, Trash2, ShoppingBag, Truck, ShieldCheck, Gift, ArrowRight } from "lucide-react"
import { TrackViewCart } from "@/components/GA4Tracker"
import { calculateItemPrice } from "@/lib/pricing"
import {
  calculateWeightBasedShipping,
  resolveItemUnitWeightKg,
  STANDARD_SHIPPING_BASE_INR,
  STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G,
  EXPRESS_SHIPPING_RATE_PER_KG,
} from "@/lib/shipping"
import { trackEvent } from '@/lib/tracking'
import StockReservationTimer from "@/components/StockReservationTimer"
import WhatsAppCheckoutAssistant from "@/components/WhatsAppCheckoutAssistant"
import CouponSection, { AppliedCoupon } from "@/components/CouponSection"
import TierProgressBar from "@/components/checkout/TierProgressBar"
import RecommendationShelf from "@/components/checkout/RecommendationShelf"
import EkoraPointsBanner from "@/components/checkout/EkoraPointsBanner"
import ResellerCrossSellPanel from "@/components/ResellerCrossSellPanel"
import { resolveResellerCrossSellKits } from "@/lib/cross-sell"
import { PricingQuote } from "@/lib/pricing/pricing-engine"
import { normalizeProductTitle } from "@/lib/product-title"

export default function CartPage() {
  const [items, setItems] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null)
  const [quote, setQuote] = useState<PricingQuote | null>(null)
  const [shippingMethod, setShippingMethod] = useState<'STANDARD' | 'EXPRESS'>('STANDARD')
  const [loading, setLoading] = useState(true)
  const [isGuest, setIsGuest] = useState(false)
  const router = useRouter()
  const patchTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const latestQtySeqRef = useRef<Record<string, number>>({})
  const quoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const skipSelfCartEventRef = useRef(false)
  const itemsRef = useRef<any[]>([])
  const totalRef = useRef(0)
  itemsRef.current = items
  totalRef.current = total

  const syncQuote = useCallback(async (currentItems: any[], couponCode?: string, methodOverride?: 'STANDARD' | 'EXPRESS') => {
    if (currentItems.length === 0) {
      setQuote(null)
      return
    }

    const activeMethod = methodOverride || shippingMethod

    try {
      const res = await fetch('/api/checkout/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: currentItems.map(item => ({
            productId: item.productId,
            variantLabel: item.variantLabel || undefined,
            title: item.product?.title || item.title,
            price: item.effectivePrice,
            quantity: item.quantity,
          })),
          couponCode,
          shippingMethod: activeMethod,
          country: 'India',
        }),
      })

      if (res.ok) {
        const data = await res.json()
        if (data.quote) {
          setQuote(data.quote)
        }
      }
    } catch (err) {
      console.error('Failed to sync pricing quote:', err)
    }
  }, [shippingMethod])

  // Load saved coupon and shipping method on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = sessionStorage.getItem('ekora_applied_coupon')
        if (saved) {
          setAppliedCoupon(JSON.parse(saved))
        }
        const savedShipping = sessionStorage.getItem('ekora_shipping_method')
        if (savedShipping === 'EXPRESS' || savedShipping === 'STANDARD') {
          setShippingMethod(savedShipping)
        }
      } catch (e) {}
    }
  }, [])

  const scheduleSyncQuote = useCallback((currentItems: any[], couponCode?: string) => {
    if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current)
    quoteTimerRef.current = setTimeout(() => {
      void syncQuote(currentItems, couponCode)
    }, 220)
  }, [syncQuote])

  // Debounce coupon re-validation when total changes rapidly during qty updates
  useEffect(() => {
    if (!appliedCoupon || total <= 0) return
    const timer = setTimeout(() => {
      fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: appliedCoupon.code, subtotalPaise: Math.round(total * 100) })
      })
        .then(res => res.json())
        .then(data => {
          if (data.valid && data.coupon) {
            const updated: AppliedCoupon = {
              code: data.coupon.code,
              discountAmountPaise: data.coupon.discountAmountPaise,
              discountAmountRupees: data.coupon.discountAmountRupees,
              description: data.coupon.description
            }
            setAppliedCoupon(updated)
            sessionStorage.setItem('ekora_applied_coupon', JSON.stringify(updated))
          } else {
            setAppliedCoupon(null)
            sessionStorage.removeItem('ekora_applied_coupon')
            void syncQuote(itemsRef.current, undefined)
          }
        })
        .catch(() => {})
    }, 320)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, appliedCoupon?.code])

  const handleApplyCoupon = (coupon: AppliedCoupon) => {
    setAppliedCoupon(coupon)
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('ekora_applied_coupon', JSON.stringify(coupon))
    }
    syncQuote(items, coupon.code)
  }

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null)
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('ekora_applied_coupon')
    }
    syncQuote(items, undefined)
  }

  const fetchCart = useCallback(async () => {
    try {
      const { getClientAuthUser, setCachedClientAuthUser } = await import('@/lib/client-auth')
      const authUser = await getClientAuthUser(false, '/api/auth/me')
      const quoteParams = new URLSearchParams({
        includeQuote: '1',
        shippingMethod,
        country: 'India',
      })
      if (appliedCoupon?.code) {
        quoteParams.set('couponCode', appliedCoupon.code)
      }

      if (!authUser) {
        setIsGuest(true)
        const { getGuestCart } = await import('@/lib/guest-cart')
        const guestItems = getGuestCart()

        if (guestItems.length === 0) {
          setItems([])
          setTotal(0)
          setQuote(null)
          return
        }

        const guestRes = await fetch('/api/cart/guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: guestItems,
            includeQuote: true,
            couponCode: appliedCoupon?.code,
            shippingMethod,
            country: 'India',
          })
        })
        const guestData = await guestRes.json()
        const fetchedItems = guestData.items || []
        setItems(fetchedItems)
        setTotal(guestData.totalAmount || 0)
        if (guestData.quote !== undefined) {
          setQuote(guestData.quote)
        } else {
          void syncQuote(fetchedItems, appliedCoupon?.code)
        }
        return
      }

      let res = await fetch(`/api/cart?${quoteParams.toString()}`, { cache: 'no-store' })
      if (res.status === 401 || res.status === 403) {
        setCachedClientAuthUser(null)
        setIsGuest(true)
        const { getGuestCart } = await import('@/lib/guest-cart')
        const guestItems = getGuestCart()

        if (guestItems.length === 0) {
          setItems([])
          setTotal(0)
          setQuote(null)
          return
        }

        const guestRes = await fetch('/api/cart/guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: guestItems,
            includeQuote: true,
            couponCode: appliedCoupon?.code,
            shippingMethod,
            country: 'India',
          })
        })
        const guestData = await guestRes.json()
        const fetchedItems = guestData.items || []
        setItems(fetchedItems)
        setTotal(guestData.totalAmount || 0)
        if (guestData.quote !== undefined) {
          setQuote(guestData.quote)
        } else {
          void syncQuote(fetchedItems, appliedCoupon?.code)
        }
        return
      }

      if (!res.ok) {
        throw new Error('Failed to fetch cart. Please try again later.')
      }

      // Check if there is an unsynced guest cart
      const { getGuestCart, clearGuestCart } = await import('@/lib/guest-cart')
      const guestItems = getGuestCart()
      if (guestItems && guestItems.length > 0) {
        const syncRes = await fetch('/api/cart/sync', {
           method: 'POST',
           headers: { 'Content-Type': 'application/json' },
           body: JSON.stringify({ items: guestItems })
        })
        if (syncRes.ok) {
           clearGuestCart()
           res = await fetch(`/api/cart?${quoteParams.toString()}`, { cache: 'no-store' })
        }
      }

      const data = await res.json()
      const fetchedItems = data.items || []
      setIsGuest(false)
      setItems(fetchedItems)
      const cTotal = data.totalAmount || 0
      setTotal(cTotal)
      if (data.quote !== undefined) {
        setQuote(data.quote)
      } else {
        void syncQuote(fetchedItems, appliedCoupon?.code)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [appliedCoupon?.code, shippingMethod, syncQuote])

  useEffect(() => {
    fetchCart()

    const handleCartUpdate = () => {
      if (skipSelfCartEventRef.current) {
        skipSelfCartEventRef.current = false
        return
      }
      void fetchCart()
    }
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'ekora_guest_cart') void fetchCart()
    }

    window.addEventListener('cart-updated', handleCartUpdate)
    window.addEventListener('storage', handleStorage)

    return () => {
      window.removeEventListener('cart-updated', handleCartUpdate)
      window.removeEventListener('storage', handleStorage)
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current)
      for (const t of Object.values(patchTimersRef.current)) clearTimeout(t)
    }
  }, [fetchCart])

  const updateQuantity = async (itemId: string, newQty: number, productId: string, variantLabel?: string) => {
    if (newQty < 1) return
    const matchesEntry = (entry: any) =>
      itemId && entry.id
        ? entry.id === itemId
        : entry.productId === productId && (entry.variantLabel || '') === (variantLabel || '')

    const currentItem = items.find(matchesEntry)
    if (currentItem?.product?.stock && newQty > currentItem.product.stock) return

    trackEvent("quantity_change", {
      productId,
      product_id: productId,
      old_qty: currentItem?.quantity || 1,
      new_qty: newQty,
      source: "cart",
    })

    // Capture rollback snapshot before optimistic update
    const prevItems = itemsRef.current
    const prevTotal = totalRef.current
    const nextQtySeq = (latestQtySeqRef.current[itemId] || 0) + 1
    latestQtySeqRef.current[itemId] = nextQtySeq

    // Instant optimistic UI update + debounced quote & persistence (avoids redundant double full-cart fetches)
    let optimisticCount = 0
    const nextItems = prevItems.map(item => {
      if (matchesEntry(item)) {
        const newEffective = item.product ? calculateItemPrice(item.product, newQty) : item.effectivePrice
        return {
          ...item,
          quantity: newQty,
          effectivePrice: newEffective
        }
      }
      return item
    })
    const nextTotal = nextItems.reduce((sum, item) => {
      optimisticCount += item.quantity || 0
      if (item.isAvailable !== false) {
        return sum + (item.effectivePrice * item.quantity)
      }
      return sum
    }, 0)

    setItems(nextItems)
    setTotal(nextTotal)
    scheduleSyncQuote(nextItems, appliedCoupon?.code)

    try {
      if (isGuest) {
        const { updateGuestCartItemQty } = await import('@/lib/guest-cart')
        skipSelfCartEventRef.current = true
        updateGuestCartItemQty(productId, newQty, variantLabel)
      } else {
        const { notifyCartUpdated } = await import('@/lib/guest-cart')
        skipSelfCartEventRef.current = true
        notifyCartUpdated({ count: optimisticCount, source: 'cart-page' })

        if (patchTimersRef.current[itemId]) clearTimeout(patchTimersRef.current[itemId])
        patchTimersRef.current[itemId] = setTimeout(async () => {
          try {
            const res = await fetch(`/api/cart/${itemId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ quantity: newQty })
            })
            if (latestQtySeqRef.current[itemId] !== nextQtySeq) return
            if (!res.ok) {
              setItems(prevItems)
              setTotal(prevTotal)
              scheduleSyncQuote(prevItems, appliedCoupon?.code)
              const revertCount = prevItems.reduce((s, it) => s + (it.quantity || 0), 0)
              skipSelfCartEventRef.current = true
              notifyCartUpdated({ count: revertCount, source: 'cart-page' })
              return
            }
            const data = await res.json().catch(() => null)
            if (data?.item) {
              setItems(cur => cur.map(it => (it.id === itemId ? { ...it, ...data.item } : it)))
            }
          } catch (err) {
            console.error(err)
            if (latestQtySeqRef.current[itemId] === nextQtySeq) {
              setItems(prevItems)
              setTotal(prevTotal)
              void fetchCart()
            }
          }
        }, 220)
      }
    } catch (err) {
      console.error(err)
      setItems(prevItems)
      setTotal(prevTotal)
      void fetchCart()
    }
  }

  const removeItem = async (itemId: string, productId: string, variantLabel?: string) => {
    const matchesEntry = (entry: any) =>
      itemId && entry.id
        ? entry.id === itemId
        : entry.productId === productId && (entry.variantLabel || '') === (variantLabel || '')

    if (patchTimersRef.current[itemId]) {
      clearTimeout(patchTimersRef.current[itemId])
      delete patchTimersRef.current[itemId]
    }
    latestQtySeqRef.current[itemId] = (latestQtySeqRef.current[itemId] || 0) + 1

    const prevItems = itemsRef.current
    const prevTotal = totalRef.current
    const updated = prevItems.filter(i => !matchesEntry(i))
    let nextCount = 0
    const newTotal = updated.reduce((sum, item) => {
      nextCount += item.quantity || 0
      if (item.isAvailable !== false) {
        return sum + (item.effectivePrice * item.quantity)
      }
      return sum
    }, 0)

    setItems(updated)
    setTotal(newTotal)
    scheduleSyncQuote(updated, appliedCoupon?.code)

    try {
      if (isGuest) {
        const { removeGuestCartItem } = await import('@/lib/guest-cart')
        skipSelfCartEventRef.current = true
        removeGuestCartItem(productId, variantLabel)
      } else {
        const { notifyCartUpdated } = await import('@/lib/guest-cart')
        skipSelfCartEventRef.current = true
        notifyCartUpdated({ count: nextCount, source: 'cart-page' })
        const res = await fetch(`/api/cart/${itemId}`, { method: 'DELETE' })
        if (!res.ok) {
          setItems(prevItems)
          setTotal(prevTotal)
          scheduleSyncQuote(prevItems, appliedCoupon?.code)
          const revertCount = prevItems.reduce((s, it) => s + (it.quantity || 0), 0)
          skipSelfCartEventRef.current = true
          notifyCartUpdated({ count: revertCount, source: 'cart-page' })
        }
      }
    } catch (err) {
      console.error(err)
      setItems(prevItems)
      setTotal(prevTotal)
      void fetchCart()
    }
  }

  const handleAddRecommendation = async (rec: { id: string; title: string; price: number; image?: string }) => {
    const { addGuestCartItem, notifyCartUpdated } = await import('@/lib/guest-cart')
    if (isGuest) {
      skipSelfCartEventRef.current = true
      addGuestCartItem({
        productId: rec.id,
        quantity: 1,
        title: rec.title,
        basePrice: rec.price,
        imageUrl: rec.image,
      })
      void fetchCart()
    } else {
      try {
        const res = await fetch('/api/cart', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: rec.id, quantity: 1 }),
        })
        const data = await res.json().catch(() => null)
        if (res.ok && data?.item) {
          const cur = itemsRef.current
          const existingIdx = cur.findIndex(it => it.productId === rec.id)
          const next =
            existingIdx >= 0
              ? cur.map((it, idx) => (idx === existingIdx ? { ...it, ...data.item } : it))
              : [...cur, data.item]
          let nextCount = 0
          const nextTotal = next.reduce((sum, item) => {
            nextCount += item.quantity || 0
            return item.isAvailable !== false ? sum + item.effectivePrice * item.quantity : sum
          }, 0)
          setItems(next)
          setTotal(nextTotal)
          skipSelfCartEventRef.current = true
          notifyCartUpdated({ count: nextCount, source: 'cart-page' })
          scheduleSyncQuote(next, appliedCoupon?.code)
          return
        }
      } catch (_) {}
      void fetchCart()
    }
  }

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-stone-500 font-sans text-xs">
        <div className="w-6 h-6 border-2 border-stone-300 border-t-red-900 rounded-full animate-spin mb-2" />
        Loading your cart...
      </div>
    )
  }

  const cartProductIds = items.map(i => i.productId)
  const gapToNext = quote?.progress?.next?.gap || 0
  const itemCount = items.reduce((s, i) => s + (i.quantity || 1), 0)

  const fallbackShip = calculateWeightBasedShipping({
    items: items.map((i) => ({
      weightKg:
        i.unitWeightKg ??
        resolveItemUnitWeightKg({
          product: i.product,
          variantLabel: i.variantLabel,
          packagingUnit: i.packagingUnit,
        }),
      quantity: i.quantity || 1,
    })),
    shippingMethod,
    country: 'India',
  });
  const totalWeightDisplay = quote?.shippingBreakdown?.totalWeightKg ?? fallbackShip.totalWeightKg;
  const shipCost = quote?.shipping ?? fallbackShip.shippingChargeINR;
  const shipBillable = quote?.shippingBreakdown?.billableWeightKg ?? fallbackShip.billableWeightKg;
  const shipRate = quote?.shippingBreakdown?.ratePerKg ?? fallbackShip.ratePerKg;
  const grandTotalDisplay = quote?.grandTotal ?? (total + shipCost);

  const formatRupees = (amt: number) => {
    return amt % 1 === 0
      ? amt.toLocaleString('en-IN')
      : amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 sm:py-6">
      {/* Brand Header */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-stone-200">
        <Link href="/" prefetch={true} className="inline-flex items-center group cursor-pointer hover:opacity-85 transition-opacity" aria-label="Ekora Bazaar Home">
          <BrandLogo size="sm" />
        </Link>
        <Link
          href="/shop"
          className="text-[11px] uppercase tracking-wider text-stone-600 hover:text-stone-900 transition-colors font-medium flex items-center gap-1"
        >
          <span>&larr;</span>
          <span>Continue Shopping</span>
        </Link>
      </div>

      {/* Page Title & Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h1 className="text-lg sm:text-xl font-bold font-serif flex items-center gap-2 text-stone-900">
          <ShoppingBag className="w-5 h-5 text-red-900 shrink-0" />
          <span>Your Cart</span>
          <span className="text-xs font-sans font-semibold text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </span>
        </h1>
        <div className="flex items-center gap-2">
          <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200/80 rounded-full">
            100% Prepaid Dispatch &bull; No COD
          </span>
        </div>
      </div>

      <TrackViewCart items={items} value={quote?.grandTotal || total} />

      {/* Mandatory Milestone Progress Bar */}
      <TierProgressBar progress={quote?.progress} className="mb-4" />

      {items.length === 0 ? (
        <div className="space-y-4">
          <div className="text-center py-10 bg-white rounded-xl border border-stone-200 shadow-2xs">
            <div className="w-12 h-12 bg-stone-50 rounded-full flex items-center justify-center mx-auto mb-2">
              <ShoppingBag className="w-6 h-6 text-stone-300" />
            </div>
            <h2 className="text-base font-bold mb-1 text-stone-900">Your cart is empty</h2>
            <p className="text-stone-500 mb-3 text-xs">Add products below to reach ₹5,000 and unlock a Free Gift + flat 5% off!</p>
            <Link href="/shop" className="bg-red-900 hover:bg-red-950 text-white px-4 py-2 rounded-lg transition-colors font-bold text-xs inline-block">
              Explore All Products &rarr;
            </Link>
          </div>

          <RecommendationShelf
            cartProductIds={[]}
            gap={5000}
            onAddItem={handleAddRecommendation}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* Left Column: Items List & Recommendations */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-3">
            {/* Item Rows */}
            <div className="space-y-2.5">
              {items.map(item => {
                const unitPriceRupees = typeof item.effectivePrice === 'number' && !isNaN(item.effectivePrice)
                  ? item.effectivePrice
                  : calculateItemPrice(item.product, item.quantity || 1);
                const qty = Math.max(1, item.quantity || 1);
                const lineTotalRupees = unitPriceRupees * qty;

                return (
                  <div
                    key={item.id || item.productId}
                    className="bg-white p-2.5 sm:p-3 rounded-xl border border-stone-200/90 shadow-2xs flex gap-2.5 sm:gap-3 items-center hover:border-stone-300 transition-colors"
                  >
                    {/* Thumbnail */}
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden bg-stone-50 relative shrink-0 border border-stone-100">
                      {item.product?.imageUrl ? (
                        <ProductImageClient
                          src={item.product.imageUrl}
                          alt={normalizeProductTitle(item.product.title)}
                          sizes="64px"
                          quality={80}
                          className="object-contain p-0.5"
                          fallbackSrc="/og-image.jpg"
                        />
                      ) : (
                        <div className="w-full h-full bg-stone-200" />
                      )}
                    </div>

                    {/* Product Details */}
                    <div className="flex-1 min-w-0">
                      <Link
                        href={
                          String(item.productId || '').startsWith('class-')
                            ? '/classes#courses'
                            : String(item.productId || '').startsWith('kit-')
                              ? '/classes#supply-kits'
                              : String(item.productId || '').startsWith('sample-pack-')
                                ? '/samples'
                                : `/products/${item.productId}`
                        }
                        className="font-medium hover:text-red-900 transition-colors text-xs sm:text-sm line-clamp-1 sm:line-clamp-2 text-stone-900 leading-snug"
                      >
                        {normalizeProductTitle(item.product?.title || item.title)}
                      </Link>
                      <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-stone-950 font-bold text-xs sm:text-sm">
                          ₹{formatRupees(lineTotalRupees)}
                        </span>
                        <span className="text-stone-400 text-[10px] sm:text-[11px] font-normal">
                          ₹{formatRupees(unitPriceRupees)} / {item.packagingUnit || item.variantLabel || 'unit'}
                        </span>
                      </div>
                      {!item.isAvailable && (
                        <p className="text-red-500 text-[11px] font-medium mt-0.5">Currently unavailable</p>
                      )}
                    </div>

                    {/* Quantity Controls & Delete */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center bg-stone-50 rounded-md border border-stone-200 h-7 text-xs">
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1, item.productId, item.variantLabel)}
                          className="w-6 h-7 flex items-center justify-center hover:bg-stone-200/70 text-stone-600 transition-colors"
                          disabled={!item.isAvailable}
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
                        <span className="w-6 text-center font-bold text-stone-900 text-xs">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1, item.productId, item.variantLabel)}
                          className="w-6 h-7 flex items-center justify-center hover:bg-stone-200/70 text-stone-600 transition-colors"
                          disabled={!item.isAvailable}
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                      </div>
                      <button
                        onClick={() => removeItem(item.id, item.productId, item.variantLabel)}
                        className="text-stone-400 hover:text-red-600 p-1 transition-colors"
                        title="Remove item"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Automatic Free Gift Item Line */}
              {quote?.gift?.eligible && (
                <div className="bg-red-50/80 border border-red-200 p-2.5 sm:p-3 rounded-xl flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 bg-red-800 text-white rounded-lg flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="inline-block text-[9px] font-extrabold uppercase px-1.5 py-0.2 bg-red-800 text-white rounded">
                        Free Gift
                      </span>
                      <h4 className="font-semibold text-stone-900 text-xs mt-0.5">
                        Milestone Reward: Ekora Special Gift Item
                      </h4>
                      <p className="text-[10px] text-stone-500">Unlocked on reaching ₹5,000 threshold</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-emerald-700">FREE</span>
                    <span className="block text-[10px] text-stone-400 line-through">₹499</span>
                  </div>
                </div>
              )}
            </div>

            {/* Contextual Reseller Cross-Sells (Attar Bottles / Cosmetic Jars / Car Diffusers) */}
            <ResellerCrossSellPanel
              kits={resolveResellerCrossSellKits(
                items.map((it: any) => ({
                  category: it.product?.category || it.category || "",
                  title: it.product?.title || it.title || it.productNameSnapshot || "",
                }))
              )}
              compact
            />

            {/* Recommendations Shelf (Below Item List) */}
            <div className="pt-2">
              <RecommendationShelf
                cartProductIds={cartProductIds}
                cartSubtotal={quote?.eligibleSubtotal ?? total}
                gap={gapToNext}
                onAddItem={handleAddRecommendation}
              />
            </div>
          </div>

          {/* Right Column: Timer + Sticky Order Summary */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-3 lg:sticky lg:top-4">
            {/* Compact Timer Widget placed immediately above Order Summary per user instruction */}
            <StockReservationTimer variant="compact" className="shadow-2xs" />

            {/* Order Summary Box */}
            <div className="bg-white p-4 sm:p-5 rounded-xl border border-stone-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                <h2 className="text-sm sm:text-base font-bold text-stone-900">Order Summary</h2>
                <span className="text-[11px] text-stone-500">
                  {itemCount} {itemCount === 1 ? 'item' : 'items'}
                </span>
              </div>

              {/* Ekora Points Cashback / Wallet Banner */}
              <EkoraPointsBanner
                pointsEarned={quote?.points?.pointsEarned || 0}
                availableBalance={quote?.points?.availableBalance || 0}
              />

              {/* Coupon Section */}
              <div className="py-1 border-b border-stone-100">
                <CouponSection
                  subtotalPaise={Math.round((quote?.eligibleSubtotal || total) * 100)}
                  appliedCoupon={appliedCoupon}
                  onApply={handleApplyCoupon}
                  onRemove={handleRemoveCoupon}
                />
              </div>

              {/* Itemized Breakdown */}
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-stone-600">
                  <span>Eligible Subtotal</span>
                  <span className="font-semibold text-stone-900">
                    ₹{formatRupees(quote?.eligibleSubtotal || total)}
                  </span>
                </div>

                {quote && quote.tierDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Milestone Discount ({quote.tierRewardDescription})</span>
                    <span>-₹{formatRupees(quote.tierDiscount)}</span>
                  </div>
                )}

                {quote && quote.couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Coupon Discount ({quote.couponCode})</span>
                    <span>-₹{formatRupees(quote.couponDiscount)}</span>
                  </div>
                )}

                {quote && quote.points.pointsDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Ekora Points Redeemed</span>
                    <span>-₹{formatRupees(quote.points.pointsDiscount)}</span>
                  </div>
                )}

                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-stone-500">
                    <span>Domestic Shipping Speed</span>
                    <span className="tabular-nums">
                      Est. {totalWeightDisplay} kg ({shipBillable} kg slab)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShippingMethod('STANDARD')
                        try { sessionStorage.setItem('ekora_shipping_method', 'STANDARD') } catch {}
                        void syncQuote(items, appliedCoupon?.code, 'STANDARD')
                      }}
                      className={`text-left px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                        shippingMethod === 'STANDARD'
                          ? 'border-red-900 bg-red-50/60 text-stone-900 font-semibold'
                          : 'border-stone-200 text-stone-600 hover:border-stone-300'
                      }`}
                    >
                      Standard (₹{STANDARD_SHIPPING_BASE_INR} up to 1kg, +₹{STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G}/500g)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShippingMethod('EXPRESS')
                        try { sessionStorage.setItem('ekora_shipping_method', 'EXPRESS') } catch {}
                        void syncQuote(items, appliedCoupon?.code, 'EXPRESS')
                      }}
                      className={`text-left px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                        shippingMethod === 'EXPRESS'
                          ? 'border-red-900 bg-red-50/60 text-stone-900 font-semibold'
                          : 'border-stone-200 text-stone-600 hover:border-stone-300'
                      }`}
                    >
                      Express (₹{EXPRESS_SHIPPING_RATE_PER_KG}/kg)
                    </button>
                  </div>
                </div>

                <div className="flex justify-between text-stone-600 pt-1">
                  <span>
                    {shippingMethod === 'EXPRESS'
                      ? `Express Shipping (${shipBillable} kg slab × ₹${shipRate}/kg)`
                      : `Standard Shipping (${shipBillable <= 1 ? 'Up to 1 kg' : `${shipBillable} kg slab`})`}
                  </span>
                  <span className="font-semibold text-stone-900">
                    ₹{formatRupees(shipCost)}
                  </span>
                </div>
              </div>

              {/* Total & Savings */}
              <div className="border-t border-stone-200 pt-2.5">
                {quote && quote.totalSavings > 0 && (
                  <div className="flex justify-between text-xs font-bold text-emerald-600 mb-1">
                    <span>Total Savings</span>
                    <span>₹{formatRupees(quote.totalSavings)}</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline text-base sm:text-lg font-bold text-stone-950">
                  <span>Grand Total</span>
                  <span>
                    ₹{formatRupees(grandTotalDisplay)}
                  </span>
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  500g weight-matrix slabs &bull; International orders: ₹2,000/kg at checkout (customs payable by customer).
                </p>
              </div>

              {/* Primary Checkout Button (Matching Reference Shopflo Image) */}
              <Link
                href="/checkout"
                className="w-full bg-red-900 hover:bg-red-950 text-white font-sans font-bold text-sm py-3 px-4 rounded-xl flex items-center justify-between shadow-md transition-all active:scale-[0.99] min-h-[48px]"
              >
                <span className="text-sm sm:text-base tracking-wide">Checkout</span>
                <div className="flex items-center gap-1.5 opacity-90">
                  <span className="text-[10px] font-semibold bg-red-950/60 px-2 py-0.5 rounded text-red-100">
                    Paytm &bull; PhonePe &bull; GPay &bull; Cards
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </Link>

              {/* Trust & Guarantee Badges */}
              <div className="pt-1 flex flex-col gap-1.5 text-[11px] text-stone-500 font-medium border-t border-stone-100">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>100% Prepaid Dispatch &bull; UPI, Cards, NetBanking</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-red-800 shrink-0" />
                  <span>Dispatches within 48 hrs &bull; Worldwide export quotes at checkout</span>
                </div>
              </div>

              <div className="pt-1">
                <WhatsAppCheckoutAssistant
                  itemCount={itemCount}
                  totalAmount={grandTotalDisplay}
                  location="cart_page"
                  variant="card"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
