export interface GuestCartItem {
  productId: string;
  quantity: number;
  variantLabel?: string;
  // Snapshot for UX while logged out
  title?: string;
  imageUrl?: string;
  basePrice?: number;
}

const STORAGE_KEY = 'ekora_guest_cart';

export function getGuestCart(): GuestCartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    const parsed = data ? JSON.parse(data) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(i => i && i.productId && (i.basePrice === undefined || i.basePrice > 0));
  } catch (e) {
    console.error('Failed to parse guest cart', e);
    return [];
  }
}

export interface CartUpdatedEventDetail {
  count?: number;
  source?: 'guest' | 'server' | 'drawer' | 'cart-page' | 'clear';
  skipDrawerReload?: boolean;
}

export function getGuestCartCount(items: GuestCartItem[] = getGuestCart()): number {
  return items.reduce((acc, item) => acc + (Number(item?.quantity) || 0), 0);
}

export function notifyCartUpdated(detail?: CartUpdatedEventDetail) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('cart-updated', { detail }));
  }
}

export function saveGuestCart(items: GuestCartItem[], source: CartUpdatedEventDetail['source'] = 'guest') {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  notifyCartUpdated({ count: getGuestCartCount(items), source });
}

function sameCartEntry(a: GuestCartItem, b: { productId: string; variantLabel?: string }): boolean {
  return (
    a.productId === b.productId &&
    (a.variantLabel || '') === (b.variantLabel || '')
  );
}

export function addGuestCartItem(item: GuestCartItem) {
  if (!item || !item.productId) return;
  if (typeof item.basePrice === 'number' && item.basePrice <= 0) return;
  const cart = getGuestCart();
  const existingIndex = cart.findIndex(i => sameCartEntry(i, item));
  if (existingIndex >= 0) {
    cart[existingIndex].quantity += item.quantity;
    // update snapshot info
    cart[existingIndex].title = item.title || cart[existingIndex].title;
    cart[existingIndex].imageUrl = item.imageUrl || cart[existingIndex].imageUrl;
    cart[existingIndex].basePrice = item.basePrice || cart[existingIndex].basePrice;
  } else {
    cart.push(item);
  }
  saveGuestCart(cart);
}

export function updateGuestCartItemQty(productId: string, quantity: number, variantLabel?: string) {
  const cart = getGuestCart();
  const existing = variantLabel !== undefined
    ? cart.find(i => sameCartEntry(i, { productId, variantLabel }))
    : cart.find(i => i.productId === productId);
  if (existing && quantity > 0) {
    existing.quantity = quantity;
    saveGuestCart(cart);
  }
}

export function removeGuestCartItem(productId: string, variantLabel?: string) {
  const cart = getGuestCart().filter(i =>
    variantLabel !== undefined
      ? !sameCartEntry(i, { productId, variantLabel })
      : i.productId !== productId
  );
  saveGuestCart(cart);
}

export function clearGuestCart() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  notifyCartUpdated({ count: 0, source: 'clear' });
}
