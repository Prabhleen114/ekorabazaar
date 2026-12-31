"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

interface CampaignVideoItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  videoSrc: string;
  posterSrc: string;
  backdropColor: string;
  ctaLabel: string;
  ctaHref: string;
  videoAriaLabel: string;
  posterAlt: string;
}

const CAMPAIGN_VIDEOS: readonly CampaignVideoItem[] = [
  {
    id: "malabar-rose",
    title: "Malabar Rose",
    subtitle: "Ready-to-Use Attar Oil",
    description: "A beautiful floral fragrance for your personal fragrance collection.",
    videoSrc: "/videos/malabar-rose-attar.mp4",
    posterSrc: "/videos/malabar-rose-attar-poster.webp",
    backdropColor: "#2C131A",
    ctaLabel: "Explore Attar Oils",
    ctaHref: "/shop?category=Ready-to-Use%20Attars",
    videoAriaLabel: "Malabar Rose Ready-to-Use Attar Oil campaign film by Ekora Bazaar",
    posterAlt: "Malabar Rose ready-to-use attar oil dropper bottle alongside an ornate rose-gold attar bottle with fresh pink rose petals",
  },
  {
    id: "monsoon-petrichor",
    title: "Monsoon Petrichor",
    subtitle: "Car Freshener Refill",
    description: "Bring the refreshing feeling of rain-soaked earth into every drive.",
    videoSrc: "/videos/monsoon-petrichor-car-freshener.mp4",
    posterSrc: "/videos/monsoon-petrichor-car-freshener-poster.webp",
    backdropColor: "#0E1F21",
    ctaLabel: "Explore Product",
    ctaHref: "/products/8088",
    videoAriaLabel: "Monsoon Petrichor Car Freshener Refill campaign film by Ekora Bazaar",
    posterAlt: "Monsoon Petrichor car freshener refill bottle next to a hanging glass car diffuser against a rain-streaked windshield",
  },
  {
    id: "jodhpur-sunsets",
    title: "Jodhpur Sunsets",
    subtitle: "Reed Diffuser Oil & Floral Bunches",
    description: "Create a beautiful, fragrant atmosphere in your space.",
    videoSrc: "/videos/jodhpur-sunsets-reed-diffuser.mp4",
    posterSrc: "/videos/jodhpur-sunsets-reed-diffuser-poster.webp",
    backdropColor: "#281810",
    ctaLabel: "Explore Diffuser Oils",
    ctaHref: "/shop?category=Scented%20Reed%20Diffuser%20Bases",
    videoAriaLabel: "Jodhpur Sunsets Reed Diffuser Oil and Floral Bunches campaign film by Ekora Bazaar",
    posterAlt: "Jodhpur Sunsets ready-to-use reed diffuser oil beside a glass diffuser vase arranged with dried floral bunches at sunset",
  },
];

function usePrefersReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReduced(mediaQuery.matches);
    sync();
    mediaQuery.addEventListener("change", sync);
    return () => mediaQuery.removeEventListener("change", sync);
  }, []);

  return prefersReduced;
}

interface CampaignVideoCardProps {
  item: CampaignVideoItem;
  prefersReducedMotion: boolean;
}

function CampaignVideoCard({ item, prefersReducedMotion }: CampaignVideoCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasCalledLoadRef = useRef(false);

  const [shouldAttachSource, setShouldAttachSource] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [userRequestedPlay, setUserRequestedPlay] = useState(false);
  const [hasError, setHasError] = useState(false);

  const allowAutoPlay = !prefersReducedMotion;

  // Observe actual card entry into viewport to attach MP4 source lazily (avoids fetching video bytes at initial load).
  useEffect(() => {
    const node = cardRef.current;
    if (!node || hasError || typeof IntersectionObserver === "undefined") return;

    const loadObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && (allowAutoPlay || userRequestedPlay)) {
            setShouldAttachSource(true);
            loadObserver.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px 40px 80px", threshold: 0.05 }
    );

    loadObserver.observe(node);
    return () => loadObserver.disconnect();
  }, [allowAutoPlay, userRequestedPlay, hasError]);

  // Observe actual viewport visibility to play when visible and pause when sufficiently scrolled away.
  useEffect(() => {
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const viewObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            setIsInView(true);
          } else if (!entry.isIntersecting || entry.intersectionRatio < 0.15) {
            setIsInView(false);
          }
        }
      },
      { threshold: [0, 0.15, 0.35, 0.65] }
    );

    viewObserver.observe(node);
    return () => viewObserver.disconnect();
  }, []);

  // Ensure muted DOM property is set and trigger media load once when source is lazily attached.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.defaultMuted = true;
    video.muted = true;
    if (shouldAttachSource && !hasCalledLoadRef.current) {
      hasCalledLoadRef.current = true;
      video.load();
    }
  }, [shouldAttachSource]);

  // Coordinate playback with viewport visibility, tab visibility, reduced-motion, and user toggle.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !shouldAttachSource || hasError) return;

    const shouldPlay =
      isInView &&
      !userPaused &&
      (allowAutoPlay || userRequestedPlay) &&
      (typeof document === "undefined" || !document.hidden);

    const syncPlayback = () => {
      if (shouldPlay && !document.hidden) {
        video.muted = true;
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            setIsPlaying(false);
          });
        }
      } else {
        video.pause();
      }
    };

    syncPlayback();

    const handleVisibilityChange = () => syncPlayback();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [shouldAttachSource, isInView, allowAutoPlay, userPaused, userRequestedPlay, hasError]);

  const handleTogglePlayback = () => {
    if (hasError) return;
    const video = videoRef.current;

    if (!isPlaying) {
      setUserPaused(false);
      setUserRequestedPlay(true);
      setShouldAttachSource(true);
      if (video && shouldAttachSource) {
        video.muted = true;
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => setIsPlaying(false));
        }
      }
    } else {
      setUserPaused(true);
      setUserRequestedPlay(false);
      video?.pause();
    }
  };

  // Trigger playback cleanly once a user-requested source finishes loading metadata (reduced-motion flow).
  const handleCanPlay = () => {
    setIsReady(true);
    if (userRequestedPlay && !userPaused && isInView && videoRef.current) {
      videoRef.current.muted = true;
      videoRef.current.play().catch(() => setIsPlaying(false));
    }
  };

  return (
    <article
      ref={cardRef}
      className="group flex flex-col shrink-0 w-[78vw] max-w-[300px] sm:w-[44%] sm:min-w-[268px] sm:max-w-[310px] lg:w-auto lg:min-w-0 lg:max-w-none snap-center sm:snap-start lg:snap-align-none"
    >
      {/* 9:16 Campaign Film Frame */}
      <div
        className="relative aspect-[9/16] w-full overflow-hidden rounded-[20px] border border-[#E5DAD0] shadow-[0_14px_38px_-18px_rgba(41,30,23,0.22)] transition-shadow duration-500 motion-reduce:transition-none lg:group-hover:shadow-[0_22px_48px_-20px_rgba(41,30,23,0.3)]"
        style={{ backgroundColor: item.backdropColor }}
      >
        {/* Crisp poster / fallback layer — prevents blank frames before decode or if reduced-motion/offline */}
        <Image
          src={item.posterSrc}
          alt={item.posterAlt}
          fill
          sizes="(max-width: 639px) 300px, 280px"
          unoptimized
          loading="lazy"
          className="object-cover select-none"
        />

        {!hasError && (
          <video
            ref={videoRef}
            width={576}
            height={1024}
            poster={item.posterSrc}
            muted
            loop
            playsInline
            preload={shouldAttachSource ? "metadata" : "none"}
            aria-label={item.videoAriaLabel}
            onLoadedData={() => setIsReady(true)}
            onCanPlay={handleCanPlay}
            onPlaying={() => {
              setIsReady(true);
              setIsPlaying(true);
            }}
            onPause={() => setIsPlaying(false)}
            onError={() => {
              setHasError(true);
              setIsPlaying(false);
            }}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 motion-reduce:transition-none ${
              isReady ? "opacity-100" : "opacity-0"
            }`}
          >
            {shouldAttachSource && <source src={item.videoSrc} type="video/mp4" />}
            Your browser does not support HTML5 video playback.
          </video>
        )}

        {/* Discreet accessible Play/Pause control in empty lower margin */}
        {!hasError && (
          <button
            type="button"
            onClick={handleTogglePlayback}
            aria-label={isPlaying ? `Pause ${item.title} video` : `Play ${item.title} video`}
            className="absolute bottom-3.5 right-3.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-[#291E17]/50 text-white/95 backdrop-blur-sm transition-colors duration-200 hover:bg-[#291E17]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#291E17] cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[0.5px]" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Editorial Product Copy */}
      <div className="flex flex-1 flex-col items-center px-1.5 pt-4 text-center font-sans">
        <span className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9F481C] whitespace-nowrap">
          {item.subtitle}
        </span>
        <h3 className="m-0 font-serif text-[22px] sm:text-[25px] font-normal leading-tight tracking-[-0.025em] text-[#291E17]">
          {item.title}
        </h3>
        <p className="mt-1.5 mb-0 max-w-[30ch] text-[14px] leading-[1.5] text-[#66584F] text-balance">
          {item.description}
        </p>

        <div className="mt-auto pt-3.5">
          <Link
            href={item.ctaHref}
            className="inline-flex items-center gap-1.5 border-b border-[#291E17]/30 pb-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#291E17] transition-colors duration-200 hover:border-[#9F481C] hover:text-[#9F481C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9F481C] focus-visible:ring-offset-4 rounded-[2px] no-underline"
          >
            <span>{item.ctaLabel}</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function CampaignVideosSection() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Track active slide on mobile/tablet horizontal scroll for subtle indicator dots.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const handleScroll = () => {
      const cards = Array.from(track.querySelectorAll("article"));
      if (cards.length === 0) return;
      const trackCenter = track.scrollLeft + track.clientWidth / 2;
      let closestIdx = 0;
      let minDist = Number.POSITIVE_INFINITY;
      cards.forEach((card, idx) => {
        const cardCenter = card.offsetLeft + card.offsetWidth / 2;
        const dist = Math.abs(trackCenter - cardCenter);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = idx;
        }
      });
      setActiveIndex(closestIdx);
    };

    track.addEventListener("scroll", handleScroll, { passive: true });
    return () => track.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSlide = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(CAMPAIGN_VIDEOS.length - 1, index));
    const cards = Array.from(track.querySelectorAll("article"));
    const target = cards[clamped];
    if (target) {
      target.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        inline: "start",
        block: "nearest",
      });
      setActiveIndex(clamped);
    }
  };

  return (
    <section
      id="signature-films"
      aria-labelledby="campaign-videos-heading"
      className="w-full overflow-x-clip border-y border-[#E5DAD0] bg-[#FCF9F4] py-10 sm:py-12 lg:py-14 font-sans"
    >
      <div className="mx-auto w-full px-4 sm:px-6 lg:px-8" style={{ maxWidth: "1060px" }}>
        {/* Centered Editorial Header */}
        <div className="mx-auto mb-7 max-w-2xl text-center sm:mb-9">
          <div className="mb-2.5 inline-flex items-center gap-3">
            <span className="h-px w-8 bg-[#9F481C]/70" aria-hidden="true" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9F481C]">
              House of Ekora
            </span>
            <span className="h-px w-8 bg-[#9F481C]/70" aria-hidden="true" />
          </div>

          <h2
            id="campaign-videos-heading"
            className="m-0 font-serif text-[32px] sm:text-[38px] lg:text-[42px] font-normal leading-[1.12] tracking-[-0.03em] text-[#291E17] text-balance"
          >
            A Little Luxury
            <br className="sm:hidden" /> in Every Drop
          </h2>

          <p className="mx-auto mt-2.5 mb-0 max-w-[52ch] text-[15px] sm:text-[16px] leading-[1.5] text-[#66584F] text-balance">
            Discover fragrances and thoughtful creations that make everyday moments special.
          </p>
        </div>

        {/* Tablet Scroll Controls */}
        <div className="mb-4 hidden sm:flex lg:hidden items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => scrollToSlide(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="Previous campaign video"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D9CBBF] bg-white text-[#291E17] transition-colors hover:bg-[#291E17] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollToSlide(activeIndex + 1)}
            disabled={activeIndex >= CAMPAIGN_VIDEOS.length - 1}
            aria-label="Next campaign video"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D9CBBF] bg-white text-[#291E17] transition-colors hover:bg-[#291E17] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Responsive Track: Swipeable carousel on mobile/tablet, balanced 3-card row on desktop */}
        <div
          ref={trackRef}
          role="region"
          aria-label="Featured fragrance campaign videos"
          className="ek-track -mx-4 flex gap-4 overflow-x-auto px-4 scroll-px-4 pt-1 pb-4 snap-x snap-mandatory no-scrollbar sm:-mx-6 sm:gap-6 sm:px-6 sm:scroll-px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-7 xl:gap-8 lg:overflow-visible lg:px-0 lg:pt-0 lg:pb-0"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {CAMPAIGN_VIDEOS.map((item) => (
            <CampaignVideoCard
              key={item.id}
              item={item}
              prefersReducedMotion={prefersReducedMotion}
            />
          ))}
        </div>

        {/* Mobile/Tablet Swipe Indicator Dots */}
        <div className="mt-2 flex items-center justify-center gap-1 lg:hidden" aria-label="Campaign video navigation">
          {CAMPAIGN_VIDEOS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSlide(idx)}
              aria-label={`View ${item.title} video`}
              aria-current={activeIndex === idx ? "true" : undefined}
              className="inline-flex h-6 min-w-6 items-center justify-center cursor-pointer"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                  activeIndex === idx ? "w-6 bg-[#9F481C]" : "w-1.5 bg-[#D5C7BA] hover:bg-[#9F481C]/70"
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
