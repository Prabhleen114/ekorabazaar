"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX, ArrowUpRight, Sparkles } from "lucide-react";

export interface HeroMediaSlide {
  id: string;
  /**
   * Slide kind:
   * - "video": plays an MP4/WebM clip (`videoSrc`) and auto-advances via `onEnded` when finished.
   * - "photo": displays `imageSrc` with a smooth Ken Burns zoom/pan animation for `durationMs`.
   * - "composite": animated multi-bottle House of Ekora studio arrangement (code-driven motion).
   */
  kind: "video" | "photo" | "composite";
  eyebrow: string;
  title: string;
  subtitle: string;
  priceTag: string;
  ctaLabel: string;
  href: string;
  imageSrc: string;
  imageAlt: string;
  /** Optional `.mp4` or `.webm` path under `/videos/...` for `kind: "video"` slides */
  videoSrc?: string;
  /** Display duration in milliseconds for photo / animated slides (ignored for video, which uses video length) */
  durationMs?: number;
  accentImages?: string[];
  notesBadge?: string[];
}

/**
 * Editable Hero Media Playlist.
 * To add your own studio reels or product videos, place `.mp4` / `.webm` files inside
 * `public/videos/` and add or convert any entry below to:
 *   {
 *     id: "my-reel",
 *     kind: "video",
 *     videoSrc: "/videos/my-reel.mp4",
 *     imageSrc: "/images/hero_studio_collection.webp",
 *     imageAlt: "Hand-pouring soy candle wax at Ekora studio",
 *     eyebrow: "STUDIO REEL",
 *     title: "Small-Batch Atelier Formulations",
 *     subtitle: "Pouring botanical waxes, pure attars & ceramic vessels.",
 *     priceTag: "Direct Factory Dispatch",
 *     ctaLabel: "Shop Studio Lots",
 *     href: "/shop",
 *   }
 */
export const HERO_SHOWCASE_SLIDES: HeroMediaSlide[] = [
  {
    id: "malabar-rose-film",
    kind: "video",
    videoSrc: "/videos/malabar-rose-attar.mp4",
    eyebrow: "Campaign Film • Ready-to-Use Attars",
    title: "Malabar Rose & Heritage Attar Oils",
    subtitle: "Available in Honey (thick, goopy) & Plain (thin, quick-absorbing) textures from 10 ml to 500 ml.",
    priceTag: "From ₹156 · 29 Signature Scents",
    ctaLabel: "Explore Attar Oils",
    href: "/shop?category=Ready-to-Use%20Attars",
    imageSrc: "/videos/malabar-rose-attar-poster.webp",
    imageAlt: "Malabar Rose ready-to-use attar oil dropper bottle alongside an ornate rose-gold attar bottle",
  },
  {
    id: "monsoon-petrichor-film",
    kind: "video",
    videoSrc: "/videos/monsoon-petrichor-car-freshener.mp4",
    eyebrow: "Campaign Film • Car Diffuser Bases",
    title: "Monsoon Petrichor & Rain-Soaked Earth",
    subtitle: "Pour-ready car hanging diffuser refills formulated by House of Ekora R&D — zero dilution required.",
    priceTag: "From ₹135 · 10 ml to 1 Litre",
    ctaLabel: "Shop Car Diffusers",
    href: "/shop?category=Car%20Diffuser%20Bases",
    imageSrc: "/videos/monsoon-petrichor-car-freshener-poster.webp",
    imageAlt: "Monsoon Petrichor car freshener refill bottle next to a hanging glass car diffuser",
  },
  {
    id: "jodhpur-sunsets-film",
    kind: "video",
    videoSrc: "/videos/jodhpur-sunsets-reed-diffuser.mp4",
    eyebrow: "Campaign Film • Reed Diffuser Bases",
    title: "Jodhpur Sunsets & Scented Reed Bases",
    subtitle: "High-throw room diffuser formulations ready to pour with rattan & fibre reed sticks.",
    priceTag: "From ₹250 · 50 ml to 1 Litre",
    ctaLabel: "Explore Diffuser Bases",
    href: "/shop?category=Scented%20Reed%20Diffuser%20Bases",
    imageSrc: "/videos/jodhpur-sunsets-reed-diffuser-poster.webp",
    imageAlt: "Jodhpur Sunsets ready-to-use reed diffuser oil beside a glass diffuser vase arranged with dried floral bunches",
  },
  {
    id: "ekora-rd-bases",
    kind: "composite",
    eyebrow: "House of Ekora R&D • Live Studio Showcase",
    title: "Ready-to-Use Attars, Reed & Car Diffusers",
    subtitle: "29 boutique attars (Honey & Plain textures) plus 16 interchangeable reed & car diffuser bases.",
    priceTag: "Starting ₹135 · Trial 10 ml to 1 Litre",
    ctaLabel: "Explore Bases & Attars",
    href: "/shop?category=Perfume+%26+Diffuser+Bases",
    imageSrc: "/images/products/readymade-bases/attar/noor-gulab-ready-to-use-attar.webp",
    imageAlt: "House of Ekora glass apothecary bottles for Noor Gulab Attar, Evergreen Reed Diffuser, and Café Noir Car Base",
    accentImages: [
      "/images/products/readymade-bases/reed/evergreen-reed-diffuser-base.webp",
      "/images/products/readymade-bases/attar/noor-gulab-ready-to-use-attar.webp",
      "/images/products/readymade-bases/car/cafe-noir-car-diffuser-base.webp",
    ],
    notesBadge: ["Honey & Plain Attars", "Pour-Ready Diffusers", "500 ml & 1 L Packs"],
    durationMs: 6000,
  },
  {
    id: "silicone-moulds-gypsum",
    kind: "photo",
    eyebrow: "Precision 3D Moulds & Gypsum",
    title: "Architectural Resin, Wax & Stone Casting",
    subtitle: "Tear-resistant platinum silicone moulds and bubble-free gypsum casting powder.",
    priceTag: "Moulds from ₹38 · Gypsum ₹110/kg",
    ctaLabel: "Shop Moulds & Gypsum",
    href: "/shop?department=Precision%20Studio%20Moulds&sort=price_asc",
    imageSrc: "/images/resin_stone_bg.jpg",
    imageAlt: "Cast gypsum and eco-resin home decor trays and sculptural forms",
    durationMs: 5500,
  },
  {
    id: "vessels-packaging",
    kind: "photo",
    eyebrow: "Vessels & Rigid Packaging",
    title: "Candle Jars, Tins & Rigid Mailer Boxes",
    subtitle: "Boutique containers, labels, and pan-India studio packaging at factory rates.",
    priceTag: "Jars & packing from ₹5",
    ctaLabel: "Shop Packaging",
    href: "/shop?department=Vessels%20%26%20Packaging%20Studio&sort=price_asc",
    imageSrc: "/images/containers_tins_bg.jpg",
    imageAlt: "Matte black tins, glass candle jars, and apothecary packaging containers",
    durationMs: 5500,
  },
];

const QUICK_PRICE_PILLS = [
  { label: "Moulds from ₹38", href: "/shop?department=Precision%20Studio%20Moulds&sort=price_asc" },
  { label: "Gypsum ₹110/kg", href: "/shop?q=gypsum" },
  { label: "Oils from ₹109", href: "/shop?category=Fragrance%20Oils&sort=price_asc" },
  { label: "Packing from ₹5", href: "/shop?department=Vessels%20%26%20Packaging%20Studio&sort=price_asc" },
];

export default function HeroShowcaseCarousel({
  slides = HERO_SHOWCASE_SLIDES,
}: {
  slides?: HeroMediaSlide[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const totalSlides = slides.length;
  const activeSlide = slides[activeIndex] ?? slides[0];
  const isPlaying = !isPaused && !isHovered;

  // Respect user OS reduced-motion preference on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      setIsPaused(true);
    }
  }, []);

  const goNext = useCallback(() => {
    setProgress(0);
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const goPrev = useCallback(() => {
    setProgress(0);
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  const goTo = useCallback((idx: number) => {
    setProgress(0);
    setActiveIndex(idx);
  }, []);

  // Auto-advance timer for photo & animated composite slides (videos advance on `onEnded`)
  useEffect(() => {
    if (!activeSlide || activeSlide.kind === "video") return;
    if (!isPlaying) return;

    const duration = activeSlide.durationMs ?? 5500;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const pct = Math.min(100, (elapsed / duration) * 100);
      setProgress(pct);
      if (elapsed >= duration) {
        goNext();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeIndex, activeSlide, isPlaying, goNext]);

  // Synchronize `<video>` play/pause and mute state
  useEffect(() => {
    if (activeSlide?.kind !== "video") return;
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = isMuted;
    if (isPlaying) {
      void vid.play().catch(() => {
        // Fallback silently if autoplay is blocked; user still has manual Play & arrows
      });
    } else {
      vid.pause();
    }
  }, [activeIndex, activeSlide, isPlaying, isMuted]);

  const handleVideoTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || !vid.duration || Number.isNaN(vid.duration)) return;
    setProgress(Math.min(100, (vid.currentTime / vid.duration) * 100));
  };

  return (
    <div
      style={{ flex: "1.05 1 340px", minWidth: 0 }}
      className="flex flex-col gap-3"
    >
      <div
        role="group"
        aria-roledescription="carousel"
        aria-label="Ekora Bazaar craft studio showcase"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(delta) > 42) {
            if (delta < 0) goNext();
            else goPrev();
          }
        }}
        style={{ touchAction: "pan-y" }}
        className="relative w-full h-[370px] sm:h-[420px] lg:h-[470px] rounded-[22px] overflow-hidden border border-[#1A1613]/15 bg-[#1A1613] shadow-[0_22px_55px_-20px_rgba(26,22,19,0.38)]"
      >
        {/* Top segmented progress & slide counter bar */}
        <div className="absolute top-3 left-3 right-3 z-20 flex items-center gap-2 pointer-events-auto">
          <div className="flex-1 flex items-center gap-1.5 bg-black/35 backdrop-blur-md px-2.5 py-1.5 rounded-full">
            {slides.map((s, idx) => {
              const isCurrent = idx === activeIndex;
              const isDone = idx < activeIndex;
              const fillWidth = isCurrent ? `${progress}%` : isDone ? "100%" : "0%";
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-label={`Go to slide ${idx + 1}: ${s.title}`}
                  className="flex-1 min-h-[24px] flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded"
                >
                  <span className="w-full h-1.5 rounded-full bg-white/30 overflow-hidden block">
                    <span
                      className="h-full bg-[#F6C892] block transition-[width] duration-75"
                      style={{ width: fillWidth }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? "Play showcase" : "Pause showcase"}
            className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {isPaused ? <Play className="w-4 h-4 fill-current" aria-hidden="true" /> : <Pause className="w-4 h-4" aria-hidden="true" />}
          </button>

          {activeSlide?.kind === "video" && (
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? "Unmute showcase video" : "Mute showcase video"}
              className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isMuted ? <VolumeX className="w-4 h-4" aria-hidden="true" /> : <Volume2 className="w-4 h-4" aria-hidden="true" />}
            </button>
          )}
        </div>

        {/* Visual Media Stage */}
        {activeSlide?.kind === "video" && activeSlide.videoSrc ? (
          <video
            ref={videoRef}
            key={activeSlide.id}
            src={activeSlide.videoSrc}
            poster={activeSlide.imageSrc}
            aria-label={activeSlide.imageAlt}
            muted={isMuted}
            playsInline
            preload="metadata"
            onTimeUpdate={handleVideoTimeUpdate}
            onEnded={goNext}
            className="w-full h-full object-cover"
          />
        ) : activeSlide?.kind === "composite" ? (
          <div
            key={activeSlide.id}
            className="relative w-full h-full flex items-center justify-center overflow-hidden"
            style={{
              background:
                "radial-gradient(circle at 50% 35%, #F6EDE0 0%, #EADBC7 48%, #2E2118 100%)",
            }}
          >
            {/* Ambient animated botanical/amber aura */}
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-35 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle at 25% 20%, rgba(168, 82, 15, 0.35), transparent 55%), radial-gradient(circle at 80% 30%, rgba(11, 107, 78, 0.25), transparent 50%)",
              }}
            />

            {/* Floating R&D Bottle Trio */}
            <div className="relative z-10 flex items-end justify-center gap-3 sm:gap-5 px-6 pb-28 sm:pb-24 pt-12">
              {(activeSlide.accentImages ?? [activeSlide.imageSrc]).map((src, i) => {
                const isCenter = i === 1;
                return (
                  <div
                    key={src}
                    style={{ animationDelay: `${i * 0.45}s` }}
                    className={`rounded-2xl overflow-hidden bg-white/95 border border-[#E8E2D9] shadow-xl transition-transform duration-500 anim-float-slow ${
                      isCenter
                        ? "w-28 h-36 sm:w-36 sm:h-44 scale-105 z-10 ring-2 ring-[#A8520F]/30"
                        : "w-22 h-28 sm:w-28 sm:h-36 opacity-95"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={isCenter ? activeSlide.imageAlt : ""}
                      aria-hidden={!isCenter}
                      className="w-full h-full object-cover"
                    />
                  </div>
                );
              })}
            </div>

            {/* Animated Notes Ribbon */}
            {activeSlide.notesBadge && (
              <div
                aria-hidden="true"
                className="absolute top-16 left-4 right-4 z-10 flex flex-wrap justify-center gap-1.5"
              >
                {activeSlide.notesBadge.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 text-[#1A1613] border border-[#D9CEBE] text-[11px] font-semibold shadow-xs"
                  >
                    <Sparkles className="w-3 h-3 text-[#A8520F]" />
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div key={activeSlide.id} className="w-full h-full overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeSlide.imageSrc}
              alt={activeSlide.imageAlt}
              className={`w-full h-full object-cover anim-ken-burns ${
                isPlaying ? "anim-ken-burns-active" : ""
              }`}
            />
          </div>
        )}

        {/* Legibility gradient scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#14100D]/95 via-[#14100D]/65 to-transparent pointer-events-none"
        />

        {/* Prev / Next Navigation Arrows */}
        <div className="absolute inset-y-0 left-2.5 flex items-center z-20 pointer-events-none">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="pointer-events-auto w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-md border border-white/25 text-white flex items-center justify-center transition-all hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="absolute inset-y-0 right-2.5 flex items-center z-20 pointer-events-none">
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="pointer-events-auto w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-md border border-white/25 text-white flex items-center justify-center transition-all hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Bottom Caption & Action Bar */}
        <div className="absolute inset-x-0 bottom-0 z-20 p-4 sm:p-5 text-white flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#F6C892]">
            <span>{activeSlide.eyebrow}</span>
            <span className="font-mono text-white/80 shrink-0">
              {String(activeIndex + 1).padStart(2, "0")} / {String(totalSlides).padStart(2, "0")}
            </span>
          </div>

          <h2
            className="m-0 font-serif font-semibold text-xl sm:text-2xl leading-tight text-white"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            {activeSlide.title}
          </h2>

          <p className="m-0 text-xs sm:text-sm text-white/85 leading-snug line-clamp-2 max-w-[92%]">
            {activeSlide.subtitle}
          </p>

          <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-white/15 border border-white/20 text-xs font-semibold text-[#FBE3C4]">
              {activeSlide.priceTag}
            </span>

            <Link
              href={activeSlide.href}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#A8520F] hover:bg-[#8E430B] text-white text-xs font-bold uppercase tracking-wider transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>{activeSlide.ctaLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Price Entry Chips (keeps starting prices 1 click away) */}
      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_PRICE_PILLS.map((pill) => (
          <Link
            key={pill.label}
            href={pill.href}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white border border-[#E8E2D9] text-[#4A423B] hover:border-[#A8520F] hover:text-[#A8520F] transition-colors"
          >
            {pill.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
