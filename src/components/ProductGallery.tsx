"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ProductImageClient from "@/components/ProductImageClient";

interface Props {
  mainImage: string;
  images?: string[];
  productName: string;
  category?: string;
  primaryAlt?: string;
}

export default function ProductGallery({ mainImage, images: propImages, productName, category = "", primaryAlt }: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedDesktopIndex, setSelectedDesktopIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const slideImages = useMemo<{ src: string; label: string }[]>(() => {
    const isBottleItem =
      category.toLowerCase().includes("fragrance") ||
      category.toLowerCase().includes("essential") ||
      category.toLowerCase().includes("oil") ||
      category.toLowerCase().includes("hydrosol");

    const cleaned = Array.from(
      new Set((propImages || []).map((s) => (s || "").trim()).filter(Boolean))
    );

    if (cleaned.length > 0) {
      return cleaned.map((src, idx) => {
        let label = idx === 0 ? "Main View" : `View ${idx + 1}`;
        const lower = src.toLowerCase();
        if (lower.includes("peony")) label = "Peony Mould (3380A)";
        else if (lower.includes("chamomile")) label = "Chamomile Mould (J-5598)";
        else if (lower.includes("camellia")) label = "Camellia Mould (J-5599)";
        else if (lower.includes("bouquet")) label = "Finished Candles Bouquet";
        else if (lower.includes("set")) label = "3-Flower Set Overview";
        else if (lower.includes("dimensions")) label = "Mould Dimensions";
        return { src, label };
      });
    }

    return [
      { src: mainImage, label: "Studio Product" },
      ...(isBottleItem ? [{ src: "/images/base-bottle.webp", label: "Real Bottle & Label" }] : []),
    ];
  }, [propImages, mainImage, category]);

  const safeDesktopIndex =
    selectedDesktopIndex >= 0 && selectedDesktopIndex < slideImages.length
      ? selectedDesktopIndex
      : 0;
  const safeMobileIndex =
    activeIndex >= 0 && activeIndex < slideImages.length ? activeIndex : 0;

  const selectMobileSlide = (idx: number) => {
    const bounded = ((idx % slideImages.length) + slideImages.length) % slideImages.length;
    setActiveIndex(bounded);
    if (scrollRef.current) {
      const width = scrollRef.current.offsetWidth;
      scrollRef.current.scrollTo({ left: bounded * width, behavior: "smooth" });
    }
  };

  const selectDesktopSlide = (idx: number) => {
    const bounded = ((idx % slideImages.length) + slideImages.length) % slideImages.length;
    setSelectedDesktopIndex(bounded);
  };

  // Listen to variant selection changes from PricingWidget to automatically focus corresponding slide
  useEffect(() => {
    const handleVariantChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ variant?: { image?: string; size?: string } }>;
      const v = customEvent.detail?.variant;
      if (!v) return;

      let targetIdx = -1;
      if (v.image) {
        targetIdx = slideImages.findIndex((img) => img.src === v.image);
      }
      if (targetIdx === -1 && v.size) {
        const query = v.size.toLowerCase();
        targetIdx = slideImages.findIndex(
          (img) =>
            img.label.toLowerCase().includes(query) ||
            img.src.toLowerCase().includes(query.split(" ")[0].toLowerCase())
        );
      }

      if (targetIdx >= 0) {
        setSelectedDesktopIndex(targetIdx);
        setActiveIndex(targetIdx);
        if (scrollRef.current) {
          const width = scrollRef.current.offsetWidth;
          scrollRef.current.scrollTo({ left: targetIdx * width, behavior: "smooth" });
        }
      }
    };

    window.addEventListener("product:variant-change", handleVariantChange);
    return () => window.removeEventListener("product:variant-change", handleVariantChange);
  }, [slideImages]);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const scrollLeft = scrollRef.current.scrollLeft;
    const width = scrollRef.current.offsetWidth;
    if (width > 0) {
      const newIndex = Math.round(scrollLeft / width);
      setActiveIndex(newIndex);
    }
  };

  return (
    <div className="w-full">
      {/* Mobile Swipeable Gallery (aspect-[4/5] with snap, arrows, and thumbnails) */}
      <div className="md:hidden w-full">
        <div className="relative w-full">
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="w-full aspect-[4/5] overflow-x-auto snap-x snap-mandatory flex hide-scrollbar bg-stone-50 border border-stone-200/90 relative"
          >
            {slideImages.map((img, idx) => (
              <div
                key={`${img.src}-${idx}`}
                className="w-full h-full shrink-0 snap-center relative flex items-center justify-center p-6"
              >
                <ProductImageClient
                  src={img.src}
                  alt={idx === 0 && primaryAlt ? primaryAlt : `${productName} - ${img.label}`}
                  priority={idx === 0}
                  quality={90}
                  sizes="(max-width: 768px) 100vw, 800px"
                  className="object-contain"
                />
              </div>
            ))}
          </div>

          {slideImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => selectMobileSlide(safeMobileIndex - 1)}
                aria-label="Previous image"
                className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/90 border border-stone-200 shadow-xs flex items-center justify-center text-stone-800 hover:bg-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => selectMobileSlide(safeMobileIndex + 1)}
                aria-label="Next image"
                className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/90 border border-stone-200 shadow-xs flex items-center justify-center text-stone-800 hover:bg-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="absolute top-2.5 right-2.5 z-10 px-2 py-0.5 rounded-full bg-stone-900/75 text-white text-[10px] font-sans font-semibold">
                {safeMobileIndex + 1} / {slideImages.length}
              </span>
              <div className="absolute bottom-3 inset-x-0 flex justify-center items-center gap-1.5 z-10">
                {slideImages.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => selectMobileSlide(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-200 ${
                      safeMobileIndex === idx ? "w-5 bg-stone-900" : "w-1.5 bg-stone-300"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Mobile Thumbnail Strip */}
        {slideImages.length > 1 && (
          <div className="flex items-center gap-2 mt-2.5 overflow-x-auto pb-1">
            {slideImages.map((img, idx) => (
              <button
                key={`${img.src}-mthumb-${idx}`}
                type="button"
                onClick={() => selectMobileSlide(idx)}
                className={`relative w-14 h-16 shrink-0 border overflow-hidden rounded-xs transition-all cursor-pointer ${
                  safeMobileIndex === idx
                    ? "border-stone-900 ring-1 ring-stone-900 shadow-xs"
                    : "border-stone-200 opacity-75 hover:opacity-100"
                }`}
                title={img.label}
              >
                <ProductImageClient
                  src={img.src}
                  alt={`${productName} thumbnail ${idx + 1}`}
                  priority={idx < 6}
                  sizes="56px"
                  className="object-contain p-0.5 bg-[#FAF8F5]"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Desktop Gallery (Sticky Architectural Framing) */}
      <div className="hidden md:block md:sticky md:top-24">
        <div className="aspect-[4/5] w-full bg-stone-50/50 border border-stone-200/80 flex items-center justify-center p-8 overflow-hidden relative group">
          <ProductImageClient
            src={slideImages[safeDesktopIndex]?.src || mainImage}
            alt={safeDesktopIndex === 0 && primaryAlt ? primaryAlt : `${productName} - ${slideImages[safeDesktopIndex]?.label || "Product"}`}
            priority={true}
            quality={95}
            sizes="50vw"
            fallbackSrc="/placeholder-product.svg"
          />

          {slideImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => selectDesktopSlide(safeDesktopIndex - 1)}
                aria-label="Previous image"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 border border-stone-200 shadow-sm flex items-center justify-center text-stone-800 hover:bg-white transition-opacity opacity-80 group-hover:opacity-100 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => selectDesktopSlide(safeDesktopIndex + 1)}
                aria-label="Next image"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 border border-stone-200 shadow-sm flex items-center justify-center text-stone-800 hover:bg-white transition-opacity opacity-80 group-hover:opacity-100 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="absolute top-3 right-3 z-10 px-2.5 py-0.5 rounded-full bg-stone-900/75 text-white text-[11px] font-sans font-semibold">
                {safeDesktopIndex + 1} / {slideImages.length}
              </span>
            </>
          )}
        </div>

        {/* Desktop Thumbnails if multiple images exist */}
        {slideImages.length > 1 && (
          <div className="flex items-center gap-3 mt-3 overflow-x-auto pb-1">
            {slideImages.map((img, idx) => (
              <button
                key={`${img.src}-dthumb-${idx}`}
                type="button"
                onClick={() => setSelectedDesktopIndex(idx)}
                className={`relative w-16 h-20 shrink-0 border overflow-hidden rounded-xs transition-all cursor-pointer ${
                  safeDesktopIndex === idx
                    ? "border-stone-900 ring-1 ring-stone-900 shadow-xs"
                    : "border-stone-200 hover:border-stone-400 opacity-75 hover:opacity-100"
                }`}
                title={img.label}
              >
                <ProductImageClient
                  src={img.src}
                  alt={`${productName} thumbnail ${idx + 1}`}
                  priority={idx < 6}
                  sizes="64px"
                  className="object-contain p-0.5 bg-[#FAF8F5]"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
