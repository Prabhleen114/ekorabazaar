'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { ShoppingBag } from 'lucide-react'
import { getGuestCart, getGuestCartCount, type CartUpdatedEventDetail } from '@/lib/guest-cart'
import { openMiniCart } from '@/components/MiniCartDrawer'
import { getClientAuthUser } from '@/lib/client-auth'

export default function CartIcon() {
  const [count, setCount] = useState(0)
  const [isBumping, setIsBumping] = useState(false)
  const prevCount = useRef(0)
  const bumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const applyCount = (newCount: number) => {
    setCount(newCount)
    if (newCount > prevCount.current) {
      setIsBumping(true)
      if (bumpTimerRef.current) clearTimeout(bumpTimerRef.current)
      bumpTimerRef.current = setTimeout(() => setIsBumping(false), 600)
    }
    prevCount.current = newCount
  }

  const fetchCartCount = async () => {
    try {
      let newCount = 0;
      const user = await getClientAuthUser(false, '/api/auth/me')
      if (!user) {
        newCount = getGuestCartCount(getGuestCart())
      } else {
        const res = await fetch('/api/cart')
        if (res.status === 401 || res.status === 403) {
          newCount = getGuestCartCount(getGuestCart())
        } else if (res.ok) {
          const data = await res.json()
          newCount = (data.items || []).reduce((acc: number, item: any) => acc + item.quantity, 0)
        }
      }
      applyCount(newCount)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    fetchCartCount()

    // Single canonical listener with 0-RTT badge updates when event carries exact count
    const handleCartUpdate = (e: Event) => {
      const detail = (e as CustomEvent<CartUpdatedEventDetail>)?.detail
      if (typeof detail?.count === 'number') {
        applyCount(detail.count)
        return
      }
      setIsBumping(true)
      if (bumpTimerRef.current) clearTimeout(bumpTimerRef.current)
      bumpTimerRef.current = setTimeout(() => setIsBumping(false), 600)
      fetchCartCount()
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'ekora_guest_cart') {
        applyCount(getGuestCartCount(getGuestCart()))
      }
    }

    window.addEventListener('cart-updated', handleCartUpdate)
    window.addEventListener('storage', handleStorage)

    return () => {
      window.removeEventListener('cart-updated', handleCartUpdate)
      window.removeEventListener('storage', handleStorage)
      if (bumpTimerRef.current) clearTimeout(bumpTimerRef.current)
    }
  }, [])

  return (
    <Link 
      href="/cart"
      aria-label={`Shopping cart, ${count} items`}
      className={`relative p-1.5 sm:p-2 text-brand-charcoal hover:text-brand-orange transition-all duration-300 flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-brand-orange focus:ring-offset-2 rounded-full cursor-pointer ${
        isBumping ? 'scale-115 text-brand-orange' : 'scale-100'
      }`}
    >
      <ShoppingBag className={`w-5 h-5 sm:w-6 sm:h-6 transition-transform ${isBumping ? 'rotate-6' : ''}`} />
      {count > 0 && (
        <span className={`absolute top-0 right-0 bg-brand-orange text-white text-[10px] font-bold min-w-4 h-4 px-0.5 rounded-full flex items-center justify-center translate-x-0.5 -translate-y-0.5 shadow-sm transition-transform duration-300 ${
          isBumping ? 'scale-135 animate-bounce' : 'scale-100'
        }`}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
