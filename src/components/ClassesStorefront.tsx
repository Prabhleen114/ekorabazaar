"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  STUDIO_CLASSES,
  STUDIO_SUPPLY_KITS,
  type ClassSlotOption,
  type StudioClassOffering,
  type StudioSupplyKitOffering,
} from "@/lib/studio-offerings-shared";
import { ClassLineArt } from "@/components/StudioLineArt";
import { addItemsToCart } from "@/lib/cart-actions";

export default function ClassesStorefront() {
  const [selectedSlots, setSelectedSlots] = useState<Record<string, ClassSlotOption>>({});
  const [openSlotPickerId, setOpenSlotPickerId] = useState<string | null>(null);
  const [slotWarningId, setSlotWarningId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const flashDone = (key: string) => {
    setDoneKey(key);
    setTimeout(() => setDoneKey((prev) => (prev === key ? null : prev)), 2200);
  };

  const handleSelectSlot = (classId: string, slot: ClassSlotOption) => {
    setSelectedSlots((prev) => ({ ...prev, [classId]: slot }));
    setSlotWarningId((prev) => (prev === classId ? null : prev));
    setOpenSlotPickerId(null);
  };

  const handleBookClass = async (cls: StudioClassOffering, includeKit = false) => {
    const slot = selectedSlots[cls.id];
    if (!slot) {
      setOpenSlotPickerId(cls.id);
      setSlotWarningId(cls.id);
      return;
    }

    const key = includeKit ? `combo-${cls.id}` : cls.id;
    setBusyKey(key);
    setErrorMsg(null);

    const payload = [
      {
        productId: cls.id,
        quantity: 1,
        variantLabel: `Slot: ${slot.label}`,
        title: cls.title,
        imageUrl: "/images/candle_making_process.jpg",
        basePrice: cls.priceINR,
      },
    ];

    if (includeKit) {
      const kit = STUDIO_SUPPLY_KITS.find((k) => k.id === cls.matchingKitId);
      if (kit) {
        payload.push({
          productId: kit.id,
          quantity: 1,
          variantLabel: "Supply Kit Only (Materials Shipped)",
          title: kit.title,
          imageUrl: "/images/candle_making_process.jpg",
          basePrice: kit.priceINR,
        });
      }
    }

    const result = await addItemsToCart(payload);
    setBusyKey(null);
    if (!result.ok) {
      setErrorMsg(result.error || "Unable to add to cart");
      return;
    }
    flashDone(key);
  };

  const handleBuyKit = async (kit: StudioSupplyKitOffering) => {
    setBusyKey(kit.id);
    setErrorMsg(null);
    const result = await addItemsToCart([
      {
        productId: kit.id,
        quantity: 1,
        variantLabel: "Supply Kit Only (Materials Shipped)",
        title: kit.title,
        imageUrl: "/images/candle_making_process.jpg",
        basePrice: kit.priceINR,
      },
    ]);
    setBusyKey(null);
    if (!result.ok) {
      setErrorMsg(result.error || "Unable to add kit to cart");
      return;
    }
    flashDone(kit.id);
  };

  return (
    <>
      {errorMsg && (
        <div
          role="alert"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 shadow-lg flex items-center gap-2"
        >
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="ml-auto cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── SECTION 1: LIVE MASTERCLASSES (SEAT BOOKING ONLY) ── */}
      <section id="courses" className="py-14 md:py-20 bg-[#FAF8F5] scroll-mt-20">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-[#E8E2D9]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C46B2D]/40 bg-amber-50/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#A8520F] mb-3">
                <GraduationCap className="w-3.5 h-3.5" />
                Live Class Seat Only · No Materials Shipped
              </span>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold text-[#181715] m-0">
                Masterclass Collection
              </h2>
              <p className="text-sm sm:text-base text-[#4A4742] mt-2 max-w-2xl">
                Book your live instructor-led seat and pick your preferred batch slot. Physical supply kits are sold separately below so you only pay for what you need.
              </p>
            </div>
            <Link
              href="#supply-kits"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#A8520F] hover:underline shrink-0"
            >
              <Package className="w-4 h-4" />
              <span>Need materials too? View Supply Kits &darr;</span>
            </Link>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {STUDIO_CLASSES.map((cls) => {
              const slot = selectedSlots[cls.id] || null;
              const pickerOpen = openSlotPickerId === cls.id;
              const showWarning = slotWarningId === cls.id && !slot;
              const matchingKit = STUDIO_SUPPLY_KITS.find((k) => k.id === cls.matchingKitId);
              const comboPrice = cls.priceINR + (matchingKit?.priceINR || 0);

              return (
                <article
                  key={cls.id}
                  className="bg-white rounded-3xl p-6 sm:p-7 border border-[#E8E2D9] shadow-sm hover:border-[#C46B2D]/60 transition-all flex flex-col"
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-4 mb-5">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-14 h-14 rounded-2xl border border-[#E8E2D9] bg-[#FAF8F5] flex items-center justify-center shrink-0">
                        <ClassLineArt kind={cls.artworkKind} className="w-12 h-12" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          <span className="inline-block px-2.5 py-0.5 bg-amber-50 border border-amber-200/80 text-[#A8520F] font-bold text-[10px] uppercase tracking-wider rounded-full">
                            {cls.level}
                          </span>
                          <span className="inline-block px-2.5 py-0.5 bg-stone-100 text-stone-700 font-semibold text-[10px] uppercase tracking-wider rounded-full">
                            Class Seat
                          </span>
                        </div>
                        <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#181715] leading-snug">
                          {cls.shortTitle}
                        </h3>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-stone-500 uppercase tracking-widest font-bold block">
                        Class Fee
                      </span>
                      <span className="text-2xl font-serif font-bold text-[#A8520F]">
                        ₹{cls.priceINR.toLocaleString("en-IN")}
                      </span>
                      <span className="block text-[10px] text-stone-400">Zero shipping</span>
                    </div>
                  </div>

                  {/* Duration */}
                  <div className="mb-5 pb-4 border-b border-[#E8E2D9] flex items-center gap-2 text-xs sm:text-sm text-[#4A4742]">
                    <Clock className="w-4 h-4 text-[#A8520F] shrink-0" />
                    <span>{cls.durationSummary}</span>
                  </div>

                  {/* Syllabus + Designs */}
                  <div className="grid sm:grid-cols-2 gap-5 flex-1 mb-6">
                    <div>
                      <h4 className="font-bold text-[#181715] text-[11px] uppercase tracking-wider mb-3">
                        What You&apos;ll Learn
                      </h4>
                      <ul className="space-y-2">
                        {cls.includes.map((item, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-[#4A4742]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#A8520F] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-bold text-[#181715] text-[11px] uppercase tracking-wider mb-3">
                        Designs Covered
                      </h4>
                      <ul className="space-y-2">
                        {cls.designs.map((item, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-[#181715] font-medium">
                            <span className="text-[#A8520F] font-mono font-bold text-[11px]">
                              0{i + 1}
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Slot Selection Inline Drawer */}
                  {pickerOpen && (
                    <div
                      id={`slots-${cls.id}`}
                      className={`mb-4 rounded-2xl border p-4 bg-[#FAF8F5] space-y-2.5 ${
                        showWarning ? "border-[#C46B2D] ring-2 ring-[#C46B2D]/20" : "border-[#DCD6CB]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#181715] flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#A8520F]" />
                          {showWarning ? "Please choose a batch slot first" : "Pick Your Batch Slot"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpenSlotPickerId(null)}
                          className="text-[11px] text-stone-500 hover:text-stone-900 cursor-pointer"
                        >
                          Close ✕
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        {cls.slots.map((opt) => {
                          const isSelected = slot?.id === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleSelectSlot(cls.id, opt)}
                              className={`text-left rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-all cursor-pointer ${
                                isSelected
                                  ? "border-[#C46B2D] bg-white shadow-xs"
                                  : "border-[#E2DDD3] bg-white/80 hover:border-[#C46B2D]/60"
                              }`}
                            >
                              <div className="min-w-0">
                                <span className="block text-xs font-bold text-[#181715]">
                                  {opt.label}
                                </span>
                                <span className="inline-flex items-center gap-2 text-[10px] text-stone-500 mt-0.5">
                                  <span className="inline-flex items-center gap-1">
                                    {opt.mode === "Live Online" ? (
                                      <Video className="w-3 h-3 text-emerald-700" />
                                    ) : (
                                      <MapPin className="w-3 h-3 text-[#A8520F]" />
                                    )}
                                    {opt.mode}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <Users className="w-3 h-3" />
                                    {opt.seatsLeft} seats left
                                  </span>
                                </span>
                              </div>
                              <span
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-full border shrink-0 ${
                                  isSelected
                                    ? "bg-[#C46B2D] border-[#C46B2D] text-white"
                                    : "border-stone-300 text-stone-400"
                                }`}
                              >
                                {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Selected Slot Pill */}
                  {slot && !pickerOpen && (
                    <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900">
                      <span className="truncate font-semibold">
                        <Check className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-emerald-700" />
                        Selected Slot: {slot.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => setOpenSlotPickerId(cls.id)}
                        className="text-emerald-800 underline font-bold shrink-0 cursor-pointer"
                      >
                        Change
                      </button>
                    </div>
                  )}

                  {/* Primary Action Row: Book Class + Choose Your Slot SIDE BY SIDE */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleBookClass(cls, false)}
                      disabled={busyKey === cls.id}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                        doneKey === cls.id
                          ? "bg-emerald-600 text-white"
                          : "bg-[#181715] hover:bg-black text-[#FAF8F5]"
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>
                        {busyKey === cls.id
                          ? "Booking..."
                          : doneKey === cls.id
                            ? "Seat Added ✓"
                            : `Book Class · ₹${cls.priceINR.toLocaleString("en-IN")}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOpenSlotPickerId((prev) => (prev === cls.id ? null : cls.id))}
                      aria-expanded={pickerOpen}
                      aria-controls={`slots-${cls.id}`}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                        slot
                          ? "border-[#C46B2D] bg-amber-50 text-[#A8520F]"
                          : showWarning
                            ? "border-[#C46B2D] bg-amber-100 text-[#A8520F]"
                            : "border-[#181715]/20 bg-[#FAF8F5] hover:border-[#C46B2D] text-[#181715]"
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{slot ? slot.shortLabel : "Choose Your Slot"}</span>
                    </button>
                  </div>

                  {/* Optional AOV Pairing Bar (keeps class & kit clearly distinct!) */}
                  {matchingKit && (
                    <button
                      type="button"
                      onClick={() => handleBookClass(cls, true)}
                      disabled={busyKey === `combo-${cls.id}`}
                      className="mt-2.5 w-full rounded-xl border border-dashed border-[#C46B2D]/60 bg-amber-50/40 hover:bg-amber-50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px] transition-colors cursor-pointer"
                    >
                      <span className="text-[#4A4742] font-medium text-left">
                        <Sparkles className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-[#A8520F]" />
                        {doneKey === `combo-${cls.id}`
                          ? "Both Class Seat + Supply Kit added to cart ✓"
                          : `Add Class Seat + Matching ${matchingKit.shortTitle} together`}
                      </span>
                      <span className="font-mono font-bold text-[#A8520F] shrink-0">
                        ₹{comboPrice.toLocaleString("en-IN")} &rarr;
                      </span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── SECTION 2: CLASS SUPPLY KITS (PHYSICAL MATERIALS ONLY — CLEARLY SEPARATE!) ── */}
      <section
        id="supply-kits"
        className="py-14 md:py-20 bg-white border-y border-[#E8E2D9] scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 pb-6 border-b border-[#E8E2D9]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-[#FAF8F5] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#181715] mb-3">
                <Package className="w-3.5 h-3.5 text-[#A8520F]" />
                Supply Kit Only · Materials Shipped Pan-India
              </span>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold text-[#181715] m-0">
                Class Supply Kits
              </h2>
              <p className="text-sm sm:text-base text-[#4A4742] mt-2 max-w-2xl">
                Every wax, wick, mould, vessel, and tool shipped to your studio — <strong>does not include the live class seat</strong> (booked separately above).
              </p>
            </div>
            <Link
              href="/samples"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C46B2D]/50 bg-amber-50/70 hover:bg-amber-50 px-4 py-2 text-xs font-bold text-[#A8520F] shrink-0 transition-colors"
            >
              <span>Want to sniff scents first? 5 Samples ₹444 &rarr;</span>
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STUDIO_SUPPLY_KITS.map((kit) => (
              <article
                key={kit.id}
                className="bg-[#FAF8F5] rounded-3xl p-5 border border-[#E8E2D9] flex flex-col hover:border-[#C46B2D]/60 transition-colors"
              >
                <div className="flex items-start justify-between gap-2 mb-4 pb-4 border-b border-[#E2DDD3]">
                  <div className="w-12 h-12 bg-white rounded-2xl border border-[#E8E2D9] flex items-center justify-center shrink-0">
                    <ClassLineArt kind={kit.artworkKind} className="w-10 h-10" />
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">
                      Kit Only
                    </span>
                    <span className="font-serif text-xl font-bold text-[#A8520F]">
                      ₹{kit.priceINR.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <h3 className="font-serif font-bold text-[#181715] text-lg leading-snug mb-1">
                  {kit.shortTitle}
                </h3>
                <p className="text-[11px] text-stone-500 mb-3">
                  {kit.items.length} physical items · ~{kit.weightKg} kg packed
                </p>

                <div className="flex-1 mb-5">
                  <h4 className="font-bold text-stone-500 text-[10px] uppercase tracking-wider mb-2.5">
                    Inside the Box
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#4A4742] max-h-[210px] overflow-y-auto pr-1">
                    {kit.items.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C46B2D]/60 shrink-0 mt-1.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleBuyKit(kit)}
                  disabled={busyKey === kit.id}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    doneKey === kit.id
                      ? "bg-emerald-600 text-white"
                      : "bg-[#A8520F] hover:bg-[#8f440b] text-white"
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>
                    {busyKey === kit.id
                      ? "Adding Kit..."
                      : doneKey === kit.id
                        ? "Kit Added ✓"
                        : `Buy Supply Kit · ₹${kit.priceINR.toLocaleString("en-IN")}`}
                  </span>
                </button>
                <p className="text-[10px] text-center text-stone-500 mt-2 mb-0">
                  Materials only · Class seat sold separately
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
