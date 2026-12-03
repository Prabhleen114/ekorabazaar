'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { useRazorpayCheckout } from '@/hooks/useRazorpayCheckout'
import { Check, Plus, Loader2, Building2, ShieldCheck } from 'lucide-react'
import { TrackBeginCheckout } from "@/components/GA4Tracker"
import { sendGAEvent } from '@next/third-parties/google'
import { TEMP_FLAT_SHIPPING_CHARGE } from "@/lib/pricing"
import { trackEvent } from '@/lib/tracking'
import StockReservationTimer from "@/components/StockReservationTimer"
import WhatsAppCheckoutAssistant from "@/components/WhatsAppCheckoutAssistant"
import CouponSection, { AppliedCoupon } from "@/components/CouponSection"
import { IS_CHECKOUT_PAUSED, CHECKOUT_PAUSED_MESSAGE } from "@/config/checkout-protection"
import type { PricingQuote } from "@/lib/pricing/pricing-engine"
import { normalizeProductTitle } from "@/lib/product-title"

export default function CheckoutPage() {
  const [items, setItems] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [quote, setQuote] = useState<PricingQuote | null>(null)
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null)
  const [addresses, setAddresses] = useState<any[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [needsAuth, setNeedsAuth] = useState(false)
  
  const [showNewAddressForm, setShowNewAddressForm] = useState(false)
  const [newAddress, setNewAddress] = useState({ name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' })
  
  // GST & Business Invoicing State
  const [showGstForm, setShowGstForm] = useState(false)
  const [gstin, setGstin] = useState('')
  const [businessName, setBusinessName] = useState('')
  const gstFocusedRef = useRef(false)
  const paymentCompletedRef = useRef(false)
  const paymentInitiatedRef = useRef(false)
  const abandonSentRef = useRef(false)
  const checkoutSessionKeyRef = useRef('')
  const activeAbandonContactRef = useRef<{ customerName?: string; customerPhone?: string } | null>(null)
  const itemsRef = useRef<any[]>([])
  const appliedCouponRef = useRef<AppliedCoupon | null>(null)
  const cartTotalRef = useRef(0)
  const itemCountRef = useRef(0)

  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const router = useRouter()
  const { checkout, isProcessing } = useRazorpayCheckout()

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => {
    appliedCouponRef.current = appliedCoupon
  }, [appliedCoupon])

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!checkoutSessionKeyRef.current) {
        checkoutSessionKeyRef.current =
          'chk_' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))
      }
      const savedPin = localStorage.getItem("ekora_delivery_pincode");
      if (savedPin && savedPin.length === 6) {
        setNewAddress(prev => ({ ...prev, pincode: savedPin }));
      }
      try {
        const savedCoupon = sessionStorage.getItem('ekora_applied_coupon');
        if (savedCoupon) {
          setAppliedCoupon(JSON.parse(savedCoupon));
        }
      } catch (e) {}
    }
    fetchData()

    const sendAbandonIfNeeded = () => {
      if (
        abandonSentRef.current ||
        paymentCompletedRef.current ||
        paymentInitiatedRef.current ||
        itemsRef.current.length === 0 ||
        !activeAbandonContactRef.current
      ) {
        return
      }
      abandonSentRef.current = true
      const payload = JSON.stringify({
        sessionKey: checkoutSessionKeyRef.current,
        customerName: activeAbandonContactRef.current.customerName,
        customerPhone: activeAbandonContactRef.current.customerPhone,
        items: itemsRef.current.map((i: any) => ({
          productId: i.productId || i.id,
          title: i.product?.title || i.title || 'Product',
          price: i.effectivePrice || 0,
          quantity: i.quantity || 1,
        })),
        totalINR: Math.max(
          0,
          cartTotalRef.current +
            TEMP_FLAT_SHIPPING_CHARGE -
            (appliedCouponRef.current?.discountAmountRupees || 0)
        ),
      })
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'application/json' })
        navigator.sendBeacon('/api/checkout/abandon', blob)
      } else {
        fetch('/api/checkout/abandon', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => {})
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', sendAbandonIfNeeded)
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', sendAbandonIfNeeded)
      }
      sendAbandonIfNeeded()
      if (!paymentCompletedRef.current && cartTotalRef.current > 0) {
        if (gstFocusedRef.current) {
          trackEvent("gst_field_abandon", {
            cart_total: cartTotalRef.current + TEMP_FLAT_SHIPPING_CHARGE,
            item_count: itemCountRef.current,
          })
        }
        trackEvent("checkout_step_abandon", {
          step: "payment",
          cart_total: cartTotalRef.current + TEMP_FLAT_SHIPPING_CHARGE,
          item_count: itemCountRef.current,
        })
      }
    }
  }, [])

  const syncQuote = async (currentItems: Array<{ productId?: string; id?: string; quantity?: number }>, couponCode?: string | null) => {
    if (!currentItems || currentItems.length === 0) {
      setQuote(null)
      return
    }
    try {
      const res = await fetch('/api/checkout/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: currentItems.map((i) => ({
            productId: String(i.productId || i.id),
            variantLabel: (i as any).variantLabel || undefined,
            quantity: i.quantity || 1,
          })),
          couponCode: couponCode || undefined,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data.quote) setQuote(data.quote)
      }
    } catch {
      // Non-blocking quote fallback
    }
  }

  // Re-validate applied coupon and refresh quote whenever total or item count changes
  useEffect(() => {
    if (items.length === 0) return
    let active = true
    const run = async () => {
      let nextCouponCode: string | null = null
      if (appliedCoupon && total > 0) {
        try {
          const res = await fetch('/api/coupons/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: appliedCoupon.code, subtotalPaise: Math.round(total * 100) }),
          })
          const data = await res.json()
          if (!active) return
          if (data.valid && data.coupon) {
            const updated: AppliedCoupon = {
              code: data.coupon.code,
              discountAmountPaise: data.coupon.discountAmountPaise,
              discountAmountRupees: data.coupon.discountAmountRupees,
              description: data.coupon.description,
            }
            setAppliedCoupon(updated)
            sessionStorage.setItem('ekora_applied_coupon', JSON.stringify(updated))
            nextCouponCode = updated.code
          } else {
            setAppliedCoupon(null)
            sessionStorage.removeItem('ekora_applied_coupon')
          }
        } catch {
          // Keep current quote if coupon re-check fails
        }
      }
      if (active) {
        await syncQuote(items, nextCouponCode)
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [total, items.length])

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
    syncQuote(items, null)
  }

  const fetchData = async () => {
    try {
      const [cartRes, addrRes] = await Promise.all([
        fetch('/api/cart', { cache: 'no-store' }),
        fetch('/api/addresses')
      ])

      let cartData
      let isGuestFlow = false

      if (cartRes.status === 401 || cartRes.status === 403) {
        // Fallback to guest checkout
        const { getGuestCart } = await import('@/lib/guest-cart')
        const guestItems = getGuestCart()
        
        if (guestItems.length === 0) {
          router.push('/cart')
          return
        }

        const guestRes = await fetch('/api/cart/guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: guestItems })
        })
        cartData = await guestRes.json()
        isGuestFlow = true
      } else {
        cartData = await cartRes.json()
      }

      const availableItems = (cartData.items || []).filter((i: any) => i.isAvailable)
      if (availableItems.length === 0) {
        router.push('/cart')
        return
      }

      const cartTotal = cartData.totalAmount || 0
      setItems(availableItems)
      setTotal(cartTotal)
      cartTotalRef.current = cartTotal
      itemCountRef.current = availableItems.length

      // Telemetry: begin_checkout event
      trackEvent("begin_checkout", {
        cart_total: cartTotal + TEMP_FLAT_SHIPPING_CHARGE,
        item_count: availableItems.length,
      })
      
      if (!isGuestFlow && addrRes.ok) {
        const addrData = await addrRes.json()
        const userAddrs = addrData.addresses || []
        setAddresses(userAddrs)
        if (userAddrs.length > 0) {
          const def = userAddrs.find((a: any) => a.isDefault)
          const chosen = def || userAddrs[0]
          setSelectedAddressId(chosen.id)
          activeAbandonContactRef.current = {
            customerName: chosen.name || chosen.fullName,
            customerPhone: chosen.phone,
          }
        } else {
          setShowNewAddressForm(true)
        }
      } else {
        setNeedsAuth(false)
        setShowNewAddressForm(true)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    try {
      // Record contact info for abandonment beacon only if the customer actually leaves without initiating payment
      const captureLeadPayload = (addrObj: any) => {
        activeAbandonContactRef.current = {
          customerName: addrObj?.name || addrObj?.fullName,
          customerPhone: addrObj?.phone,
        }
      }

      // If we don't have a session, we just use the address directly for guest checkout
      const sessionRes = await fetch('/api/auth/me')
      const sessionJson = sessionRes.ok ? await sessionRes.json().catch(() => ({})) : {}
      if (!sessionJson?.user) {
        const tempId = 'guest_addr_' + Date.now()
        const guestAddr = { ...newAddress, id: tempId }
        setAddresses([guestAddr])
        setSelectedAddressId(tempId)
        setShowNewAddressForm(false)
        captureLeadPayload(guestAddr)
        return
      }

      const res = await fetch('/api/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newAddress, setDefault: true })
      })
      if (!res.ok) throw new Error('Failed to save address')
      const data = await res.json()
      setAddresses([data.address, ...addresses.map(a => ({...a, isDefault: false}))])
      setSelectedAddressId(data.address.id)
      setShowNewAddressForm(false)
      captureLeadPayload(data.address)
    } catch (err: any) {
      setErrorMsg(err.message)
    }
  }

  const handlePay = () => {
    if (!selectedAddressId) {
      setErrorMsg('Please select a delivery address')
      return
    }
    setErrorMsg('')
    
    import('@next/third-parties/google').then(({ sendGAEvent }) => {
      sendGAEvent('event', 'add_payment_info', {
        currency: 'INR',
        value: total + TEMP_FLAT_SHIPPING_CHARGE,
        payment_type: 'Razorpay',
        items: items.map(item => ({
          item_id: item.productId || item.id,
          item_name: item.product?.title || item.title,
          price: item.effectivePrice,
          quantity: item.quantity
        }))
      });
    });

    const activeAddr = addresses.find((a: any) => a.id === selectedAddressId)

    const formattedGuestAddress = activeAddr ? {
      name: activeAddr.name || activeAddr.fullName || 'Customer',
      fullName: activeAddr.fullName || activeAddr.name || 'Customer',
      phone: activeAddr.phone,
      line1: activeAddr.line1 || activeAddr.addressLine1 || '',
      addressLine1: activeAddr.addressLine1 || activeAddr.line1 || '',
      line2: activeAddr.line2 || activeAddr.addressLine2 || '',
      addressLine2: activeAddr.addressLine2 || activeAddr.line2 || '',
      city: activeAddr.city,
      state: activeAddr.state,
      pincode: activeAddr.pincode,
    } : null

    paymentInitiatedRef.current = true
    checkout({
      apiCreateRoute: '/api/checkout/create-order',
      apiVerifyRoute: '/api/checkout/confirm-payment',
      createPayload: { 
        items: items.map(i => ({
          productId: String(i.productId),
          quantity: i.quantity,
          ...(i.variantLabel ? { variantLabel: i.variantLabel } : {}),
        })),
        ...(selectedAddressId.startsWith('guest_')
          ? { guestAddress: formattedGuestAddress }
          : { addressId: selectedAddressId }),
        gstin: gstin.trim() || undefined,
        businessName: businessName.trim() || undefined,
        couponCode: appliedCoupon ? appliedCoupon.code : undefined,
        checkoutSessionKey: checkoutSessionKeyRef.current || undefined,
      },
      name: 'Ekora Bazaar Checkout',
      description: `Payment for ${items.length} items`,
      prefill: activeAddr ? {
        name: activeAddr.name,
        contact: activeAddr.phone,
      } : undefined,
      onError: (err: string) => setErrorMsg(err),
      onSuccess: (data) => {
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('ekora_applied_coupon');
        }
        try {
          sendGAEvent('event', 'purchase', {
            transaction_id: data.orderId,
            value: Math.max(0, total - (appliedCoupon?.discountAmountRupees || 0) + TEMP_FLAT_SHIPPING_CHARGE),
            currency: 'INR',
            items: items.map(item => ({
              item_id: item.productId || item.id,
              item_name: item.product?.title || item.title,
              price: item.effectivePrice,
              quantity: item.quantity
            }))
          });
        } catch (gaErr) {
          console.warn('GA4 purchase event dispatch error:', gaErr);
        }

        paymentCompletedRef.current = true;
        trackEvent("purchase", {
          order_id: data.orderId,
          cart_total: Math.max(0, total - (appliedCoupon?.discountAmountRupees || 0) + TEMP_FLAT_SHIPPING_CHARGE),
          item_count: items.length,
          gst_provided: !!gstin.trim(),
        });

        // 150ms buffer ensures the analytics beacon is fully transmitted before page unmounts
        setTimeout(() => {
          const tokenParam = data.orderAccessToken
            ? `&token=${encodeURIComponent(data.orderAccessToken)}`
            : '';
          router.push(`/checkout/success?orderId=${encodeURIComponent(data.orderId)}${tokenParam}`);
        }, 150);
      }
    })
  }

  if (loading) return <div className="min-h-screen p-8 text-center">Loading checkout...</div>

  return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      {/* Brand Header with Home Link */}
      <div className="flex items-center justify-between pb-5 mb-8 border-b border-stone-200">
        <Link href="/" className="inline-flex items-center group" aria-label="Ekora Bazaar Home">
          <Image
            src="/images/rectangle logo ekora bazaar.jpeg"
            alt="Ekora Bazaar"
            width={174}
            height={38}
            priority
            className="object-contain mix-blend-multiply group-hover:opacity-85 transition-opacity"
            style={{ height: "36px", width: "auto" }}
          />
        </Link>
        <div className="flex items-center gap-4">
          <Link
            href="/cart"
            className="text-xs uppercase tracking-wider text-stone-600 hover:text-stone-900 transition-colors font-medium flex items-center gap-1.5"
          >
            <span>&larr;</span>
            <span>Back to Cart</span>
          </Link>
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-800 font-medium bg-emerald-50 border border-emerald-200/80 px-2.5 py-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>256-Bit SSL Secured</span>
          </div>
        </div>
      </div>
      <h1 className="text-3xl font-bold font-serif mb-8">Checkout</h1>
      <TrackBeginCheckout items={items} value={total + TEMP_FLAT_SHIPPING_CHARGE} />

      {needsAuth ? (
        <div className="bg-white p-8 rounded-2xl border border-brand-linen shadow-sm max-w-md mx-auto text-center mt-12">
          <h2 className="text-2xl font-bold font-serif mb-2">Sign in to checkout</h2>
          <p className="text-sm text-brand-charcoal/70 mb-6">Create an account or log in to securely save your order details and track delivery.</p>
          <div className="flex flex-col gap-3">
            <Link href="/login?redirect=/checkout" className="w-full bg-brand-charcoal text-white py-3.5 rounded-xl font-bold text-sm hover:bg-brand-charcoal/90 transition-colors inline-block">
              Log In to Continue
            </Link>
            <Link href="/signup?redirect=/checkout" className="w-full bg-white border border-brand-charcoal text-brand-charcoal py-3.5 rounded-xl font-bold text-sm hover:bg-brand-bg transition-colors inline-block">
              Create Account
            </Link>
          </div>
          <p className="text-xs text-brand-charcoal/50 mt-6">
            B2B accounts get access to order history, one-click reordering, and GST invoicing.
          </p>
        </div>
      ) : (
      <div className="space-y-6">
        {IS_CHECKOUT_PAUSED && (
          <div className="bg-amber-50 border border-amber-300 text-amber-900 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-3">
            <span className="font-bold text-amber-700">Notice:</span>
            <span>{CHECKOUT_PAUSED_MESSAGE}</span>
          </div>
        )}
        <StockReservationTimer variant="banner" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          
          {/* ADDRESS SECTION */}
          <div className="bg-white p-6 rounded-2xl border border-brand-linen shadow-sm">
            <h2 className="text-xl font-bold mb-6">Delivery Address</h2>
            
            {!showNewAddressForm ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                  {addresses.map(addr => (
                    <div 
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`p-4 rounded-xl border-2 cursor-pointer transition-all relative ${
                        selectedAddressId === addr.id ? 'border-brand-orange bg-brand-orange/5' : 'border-brand-linen hover:border-brand-orange/50'
                      }`}
                    >
                      {selectedAddressId === addr.id && (
                        <div className="absolute top-4 right-4 text-brand-orange"><Check className="w-5 h-5" /></div>
                      )}
                      <p className="font-bold pr-6 break-words">{addr.name}</p>
                      <p className="text-sm mt-1 break-words">{addr.line1}</p>
                      {addr.line2 && <p className="text-sm break-words">{addr.line2}</p>}
                      <p className="text-sm break-words">{addr.city}, {addr.state} {addr.pincode}</p>
                      <p className="text-sm mt-2 font-medium">Phone: {addr.phone}</p>
                    </div>
                  ))}
                </div>
                <button 
                  onClick={() => setShowNewAddressForm(true)}
                  className="flex items-center gap-2 text-brand-orange font-medium hover:text-brand-terracotta"
                >
                  <Plus className="w-4 h-4" /> Add New Address
                </button>
              </>
            ) : (
              <form onSubmit={handleSaveAddress} className="space-y-4 max-w-lg">
                <div><label className="text-sm font-medium mb-1 block">Full Name</label><input required value={newAddress.name} onChange={e=>setNewAddress({...newAddress, name: e.target.value})} className="w-full border border-brand-linen rounded-xl p-3 text-base focus:border-brand-orange focus:outline-none transition-all" /></div>
                <div><label className="text-sm font-medium mb-1 block">Phone Number</label><input type="tel" inputMode="numeric" pattern="[0-9]*" required value={newAddress.phone} onChange={e=>setNewAddress({...newAddress, phone: e.target.value})} className="w-full border border-brand-linen rounded-xl p-3 text-base focus:border-brand-orange focus:outline-none transition-all" /></div>
                <div><label className="text-sm font-medium mb-1 block">Flat, House no., Building</label><input required value={newAddress.line1} onChange={e=>setNewAddress({...newAddress, line1: e.target.value})} className="w-full border border-brand-linen rounded-xl p-3 text-base focus:border-brand-orange focus:outline-none transition-all" /></div>
                <div><label className="text-sm font-medium mb-1 block">Area, Street, Sector, Village</label><input value={newAddress.line2} onChange={e=>setNewAddress({...newAddress, line2: e.target.value})} className="w-full border border-brand-linen rounded-xl p-3 text-base focus:border-brand-orange focus:outline-none transition-all" /></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div><label className="text-sm font-medium mb-1 block">City</label><input required value={newAddress.city} onChange={e=>setNewAddress({...newAddress, city: e.target.value})} className="w-full border border-brand-linen rounded-xl p-3 text-base focus:border-brand-orange focus:outline-none transition-all" /></div>
                  <div><label className="text-sm font-medium mb-1 block">State</label><input required value={newAddress.state} onChange={e=>setNewAddress({...newAddress, state: e.target.value})} className="w-full border border-brand-linen rounded-xl p-3 text-base focus:border-brand-orange focus:outline-none transition-all" /></div>
                </div>
                <div><label className="text-sm font-medium mb-1 block">Pincode</label><input type="tel" inputMode="numeric" pattern="[0-9]*" required value={newAddress.pincode} onChange={e=>setNewAddress({...newAddress, pincode: e.target.value})} className="w-full border border-brand-linen rounded-xl p-3 text-base focus:border-brand-orange focus:outline-none transition-all" /></div>
                
                <div className="pt-4 flex gap-4">
                  <button type="submit" className="bg-brand-charcoal text-white px-4 md:px-6 py-3 rounded-xl font-medium hover:bg-brand-charcoal/90 transition-colors">Save Address</button>
                  {addresses.length > 0 && <button type="button" onClick={() => setShowNewAddressForm(false)} className="text-gray-500 hover:text-gray-800">Cancel</button>}
                </div>
              </form>
            )}
          </div>

          {/* GST & B2B INVOICING SECTION */}
          <div className="bg-white p-6 rounded-2xl border border-brand-linen shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-brand-bg flex items-center justify-center text-brand-orange">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold">Business GST Invoicing (Optional)</h2>
                  <p className="text-xs text-brand-charcoal/60">Claim 18% GST Input Tax Credit on your wholesale purchase</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGstForm(!showGstForm)}
                className="text-xs font-semibold text-brand-orange hover:underline"
              >
                {showGstForm ? 'Collapse' : '+ Add GSTIN'}
              </button>
            </div>

            {showGstForm && (
              <div className="mt-5 pt-5 border-t border-brand-linen space-y-4 max-w-lg">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-brand-charcoal/70 block mb-1">
                    GSTIN (15 Digits)
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="e.g. 07AAAAA0000A1Z5"
                    value={gstin}
                    onFocus={() => {
                      if (!gstFocusedRef.current) {
                        gstFocusedRef.current = true
                        trackEvent("gst_field_focus", {
                          cart_total: total + TEMP_FLAT_SHIPPING_CHARGE,
                          item_count: items.length,
                        })
                      }
                    }}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    className="w-full border border-brand-linen rounded-xl p-3 text-base font-mono uppercase focus:border-brand-orange focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-brand-charcoal/70 block mb-1">
                    Registered Business Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Acme Craft Industries LLP"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full border border-brand-linen rounded-xl p-3 text-base focus:border-brand-orange focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>GST invoice will be generated and dispatched with your order.</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* SUMMARY SECTION */}
        <div>
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-linen shadow-sm h-fit lg:sticky lg:top-24 w-full overflow-hidden">
            <h2 className="text-xl font-bold mb-6">Order Summary</h2>
            
            <div className="space-y-4 mb-6">
              {items.map(item => (
                <div key={item.id} className="flex justify-between text-sm gap-2">
                  <div className="flex-1 pr-2 min-w-0">
                    <p className="font-medium line-clamp-2 break-words">{normalizeProductTitle(item.product?.title || item.title)}</p>
                    <p className="text-gray-500 text-xs mt-0.5">
                      Qty: {item.quantity} &bull; ₹{item.effectivePrice.toLocaleString('en-IN')} / {item.packagingUnit || item.variantLabel || 'unit'}
                    </p>
                  </div>
                  <div className="font-semibold shrink-0">₹{(item.effectivePrice * item.quantity).toLocaleString('en-IN')}</div>
                </div>
              ))}
            </div>

            {/* Coupon Section */}
            <div className="mb-4 pb-4 border-b border-brand-linen">
              <CouponSection
                subtotalPaise={Math.round(total * 100)}
                appliedCoupon={appliedCoupon}
                onApply={handleApplyCoupon}
                onRemove={handleRemoveCoupon}
              />
            </div>

            <div className="border-t border-brand-linen pt-4 mb-6 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-brand-charcoal/70">Subtotal</span>
                  <span className="font-semibold">₹{(quote?.eligibleSubtotal ?? total).toLocaleString('en-IN')}</span>
                </div>
                {quote && quote.tierDiscount > 0 && (
                  <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                    <span>Milestone Discount{quote.tierRewardDescription ? ` (${quote.tierRewardDescription})` : ''}</span>
                    <span>-₹{quote.tierDiscount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {((quote && quote.couponDiscount > 0) || (!quote && appliedCoupon)) && (
                  <div className="flex justify-between text-sm text-emerald-700 font-semibold">
                    <span>Coupon Discount ({quote?.couponCode || appliedCoupon?.code})</span>
                    <span>-₹{(quote ? quote.couponDiscount : (appliedCoupon?.discountAmountRupees || 0)).toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-brand-charcoal/70">Delivery</span>
                  <span className="font-semibold">₹{(quote?.shipping ?? TEMP_FLAT_SHIPPING_CHARGE).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-brand-linen">
                  <span>Total</span>
                  <span>
                    ₹{(quote?.grandTotal ?? Math.max(0, total - (appliedCoupon?.discountAmountRupees || 0) + TEMP_FLAT_SHIPPING_CHARGE)).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

            {errorMsg && <div className="text-red-500 text-sm font-semibold mb-4 bg-red-50 p-3 rounded break-words">{errorMsg}</div>}

            <button 
              onClick={handlePay}
              disabled={IS_CHECKOUT_PAUSED || isProcessing || !selectedAddressId}
              className="w-full bg-brand-orange hover:bg-brand-terracotta text-white py-3.5 sm:py-4 rounded-xl font-bold text-base sm:text-lg transition-all shadow-lg shadow-brand-orange/20 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isProcessing && <Loader2 className="w-5 h-5 animate-spin" />}
              {IS_CHECKOUT_PAUSED ? 'Checkout Temporarily Paused' : isProcessing ? 'Processing Payment...' : 'Pay with Razorpay'}
            </button>
            <p className="text-center text-xs text-gray-500 mt-4">Secure payment powered by Razorpay</p>

            <div className="mt-4">
              <WhatsAppCheckoutAssistant
                itemCount={items.length}
                totalAmount={quote?.grandTotal ?? Math.max(0, total - (appliedCoupon?.discountAmountRupees || 0) + TEMP_FLAT_SHIPPING_CHARGE)}
                location="checkout_page"
                variant="card"
              />
            </div>
          </div>
        </div>
      </div>
      </div>
      )}
    </div>
  )
}
