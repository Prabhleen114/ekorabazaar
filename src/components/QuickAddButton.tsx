'use client'

import { useState } from 'react'
import { sendGAEvent } from '@next/third-parties/google'
import { openMiniCart } from '@/components/MiniCartDrawer'
import { trackWhatsAppClick } from '@/lib/tracking'

export default function QuickAddButton({ productId, productName, basePrice, category, inStock = true, variantLabel }: { productId: string, productName?: string, basePrice?: number, category?: string, inStock?: boolean, variantLabel?: string }) {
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
        className="block w-full rounded-md text-center text-xs font-[system-ui] py-3 bg-stone-100 hover:bg-stone-900 hover:text-white border border-stone-200 text-stone-700 font-semibold focus-visible:ring-2 focus-visible:ring-[#A8520F] transition-all"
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
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, quantity: 1, ...(variantLabel ? { variantLabel } : {}) })
      })

      if (res.status === 401 || res.status === 403) {
        const { addGuestCartItem } = await import('@/lib/guest-cart')
        addGuestCartItem({
          productId,
          quantity: 1,
          ...(variantLabel ? { variantLabel } : {}),
          title: productName,
          basePrice
        })
        const { notifyCartUpdated } = await import('@/lib/guest-cart')
        notifyCartUpdated()
        sendGAEvent('event', 'add_to_cart', {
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
      notifyCartUpdated()
      sendGAEvent('event', 'add_to_cart', {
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

  return (
    <button
      type="button"
      onClick={handleAddToCart}
      disabled={loading || success}
      aria-label={productName && !loading && !success && !errorMsg ? `Add ${productName} to cart` : undefined}
      className={`w-full rounded-md text-[13px] font-[system-ui] font-medium py-2.5 min-h-11 transition-all focus-visible:ring-2 focus-visible:ring-[#A8520F] ${
        success ? 'bg-emerald-600 text-white' : errorMsg ? 'bg-red-600 text-white' : 'bg-white text-stone-900 border border-stone-300 hover:bg-stone-900 hover:text-white'
      }`}
    >
      {loading ? 'Adding...' : success ? 'Added ✓' : errorMsg ? errorMsg : 'Add to Cart'}
    </button>
  )
}
