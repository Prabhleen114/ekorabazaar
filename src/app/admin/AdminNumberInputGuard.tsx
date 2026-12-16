'use client'

import { useEffect } from 'react'

/**
 * Prevents mouse-wheel scrolling from accidentally incrementing or decrementing
 * focused `<input type="number">` fields inside the admin panel.
 */
export default function AdminNumberInputGuard() {
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target instanceof HTMLInputElement &&
        target.type === 'number' &&
        document.activeElement === target
      ) {
        target.blur()
      }
    }

    document.addEventListener('wheel', handleWheel, { passive: true })
    return () => document.removeEventListener('wheel', handleWheel)
  }, [])

  return null
}
