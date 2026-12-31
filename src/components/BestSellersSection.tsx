"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Flame, ChevronLeft, ChevronRight, Droplet, Layers } from "lucide-react";
import QuickAddButton from "@/components/QuickAddButton";
import ProductImageClient from "@/components/ProductImageClient";

export interface BestSellerProduct {
  id: string;
  name: string;
  type: "fragrance" | "mould" | "studio";
  category: string;
  price: number;
  image: string;
  badge: string;
  inStock: boolean;
  minQty?: number;
}

const BEST_SELLERS_CATALOG: BestSellerProduct[] = [
  {
    id: "491",
    name: "Ladoo Sweet Mithai Fragrance Oil (Skin & Candle Safe)",
    type: "fragrance",
    category: "Fragrance Oils",
    price: 109,
    image: "/images/products/Ladoo Sweet Mithai.webp",
    badge: "Festive Favorite",
    inStock: true,
  },
  {
    id: "9acfb08b-5fc5-45be-b0ff-d2050b4380da",
    name: "Marigold / Dahlia Bloom Flower Candle Mould",
    type: "mould",
    category: "Candle & Pillar Moulds",
    price: 69,
    image: "https://cdn.shopify.com/s/files/1/0643/7722/5270/files/image_1200x1200_6f4c120d-b7dd-403a-b1ff-b8fbdc7d9de2.webp?v=1770833433",
    badge: "From ₹69",
    inStock: true,
  },
  {
    id: "492",
    name: "Pure Desire Luxury Candle Grade Fragrance Oil",
    type: "fragrance",
    category: "Fragrance Oils",
    price: 109,
    image: "/images/products/Pure Desire.webp",
    badge: "High Hot-Throw",
    inStock: true,
  },
  {
    id: "3",
    name: "Concrete Water Ripple Oval Gypsum Tray Silicone Mould",
    type: "mould",
    category: "Eco-Resin & Stone Moulds",
    price: 375,
    image: "https://jindeal.com/wp-content/uploads/2026/07/O1CN01xhIghS1P7hbFTRcuc_2968401794-0-cib-247x296.jpg",
    badge: "Studio Essential",
    inStock: true,
  },
  {
    id: "493",
    name: "Lavender Vanilla Fragrance Oil (IFRA Certified)",
    type: "fragrance",
    category: "Fragrance Oils",
    price: 109,
    image: "/images/products/Lavender Vanilla.webp",
    badge: "Relaxing Floral",
    inStock: true,
  },
  {
    id: "12ce8854-50b1-4a00-b5d2-44d7510a17f0",
    name: "Artisan Hand-Made Soap Bar Mould",
    type: "mould",
    category: "Soap & Bar Moulds",
    price: 38,
    image: "https://cdn.shopify.com/s/files/1/0643/7722/5270/files/51SOKZUhmVL.jpg?v=1734695146",
    badge: "From ₹38",
    inStock: true,
  },
  {
    id: "4",
    name: "6-Cavity Dinosaur Silicone Mould for Cake, Soap & Candle",
    type: "mould",
    category: "Eco-Resin & Stone Moulds",
    price: 310,
    image: "https://jindeal.com/wp-content/uploads/2023/12/H4bde33fada414cf3870573720a0792aaP.jpg_720x720q50-247x296.jpg",
    badge: "Top Rated Mould",
    inStock: true,
  },
];

export default function BestSellersSection({
  initialItems,
}: {
  initialItems?: BestSellerProduct[];
}) {
  const items =
    initialItems && initialItems.length > 0
      ? initialItems.slice(0, 15)
      : BEST_SELLERS_CATALOG;
  const [activeTab, setActiveTab] = useState<"all" | "fragrance" | "moulds" | "studio">("all");
  const [isPaused, setIsPaused] = useState(false);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const autoRotateTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sliderRef = useRef<HTMLDivElement>(null);

  const hasStudioItems = items.some((item) => item.type === "studio");

  // 2. Filter by tab
  const displayedItems = items.filter((item) => {
    if (activeTab === "fragrance") return item.type === "fragrance";
    if (activeTab === "moulds") return item.type === "mould";
    if (activeTab === "studio") return item.type === "studio";
    return true;
  });

  const slideIndexRef = useRef(0);
  slideIndexRef.current = currentSlideIndex;

  // 3. Auto-rotation timer (cycles every 4.5 seconds, pauses when touched/hovered or reduced-motion)
  useEffect(() => {
    if (isPaused || displayedItems.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    autoRotateTimerRef.current = setInterval(() => {
      const nextIndex = (slideIndexRef.current + 1) % displayedItems.length;
      slideIndexRef.current = nextIndex;
      setCurrentSlideIndex(nextIndex);
      // Auto-scroll slider track smoothly
      if (sliderRef.current) {
        const itemWidth = 260; // Card width approx
        const maxScroll = Math.max(itemWidth, sliderRef.current.scrollWidth - sliderRef.current.clientWidth);
        const targetScroll = (nextIndex * itemWidth) % (maxScroll + itemWidth);
        sliderRef.current.scrollTo({ left: targetScroll, behavior: "smooth" });
      }
    }, 4500);

    return () => {
      if (autoRotateTimerRef.current) clearInterval(autoRotateTimerRef.current);
    };
  }, [isPaused, displayedItems.length]);

  const handlePrev = () => {
    if (sliderRef.current) {
      sliderRef.current.scrollBy({ left: -280, behavior: "smooth" });
    }
  };

  const handleNext = () => {
    if (sliderRef.current) {
      sliderRef.current.scrollBy({ left: 280, behavior: "smooth" });
    }
  };

  return (
    <section
      aria-label="Best Sellers — Most Loved Supplies, Fragrances and Moulds"
      className="py-10 sm:py-14 bg-white border-b border-[#E5DAD0] w-full overflow-hidden font-sans"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-[72px]">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 sm:mb-8 gap-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#9F481C] mb-1.5">
              <Flame className="w-4 h-4 text-[#9F481C] shrink-0" aria-hidden="true" />
              <span>Best Sellers · Trending Across the Studio</span>
            </div>
            <h2 className="text-[28px] sm:text-[34px] lg:text-[40px] font-serif font-normal text-[#291E17] tracking-[-0.03em] leading-[1.12]">
              Most Loved Fragrances, Moulds &amp; Essentials
            </h2>
            <p className="text-sm sm:text-base text-[#66584F] mt-1.5 max-w-2xl leading-relaxed">
              Explore fragrances, moulds and studio supplies. Select a product to compare pack sizes.
            </p>
          </div>

          {/* Controls: Category Filter Tabs & Navigation Arrows */}
          <div className="flex items-center justify-between sm:justify-end gap-3 flex-wrap">
            <div className="inline-flex items-center p-1 bg-[#F5EEE5] rounded-xl border border-[#E5DAD0]">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("all");
                  setCurrentSlideIndex(0);
                }}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all min-h-[40px] flex items-center gap-1.5 cursor-pointer ${
                  activeTab === "all"
                    ? "bg-[#291E17] text-[#FCF9F4] shadow-xs"
                    : "text-[#66584F] hover:text-[#291E17]"
                }`}
              >
                <span>All Best Sellers</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("fragrance");
                  setCurrentSlideIndex(0);
                }}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all min-h-[40px] flex items-center gap-1.5 cursor-pointer ${
                  activeTab === "fragrance"
                    ? "bg-[#291E17] text-[#FCF9F4] shadow-xs"
                    : "text-[#66584F] hover:text-[#291E17]"
                }`}
              >
                <Droplet className="w-3.5 h-3.5 text-[#9F481C]" aria-hidden="true" />
                <span>Fragrance Oils</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("moulds");
                  setCurrentSlideIndex(0);
                }}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all min-h-[40px] flex items-center gap-1.5 cursor-pointer ${
                  activeTab === "moulds"
                    ? "bg-[#291E17] text-[#FCF9F4] shadow-xs"
                    : "text-[#66584F] hover:text-[#291E17]"
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-[#9F481C]" aria-hidden="true" />
                <span>Moulds</span>
              </button>
              {hasStudioItems && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("studio");
                    setCurrentSlideIndex(0);
                  }}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all min-h-[40px] flex items-center gap-1.5 cursor-pointer ${
                    activeTab === "studio"
                      ? "bg-[#291E17] text-[#FCF9F4] shadow-xs"
                      : "text-[#66584F] hover:text-[#291E17]"
                  }`}
                >
                  <span>Essentials</span>
                </button>
              )}
            </div>

            {/* Prev / Next Arrows */}
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous best seller"
                className="w-10 h-10 rounded-full border border-[#D9CBBF] bg-white text-[#291E17] hover:bg-[#291E17] hover:text-white transition-colors flex items-center justify-center shadow-xs cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next best seller"
                className="w-10 h-10 rounded-full border border-[#D9CBBF] bg-white text-[#291E17] hover:bg-[#291E17] hover:text-white transition-colors flex items-center justify-center shadow-xs cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable / Auto-Rotating Products Track */}
        <div
          ref={sliderRef}
          className="ek-track flex gap-4 sm:gap-6 overflow-x-auto pb-4 pt-1 scroll-smooth snap-x snap-mandatory no-scrollbar"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {displayedItems.map((item, idx) => (
            <div
              key={item.id}
              className="w-[240px] sm:w-[260px] md:w-[280px] shrink-0 snap-start bg-white border border-[#E5DAD0] rounded-2xl overflow-hidden hover:border-[#291E17] hover:shadow-md transition-all duration-300 flex flex-col justify-between group"
            >
              {/* Product Image & Badges */}
              <Link href={`/products/${item.id}`} className="block relative aspect-square w-full bg-[#FAF8F5] overflow-hidden">
                <ProductImageClient
                  src={item.image}
                  alt={item.name}
                  sizes="(max-width: 640px) 240px, (max-width: 1024px) 260px, 280px"
                  ambientFrame
                  className=""
                />
                <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1 items-start">
                  <span className="bg-[#1A1613] text-[#FAF8F4] text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded shadow-xs">
                    {item.badge}
                  </span>
                  {item.type === "fragrance" && (
                    <span className="bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-semibold px-2 py-0.5 rounded">
                      Candle &amp; Soap Safe
                    </span>
                  )}
                  {item.type === "mould" && (
                    <span className="bg-blue-100 text-blue-900 border border-blue-200 text-[11px] font-semibold px-2 py-0.5 rounded">
                      Precision Silicone
                    </span>
                  )}
                  {item.type === "studio" && (
                    <span className="bg-stone-100 text-stone-800 border border-stone-200 text-[11px] font-semibold px-2 py-0.5 rounded">
                      Trending Supply
                    </span>
                  )}
                </div>
              </Link>

              {/* Product Info */}
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-xs uppercase font-bold tracking-wider text-[#A8520F] block mb-1">
                    {item.category}
                  </span>
                  <Link
                    href={`/products/${item.id}`}
                    className="text-sm sm:text-base font-semibold text-[#1A1613] group-hover:text-amber-800 line-clamp-2 leading-snug"
                  >
                    {item.name}
                  </Link>
                </div>

                <div className="mt-4 pt-3 border-t border-[#F0ECE1] flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs text-[#7A7067] block">From</span>
                    <span className="text-base sm:text-lg font-bold text-[#1A1613]">
                      ₹{item.price.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <QuickAddButton
                    productId={item.id}
                    productName={item.name}
                    basePrice={item.price}
                    category={item.category}
                    inStock={item.inStock}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
