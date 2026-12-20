"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, Plus, X } from "lucide-react";
import { sendGAEvent } from "@next/third-parties/google";
import ProductImageClient from "@/components/ProductImageClient";
import { openMiniCart } from "@/components/MiniCartDrawer";
import { addGuestCartItem, notifyCartUpdated } from "@/lib/guest-cart";
import {
  SET_SIZES,
  addSampleLines,
  sampleSubtotal,
  toggleSample,
  type Sample,
} from "@/lib/fragrance-samples";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
});

export default function FragranceSamples({ options, children }: { options: Sample[]; children: ReactNode }) {
  const [size, setSize] = useState<number | null>(null);
  const [selected, setSelected] = useState<Sample[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const lock = useRef(false);
  const sizes = SET_SIZES.filter((count) => options.length >= count);
  const byPrice = [...options].sort((a, b) => a.price - b.price);
  const variablePrice = byPrice[0]?.price !== byPrice[byPrice.length - 1]?.price;
  const remaining = (size ?? 0) - selected.length - confirmed.length;
  const filtered = options.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));

  function choose(count: number | null) {
    if (lock.current) return;
    if (count !== null && selected.length + confirmed.length > count) {
      setMessage("Remove some oils before choosing a smaller set.");
      return;
    }
    setMessage("");
    setSize(count);
    setQuery("");
  }

  async function addSet() {
    if (lock.current || !size || remaining || !selected.length) return;
    lock.current = true;
    setPending(true);
    setMessage("");
    try {
      const added = await addSampleLines(selected, (item) =>
        addGuestCartItem({
          productId: item.id,
          quantity: 1,
          variantLabel: item.variantLabel,
          title: item.name,
          imageUrl: item.image ?? undefined,
          basePrice: item.price,
        }),
      );
      const ids = added.map((item) => item.id);
      if (added.length !== selected.length) {
        setConfirmed([...confirmed, ...ids]);
        setSelected(selected.slice(ids.length));
        setMessage("Some items could not be confirmed. Check your cart before retrying the remaining oils.");
      } else {
        setSelected([]);
        setConfirmed([]);
        setQuery("");
        setMessage(`${size} oils added to your cart.`);
      }
      if (added.length) {
        notifyCartUpdated();
        if (added.length === selected.length) openMiniCart();
        sendGAEvent("event", "add_to_cart", {
          currency: "INR",
          value: sampleSubtotal(added),
          items: added.map((item) => ({
            item_id: item.id,
            item_name: item.name,
            item_variant: item.variantLabel,
            item_category: "Fragrance Oils",
            price: item.price,
            quantity: 1,
          })),
        });
      }
    } finally {
      setPending(false);
      lock.current = false;
    }
  }

  if (!sizes.length)
    return (
      <>
        <p id="samples" className="mb-5 text-sm">
          Need trial quantities?{" "}
          <a
            className="underline underline-offset-4"
            href="https://wa.me/919041500605?text=Please%20share%20available%20fragrance%20oil%20samples"
          >
            Ask about sample availability
          </a>
        </p>
        {children}
      </>
    );

  return (
    <>
      <section id="samples" aria-label="Fragrance sample sets" className="scroll-mt-36 mb-4 font-[system-ui]">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5 bg-white border border-brand-linen rounded-lg">
          <div>
            <h2 className="font-serif text-xl font-bold">Build a sample set</h2>
            <p className="text-sm text-stone-600 mt-1">
              One 15 ml bottle per fragrance. Each oil is priced separately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {sizes.map((count) => (
              <button
                key={count}
                type="button"
                disabled={pending}
                aria-pressed={size === count}
                onClick={() => choose(count)}
                className="border border-stone-300 rounded-md px-4 py-2 min-h-11 text-sm font-medium aria-pressed:border-[#A8520F] aria-pressed:bg-orange-50 aria-pressed:text-[#873d09] hover:border-[#A8520F]"
              >
                <span className="block">{count} oils</span>
                <span className="block text-xs tabular-nums">
                  {variablePrice && options.length > count ? "From " : ""}
                  {currency.format(sampleSubtotal(byPrice.slice(0, count)))}
                </span>
              </button>
            ))}
            {size && (
              <button
                type="button"
                disabled={pending}
                onClick={() => choose(null)}
                className="text-sm underline underline-offset-4 p-2"
              >
                Full catalogue
              </button>
            )}
          </div>
        </div>
        {size && (
          <>
            <div className="flex flex-wrap gap-3 justify-between items-center my-4">
              <label className="text-sm font-medium" htmlFor="oil-search">
                {filtered.length} fragrances · 15 ml
              </label>
              <input
                id="oil-search"
                type="search"
                value={query}
                placeholder="Find a fragrance"
                aria-label="Find a fragrance"
                onChange={(e) => setQuery(e.target.value)}
                className="bg-white border border-stone-300 rounded-md py-2 px-3 w-full sm:w-64"
              />
            </div>
            {!filtered.length && (
              <button type="button" className="mb-6 underline" onClick={() => setQuery("")}>
                No matches. Show all oils
              </button>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-3">
              {filtered.map((item) => {
                const picked = selected.some((s) => s.id === item.id);
                const done = confirmed.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={picked}
                    disabled={pending || done || (!picked && !remaining)}
                    onClick={() => {
                      setSelected(toggleSample(selected, item, size));
                      setMessage("");
                    }}
                    className="scroll-my-48 text-left rounded-lg overflow-hidden bg-white flex flex-col min-w-0 border border-brand-linen enabled:hover:border-[#A8520F] aria-pressed:border-[#A8520F] aria-pressed:ring-1 aria-pressed:ring-[#A8520F] disabled:opacity-60"
                  >
                    <span className="relative block overflow-hidden aspect-[3/2] w-full bg-[#F6F3EF]">
                      <ProductImageClient src={item.image} alt="" sizes="(max-width: 640px) 45vw, 210px" />
                    </span>
                    <span className="p-3 text-sm font-medium leading-snug line-clamp-3">{item.name}</span>
                    <span className="mt-auto w-full px-3 pb-3 flex justify-between items-center gap-1 text-sm font-semibold tabular-nums">
                      {currency.format(item.price)}
                      {done ? (
                        "In cart"
                      ) : picked ? (
                        <Check aria-hidden className="size-5 text-[#A8520F]" />
                      ) : (
                        <Plus className="size-5" aria-hidden />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="sticky bottom-0 z-20 mt-4 bg-[#211d19] text-white p-3 sm:p-4 rounded-lg shadow-lg pb-safe">
              <div className="flex flex-wrap items-center gap-3 justify-between">
                <div aria-live="polite" className="text-sm font-medium tabular-nums">
                  {size - remaining} of {size} selected
                  {confirmed.length > 0 && ` · ${confirmed.length} already added`}
                </div>
                <button
                  type="button"
                  onClick={addSet}
                  disabled={pending || remaining !== 0}
                  className="rounded-md min-h-11 px-4 bg-[#FFF7EF] text-stone-900 text-sm font-semibold disabled:bg-stone-200 w-full sm:w-auto"
                >
                  {pending
                    ? "Adding…"
                    : remaining
                      ? `Choose ${remaining} more`
                      : confirmed.length
                        ? "Add remaining oils"
                        : "Add set to cart"}{" "}
                  · {currency.format(sampleSubtotal(selected))}
                </button>
              </div>
              {!!selected.length && (
                <div className="flex overflow-x-auto gap-2 mt-2 hide-scrollbar">
                  {selected.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={pending}
                      aria-label={`Remove ${item.name}`}
                      onClick={() => {
                        setSelected(toggleSample(selected, item, size));
                        setMessage("");
                      }}
                      className="flex shrink-0 gap-2 items-center rounded border border-stone-500 px-2 py-1.5 text-xs"
                    >
                      {item.name}
                      <X aria-hidden className="size-4" />
                    </button>
                  ))}
                </div>
              )}
              {confirmed.length > 0 && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setConfirmed([]);
                    setSelected([]);
                    setQuery("");
                    setMessage("Selection cleared. Items already in your cart are unchanged.");
                  }}
                  className="text-sm underline mt-2"
                >
                  Start a new selection
                </button>
              )}
              <div role="status" className="text-sm">
                {message && (
                  <p className="pt-2">
                    {message}{" "}
                    <Link href="/cart" className="underline">
                      View cart
                    </Link>
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </section>
      {!size && children}
    </>
  );
}
