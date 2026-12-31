'use client'

import { useState, useEffect, useRef, useId } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import BrandLogo from '@/components/BrandLogo'
import { useRazorpayCheckout } from '@/hooks/useRazorpayCheckout'
import {
  Check,
  Plus,
  Loader2,
  Building2,
  ShieldCheck,
  Lock,
  AlertCircle,
  Truck,
  ArrowLeft,
  ChevronDown,
  Globe,
  MessageCircle,
} from 'lucide-react'
import {
  CHECKOUT_COUNTRIES,
  PHONE_COUNTRY_CODES,
  isIndiaCountry,
  getDialCodeForCountry,
  formatPhoneWithCountryCode,
  splitPhoneCountryCode,
} from '@/lib/checkout-countries'
import { TrackBeginCheckout } from '@/components/GA4Tracker'
import { sendGAEvent } from '@next/third-parties/google'
import {
  calculateWeightBasedShipping,
  getStandardShippingChargeINR,
  resolveItemUnitWeightKg,
  STANDARD_SHIPPING_BASE_INR,
  STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G,
  EXPRESS_SHIPPING_RATE_PER_KG,
  INTERNATIONAL_SHIPPING_RATE_PER_KG,
  type ShippingMethod,
} from '@/lib/shipping'
import { trackEvent } from '@/lib/tracking'
import StockReservationTimer from '@/components/StockReservationTimer'
import WhatsAppCheckoutAssistant from '@/components/WhatsAppCheckoutAssistant'
import CouponSection, { AppliedCoupon } from '@/components/CouponSection'
import { IS_CHECKOUT_PAUSED, CHECKOUT_PAUSED_MESSAGE } from '@/config/checkout-protection'
import type { PricingQuote } from '@/lib/pricing/pricing-engine'
import { normalizeProductTitle } from '@/lib/product-title'

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface AddressFormState {
  name: string
  phone: string
  line1: string
  line2: string
  city: string
  state: string
  pincode: string
  country: string
}

function isRealEmail(email?: string | null): boolean {
  if (!email) return false
  const trimmed = email.trim().toLowerCase()
  if (!trimmed) return false
  if (trimmed.endsWith('@guest.ekorabazaar.local')) return false
  return EMAIL_REGEX.test(trimmed)
}

export default function CheckoutPage() {
  const formId = useId()
  const [items, setItems] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [quote, setQuote] = useState<PricingQuote | null>(null)
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null)
  const [addresses, setAddresses] = useState<any[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [signedInUser, setSignedInUser] = useState<{
    name?: string | null
    email?: string | null
    phone?: string | null
  } | null>(null)

  // Step 1: Contact State
  const [contactEmail, setContactEmail] = useState('')
  const [phoneCountryCode, setPhoneCountryCode] = useState('+91')
  const [contactPhone, setContactPhone] = useState('')

  // Step 2: Delivery Address State
  const [showNewAddressForm, setShowNewAddressForm] = useState(false)
  const [newAddress, setNewAddress] = useState<AddressFormState>({
    name: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
  })
  const [customCountryName, setCustomCountryName] = useState('')
  const [shippingMethod, setShippingMethod] = useState<'STANDARD' | 'EXPRESS'>('STANDARD')
  const [savingAddress, setSavingAddress] = useState(false)
  const [exportQuoteSubmitting, setExportQuoteSubmitting] = useState(false)
  const [exportQuoteResult, setExportQuoteResult] = useState<{
    referenceId: string
    whatsappUrl: string
    country: string
  } | null>(null)

  // Step 3: GST & Business Invoicing State
  const [showGstForm, setShowGstForm] = useState(false)
  const [gstin, setGstin] = useState('')
  const [businessName, setBusinessName] = useState('')

  // Accessible validation & live announcement state
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({})
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [liveAnnouncement, setLiveAnnouncement] = useState('')
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  const formRef = useRef<HTMLFormElement>(null)
  const emailInputRef = useRef<HTMLInputElement>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const line1InputRef = useRef<HTMLInputElement>(null)
  const pincodeInputRef = useRef<HTMLInputElement>(null)
  const cityInputRef = useRef<HTMLInputElement>(null)
  const stateInputRef = useRef<HTMLInputElement>(null)

  const gstFocusedRef = useRef(false)
  const paymentCompletedRef = useRef(false)
  const paymentInitiatedRef = useRef(false)
  const abandonSentRef = useRef(false)
  const checkoutSessionKeyRef = useRef('')
  const activeAbandonContactRef = useRef<{
    customerName?: string
    customerEmail?: string
    customerPhone?: string
  } | null>(null)
  const itemsRef = useRef<any[]>([])
  const appliedCouponRef = useRef<AppliedCoupon | null>(null)
  const cartTotalRef = useRef(0)
  const itemCountRef = useRef(0)

  const router = useRouter()
  const { checkout, isProcessing } = useRazorpayCheckout()

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  useEffect(() => {
    appliedCouponRef.current = appliedCoupon
  }, [appliedCoupon])

  // Keep abandon lead payload synced whenever user types email/phone/name
  useEffect(() => {
    const cleanEmail = isRealEmail(contactEmail) ? contactEmail.trim() : undefined
    const cleanPhone = contactPhone.replace(/\D/g, '').length >= 10 ? contactPhone.trim() : undefined
    const selectedAddr = addresses.find((a) => a.id === selectedAddressId)
    const cleanName = newAddress.name.trim() || selectedAddr?.name || signedInUser?.name || undefined

    if (cleanEmail || cleanPhone) {
      activeAbandonContactRef.current = {
        customerName: cleanName,
        customerEmail: cleanEmail,
        customerPhone: cleanPhone || selectedAddr?.phone,
      }
    }
  }, [contactEmail, contactPhone, newAddress.name, selectedAddressId, addresses, signedInUser])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!checkoutSessionKeyRef.current) {
        checkoutSessionKeyRef.current =
          'chk_' +
          (typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : Date.now().toString(36) + Math.random().toString(36).slice(2))
      }
      const savedPin = localStorage.getItem('ekora_delivery_pincode')
      if (savedPin && /^\d{6}$/.test(savedPin)) {
        setNewAddress((prev) => ({ ...prev, pincode: savedPin }))
      }
      try {
        const savedCoupon = sessionStorage.getItem('ekora_applied_coupon')
        if (savedCoupon) {
          setAppliedCoupon(JSON.parse(savedCoupon))
        }
        const savedShipping = sessionStorage.getItem('ekora_shipping_method')
        if (savedShipping === 'EXPRESS' || savedShipping === 'STANDARD') {
          setShippingMethod(savedShipping)
        }
      } catch {
        // Ignore storage errors
      }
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
        customerEmail: activeAbandonContactRef.current.customerEmail,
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
            (quote?.shipping ?? 0) -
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
          trackEvent('gst_field_abandon', {
            cart_total: cartTotalRef.current + (quote?.shipping ?? 0),
            item_count: itemCountRef.current,
          })
        }
        trackEvent('checkout_step_abandon', {
          step: 'payment',
          cart_total: cartTotalRef.current + (quote?.shipping ?? 0),
          item_count: itemCountRef.current,
        })
      }
    }
  }, [])

  const selectedSavedAddress = addresses.find((a: any) => a.id === selectedAddressId) || null
  const resolvedInlineCountry =
    newAddress.country === 'Other International'
      ? customCountryName.trim() || 'Other International'
      : newAddress.country || 'India'
  const activeCountry =
    !showNewAddressForm && selectedSavedAddress
      ? selectedSavedAddress.country || 'India'
      : resolvedInlineCountry
  const isIndiaActive = isIndiaCountry(activeCountry)
  const isInternationalOrder = !isIndiaActive
  const effectiveShippingMethod: ShippingMethod = isInternationalOrder ? 'INTERNATIONAL' : shippingMethod

  const syncQuote = async (
    currentItems: Array<{ productId?: string; id?: string; quantity?: number }>,
    couponCode?: string | null,
    methodOverride?: ShippingMethod,
    countryOverride?: string
  ) => {
    if (!currentItems || currentItems.length === 0) {
      setQuote(null)
      return
    }
    const targetCountry = countryOverride || activeCountry || 'India'
    const targetMethod: ShippingMethod = !isIndiaCountry(targetCountry)
      ? 'INTERNATIONAL'
      : methodOverride || shippingMethod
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
          shippingMethod: targetMethod,
          country: targetCountry,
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
        await syncQuote(items, nextCouponCode, effectiveShippingMethod, activeCountry)
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [total, items.length, shippingMethod, activeCountry])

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
      const [cartRes, addrRes, meRes] = await Promise.all([
        fetch('/api/cart', { cache: 'no-store' }),
        fetch('/api/addresses'),
        fetch('/api/auth/me', { cache: 'no-store' }),
      ])

      const meData = meRes.ok ? await meRes.json().catch(() => ({})) : {}
      const loggedUser = meData?.user || null
      if (loggedUser) {
        setSignedInUser(loggedUser)
        if (isRealEmail(loggedUser.email)) {
          setContactEmail(loggedUser.email)
        }
        if (loggedUser.phone) {
          const parsedPhone = splitPhoneCountryCode(loggedUser.phone)
          setPhoneCountryCode(parsedPhone.dialCode)
          setContactPhone(parsedPhone.localNumber.slice(0, 10))
        }
        if (loggedUser.name) {
          setNewAddress((prev) => ({ ...prev, name: prev.name || loggedUser.name }))
        }
      }

      let cartData
      let isGuestFlow = false

      if (cartRes.status === 401 || cartRes.status === 403) {
        const { getGuestCart } = await import('@/lib/guest-cart')
        const guestItems = getGuestCart()

        if (guestItems.length === 0) {
          router.push('/cart')
          return
        }

        const guestRes = await fetch('/api/cart/guest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: guestItems }),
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

      trackEvent('begin_checkout', {
        cart_total: cartTotal,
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
          if (chosen.phone) {
            const parsedAddrPhone = splitPhoneCountryCode(chosen.phone)
            setPhoneCountryCode((prev) => (contactPhone ? prev : parsedAddrPhone.dialCode))
            setContactPhone((prev) => prev || parsedAddrPhone.localNumber.slice(0, 10))
          }
          activeAbandonContactRef.current = {
            customerName: chosen.name || chosen.fullName,
            customerEmail: isRealEmail(loggedUser?.email) ? loggedUser.email : undefined,
            customerPhone: chosen.phone,
          }
        } else {
          setShowNewAddressForm(true)
        }
      } else {
        setShowNewAddressForm(true)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const localShippingEstimate = calculateWeightBasedShipping({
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
    shippingMethod: effectiveShippingMethod,
    country: activeCountry,
  })
  const shippingBreakdown = quote?.shippingBreakdown ?? localShippingEstimate
  const shippingChargeINR = quote?.shipping ?? localShippingEstimate.shippingChargeINR

  // Per-field validation helper (runs on blur if edited, or on submit)
  const validateSingleField = (field: string, value: string, countryOverride?: string): string => {
    const v = value.trim()
    const indiaMode = isIndiaCountry(countryOverride ?? activeCountry)
    switch (field) {
      case 'email':
        if (!v) return 'Enter your email address for order confirmation and receipts.'
        if (!EMAIL_REGEX.test(v)) return 'Enter an email address in the format you@example.com.'
        return ''
      case 'phone': {
        const localRaw = v.startsWith('+') ? splitPhoneCountryCode(v).localNumber : v
        const digits = localRaw.replace(/\D/g, '')
        if (!digits) {
          return indiaMode
            ? 'Enter a 10-digit mobile number for courier delivery updates.'
            : 'Enter a phone number (up to 10 digits) for courier updates.'
        }
        if (digits.length > 10) {
          return 'Phone number cannot exceed 10 digits.'
        }
        if (indiaMode) {
          if (digits.length !== 10) return 'Enter a valid 10-digit Indian mobile number.'
        } else {
          if (digits.length < 7) return 'Enter a valid phone number (7–10 digits).'
        }
        return ''
      }
      case 'name':
        if (!v) return 'Enter the recipient’s full name.'
        return ''
      case 'line1':
        if (!v) return 'Enter flat, house/building number, and street.'
        return ''
      case 'pincode':
        if (indiaMode) {
          if (!v) return 'Enter a 6-digit delivery PIN code.'
          if (!/^\d{6}$/.test(v)) return 'PIN code must be exactly 6 digits (e.g. 110001).'
        } else {
          if (!v) return 'Enter your postal or ZIP code.'
          if (!/^[A-Za-z0-9\s-]{3,12}$/.test(v)) return 'Enter a valid postal or ZIP code (3–12 characters).'
        }
        return ''
      case 'city':
        if (!v) return 'Enter city or district name.'
        return ''
      case 'state':
        if (!v) return indiaMode ? 'Enter state or union territory.' : 'Enter state, province, or region.'
        return ''
      default:
        return ''
    }
  }

  const handleFieldBlur = (field: string, label: string, value: string) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }))
    const err = validateSingleField(field, value)
    setFieldErrors((prev) => {
      const next = { ...prev }
      if (err) next[field] = err
      else delete next[field]
      return next
    })
    if (err) {
      setLiveAnnouncement('')
      setTimeout(() => {
        setLiveAnnouncement(`${label}: ${err}`)
      }, 300)
    }
  }

  const clearFieldErrorOnInput = (field: string, nextValue: string) => {
    setErrorMsg('')
    if (fieldErrors[field]) {
      const err = validateSingleField(field, nextValue)
      if (!err) {
        setFieldErrors((prev) => {
          const next = { ...prev }
          delete next[field]
          return next
        })
      }
    }
  }

  const validateAllInputs = (requireAddressFields: boolean): { valid: boolean; firstErrorMsg: string } => {
    const errors: Record<string, string> = {}
    const emailErr = validateSingleField('email', contactEmail)
    if (emailErr) errors.email = emailErr

    const phoneToCheck = showNewAddressForm
      ? contactPhone || newAddress.phone
      : contactPhone || addresses.find((a) => a.id === selectedAddressId)?.phone || ''
    const phoneErr = validateSingleField('phone', phoneToCheck)
    if (phoneErr) errors.phone = phoneErr

    if (requireAddressFields) {
      const nameErr = validateSingleField('name', newAddress.name)
      if (nameErr) errors.name = nameErr
      const line1Err = validateSingleField('line1', newAddress.line1)
      if (line1Err) errors.line1 = line1Err
      const pinErr = validateSingleField('pincode', newAddress.pincode)
      if (pinErr) errors.pincode = pinErr
      const cityErr = validateSingleField('city', newAddress.city)
      if (cityErr) errors.city = cityErr
      const stateErr = validateSingleField('state', newAddress.state)
      if (stateErr) errors.state = stateErr
    }

    const touchUpdates: Record<string, boolean> = { email: true, phone: true }
    if (requireAddressFields) {
      touchUpdates.name = true
      touchUpdates.line1 = true
      touchUpdates.pincode = true
      touchUpdates.city = true
      touchUpdates.state = true
    }

    setTouchedFields((prev) => ({ ...prev, ...touchUpdates }))
    setFieldErrors(errors)

    const order: Array<[string, React.RefObject<HTMLInputElement | null>]> = [
      ['email', emailInputRef],
      ['phone', phoneInputRef],
      ['name', nameInputRef],
      ['line1', line1InputRef],
      ['pincode', pincodeInputRef],
      ['city', cityInputRef],
      ['state', stateInputRef],
    ]

    for (const [key, ref] of order) {
      if (errors[key]) {
        ref.current?.focus()
        return { valid: false, firstErrorMsg: errors[key] }
      }
    }

    return { valid: true, firstErrorMsg: '' }
  }

  // Save new address to signed-in user's account
  const handleSaveNewAddressBook = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setErrorMsg('')
    const { valid, firstErrorMsg } = validateAllInputs(true)
    if (!valid) {
      setErrorMsg(firstErrorMsg)
      return null
    }

    const localPhoneVal = (contactPhone || newAddress.phone).trim()
    const formattedPhoneVal = formatPhoneWithCountryCode(phoneCountryCode, localPhoneVal)
    const effectiveCountry = resolvedInlineCountry

    if (!signedInUser) {
      const tempId = 'guest_addr_' + Date.now()
      const guestAddr = {
        ...newAddress,
        country: effectiveCountry,
        phone: formattedPhoneVal,
        email: contactEmail.trim(),
        id: tempId,
      }
      setAddresses([guestAddr])
      setSelectedAddressId(tempId)
      setShowNewAddressForm(false)
      return guestAddr
    }

    setSavingAddress(true)
    try {
      const res = await fetch('/api/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newAddress,
          country: effectiveCountry,
          phone: formattedPhoneVal,
          setDefault: true,
        }),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        if (res.status === 403) {
          throw new Error(
            'Unable to save delivery address for this session. Please refresh or sign in again.'
          )
        }
        throw new Error(errData.error || 'Unable to save address. Please check your entries.')
      }
      const data = await res.json()
      setAddresses((prev) => [data.address, ...prev.map((a) => ({ ...a, isDefault: false }))])
      setSelectedAddressId(data.address.id)
      setShowNewAddressForm(false)
      return data.address
    } catch (err: any) {
      setErrorMsg(err.message)
      return null
    } finally {
      setSavingAddress(false)
    }
  }

  const handlePay = async () => {
    setErrorMsg('')

    // Determine whether we are using a selected saved address card or inline address inputs
    const usingInlineAddress = showNewAddressForm || !selectedAddressId
    const { valid, firstErrorMsg } = validateAllInputs(usingInlineAddress)

    if (!valid) {
      setErrorMsg(firstErrorMsg)
      return
    }

    const cleanEmail = contactEmail.trim().toLowerCase()
    const rawLocalPhone = (
      contactPhone ||
      newAddress.phone ||
      addresses.find((a) => a.id === selectedAddressId)?.phone ||
      ''
    ).trim()
    const cleanPhone = formatPhoneWithCountryCode(phoneCountryCode, rawLocalPhone) || rawLocalPhone

    let resolvedAddressId = selectedAddressId
    let activeAddr = addresses.find((a: any) => a.id === selectedAddressId) || null

    // If user is signed in and filled the inline new-address form without clicking "Save Address" first,
    // save it seamlessly before initiating Razorpay or Export Quote so there is zero wasted click.
    if (usingInlineAddress) {
      if (signedInUser) {
        const saved = await handleSaveNewAddressBook()
        if (!saved) return
        resolvedAddressId = saved.id
        activeAddr = saved
      } else {
        activeAddr = {
          ...newAddress,
          country: resolvedInlineCountry,
          phone: cleanPhone,
          email: cleanEmail,
        }
        resolvedAddressId = 'guest_inline'
      }
    }

    if (!activeAddr && !resolvedAddressId) {
      setErrorMsg('Please select or enter a delivery address.')
      return
    }

    const destinationCountry = activeAddr?.country || activeCountry || 'India'
    const orderShippingMethod: ShippingMethod = isIndiaCountry(destinationCountry)
      ? shippingMethod
      : 'INTERNATIONAL'

    import('@next/third-parties/google').then(({ sendGAEvent }) => {
      sendGAEvent('event', 'add_payment_info', {
        currency: 'INR',
        value: payableAmount,
        payment_type: 'Razorpay',
        shipping_method: orderShippingMethod,
        items: items.map((item) => ({
          item_id: item.productId || item.id,
          item_name: item.product?.title || item.title,
          price: item.effectivePrice,
          quantity: item.quantity,
        })),
      })
    })

    const formattedGuestAddress = activeAddr
      ? {
          name: activeAddr.name || activeAddr.fullName || 'Customer',
          fullName: activeAddr.fullName || activeAddr.name || 'Customer',
          email: cleanEmail || undefined,
          phone: cleanPhone || activeAddr.phone,
          line1: activeAddr.line1 || activeAddr.addressLine1 || '',
          addressLine1: activeAddr.addressLine1 || activeAddr.line1 || '',
          line2: activeAddr.line2 || activeAddr.addressLine2 || '',
          addressLine2: activeAddr.addressLine2 || activeAddr.line2 || '',
          city: activeAddr.city,
          state: activeAddr.state,
          pincode: activeAddr.pincode,
          country: destinationCountry,
        }
      : null

    const isGuestPayload = !signedInUser || !resolvedAddressId || resolvedAddressId.startsWith('guest_')

    let pointsRequested = 0
    if (typeof window !== 'undefined' && signedInUser) {
      const savedPoints = Number(sessionStorage.getItem('ekora_points_redeem') || 0)
      if (Number.isInteger(savedPoints) && savedPoints > 0) {
        pointsRequested = Math.min(savedPoints, 100000)
      }
    }

    let recAttributedProductIds: string[] = []
    if (typeof window !== 'undefined') {
      try {
        const rawRec = sessionStorage.getItem('ekora_rec_attributed_ids')
        if (rawRec) {
          const parsedRec = JSON.parse(rawRec)
          if (Array.isArray(parsedRec)) {
            recAttributedProductIds = parsedRec.map(String).slice(0, 50)
          }
        }
      } catch {}
    }

    paymentInitiatedRef.current = true
    checkout({
      apiCreateRoute: '/api/checkout/create-order',
      apiVerifyRoute: '/api/checkout/confirm-payment',
      createPayload: {
        items: items.map((i) => ({
          productId: String(i.productId),
          quantity: i.quantity,
          ...(i.variantLabel ? { variantLabel: i.variantLabel } : {}),
        })),
        customerEmail: cleanEmail || undefined,
        ...(isGuestPayload
          ? { guestAddress: formattedGuestAddress }
          : { addressId: resolvedAddressId }),
        gstin: gstin.trim() || undefined,
        businessName: businessName.trim() || undefined,
        couponCode: appliedCoupon ? appliedCoupon.code : undefined,
        pointsRequested,
        checkoutSessionKey: checkoutSessionKeyRef.current || undefined,
        shippingMethod: orderShippingMethod,
        ...(recAttributedProductIds.length > 0 ? { recAttributedProductIds } : {}),
      },
      name: 'Ekora Bazaar Checkout',
      description: `Order payment (${items.length} ${items.length === 1 ? 'item' : 'items'})`,
      prefill: {
        name: activeAddr?.name || signedInUser?.name || '',
        email: cleanEmail || '',
        contact: cleanPhone || activeAddr?.phone || '',
      },
      onError: (err: string) => {
        paymentInitiatedRef.current = false
        setErrorMsg(err)
      },
      onSuccess: (data) => {
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('ekora_applied_coupon')
          sessionStorage.removeItem('ekora_points_redeem')
          sessionStorage.removeItem('ekora_rec_attributed_ids')
          if (data.orderId) {
            sessionStorage.setItem(`ekora_ga_purchase_${data.orderId}`, '1')
          }
        }
        try {
          sendGAEvent('event', 'purchase', {
            transaction_id: data.orderId,
            value: payableAmount,
            currency: 'INR',
            shipping: shippingChargeINR,
            items: items.map((item) => ({
              item_id: item.productId || item.id,
              item_name: item.product?.title || item.title,
              price: item.effectivePrice,
              quantity: item.quantity,
            })),
          })
        } catch (gaErr) {
          console.warn('GA4 purchase event dispatch error:', gaErr)
        }

        paymentCompletedRef.current = true
        trackEvent('purchase', {
          order_id: data.orderId,
          cart_total: payableAmount,
          item_count: items.length,
          shipping_method: orderShippingMethod,
          gst_provided: !!gstin.trim(),
        })

        setTimeout(() => {
          const tokenParam = data.orderAccessToken
            ? `&token=${encodeURIComponent(data.orderAccessToken)}`
            : ''
          router.push(`/checkout/success?orderId=${encodeURIComponent(data.orderId)}${tokenParam}`)
        }, 150)
      },
    })
  }

  const handleRequestExportQuote = async () => {
    setErrorMsg('')
    const usingInlineAddress = showNewAddressForm || !selectedAddressId
    const { valid, firstErrorMsg } = validateAllInputs(usingInlineAddress)
    if (!valid) {
      setErrorMsg(firstErrorMsg)
      return
    }
    const cleanEmail = contactEmail.trim().toLowerCase()
    const rawLocalPhone = (
      contactPhone ||
      newAddress.phone ||
      addresses.find((a) => a.id === selectedAddressId)?.phone ||
      ''
    ).trim()
    const cleanPhone = formatPhoneWithCountryCode(phoneCountryCode, rawLocalPhone) || rawLocalPhone
    const activeAddr =
      usingInlineAddress
        ? { ...newAddress, country: resolvedInlineCountry, phone: cleanPhone }
        : addresses.find((a: any) => a.id === selectedAddressId)
    const destinationCountry = activeAddr?.country || activeCountry

    setExportQuoteSubmitting(true)
    try {
      const quotePayload = {
        sessionKey: checkoutSessionKeyRef.current || undefined,
        customerEmail: cleanEmail,
        customerPhone: cleanPhone || activeAddr?.phone || '',
        address: {
          name: activeAddr?.name || activeAddr?.fullName || 'International Buyer',
          fullName: activeAddr?.fullName || activeAddr?.name || 'International Buyer',
          email: cleanEmail,
          phone: cleanPhone || activeAddr?.phone || '',
          line1: activeAddr?.line1 || activeAddr?.addressLine1 || '',
          line2: activeAddr?.line2 || activeAddr?.addressLine2 || '',
          city: activeAddr?.city || '',
          state: activeAddr?.state || '',
          pincode: activeAddr?.pincode || '',
          country: destinationCountry,
        },
        items: items.map((i) => ({
          productId: String(i.productId),
          title: normalizeProductTitle(i.product?.title || i.title),
          price: i.effectivePrice || 0,
          quantity: i.quantity || 1,
          ...(i.variantLabel ? { variantLabel: i.variantLabel } : {}),
        })),
        totalINR: payableAmount,
      }
      const res = await fetch('/api/checkout/international-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(quotePayload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Unable to submit export quote request.')
      }
      const refId = data.referenceId || 'EXP-QUOTE'
      const itemsText = items
        .slice(0, 10)
        .map(
          (i) =>
            `${i.quantity}x ${normalizeProductTitle(i.product?.title || i.title)}${
              i.variantLabel ? ` (${i.variantLabel})` : ''
            }`
        )
        .join(', ')
      const waMsg = `Hi Ekora Export Desk! Reference: ${refId}\nDestination: ${destinationCountry} (${activeAddr?.city || ''}, ${activeAddr?.pincode || ''})\nContact: ${cleanEmail} | ${cleanPhone}\nItems: ${itemsText}\nEst. Parcel Weight: ${shippingBreakdown.totalWeightKg} kg (${shippingBreakdown.billableWeightKg} kg slab @ ₹${INTERNATIONAL_SHIPPING_RATE_PER_KG}/kg)\nTotal with Export Shipping: ₹${payableAmount.toLocaleString('en-IN')}\n\nPlease share proforma invoice. Understood that destination customs duties are payable by the customer.`
      setExportQuoteResult({
        referenceId: refId,
        country: destinationCountry,
        whatsappUrl: `https://wa.me/919041500605?text=${encodeURIComponent(waMsg)}`,
      })
      trackEvent('international_export_quote_request', {
        country: destinationCountry,
        item_count: items.length,
        subtotal_inr: total,
      })
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to submit export quote request.')
    } finally {
      setExportQuoteSubmitting(false)
    }
  }

  // Live step completion state for clear visual hierarchy
  const step1PhoneDigits = (() => {
    const raw = (contactPhone || addresses.find((a) => a.id === selectedAddressId)?.phone || '').trim()
    const local = raw.startsWith('+') ? splitPhoneCountryCode(raw).localNumber : raw
    return local.replace(/\D/g, '')
  })()
  const step1Complete =
    EMAIL_REGEX.test(contactEmail.trim()) &&
    step1PhoneDigits.length <= 10 &&
    step1PhoneDigits.length >= (isIndiaActive ? 10 : 7)

  const step2Complete =
    (!showNewAddressForm && Boolean(selectedAddressId)) ||
    (Boolean(newAddress.name.trim()) &&
      Boolean(newAddress.line1.trim()) &&
      (isIndiaActive
        ? /^\d{6}$/.test(newAddress.pincode.trim())
        : /^[A-Za-z0-9\s-]{3,12}$/.test(newAddress.pincode.trim())) &&
      Boolean(newAddress.city.trim()) &&
      Boolean(newAddress.state.trim()))

  const itemsOnlyPayable = Math.max(0, total - (appliedCoupon?.discountAmountRupees || 0))
  const payableAmount = quote?.grandTotal ?? itemsOnlyPayable + shippingChargeINR

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4">
        <Loader2 className="w-7 h-7 animate-spin text-[#A8520F] mb-3" />
        <p className="text-sm font-medium text-stone-600">Loading your checkout details…</p>
      </div>
    )
  }

  const inputBaseClass =
    'w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-base leading-normal text-stone-900 placeholder:text-stone-400 focus:border-[#A8520F] focus:outline-2 focus:outline-offset-0 focus:outline-[#A8520F]/25 transition-colors min-h-[44px]'

  return (
    <main id="main-content" className="min-h-screen bg-[#FAF8F5] text-stone-900">
      {/* Screen-reader live region for contextual field validation announcements */}
      <div aria-live="polite" className="visually-hidden">
        {liveAnnouncement}
      </div>

      {/* Compact Top Bar */}
      <header className="bg-white border-b border-stone-200/90 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          <Link href="/" prefetch={true} className="inline-flex items-center group shrink-0 cursor-pointer hover:opacity-85 transition-opacity" aria-label="Ekora Bazaar Home">
            <BrandLogo size="sm" />
          </Link>

          {/* Desktop 3-Step Visual Progress Trail */}
          <nav aria-label="Checkout steps" className="hidden md:flex items-center gap-2 text-xs font-medium">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${
                step1Complete ? 'bg-emerald-50 text-emerald-800' : 'bg-[#FAF8F5] text-stone-900 font-semibold border border-stone-300'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center ${
                  step1Complete ? 'bg-emerald-600 text-white' : 'bg-[#A8520F] text-white'
                }`}
              >
                {step1Complete ? <Check className="w-2.5 h-2.5" /> : '1'}
              </span>
              Contact
            </span>
            <span className="text-stone-300">/</span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${
                step2Complete
                  ? 'bg-emerald-50 text-emerald-800'
                  : step1Complete
                  ? 'bg-[#FAF8F5] text-stone-900 font-semibold border border-stone-300'
                  : 'text-stone-500'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center ${
                  step2Complete
                    ? 'bg-emerald-600 text-white'
                    : step1Complete
                    ? 'bg-[#A8520F] text-white'
                    : 'bg-stone-200 text-stone-600'
                }`}
              >
                {step2Complete ? <Check className="w-2.5 h-2.5" /> : '2'}
              </span>
              Shipping
            </span>
            <span className="text-stone-300">/</span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${
                step1Complete && step2Complete ? 'bg-[#FAF8F5] text-stone-900 font-semibold border border-stone-300' : 'text-stone-500'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center ${
                  step1Complete && step2Complete ? 'bg-[#A8520F] text-white' : 'bg-stone-200 text-stone-600'
                }`}
              >
                3
              </span>
              Payment
            </span>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/cart"
              className="text-xs font-semibold text-stone-600 hover:text-stone-950 transition-colors inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Edit Cart</span>
            </Link>
            <div className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-emerald-800 font-semibold bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md">
              <Lock className="w-3 h-3 text-emerald-700" />
              <span>SSL Encrypted</span>
            </div>
          </div>
        </div>
      </header>

      <TrackBeginCheckout items={items} value={payableAmount} />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 md:py-7">
        {/* Compact Title & Stock Reservation Pill Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-bold font-serif text-stone-950 leading-tight">
              Checkout
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              Complete the 2 required steps below, then pay securely via UPI, card, or net banking.
            </p>
          </div>
          <StockReservationTimer variant="pill" className="self-start sm:self-auto" />
        </div>

        {IS_CHECKOUT_PAUSED && (
          <div className="mb-5 bg-amber-50 border border-amber-300 text-amber-950 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-3">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{CHECKOUT_PAUSED_MESSAGE}</span>
          </div>
        )}

        {/* Main 12-Column Grid (Balanced 7 / 5 split to eliminate form void space) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* LEFT COLUMN: GUIDED CHECKOUT STEPS */}
          <div className="lg:col-span-7 space-y-4">
            <form
              ref={formRef}
              id={`${formId}-checkout-form`}
              aria-labelledby={`${formId}-checkout-heading`}
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                void handlePay()
              }}
              className="space-y-4"
            >
              <span id={`${formId}-checkout-heading`} className="sr-only">
                Contact information and delivery address
              </span>

              {/* ── STEP 1: CONTACT INFORMATION (Email + Phone) ── */}
              <section
                aria-labelledby={`${formId}-step1-title`}
                className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3.5 mb-4 border-b border-stone-100">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                        step1Complete ? 'bg-emerald-600 text-white' : 'bg-[#A8520F] text-white'
                      }`}
                    >
                      {step1Complete ? <Check className="w-3.5 h-3.5" /> : '1'}
                    </span>
                    <div>
                      <h2
                        id={`${formId}-step1-title`}
                        className="text-base sm:text-lg font-bold font-serif text-stone-950 leading-snug"
                      >
                        Contact Information
                      </h2>
                      <p className="text-xs text-stone-500 mt-0.5">
                        For your order receipt, tax invoice, and courier delivery OTP.
                      </p>
                    </div>
                  </div>

                  {!signedInUser ? (
                    <Link
                      href="/login?redirect=/checkout"
                      className="text-xs font-semibold text-[#A8520F] hover:underline shrink-0"
                    >
                      Have an account? Sign in
                    </Link>
                  ) : (
                    <span className="text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full">
                      Signed in{signedInUser.name ? ` · ${signedInUser.name.split(' ')[0]}` : ''}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Email Address Field */}
                  <div className="checkout-field flex flex-col gap-1">
                    <label
                      htmlFor={`${formId}-email`}
                      className="text-xs font-bold uppercase tracking-wider text-stone-800"
                    >
                      Email Address <span className="text-[#A8520F]" aria-hidden="true">*</span>
                    </label>
                    <span id={`${formId}-email-hint`} className="text-[11px] text-stone-500">
                      Order confirmation &amp; GST invoice sent here
                    </span>
                    <input
                      ref={emailInputRef}
                      id={`${formId}-email`}
                      name="email"
                      type="email"
                      autoComplete="email"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      required
                      placeholder="you@example.com"
                      value={contactEmail}
                      aria-invalid={Boolean(touchedFields.email && fieldErrors.email)}
                      aria-describedby={
                        touchedFields.email && fieldErrors.email
                          ? `${formId}-email-hint ${formId}-email-error`
                          : `${formId}-email-hint`
                      }
                      onBlur={(e) => handleFieldBlur('email', 'Email Address', e.target.value)}
                      onChange={(e) => {
                        setContactEmail(e.target.value)
                        clearFieldErrorOnInput('email', e.target.value)
                      }}
                      className={`${inputBaseClass} ${
                        touchedFields.email && fieldErrors.email ? 'user-invalid-fallback' : ''
                      }`}
                    />
                    {touchedFields.email && fieldErrors.email && (
                      <div
                        id={`${formId}-email-error`}
                        className="checkout-error-msg flex items-start gap-1.5 text-xs text-[#c23b22] mt-0.5"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{fieldErrors.email}</span>
                      </div>
                    )}
                  </div>

                  {/* Mobile / WhatsApp Number Field with Country Code */}
                  <div className="checkout-field flex flex-col gap-1">
                    <label
                      htmlFor={`${formId}-phone`}
                      className="text-xs font-bold uppercase tracking-wider text-stone-800"
                    >
                      Mobile / WhatsApp Number <span className="text-[#A8520F]" aria-hidden="true">*</span>
                    </label>
                    <span id={`${formId}-phone-hint`} className="text-[11px] text-stone-500">
                      {isIndiaActive
                        ? 'Select country code + 10-digit mobile number'
                        : 'Select country code + phone number (max 10 digits)'}
                    </span>
                    <div className="flex items-stretch gap-2">
                      <select
                        aria-label="Phone country code"
                        value={phoneCountryCode}
                        onChange={(e) => {
                          setPhoneCountryCode(e.target.value)
                          setExportQuoteResult(null)
                        }}
                        className="rounded-lg border border-stone-300 bg-white px-2.5 py-2.5 text-sm font-semibold text-stone-900 focus:border-[#A8520F] focus:outline-2 focus:outline-offset-0 focus:outline-[#A8520F]/25 min-h-[44px] shrink-0"
                      >
                        {PHONE_COUNTRY_CODES.map((c) => (
                          <option key={c.iso} value={c.dialCode}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        ref={phoneInputRef}
                        id={`${formId}-phone`}
                        name="tel"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        enterKeyHint="next"
                        maxLength={10}
                        pattern="[0-9]{7,10}"
                        required
                        placeholder={isIndiaActive ? '10-digit number' : 'Up to 10 digits'}
                        value={contactPhone}
                        aria-invalid={Boolean(touchedFields.phone && fieldErrors.phone)}
                        aria-describedby={
                          touchedFields.phone && fieldErrors.phone
                            ? `${formId}-phone-hint ${formId}-phone-error`
                            : `${formId}-phone-hint`
                        }
                        onBlur={(e) => handleFieldBlur('phone', 'Mobile Number', e.target.value)}
                        onChange={(e) => {
                          let raw = e.target.value.trim()
                          if (raw.startsWith('+')) {
                            const parsed = splitPhoneCountryCode(raw)
                            if (parsed.dialCode !== '+') {
                              setPhoneCountryCode(parsed.dialCode)
                            }
                            raw = parsed.localNumber
                          }
                          const digitsOnly = raw.replace(/\D/g, '').slice(0, 10)
                          setContactPhone(digitsOnly)
                          setNewAddress((prev) => ({ ...prev, phone: digitsOnly }))
                          setExportQuoteResult(null)
                          clearFieldErrorOnInput('phone', digitsOnly)
                        }}
                        className={`${inputBaseClass} flex-1 min-w-0 tabular-nums ${
                          touchedFields.phone && fieldErrors.phone ? 'user-invalid-fallback' : ''
                        }`}
                      />
                    </div>
                    {touchedFields.phone && fieldErrors.phone && (
                      <div
                        id={`${formId}-phone-error`}
                        className="checkout-error-msg flex items-start gap-1.5 text-xs text-[#c23b22] mt-0.5"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{fieldErrors.phone}</span>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* ── STEP 2: DELIVERY ADDRESS ── */}
              <section
                aria-labelledby={`${formId}-step2-title`}
                className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3.5 mb-4 border-b border-stone-100">
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                        step2Complete ? 'bg-emerald-600 text-white' : 'bg-[#A8520F] text-white'
                      }`}
                    >
                      {step2Complete ? <Check className="w-3.5 h-3.5" /> : '2'}
                    </span>
                    <div>
                      <h2
                        id={`${formId}-step2-title`}
                        className="text-base sm:text-lg font-bold font-serif text-stone-950 leading-snug"
                      >
                        Delivery Address
                      </h2>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {!showNewAddressForm && addresses.length > 0
                          ? 'Choose a saved shipping destination or add a new one.'
                          : 'Enter the exact studio, home, or warehouse delivery address.'}
                      </p>
                    </div>
                  </div>

                  {!showNewAddressForm && addresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewAddressForm(true)
                        setErrorMsg('')
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#A8520F] hover:text-[#8f440b] shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add New Address
                    </button>
                  )}
                </div>

                {!showNewAddressForm && addresses.length > 0 ? (
                  <fieldset>
                    <legend className="sr-only">Saved delivery addresses</legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {addresses.map((addr) => {
                        const isSelected = selectedAddressId === addr.id
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => {
                              setSelectedAddressId(addr.id)
                              setExportQuoteResult(null)
                              if (addr.phone && !contactPhone) {
                                const parsed = splitPhoneCountryCode(addr.phone)
                                setPhoneCountryCode(parsed.dialCode)
                                setContactPhone(parsed.localNumber)
                              } else if (addr.country) {
                                setPhoneCountryCode(getDialCodeForCountry(addr.country))
                              }
                            }}
                            className={`text-left p-3.5 rounded-xl border-2 transition-all relative cursor-pointer ${
                              isSelected
                                ? 'border-[#A8520F] bg-[#FAF8F5]'
                                : 'border-stone-200 hover:border-stone-300 bg-white'
                            }`}
                          >
                            {isSelected && (
                              <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-[#A8520F] text-white flex items-center justify-center">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                            <p className="font-bold text-sm text-stone-950 pr-7 break-words">{addr.name}</p>
                            <p className="text-xs text-stone-600 mt-1 break-words leading-relaxed">
                              {addr.line1}
                              {addr.line2 ? `, ${addr.line2}` : ''}
                            </p>
                            <p className="text-xs text-stone-600 break-words">
                              {addr.city}, {addr.state} &ndash; {addr.pincode}
                              {addr.country && !isIndiaCountry(addr.country) ? `, ${addr.country}` : ''}
                            </p>
                            <p className="text-xs font-semibold text-stone-800 mt-1.5">
                              Phone: {addr.phone}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  </fieldset>
                ) : (
                  <div className="space-y-3.5">
                    {/* Destination Country Selector */}
                    <div className="checkout-field flex flex-col gap-1">
                      <label
                        htmlFor={`${formId}-country`}
                        className="text-xs font-bold uppercase tracking-wider text-stone-800 flex items-center gap-1.5"
                      >
                        <Globe className="w-3.5 h-3.5 text-[#A8520F]" />
                        <span>Country / Destination <span className="text-[#A8520F]" aria-hidden="true">*</span></span>
                      </label>
                      <select
                        id={`${formId}-country`}
                        name="country"
                        autoComplete="country-name"
                        value={newAddress.country}
                        onChange={(e) => {
                          const nextCountry = e.target.value
                          setNewAddress((prev) => ({
                            ...prev,
                            country: nextCountry,
                            pincode: '',
                            state: '',
                          }))
                          setPhoneCountryCode(getDialCodeForCountry(nextCountry))
                          setExportQuoteResult(null)
                          setErrorMsg('')
                          setFieldErrors((prev) => {
                            const copy = { ...prev }
                            delete copy.pincode
                            delete copy.state
                            delete copy.phone
                            return copy
                          })
                        }}
                        className={inputBaseClass}
                      >
                        {CHECKOUT_COUNTRIES.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      {newAddress.country === 'Other International' && (
                        <input
                          type="text"
                          aria-label="Enter destination country name"
                          placeholder="Enter your country name (e.g. Spain, Thailand, Kenya)"
                          value={customCountryName}
                          onChange={(e) => {
                            setCustomCountryName(e.target.value)
                            setExportQuoteResult(null)
                          }}
                          className={`${inputBaseClass} mt-1.5`}
                        />
                      )}
                      {!isIndiaActive && (
                        <div className="mt-1.5 rounded-lg bg-amber-50/90 border border-amber-200 px-3 py-2 text-xs text-amber-950 leading-relaxed">
                          <strong>International Shipping (₹{INTERNATIONAL_SHIPPING_RATE_PER_KG.toLocaleString('en-IN')}/kg):</strong> Estimated automatically from total order weight. Destination customs duties &amp; import taxes are payable by the customer.
                        </div>
                      )}
                    </div>
                    {/* Recipient Full Name */}
                    <div className="checkout-field flex flex-col gap-1">
                      <label
                        htmlFor={`${formId}-name`}
                        className="text-xs font-bold uppercase tracking-wider text-stone-800"
                      >
                        Recipient Full Name <span className="text-[#A8520F]" aria-hidden="true">*</span>
                      </label>
                      <input
                        ref={nameInputRef}
                        id={`${formId}-name`}
                        name="name"
                        type="text"
                        autoComplete="name"
                        enterKeyHint="next"
                        required
                        placeholder="e.g. Aarav Sharma"
                        value={newAddress.name}
                        aria-invalid={Boolean(touchedFields.name && fieldErrors.name)}
                        aria-describedby={touchedFields.name && fieldErrors.name ? `${formId}-name-error` : undefined}
                        onBlur={(e) => handleFieldBlur('name', 'Recipient Full Name', e.target.value)}
                        onChange={(e) => {
                          const val = e.target.value
                          setNewAddress((prev) => ({ ...prev, name: val }))
                          clearFieldErrorOnInput('name', val)
                        }}
                        className={`${inputBaseClass} ${
                          touchedFields.name && fieldErrors.name ? 'user-invalid-fallback' : ''
                        }`}
                      />
                      {touchedFields.name && fieldErrors.name && (
                        <div
                          id={`${formId}-name-error`}
                          className="checkout-error-msg flex items-start gap-1.5 text-xs text-[#c23b22] mt-0.5"
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{fieldErrors.name}</span>
                        </div>
                      )}
                    </div>

                    {/* Street Address Line 1 */}
                    <div className="checkout-field flex flex-col gap-1">
                      <label
                        htmlFor={`${formId}-line1`}
                        className="text-xs font-bold uppercase tracking-wider text-stone-800"
                      >
                        Flat, House No., Building &amp; Street <span className="text-[#A8520F]" aria-hidden="true">*</span>
                      </label>
                      <input
                        ref={line1InputRef}
                        id={`${formId}-line1`}
                        name="address-line1"
                        type="text"
                        autoComplete="address-line1"
                        enterKeyHint="next"
                        required
                        placeholder="e.g. Shop 14, Ground Floor, Rose Market"
                        value={newAddress.line1}
                        aria-invalid={Boolean(touchedFields.line1 && fieldErrors.line1)}
                        aria-describedby={touchedFields.line1 && fieldErrors.line1 ? `${formId}-line1-error` : undefined}
                        onBlur={(e) => handleFieldBlur('line1', 'Street Address', e.target.value)}
                        onChange={(e) => {
                          const val = e.target.value
                          setNewAddress((prev) => ({ ...prev, line1: val }))
                          clearFieldErrorOnInput('line1', val)
                        }}
                        className={`${inputBaseClass} ${
                          touchedFields.line1 && fieldErrors.line1 ? 'user-invalid-fallback' : ''
                        }`}
                      />
                      {touchedFields.line1 && fieldErrors.line1 && (
                        <div
                          id={`${formId}-line1-error`}
                          className="checkout-error-msg flex items-start gap-1.5 text-xs text-[#c23b22] mt-0.5"
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{fieldErrors.line1}</span>
                        </div>
                      )}
                    </div>

                    {/* Landmark / Locality Line 2 */}
                    <div className="checkout-field flex flex-col gap-1">
                      <label
                        htmlFor={`${formId}-line2`}
                        className="text-xs font-bold uppercase tracking-wider text-stone-700"
                      >
                        Area, Locality or Landmark <span className="font-normal normal-case text-stone-400">(Optional)</span>
                      </label>
                      <input
                        id={`${formId}-line2`}
                        name="address-line2"
                        type="text"
                        autoComplete="address-line2"
                        enterKeyHint="next"
                        placeholder="e.g. Near Metro Gate 2, Sector 18"
                        value={newAddress.line2}
                        onChange={(e) => setNewAddress((prev) => ({ ...prev, line2: e.target.value }))}
                        className={inputBaseClass}
                      />
                    </div>

                    {/* PIN / Postal Code, City, State in a clean 3-column grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="checkout-field flex flex-col gap-1">
                        <label
                          htmlFor={`${formId}-pincode`}
                          className="text-xs font-bold uppercase tracking-wider text-stone-800"
                        >
                          {isIndiaActive ? 'PIN Code' : 'Postal / ZIP Code'}{' '}
                          <span className="text-[#A8520F]" aria-hidden="true">*</span>
                        </label>
                        <input
                          ref={pincodeInputRef}
                          id={`${formId}-pincode`}
                          name="postal-code"
                          type="text"
                          inputMode={isIndiaActive ? 'numeric' : 'text'}
                          autoComplete="postal-code"
                          enterKeyHint="next"
                          pattern={isIndiaActive ? '\\d{6}' : undefined}
                          maxLength={isIndiaActive ? 6 : 12}
                          required
                          placeholder={isIndiaActive ? 'e.g. 110001' : 'e.g. 10001 or SW1A 1AA'}
                          value={newAddress.pincode}
                          aria-invalid={Boolean(touchedFields.pincode && fieldErrors.pincode)}
                          aria-describedby={
                            touchedFields.pincode && fieldErrors.pincode ? `${formId}-pincode-error` : undefined
                          }
                          onBlur={(e) =>
                            handleFieldBlur(
                              'pincode',
                              isIndiaActive ? 'PIN Code' : 'Postal / ZIP Code',
                              e.target.value
                            )
                          }
                          onChange={(e) => {
                            const val = isIndiaActive
                              ? e.target.value.replace(/\D/g, '').slice(0, 6)
                              : e.target.value.slice(0, 12)
                            setNewAddress((prev) => ({ ...prev, pincode: val }))
                            clearFieldErrorOnInput('pincode', val)
                          }}
                          className={`${inputBaseClass} tabular-nums ${
                            touchedFields.pincode && fieldErrors.pincode ? 'user-invalid-fallback' : ''
                          }`}
                        />
                        {touchedFields.pincode && fieldErrors.pincode && (
                          <div
                            id={`${formId}-pincode-error`}
                            className="checkout-error-msg flex items-start gap-1.5 text-xs text-[#c23b22] mt-0.5"
                          >
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{fieldErrors.pincode}</span>
                          </div>
                        )}
                      </div>

                      <div className="checkout-field flex flex-col gap-1">
                        <label
                          htmlFor={`${formId}-city`}
                          className="text-xs font-bold uppercase tracking-wider text-stone-800"
                        >
                          City <span className="text-[#A8520F]" aria-hidden="true">*</span>
                        </label>
                        <input
                          ref={cityInputRef}
                          id={`${formId}-city`}
                          name="city"
                          type="text"
                          autoComplete="address-level2"
                          enterKeyHint="next"
                          required
                          placeholder={isIndiaActive ? 'e.g. New Delhi' : 'e.g. London / Dubai / New York'}
                          value={newAddress.city}
                          aria-invalid={Boolean(touchedFields.city && fieldErrors.city)}
                          aria-describedby={touchedFields.city && fieldErrors.city ? `${formId}-city-error` : undefined}
                          onBlur={(e) => handleFieldBlur('city', 'City', e.target.value)}
                          onChange={(e) => {
                            const val = e.target.value
                            setNewAddress((prev) => ({ ...prev, city: val }))
                            clearFieldErrorOnInput('city', val)
                          }}
                          className={`${inputBaseClass} ${
                            touchedFields.city && fieldErrors.city ? 'user-invalid-fallback' : ''
                          }`}
                        />
                        {touchedFields.city && fieldErrors.city && (
                          <div
                            id={`${formId}-city-error`}
                            className="checkout-error-msg flex items-start gap-1.5 text-xs text-[#c23b22] mt-0.5"
                          >
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{fieldErrors.city}</span>
                          </div>
                        )}
                      </div>

                      <div className="checkout-field flex flex-col gap-1">
                        <label
                          htmlFor={`${formId}-state`}
                          className="text-xs font-bold uppercase tracking-wider text-stone-800"
                        >
                          {isIndiaActive ? 'State' : 'State / Province'}{' '}
                          <span className="text-[#A8520F]" aria-hidden="true">*</span>
                        </label>
                        <input
                          ref={stateInputRef}
                          id={`${formId}-state`}
                          name="state"
                          type="text"
                          list={isIndiaActive ? `${formId}-indian-states` : undefined}
                          autoComplete="address-level1"
                          enterKeyHint="done"
                          required
                          placeholder={isIndiaActive ? 'Select state' : 'e.g. California / Dubai'}
                          value={newAddress.state}
                          aria-invalid={Boolean(touchedFields.state && fieldErrors.state)}
                          aria-describedby={touchedFields.state && fieldErrors.state ? `${formId}-state-error` : undefined}
                          onBlur={(e) => handleFieldBlur('state', isIndiaActive ? 'State' : 'State / Province', e.target.value)}
                          onChange={(e) => {
                            const val = e.target.value
                            setNewAddress((prev) => ({ ...prev, state: val }))
                            clearFieldErrorOnInput('state', val)
                          }}
                          className={`${inputBaseClass} ${
                            touchedFields.state && fieldErrors.state ? 'user-invalid-fallback' : ''
                          }`}
                        />
                        {isIndiaActive && (
                          <datalist id={`${formId}-indian-states`}>
                            {INDIAN_STATES.map((st) => (
                              <option key={st} value={st} />
                            ))}
                          </datalist>
                        )}
                        {touchedFields.state && fieldErrors.state && (
                          <div
                            id={`${formId}-state-error`}
                            className="checkout-error-msg flex items-start gap-1.5 text-xs text-[#c23b22] mt-0.5"
                          >
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{fieldErrors.state}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Show Save button when user already has saved addresses so they can manage their address book */}
                    {signedInUser && addresses.length > 0 && (
                      <div className="pt-2 flex items-center gap-3">
                        <button
                          type="button"
                          disabled={savingAddress}
                          onClick={() => void handleSaveNewAddressBook()}
                          className="inline-flex items-center gap-1.5 bg-stone-900 hover:bg-black text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          {savingAddress && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Save to Address Book
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowNewAddressForm(false)}
                          className="text-xs font-medium text-stone-500 hover:text-stone-900 px-2 py-2"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* ── STEP 3: BUSINESS GST INVOICE (OPTIONAL) ── */}
              <section
                aria-labelledby={`${formId}-step3-title`}
                className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-4 sm:p-5"
              >
                <button
                  type="button"
                  aria-expanded={showGstForm}
                  aria-controls={`${formId}-gst-panel`}
                  onClick={() => setShowGstForm((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-stone-100 text-stone-700 text-xs font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2
                          id={`${formId}-step3-title`}
                          className="text-base font-bold font-serif text-stone-950 leading-snug"
                        >
                          Business GST Invoice
                        </h2>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full">
                          Optional
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5 truncate">
                        Claim 18% GST Input Tax Credit on your order.
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#A8520F] shrink-0">
                    <Building2 className="w-3.5 h-3.5 hidden sm:inline" />
                    <span>{showGstForm ? 'Hide' : 'Add GSTIN'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showGstForm ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                {showGstForm && (
                  <div
                    id={`${formId}-gst-panel`}
                    className="mt-4 pt-4 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                  >
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`${formId}-gstin`}
                        className="text-xs font-bold uppercase tracking-wider text-stone-800"
                      >
                        15-Digit GSTIN
                      </label>
                      <input
                        id={`${formId}-gstin`}
                        name="gstin"
                        type="text"
                        maxLength={15}
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="e.g. 07AAAAA0000A1Z5"
                        value={gstin}
                        onFocus={() => {
                          if (!gstFocusedRef.current) {
                            gstFocusedRef.current = true
                            trackEvent('gst_field_focus', {
                              cart_total: payableAmount,
                              item_count: items.length,
                            })
                          }
                        }}
                        onChange={(e) => setGstin(e.target.value.toUpperCase())}
                        className={`${inputBaseClass} font-mono uppercase`}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`${formId}-business`}
                        className="text-xs font-bold uppercase tracking-wider text-stone-800"
                      >
                        Registered Business Name
                      </label>
                      <input
                        id={`${formId}-business`}
                        name="organization"
                        type="text"
                        autoComplete="organization"
                        placeholder="e.g. Studio Craft LLP"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        className={inputBaseClass}
                      />
                    </div>
                  </div>
                )}
              </section>
            </form>
          </div>

          {/* RIGHT COLUMN: ORDER SUMMARY & PAY CTA */}
          <aside className="lg:col-span-5 lg:sticky lg:top-20 space-y-3.5">
            <div className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-stone-100">
                <h2 className="text-base sm:text-lg font-bold font-serif text-stone-950">
                  Order Summary
                </h2>
                <span className="text-xs font-semibold text-stone-600 bg-[#FAF8F5] border border-stone-200 px-2.5 py-0.5 rounded-full tabular-nums">
                  {items.reduce((acc, it) => acc + (it.quantity || 1), 0)} units
                </span>
              </div>

              {/* Compact Item List */}
              <div className="space-y-3 mb-4 max-h-[240px] overflow-y-auto pr-1">
                {items.map((item) => {
                  const thumb = item.product?.imageUrl || item.image || '/og-image.jpg'
                  const title = normalizeProductTitle(item.product?.title || item.title)
                  return (
                    <div key={item.id} className="flex items-center gap-3 text-sm">
                      <div className="w-11 h-11 rounded-lg bg-[#FAF8F5] border border-stone-200/80 overflow-hidden shrink-0 relative">
                        <img
                          src={thumb}
                          alt={title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-stone-900 text-xs sm:text-sm line-clamp-1">
                          {title}
                        </p>
                        <p className="text-stone-500 text-xs mt-0.5 tabular-nums">
                          {item.quantity} &times; ₹{item.effectivePrice.toLocaleString('en-IN')}
                          {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                        </p>
                      </div>
                      <div className="font-bold text-stone-950 text-xs sm:text-sm shrink-0 tabular-nums">
                        ₹{(item.effectivePrice * item.quantity).toLocaleString('en-IN')}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Coupon Section */}
              <div className="py-3.5 border-t border-b border-stone-100 mb-3.5">
                <CouponSection
                  subtotalPaise={Math.round(total * 100)}
                  appliedCoupon={appliedCoupon}
                  onApply={handleApplyCoupon}
                  onRemove={handleRemoveCoupon}
                />
              </div>

              {/* Shipping Method Selector (Domestic Standard ₹90 up to 1kg + ₹25/500g vs Express ₹200/kg, or International ₹2,000/kg) */}
              <div className="pb-3.5 mb-3.5 border-b border-stone-100 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-stone-700">
                    Shipping Speed
                  </span>
                  <span className="text-[11px] text-stone-500 tabular-nums">
                    Order weight: {shippingBreakdown.totalWeightKg} kg ({shippingBreakdown.billableWeightKg} kg slab)
                  </span>
                </div>

                {isIndiaActive ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShippingMethod('STANDARD')
                        try {
                          sessionStorage.setItem('ekora_shipping_method', 'STANDARD')
                        } catch {}
                      }}
                      className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                        shippingMethod === 'STANDARD'
                          ? 'border-[#A8520F] bg-[#FAF8F5] ring-1 ring-[#A8520F]/30'
                          : 'border-stone-200 hover:border-stone-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-stone-900">Standard</span>
                        <span className="text-xs font-bold text-[#A8520F] tabular-nums">
                          ₹{getStandardShippingChargeINR(shippingBreakdown.billableWeightKg).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        ₹{STANDARD_SHIPPING_BASE_INR} up to 1kg, +₹{STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G}/500g · 4–7 days
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShippingMethod('EXPRESS')
                        try {
                          sessionStorage.setItem('ekora_shipping_method', 'EXPRESS')
                        } catch {}
                      }}
                      className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                        shippingMethod === 'EXPRESS'
                          ? 'border-[#A8520F] bg-[#FAF8F5] ring-1 ring-[#A8520F]/30'
                          : 'border-stone-200 hover:border-stone-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-stone-900">Express</span>
                        <span className="text-xs font-bold text-[#A8520F] tabular-nums">
                          ₹{Math.round(shippingBreakdown.billableWeightKg * EXPRESS_SHIPPING_RATE_PER_KG).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        ₹{EXPRESS_SHIPPING_RATE_PER_KG}/kg (500g slab) · 2–3 days
                      </p>
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#A8520F]/40 bg-[#FAF8F5] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between font-bold text-stone-950">
                      <span className="inline-flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-[#A8520F]" />
                        International Air Express
                      </span>
                      <span className="text-[#A8520F] tabular-nums">
                        ₹{shippingChargeINR.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-600">
                      ₹{INTERNATIONAL_SHIPPING_RATE_PER_KG.toLocaleString('en-IN')}/kg &times; {shippingBreakdown.billableWeightKg} kg slab · DHL / FedEx / Aramex
                    </p>
                  </div>
                )}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2 mb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-stone-600">Items Subtotal</span>
                  <span className="font-semibold text-stone-900 tabular-nums">
                    ₹{(quote?.eligibleSubtotal ?? total).toLocaleString('en-IN')}
                  </span>
                </div>
                {quote && quote.tierDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>
                      Milestone Discount{quote.tierRewardDescription ? ` (${quote.tierRewardDescription})` : ''}
                    </span>
                    <span className="tabular-nums">-₹{quote.tierDiscount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {((quote && quote.couponDiscount > 0) || (!quote && appliedCoupon)) && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Coupon ({quote?.couponCode || appliedCoupon?.code})</span>
                    <span className="tabular-nums">
                      -₹{(quote ? quote.couponDiscount : appliedCoupon?.discountAmountRupees || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-stone-600 inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-stone-400" />
                    {isInternationalOrder
                      ? `International Shipping (${shippingBreakdown.billableWeightKg} kg slab @ ₹${INTERNATIONAL_SHIPPING_RATE_PER_KG.toLocaleString('en-IN')}/kg)`
                      : shippingMethod === 'EXPRESS'
                      ? `Express Shipping (${shippingBreakdown.billableWeightKg} kg slab @ ₹${shippingBreakdown.ratePerKg}/kg)`
                      : `Standard Shipping (${shippingBreakdown.billableWeightKg <= 1 ? 'Up to 1 kg' : `${shippingBreakdown.billableWeightKg} kg slab`})`}
                  </span>
                  <span className="font-semibold text-stone-900 tabular-nums text-right">
                    ₹{shippingChargeINR.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex justify-between items-baseline pt-2.5 border-t border-stone-200">
                  <div>
                    <span className="text-base font-bold text-stone-950 block">Total Payable</span>
                    <span className="text-[11px] text-stone-500">
                      {isInternationalOrder
                        ? 'Destination customs & import taxes payable by customer'
                        : 'Inclusive of applicable taxes'}
                    </span>
                  </div>
                  <span className="text-xl font-bold text-stone-950 tabular-nums">
                    ₹{payableAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {isInternationalOrder && (
                <div className="mb-3.5 rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-950 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#A8520F] shrink-0" />
                    <span>International Customs &amp; Duties ({activeCountry})</span>
                  </p>
                  <p className="leading-relaxed">
                    Shipping is calculated at <strong>₹{INTERNATIONAL_SHIPPING_RATE_PER_KG.toLocaleString('en-IN')}/kg</strong> ({shippingBreakdown.billableWeightKg} kg slab). <strong>All destination customs duties, import taxes, and local clearance charges are payable directly by the customer.</strong>
                  </p>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-3.5 flex items-start gap-2 text-xs text-[#c23b22] font-medium bg-[#fef6f4] border border-[#f5c2b8] p-3 rounded-xl"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                form={`${formId}-checkout-form`}
                disabled={IS_CHECKOUT_PAUSED || isProcessing || savingAddress}
                className="w-full bg-[#A8520F] hover:bg-[#8f440b] text-white py-3.5 px-5 rounded-xl font-bold text-sm sm:text-base transition-colors shadow-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {(isProcessing || savingAddress) ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{savingAddress ? 'Saving Address…' : 'Opening Razorpay…'}</span>
                  </>
                ) : IS_CHECKOUT_PAUSED ? (
                  'Checkout Temporarily Paused'
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Pay ₹{payableAmount.toLocaleString('en-IN')} Securely</span>
                  </>
                )}
              </button>

              {isInternationalOrder && (
                <div className="mt-2.5">
                  {exportQuoteResult ? (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-2 text-emerald-950">
                      <div className="flex items-center gap-2 font-bold text-xs">
                        <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Proforma Request Logged ({exportQuoteResult.referenceId})</span>
                      </div>
                      <a
                        href={exportQuoteResult.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20ba5a] text-white py-2 px-3 rounded-lg font-bold text-xs transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Chat on WhatsApp Export Desk</span>
                      </a>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={exportQuoteSubmitting}
                      onClick={() => void handleRequestExportQuote()}
                      className="w-full border border-stone-300 bg-white hover:border-stone-900 text-stone-800 py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {exportQuoteSubmitting
                        ? 'Logging Proforma Request…'
                        : 'Prefer Bank Wire / Proforma Invoice? Request Export Quote'}
                    </button>
                  )}
                </div>
              )}

              <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-stone-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>
                  {isInternationalOrder
                    ? 'International Cards via Razorpay • DHL / FedEx Air Export'
                    : 'UPI, Cards, NetBanking & Wallets via Razorpay'}
                </span>
              </div>
            </div>

            <WhatsAppCheckoutAssistant
              itemCount={items.length}
              totalAmount={payableAmount}
              location="checkout_page"
              variant="subtle"
            />
          </aside>
        </div>
      </div>
    </main>
  )
}
