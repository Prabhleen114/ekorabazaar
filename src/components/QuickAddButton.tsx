'use client'

import { useState } from 'react'
import Link from 'next/link'
import { openMiniCart } from '@/components/MiniCartDrawer'
import { safeSendGAEvent, trackWhatsAppClick } from '@/lib/tracking'

const CHOOSE_COLOURS_PRODUCT_IDS = new Set([
  'ed8b1494-0be9-40f4-8f8d-13de1ddfac1b',
])

export default function QuickAddButton({ productId, productName, basePrice, category, inStock = true, variantLabel, alwaysVisible = false }: { productId: string, productName?: string, basePrice?: number, category?: string, inStock?: boolean, variantLabel?: string, alwaysVisible?: boolean }) {
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const isZeroPrice = basePrice !== undefined && (isNaN(basePrice) || basePrice <= 0);
  if (!inStock || isZeroPrice) {
    const label = isZeroPrice ? "Request Quote" : "Inquire Restock";
    const msg = isZeroPrice
      ? `Hi Ekora Team, I would like a wholesale quote for: ${productName || 'Wholesale Product'} (ID: ${productId}).`
      : `Hi Ekora Team, when will ${productName || 'Wholesale Product'} (ID: ${productId}) be back in stock?`;
    return (
      <a
        href={`https://wa.me/919041500605?text=${encodeURIComponent(msg)}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => {
          e.stopPropagation();
          trackWhatsAppClick({
            location: "catalog_card_quote",
            productId,
            productName,
            category,
            customIntent: isZeroPrice ? "wholesale_quote" : "out_of_stock_inquiry",
          });
        }}
        className="mt-2 block w-full text-center text-[10px] uppercase tracking-widest py-2.5 bg-stone-100 hover:bg-stone-900 hover:text-white border border-stone-200 text-stone-700 font-semibold md:opacity-0 md:group-hover:opacity-100 transition-all"
      >
        {label}
      </a>
    );
  }

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (loading || success || isZeroPrice) return

    setLoading(true)
    setErrorMsg('')
    try {
      const { getClientAuthUser, setCachedClientAuthUser } = await import('@/lib/client-auth')
      const user = await getClientAuthUser(false, '/api/auth/me')

      if (!user) {
        const { addGuestCartItem } = await import('@/lib/guest-cart')
        addGuestCartItem({
          productId,
          quantity: 1,
          ...(variantLabel ? { variantLabel } : {}),
          title: productName,
          basePrice
        })
        safeSendGAEvent('add_to_cart', {
          currency: 'INR',
          value: basePrice || 0,
          items: [{ item_id: productId, item_name: productName, item_category: category, price: basePrice || 0, quantity: 1 }],
        })
        setSuccess(true)
        openMiniCart()
        setTimeout(() => setSuccess(false), 2000)
        return
      }

      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, quantity: 1, ...(variantLabel ? { variantLabel } : {}) })
      })

      if (res.status === 401 || res.status === 403) {
        setCachedClientAuthUser(null)
        const { addGuestCartItem } = await import('@/lib/guest-cart')
        addGuestCartItem({
          productId,
          quantity: 1,
          ...(variantLabel ? { variantLabel } : {}),
          title: productName,
          basePrice
        })
        safeSendGAEvent('add_to_cart', {
          currency: 'INR',
          value: basePrice || 0,
          items: [{ item_id: productId, item_name: productName, item_category: category, price: basePrice || 0, quantity: 1 }],
        })
        setSuccess(true)
        openMiniCart()
        setTimeout(() => setSuccess(false), 2000)
        return
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to add to cart')
      }

      const { notifyCartUpdated } = await import('@/lib/guest-cart')
      notifyCartUpdated({ source: 'server', skipDrawerReload: true })
      safeSendGAEvent('add_to_cart', {
        currency: 'INR',
        value: basePrice || 0,
        items: [{ item_id: productId, item_name: productName, item_category: category, price: basePrice || 0, quantity: 1 }],
      })
      setSuccess(true)
      openMiniCart()
      setTimeout(() => setSuccess(false), 2000)

    } catch (err) {
      console.error(err)
      setErrorMsg(err instanceof Error ? err.message : 'Unable to add')
      setTimeout(() => setErrorMsg(''), 3000)
    } finally {
      setLoading(false)
    }
  }

  if (CHOOSE_COLOURS_PRODUCT_IDS.has(String(productId))) {
    return (
      <Link
        href={`/products/${productId}`}
        onClick={(e) => e.stopPropagation()}
        className={`mt-2 block w-full text-center text-[10px] uppercase tracking-widest py-2.5 bg-stone-900 text-white hover:bg-stone-800 transition-all cursor-pointer ${
          alwaysVisible ? 'opacity-100 rounded-lg' : 'md:opacity-0 md:group-hover:opacity-100'
        }`}
      >
        Choose Colours
      </Link>
    );
  }

  return (
    <button
      onClick={handleAddToCart}
      disabled={loading}
      className={`mt-2 w-full text-[10px] uppercase tracking-widest py-2.5 transition-all cursor-pointer ${
        alwaysVisible ? 'opacity-100 rounded-lg' : 'md:opacity-0 md:group-hover:opacity-100'
      } ${
        success ? 'bg-emerald-600 text-white' : errorMsg ? 'bg-red-600 text-white' : 'bg-stone-900 text-white hover:bg-stone-800'
      }`}
    >
      {loading ? 'Adding...' : success ? 'Added ✓' : errorMsg ? errorMsg : 'Add to Cart'}
    </button>
  )
}
