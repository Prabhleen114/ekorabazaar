"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { normalizeProductTitle } from "@/lib/product-title";
import { normalizeImageSrc, shouldBypassImageOptimizer } from "@/lib/image-optimization";

interface RecommendationItem {
  id: string;
  title: string;
  price: number;
  originalPrice: number;
  image: string;
  category: string;
  closesGap: boolean;
  newGapAfter: number;
}

interface RecommendationShelfProps {
  cartProductIds: string[];
  gap: number;
  onAddItem: (product: { id: string; title: string; price: number; image?: string }) => void;
  className?: string;
}

export default function RecommendationShelf({
  cartProductIds,
  gap,
  onAddItem,
  className = "",
}: RecommendationShelfProps) {
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const cartIdsKey = Array.from(new Set(cartProductIds.filter(Boolean))).sort().join(",");
  const gapBucket = gap <= 0 ? 0 : gap <= 500 ? 500 : gap <= 1500 ? 1500 : 5000;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const load = async () => {
      try {
        const res = await fetch(
          `/api/checkout/recommendations?cartProductIds=${encodeURIComponent(cartIdsKey)}&gap=${gapBucket}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          if (active && Array.isArray(data.recommendations)) {
            setRecommendations(data.recommendations);
          }
        }
      } catch (e: unknown) {
        if ((e as { name?: string })?.name !== "AbortError") {
          console.error("Failed to load recommendations:", e);
        }
      } finally {
        if (active && !controller.signal.aborted) setLoading(false);
      }
    };

    const timer = setTimeout(() => {
      void load();
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [cartIdsKey, gapBucket]);

  const handleScroll = (dir: "left" | "right") => {
    if (scrollRef.current) {
      const offset = dir === "left" ? -220 : 220;
      scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  if (!loading && recommendations.length === 0) return null;

  return (
    <div className={`bg-white rounded-xl border border-stone-200 p-3.5 ${className}`}>
      {/* Single Header (removed duplicate identical tab) */}
      <div className="flex items-center justify-between border-b border-stone-200 pb-2 mb-3">
        <h3 className="text-xs sm:text-sm font-bold text-red-900 m-0 flex items-center gap-1.5">
          <span>You might also like</span>
        </h3>

        {/* Carousel arrows */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleScroll("left")}
            aria-label="Previous recommendations"
            className="p-1 rounded-full text-stone-500 hover:bg-stone-100 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleScroll("right")}
            aria-label="Next recommendations"
            className="p-1 rounded-full text-stone-500 hover:bg-stone-100 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Carousel */}
      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto scrollbar-none scroll-smooth pb-1"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {recommendations.map((item) => {
          const discountPct =
            item.originalPrice > item.price
              ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
              : null;
          const displayTitle = normalizeProductTitle(item.title);
          const closesGapLive = gap > 0 ? item.price >= gap : item.closesGap;

          return (
            <div
              key={item.id}
              className="w-44 shrink-0 border border-stone-200 rounded-lg p-2.5 flex flex-col justify-between bg-stone-50/50 hover:border-red-200 transition-colors group"
            >
              <Link href={`/products/${item.id}`} className="block">
                {/* Image & Discount Badge */}
                <div className="relative w-full h-28 bg-white rounded-md overflow-hidden mb-2 border border-stone-100">
                  {closesGapLive ? (
                    <div className="absolute top-1.5 left-1.5 z-10 bg-red-800 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs flex items-center gap-0.5">
                      <Sparkles className="w-2.5 h-2.5" />
                      Unlocks Tier!
                    </div>
                  ) : discountPct && discountPct > 0 ? (
                    <div className="absolute top-1.5 left-1.5 z-10 bg-red-800 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs">
                      {discountPct}% OFF
                    </div>
                  ) : null}

                  <Image
                    src={normalizeImageSrc(item.image)}
                    alt={displayTitle}
                    fill
                    unoptimized={shouldBypassImageOptimizer(item.image)}
                    sizes="176px"
                    className="object-contain p-1 group-hover:scale-105 transition-transform"
                  />
                </div>

                {/* Title */}
                <h4 className="text-xs font-medium text-stone-800 line-clamp-2 leading-tight mb-1 group-hover:text-red-900 transition-colors">
                  {displayTitle}
                </h4>

                {/* Price */}
                <div className="flex items-center gap-1.5 mb-2.5">
                  <span className="text-xs font-bold text-stone-900">
                    ₹{item.price.toLocaleString("en-IN")}
                  </span>
                  {item.originalPrice > item.price && (
                    <span className="text-[10px] text-stone-400 line-through">
                      ₹{item.originalPrice.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
              </Link>

              {/* Add Button */}
              <button
                type="button"
                onClick={() =>
                  onAddItem({
                    id: item.id,
                    title: item.title,
                    price: item.price,
                    image: item.image,
                  })
                }
                className="w-full py-1.5 px-2 bg-white hover:bg-red-50 text-red-900 border border-red-800/40 rounded-md text-xs font-bold flex items-center justify-center gap-1 transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                ADD
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
