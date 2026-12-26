"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Plus, RotateCcw, Search, ShoppingBag, Sparkles, X } from "lucide-react";
import { SampleBottleArt } from "@/components/StudioLineArt";
import {
  SAMPLE_PACK_OFFERINGS,
  formatSampleSelectionLabel,
  type EligibleSampleOil,
  type SampleScentFamily,
} from "@/lib/studio-offerings-shared";
import { addItemsToCart } from "@/lib/cart-actions";

const FAMILY_META: Record<
  "all" | "best" | SampleScentFamily,
  { label: string; tint: string }
> = {
  all: { label: "All Scents", tint: "#6E3B18" },
  best: { label: "Best Sellers", tint: "#A8520F" },
  woody: { label: "Woody & Oud", tint: "#5C3A21" },
  fresh: { label: "Fresh & Aqua", tint: "#3A5A56" },
  floral: { label: "Floral", tint: "#7A3E4E" },
  sweet: { label: "Sweet & Bakery", tint: "#8C4A22" },
};

export default function SamplePackBuilder({ oils }: { oils: EligibleSampleOil[] }) {
  const [tier, setTier] = useState<5 | 10>(5);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [familyFilter, setFamilyFilter] = useState<"all" | "best" | SampleScentFamily>("all");
  const [targetApplication, setTargetApplication] = useState<string>("Fine Perfumes / Spray");
  const [monthlyVolume, setMonthlyVolume] = useState<string>("Pilot (50–250 units/mo)");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pack = SAMPLE_PACK_OFFERINGS[tier];
  const isFull = selectedIds.length >= tier;
  const remaining = Math.max(0, tier - selectedIds.length);
  const progressPct = Math.min(100, Math.round((selectedIds.length / tier) * 100));

  const oilById = useMemo(() => new Map(oils.map((o) => [o.id, o])), [oils]);
  const selectedOils = useMemo(
    () => selectedIds.map((id) => oilById.get(id)).filter((x): x is EligibleSampleOil => Boolean(x)),
    [selectedIds, oilById]
  );

  const filteredOils = useMemo(() => {
    const q = query.trim().toLowerCase();
    return oils.filter((o) => {
      if (familyFilter === "best" && !o.isBestSeller) return false;
      if (familyFilter !== "all" && familyFilter !== "best" && o.family !== familyFilter) return false;
      if (!q) return true;
      return o.name.toLowerCase().includes(q) || o.shortName.toLowerCase().includes(q) || o.family.includes(q);
    });
  }, [oils, familyFilter, query]);

  const switchTier = (nextTier: 5 | 10) => {
    setTier(nextTier);
    setAdded(false);
    setErrorMsg(null);
    if (selectedIds.length > nextTier) {
      setSelectedIds((prev) => prev.slice(0, nextTier));
    }
  };

  const toggleSelect = (id: string) => {
    setAdded(false);
    setErrorMsg(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= tier) return prev;
      return [...prev, id];
    });
  };

  const surpriseFill = () => {
    if (remaining <= 0) return;
    const pool = oils.filter((o) => !selectedIds.includes(o.id));
    const picks = [...pool.filter((o) => o.isBestSeller), ...pool.filter((o) => !o.isBestSeller)].slice(0, remaining);
    setSelectedIds((prev) => [...prev, ...picks.map((p) => p.id)].slice(0, tier));
    setAdded(false);
  };

  const handleAddBundleToCart = async () => {
    if (selectedOils.length !== tier || adding) return;
    setAdding(true);
    setErrorMsg(null);
    const label = formatSampleSelectionLabel(tier, selectedOils, {
      application: targetApplication,
      monthlyVolume,
    });
    const result = await addItemsToCart([
      {
        productId: pack.id,
        quantity: 1,
        variantLabel: label,
        title: pack.title,
        imageUrl: "/og-image.jpg",
        basePrice: pack.priceINR,
      },
    ]);
    setAdding(false);
    if (!result.ok) {
      setErrorMsg(result.error || "Could not add sample pack to cart");
      return;
    }
    setAdded(true);
  };

  return (
    <div className="bg-[#FAF8F5] min-h-screen pb-24">
      <div className="max-w-7xl mx-auto px-4 md:px-6 pt-5 pb-4">
        {/* Ultra-brief Header (instant visibility!) */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#181715] m-0">
            Fragrance Oils
          </h1>
          <Link
            href="/shop?category=Fragrance%20Oils"
            className="text-xs font-semibold text-[#4A4742] underline underline-offset-4 hover:text-[#A8520F]"
          >
            Full catalogue &rarr;
          </Link>
        </div>

        {/* ── STICKY INTERACTIVE TRACKER BAR ── */}
        <div className="sticky top-[68px] md:top-[64px] z-30 rounded-2xl border border-[#E2DDD3] bg-white/95 backdrop-blur-sm shadow-sm px-4 py-3 sm:px-5 sm:py-3.5 mb-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Left: Title + Bottle Slot Tracker */}
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-serif text-base sm:text-lg font-bold text-[#181715]">
                  Build a sample set
                </span>
                <span className="text-xs text-[#78746D]">
                  15 ml glass bottles ·{" "}
                  <strong className="text-emerald-700">
                    Save ₹{pack.savingsINR}
                  </strong>{" "}
                  <span className="line-through text-stone-400">₹{pack.compareAtINR.toLocaleString("en-IN")}</span>
                </span>
              </div>

              {/* Interactive Slot Pips */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {Array.from({ length: tier }).map((_, idx) => {
                    const oil = selectedOils[idx];
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!oil}
                        onClick={() => oil && toggleSelect(oil.id)}
                        title={oil ? `Remove ${oil.shortName}` : `Slot ${idx + 1} empty`}
                        className={`h-7 min-w-[28px] px-2 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition-all ${
                          oil
                            ? "border-[#C46B2D] bg-amber-50 text-[#A8520F] hover:bg-red-50 hover:border-red-300 hover:text-red-700 cursor-pointer"
                            : "border-dashed border-stone-300 bg-[#FAF8F5] text-stone-400 cursor-default"
                        }`}
                      >
                        {oil ? (
                          <>
                            <span className="max-w-[78px] truncate">{oil.shortName}</span>
                            <X className="w-2.5 h-2.5 shrink-0" />
                          </>
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] font-semibold text-[#4A4742]">
                  {isFull ? (
                    <span className="text-emerald-700">All {tier} picked — ready!</span>
                  ) : (
                    `${selectedIds.length} of ${tier} · Pick ${remaining} more`
                  )}
                </span>
              </div>

              {/* Project Application & Monthly Volume Capture */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-w-xl">
                <div className="flex items-center gap-2">
                  <label htmlFor="sample-app-select" className="text-[11px] font-semibold text-[#4A4742] whitespace-nowrap">
                    Application:
                  </label>
                  <select
                    id="sample-app-select"
                    value={targetApplication}
                    onChange={(e) => setTargetApplication(e.target.value)}
                    className="w-full rounded-lg border border-[#E2DDD3] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#181715]"
                  >
                    <option value="Fine Perfumes / Spray">Fine Perfumes / Spray</option>
                    <option value="Soy & Container Candles">Soy &amp; Container Candles</option>
                    <option value="Soap, Lotion & Skincare">Soap, Lotion &amp; Skincare</option>
                    <option value="Ready-to-Fill Attars">Ready-to-Fill Attars</option>
                    <option value="Car & Reed Diffusers">Car &amp; Reed Diffusers</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="sample-volume-select" className="text-[11px] font-semibold text-[#4A4742] whitespace-nowrap">
                    Monthly Volume:
                  </label>
                  <select
                    id="sample-volume-select"
                    value={monthlyVolume}
                    onChange={(e) => setMonthlyVolume(e.target.value)}
                    className="w-full rounded-lg border border-[#E2DDD3] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#181715]"
                  >
                    <option value="Trial (< 50 units/mo)">Trial (&lt; 50 units/mo)</option>
                    <option value="Pilot (50–250 units/mo)">Pilot (50–250 units/mo)</option>
                    <option value="Scale (250–1,000+ units/mo)">Scale (250–1,000+ units/mo)</option>
                  </select>
                </div>
              </div>

              {/* Smooth Progress Bar */}
              <div className="w-full max-w-md h-1.5 rounded-full bg-[#EFEBE3] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${progressPct}%`,
                    background: isFull ? "#059669" : "#C46B2D",
                  }}
                />
              </div>
            </div>

            {/* Right: Tier Toggle Pills + Unlocked Add to Cart Button */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {([5, 10] as const).map((n) => {
                  const opt = SAMPLE_PACK_OFFERINGS[n];
                  const active = tier === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => switchTier(n)}
                      className={`relative rounded-xl border-2 px-3 py-1.5 text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#C46B2D] bg-amber-50/70"
                          : "border-[#E2DDD3] bg-white hover:border-[#C46B2D]/60"
                      }`}
                    >
                      {n === 10 && (
                        <span className="absolute -top-2 right-1.5 rounded-full bg-[#181715] px-1.5 py-0.2 text-[8px] font-bold uppercase tracking-wider text-[#F3C48F]">
                          Best Value
                        </span>
                      )}
                      <span className="block text-xs font-bold text-[#181715] leading-tight">
                        {n} oils
                      </span>
                      <span className="block font-mono text-[11px] font-semibold text-[#A8520F] leading-tight">
                        ₹{opt.priceINR}
                      </span>
                    </button>
                  );
                })}
              </div>

              {isFull ? (
                <button
                  type="button"
                  onClick={handleAddBundleToCart}
                  disabled={adding}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-wider text-white shadow-md transition-all cursor-pointer ${
                    added ? "bg-emerald-600" : "bg-[#C46B2D] hover:bg-[#A3521D]"
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {adding
                      ? "Adding..."
                      : added
                        ? "Added to Cart ✓"
                        : `Add ${tier} Samples · ₹${pack.priceINR}`}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={surpriseFill}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#181715]/20 bg-[#FAF8F5] hover:border-[#C46B2D] px-3.5 py-2.5 text-xs font-semibold text-[#181715] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#A8520F]" />
                  <span>Fill {remaining} Best Sellers</span>
                </button>
              )}
            </div>
          </div>

          {/* Smart AOV Upgrade Nudge when 5/5 picked */}
          {tier === 5 && isFull && (
            <div className="mt-2.5 pt-2.5 border-t border-[#EFEBE3] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#4A4742]">
                <Sparkles className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-[#A8520F]" />
                Upgrade to <strong>10 oils for ₹840</strong> — only <strong>₹396 more</strong> for 5 extra bottles (₹84/bottle, save ₹250)!
              </span>
              <button
                type="button"
                onClick={() => switchTier(10)}
                className="font-bold text-[#A8520F] hover:underline cursor-pointer shrink-0"
              >
                Upgrade to 10 &rarr;
              </button>
            </div>
          )}

          {errorMsg && (
            <p className="mt-2 text-xs font-semibold text-red-700 m-0">{errorMsg}</p>
          )}
        </div>

        {/* ── COMPACT FILTER & SEARCH ROW ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(Object.keys(FAMILY_META) as Array<"all" | "best" | SampleScentFamily>).map((k) => {
              const active = familyFilter === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFamilyFilter(k)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#181715] border-[#181715] text-white"
                      : "bg-white border-[#E2DDD3] text-[#4A4742] hover:border-[#C46B2D]"
                  }`}
                >
                  {FAMILY_META[k].label}
                </button>
              );
            })}
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setAdded(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium text-stone-500 hover:text-stone-900 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[11px] text-[#78746D] hidden md:inline">
              {filteredOils.length} fragrances · 15 ml
            </span>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a fragrance"
                className="w-full rounded-xl border border-[#E2DDD3] bg-white pl-8 pr-3 py-2 text-xs text-[#181715] placeholder:text-stone-400 focus:outline-none focus:border-[#C46B2D]"
              />
            </div>
          </div>
        </div>

        {/* ── SELECTION GRID (Select Only — NO Individual Add-to-Cart!) ── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {filteredOils.map((oil) => {
            const isSelected = selectedIds.includes(oil.id);
            const dimmed = isFull && !isSelected;
            const tint = FAMILY_META[oil.family].tint;
            const tier50 = oil.scaleTiers?.find((t) => /50\s*ml/i.test(t.size));
            const tier100 = oil.scaleTiers?.find((t) => /100\s*ml/i.test(t.size));

            return (
              <div
                key={oil.id}
                className={`rounded-2xl border-2 bg-white overflow-hidden flex flex-col transition-all ${
                  isSelected
                    ? "border-[#C46B2D] shadow-sm"
                    : dimmed
                      ? "border-[#EFEBE3] opacity-55"
                      : "border-[#E8E2D9] hover:border-[#C46B2D]/70"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleSelect(oil.id)}
                  disabled={dimmed}
                  aria-pressed={isSelected}
                  className={`group text-left flex flex-col flex-1 w-full ${
                    dimmed ? "cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  {/* Minimalist Human Line-Art Bottle Stage */}
                  <div className="relative w-full aspect-[4/3.6] bg-[#FAF7F2] flex items-center justify-center p-2">
                    <span className="absolute top-2 left-2 rounded-full bg-white/95 border border-[#E2DDD3] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-stone-700">
                      {oil.gradeType || "Concentrate"}
                    </span>
                    {oil.isBestSeller && !dimmed && (
                      <span className="absolute top-2 right-2 rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#A8520F]">
                        Top
                      </span>
                    )}
                    <SampleBottleArt tint={tint} dimmed={dimmed} className="w-16 h-24 sm:w-[70px] sm:h-[100px]" />
                  </div>

                  {/* Card Copy + Select Indicator */}
                  <div className="p-2.5 flex flex-col flex-1 w-full bg-white">
                    <span className="text-[10px] font-mono text-stone-400 mb-0.5">ID: {oil.id}</span>
                    <span
                      className={`text-xs font-medium leading-snug line-clamp-2 min-h-[2rem] mb-2 ${
                        dimmed ? "text-stone-400" : "text-[#181715]"
                      }`}
                    >
                      {oil.shortName}
                    </span>
                    <div className="mt-auto flex items-center justify-between pt-1 border-t border-[#F4F0E8]">
                      <span className={`font-mono text-xs font-bold ${dimmed ? "text-stone-400" : "text-[#181715]"}`}>
                        15 ml ₹{oil.priceINR}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isSelected
                            ? "text-[#C46B2D]"
                            : dimmed
                              ? "text-stone-300"
                              : "text-[#4A4742] group-hover:text-[#C46B2D]"
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Selected</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Select</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </button>
                {(tier50 || tier100) && (
                  <div className="px-2.5 pb-2 pt-1 bg-[#FAF8F5] border-t border-[#F4F0E8] flex items-center justify-between gap-1 text-[10px]">
                    <span className="text-stone-500">Scale:</span>
                    <div className="flex items-center gap-1.5 font-mono font-semibold">
                      {tier50 && (
                        <Link href={`/products/${oil.id}`} className="text-[#A8520F] hover:underline">
                          50ml ₹{tier50.price}
                        </Link>
                      )}
                      {tier100 && (
                        <Link href={`/products/${oil.id}`} className="text-stone-700 hover:underline">
                          100ml ₹{tier100.price}
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {filteredOils.length === 0 && (
          <div className="mt-8 rounded-2xl border border-dashed border-[#DCD6CB] bg-white p-10 text-center text-sm text-[#78746D]">
            No fragrances matched &ldquo;{query}&rdquo;.{" "}
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFamilyFilter("all");
              }}
              className="font-bold text-[#A8520F] underline cursor-pointer"
            >
              Show all
            </button>
          </div>
        )}
      </div>

      {/* Bottom Floating Checkout Pill on Mobile when Complete */}
      {isFull && (
        <div className="fixed bottom-4 inset-x-4 z-40 sm:hidden">
          <button
            type="button"
            onClick={handleAddBundleToCart}
            disabled={adding}
            className="w-full rounded-2xl bg-[#C46B2D] hover:bg-[#A3521D] text-white py-3.5 px-5 text-sm font-bold shadow-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {adding ? "Adding..." : added ? "Added ✓" : `Add ${tier} Samples to Cart — ₹${pack.priceINR}`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
