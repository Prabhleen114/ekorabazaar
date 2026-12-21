"use client";

import { addGuestCartItem, notifyCartUpdated } from "@/lib/guest-cart";
import { openMiniCart } from "@/components/MiniCartDrawer";

export interface CartAddPayload {
  productId: string;
  quantity?: number;
  variantLabel?: string;
  title?: string;
  imageUrl?: string;
  basePrice?: number;
}

/**
 * Adds one or more items cleanly to the user's cart (API when signed in,
 * local guest cart fallback when logged out) and opens the MiniCartDrawer.
 */
export async function addItemsToCart(items: CartAddPayload[]): Promise<{ ok: boolean; error?: string }> {
  if (!items.length) return { ok: false, error: "Nothing to add" };

  for (const item of items) {
    const qty = Math.max(1, Math.floor(item.quantity ?? 1));
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: item.productId,
          quantity: qty,
          ...(item.variantLabel ? { variantLabel: item.variantLabel } : {}),
        }),
      });

      if (res.status === 401 || res.status === 403) {
        addGuestCartItem({
          productId: item.productId,
          quantity: qty,
          ...(item.variantLabel ? { variantLabel: item.variantLabel } : {}),
          title: item.title,
          imageUrl: item.imageUrl,
          basePrice: item.basePrice,
        });
        continue;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data.error || `Could not add ${item.title || item.productId}` };
      }
    } catch {
      return { ok: false, error: "Network error — please try again" };
    }
  }

  notifyCartUpdated();
  openMiniCart();
  return { ok: true };
}
