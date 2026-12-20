import type { ProductCardItem } from "@/components/ProductCard";

export type Sample = {
  id: string;
  name: string;
  image?: string | null;
  variantLabel?: string;
  price: number;
};

export const SET_SIZES = [5, 10] as const;
const isSample = (size?: string | null) => /^15\s*ml$/i.test(size?.trim() ?? "");

// Only explicit 15 ml packs. Never infer a sample from the lowest price.
export function sampleOptions(products: ProductCardItem[]): Sample[] {
  const options = new Map<string, Sample>();
  for (const p of products) {
    if (p.isQuoteOnly || p.inStock === false || (p.stock ?? 1) < 1 || (p.moq ?? 1) > 1 || options.has(p.id))
      continue;
    const variant = p.variants?.find((v) => isSample(v?.size));
    if (p.variants?.length ? !variant || variant.inStock === false : !isSample(p.packagingUnit)) continue;
    const price = variant ? Number(variant.price) : p.price;
    if (!Number.isFinite(price) || price <= 0) continue;
    options.set(p.id, {
      id: p.id,
      name: p.title,
      image: variant?.image || p.imageUrl,
      variantLabel: variant?.size,
      price,
    });
  }
  return Array.from(options.values());
}

export function toggleSample(selected: Sample[], item: Sample, size: number) {
  if (selected.some((s) => s.id === item.id)) return selected.filter((s) => s.id !== item.id);
  return selected.length < size ? [...selected, item] : selected;
}

export function sampleSubtotal(items: Sample[]) {
  return items.reduce((total, item) => total + Math.round(item.price * 100), 0) / 100;
}

// The existing cart accepts one line per request. Stop on a failure and keep
// confirmed lines out of retries. Do not submit a client-side bundle price.
export async function addSampleLines(
  items: Sample[],
  addGuest: (item: Sample) => void,
  post: typeof fetch = fetch,
) {
  const added: Sample[] = [];
  let guest = false;
  for (const item of items) {
    try {
      if (!guest) {
        const response = await post("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: item.id, quantity: 1, variantLabel: item.variantLabel }),
        });
        if (response.status === 401 && !added.length) guest = true;
        else if (!response.ok) break;
      }
      if (guest) addGuest(item);
      added.push(item);
    } catch {
      break;
    }
  }
  return added;
}
