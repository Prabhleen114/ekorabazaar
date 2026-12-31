"use client";

import { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { openMiniCart } from "@/components/MiniCartDrawer";
import { getGuestCart } from "@/lib/guest-cart";
import ProductImageClient from "@/components/ProductImageClient";
import QuickAddButton from "@/components/QuickAddButton";
import HomepageFaqAccordion from "@/components/HomepageFaqAccordion";
import BestSellersSection, { type BestSellerProduct } from "@/components/BestSellersSection";
import CampaignVideosSection from "@/components/CampaignVideosSection";
import WhySourceFromEkora from "@/components/WhySourceFromEkora";
import BuyerNavbar from "@/components/BuyerNavbar";
import MakerNavigator, { type PublicOffer } from "@/components/MakerNavigator";
import { FlaskConical, BookOpen, Scale, Compass, Calculator, ClipboardList, Sparkles } from "lucide-react";

interface TrendingProduct {
  id: string | number;
  name: string;
  category: string;
  image: string;
  price?: number | string;
  isQuoteOnly?: boolean;
  inStock?: boolean;
  packagingUnit?: string | null;
  variants?: Array<{ price: number; size?: string }>;
  tiers?: Array<{ price: number | string }>;
}

interface HomepageClientProps {
  homeOffer?: PublicOffer | null;
  trendingProducts: TrendingProduct[];
  bestSellerProducts?: BestSellerProduct[];
}

export default function HomepageClient({ trendingProducts, bestSellerProducts, homeOffer }: HomepageClientProps) {
  const router = useRouter();
  const coverTrackRef = useRef<HTMLDivElement>(null);
  const scrollTrack = (dir: number) => {
    if (!coverTrackRef.current) return;
    const track = coverTrackRef.current;
    const scrollAmount = Math.min(track.clientWidth * 0.88, 920) + 20;
    track.scrollBy({ left: dir * scrollAmount, behavior: "smooth" });
  };

  const scrollToCover = (id: string) => {
    const el = document.getElementById("cover-" + id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    }
  };

  const slides = [
    {
      id: "candles",
      no: "01",
      tab: "Candles",
      name: "Candles",
      tagline: "Start your own candle brand.",
      price: "Moulds from ₹69 · Wax from ₹70",
      bg: "#FBE3C4",
      cta: "See candle supplies",
      href: "/shop?discipline=candle-studio",
      chips: [
        { label: "Wax", href: "/shop?category=Candle%20Waxes%20%26%20Additives" },
        { label: "Perfume oils", href: "/shop?category=Fragrance%20Oils" },
        { label: "Jars", href: "/shop?category=Candle%20Jars%20%26%20Containers" },
        { label: "Candle moulds", href: "/shop?category=Candle%20%26%20Pillar%20Moulds" },
        { label: "Colours", href: "/shop?category=Micas%20%26%20Pigments" },
      ],
    },
    {
      id: "soap",
      no: "02",
      tab: "Soap & bath",
      name: "Soap & Bath",
      tagline: "Pour it, set it, sell it.",
      price: "Moulds from ₹38 · Bases from ₹225",
      bg: "#F9D9D6",
      cta: "See soap supplies",
      href: "/shop?discipline=soap-atelier",
      chips: [
        { label: "Soap bases", href: "/shop?category=Artisan%20Soap%20Bases" },
        { label: "Body scrubs", href: "/shop?category=Body%20%26%20Facial%20Scrubs" },
        { label: "Skin-safe scents", href: "/shop?category=Skin%20Safe%20Fragrances" },
        { label: "Soap moulds", href: "/shop?category=Soap%20%26%20Bar%20Moulds" },
        { label: "Butters & oils", href: "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils" },
      ],
    },
    {
      id: "stone",
      no: "03",
      tab: "Stone & décor",
      name: "Stone & Concrete Décor",
      tagline: "Make pots, trays and décor pieces.",
      price: "Gypsum ₹110/kg · Moulds from ₹35",
      bg: "#E4E0D8",
      cta: "See stone supplies",
      href: "/shop?category=Eco-Resin%20%26%20Stone%20Moulds",
      chips: [
        { label: "Gypsum powder", href: "/shop?q=gypsum" },
        { label: "Stone moulds", href: "/shop?category=Eco-Resin%20%26%20Stone%20Moulds" },
        { label: "Colours", href: "/shop?category=Micas%20%26%20Pigments" },
      ],
    },
    {
      id: "resin",
      no: "04",
      tab: "Resin art",
      name: "Resin Art",
      tagline: "Keep flowers and memories forever.",
      price: "Moulds from ₹35 · Pigments from ₹27",
      bg: "#D6E8F2",
      cta: "See resin supplies",
      href: "/shop?category=Eco-Resin%20%26%20Stone%20Moulds",
      chips: [
        { label: "Resin moulds", href: "/shop?category=Eco-Resin%20%26%20Stone%20Moulds" },
        { label: "Colour powders", href: "/shop?category=Micas%20%26%20Pigments" },
      ],
    },
    {
      id: "perfume",
      no: "05",
      tab: "Perfume & attar",
      name: "Perfume & Attar",
      tagline: "Fill your own bottle with your own scent.",
      price: "Oils from ₹109 · Bottles from ₹10",
      bg: "#E8DDF3",
      cta: "See perfume supplies",
      href: "/shop?department=Scent%20%26%20Flavor%20Lab",
      chips: [
        { label: "Perfume oils", href: "/shop?category=Fragrance%20Oils" },
        { label: "Essential oils", href: "/shop?category=Essential%20Oils" },
        { label: "Attar bottles", href: "/shop?category=Attar%20%26%20Perfume%20Bottles" },
        { label: "Floral waters", href: "/shop?category=Hydrosols%20%26%20Floral%20Waters" },
      ],
    },
    {
      id: "sweets",
      no: "06",
      tab: "Chocolate",
      name: "Chocolate & Sweets",
      tagline: "Shape treats people remember.",
      price: "Moulds from ₹69 · Flavours from ₹130",
      bg: "#EBD5C3",
      cta: "See sweets supplies",
      href: "/shop?category=Culinary%20%26%20Fondant%20Moulds",
      chips: [
        { label: "Food-safe flavours", href: "/shop?category=Food-Grade%20Flavor%20Oils" },
        { label: "Chocolate moulds", href: "/shop?category=Culinary%20%26%20Fondant%20Moulds" },
        { label: "Fondant moulds", href: "/shop?category=Culinary%20%26%20Fondant%20Moulds" },
      ],
    },
    {
      id: "care",
      no: "07",
      tab: "Hair & skin",
      name: "Hair & Skin Care",
      tagline: "Make your own creams, oils and shampoos.",
      price: "Bases from ₹60 · Jars from ₹10",
      bg: "#DDEBD3",
      cta: "See care supplies",
      href: "/shop?department=Casting%20Mediums%20%26%20Raw%20Bases",
      chips: [
        { label: "Hair & skin bases", href: "/shop?category=Skincare%20%26%20Body%20Bases" },
        { label: "Butters & oils", href: "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils" },
        { label: "Preservatives", href: "/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals" },
        { label: "Jars & bottles", href: "/shop?category=Cosmetic%20Jars%20%26%20Bottles" },
      ],
    },
    {
      id: "home",
      no: "08",
      tab: "Room scents",
      name: "Room Fragrance",
      tagline: "Make every home smell lovely.",
      price: "Diffusers from ₹15 · Oils from ₹109",
      bg: "#FCEFC2",
      cta: "See room scent supplies",
      href: "/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks",
      chips: [
        { label: "Diffuser bottles & reeds", href: "/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks" },
        { label: "Reed & car bases", href: "/shop?category=Perfume%20%26%20Diffuser%20Bases" },
        { label: "Car hanging diffusers", href: "/shop?category=Car%20Hanging%20Diffusers" },
      ],
    },
    {
      id: "packing",
      no: "09",
      tab: "Jars & packing",
      name: "Jars & Packing",
      tagline: "Make it look ready to sell.",
      price: "Boxes & Jars from ₹5",
      bg: "#D9E7E4",
      cta: "See all packing",
      href: "/shop?department=Vessels%20%26%20Packaging%20Studio",
      chips: [
        { label: "Jars", href: "/shop?category=Candle%20Jars%20%26%20Containers" },
        { label: "Bottles", href: "/shop?category=Attar%20%26%20Perfume%20Bottles" },
        { label: "Tins", href: "/shop?category=Metal%20Containers%20%26%20Tins" },
        { label: "Boxes", href: "/shop?category=Packaging%20Boxes%20%26%20Mailers" },
        { label: "Gift bags", href: "/shop?category=Gift%20Bags%20%26%20Pouches" },
        { label: "Labels", href: "/shop?category=Stickers%20%26%20Labels" },
      ],
    },
  ];

  const departments = [
    {
      name: "Bases",
      blurb: "Wax, soap base, butters and oils: what you melt and pour.",
      seeAllHref: "/shop?department=Casting%20Mediums%20%26%20Raw%20Bases",
      chips: [
        { label: "Candle Waxes & Additives", href: "/shop?category=Candle%20Waxes%20%26%20Additives" },
        { label: "Artisan Soap Bases", href: "/shop?category=Artisan%20Soap%20Bases" },
        { label: "Skincare & Body Bases", href: "/shop?category=Skincare%20%26%20Body%20Bases" },
        { label: "Body & Facial Scrubs", href: "/shop?category=Body%20%26%20Facial%20Scrubs" },
        { label: "Haircare & Wash Bases", href: "/shop?category=Haircare%20%26%20Wash%20Bases" },
        { label: "Raw Butters & Carrier Oils", href: "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils" },
        { label: "Cosmetic Preservatives & Chemicals", href: "/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals" },
      ],
    },
    {
      name: "Scents & Flavours",
      blurb: "Perfume oils, essential oils and food-safe flavours.",
      seeAllHref: "/shop?department=Scent%20%26%20Flavor%20Lab",
      chips: [
        { label: "Fine Fragrances", href: "/shop?category=Fine%20Fragrances" },
        { label: "Fragrance Oils", href: "/shop?category=Fragrance%20Oils" },
        { label: "Skin Safe Fragrances", href: "/shop?category=Skin%20Safe%20Fragrances" },
        { label: "Essential Oils", href: "/shop?category=Essential%20Oils" },
        { label: "Perfume & Diffuser Bases", href: "/shop?category=Perfume%20%26%20Diffuser%20Bases" },
        { label: "Food-Grade Flavor Oils", href: "/shop?category=Food-Grade%20Flavor%20Oils" },
        { label: "Hydrosols & Floral Waters", href: "/shop?category=Hydrosols%20%26%20Floral%20Waters" },
      ],
    },
    {
      name: "Colours",
      blurb: "Colour powders for wax, soap and resin.",
      seeAllHref: "/shop?category=Micas%20%26%20Pigments",
      chips: [{ label: "Micas & Pigments", href: "/shop?category=Micas%20%26%20Pigments" }],
    },
    {
      name: "Moulds",
      blurb: "Silicone moulds for candles, soap, resin, stone and food.",
      seeAllHref: "/shop?department=Precision%20Studio%20Moulds&sort=price_asc",
      chips: [
        { label: "Candle & Pillar Moulds", href: "/shop?category=Candle%20%26%20Pillar%20Moulds" },
        { label: "Soap & Bar Moulds", href: "/shop?category=Soap%20%26%20Bar%20Moulds" },
        { label: "Eco-Resin & Stone Moulds", href: "/shop?category=Eco-Resin%20%26%20Stone%20Moulds" },
        { label: "Resin Art & Casting Moulds", href: "/shop?category=Resin%20Art%20%26%20Casting%20Moulds" },
        { label: "Culinary & Fondant Moulds", href: "/shop?category=Culinary%20%26%20Fondant%20Moulds" },
        { label: "General Silicone Moulds", href: "/shop?category=General%20Silicone%20Moulds" },
      ],
    },
    {
      name: "Jars, Bottles & Packing",
      blurb: "Everything to hold, pack and sell what you make.",
      seeAllHref: "/shop?department=Vessels%20%26%20Packaging%20Studio",
      chips: [
        { label: "Candle Jars & Containers", href: "/shop?category=Candle%20Jars%20%26%20Containers" },
        { label: "Attar & Perfume Bottles", href: "/shop?category=Attar%20%26%20Perfume%20Bottles" },
        { label: "Diffuser Bottles & Reed Sticks", href: "/shop?category=Diffuser%20Bottles%20%26%20Reed%20Sticks" },
        { label: "Car Hanging Diffusers", href: "/shop?category=Car%20Hanging%20Diffusers" },
        { label: "Cosmetic Jars & Bottles", href: "/shop?category=Cosmetic%20Jars%20%26%20Bottles" },
        { label: "Metal Containers & Tins", href: "/shop?category=Metal%20Containers%20%26%20Tins" },
        { label: "Packaging Boxes & Mailers", href: "/shop?category=Packaging%20Boxes%20%26%20Mailers" },
        { label: "Gift Bags & Pouches", href: "/shop?category=Gift%20Bags%20%26%20Pouches" },
        { label: "Stickers & Labels", href: "/shop?category=Stickers%20%26%20Labels" },
      ],
    },
    {
      name: "Tools, Decor & Studio",
      blurb: "Workshop equipment, wick hardware, casting accessories and festive urlis.",
      seeAllHref: "/shop?department=Tools%20%26%20Studio%20Equipment",
      chips: [
        { label: "Wick Systems & Hardware", href: "/wholesale/wick-systems-hardware" },
        { label: "Resin & Concrete Craft", href: "/wholesale/resin-concrete-craft" },
        { label: "Decor & Urlis", href: "/wholesale/decor-accessories" },
        { label: "DIY & Starter Kits", href: "/wholesale/diy-starter-kits" },
        { label: "Melting Pots & Pitchers", href: "/wholesale/mixing-pouring-tools" },
        { label: "Studio Equipment", href: "/wholesale/studio-equipment" },
      ],
    },
  ];

  return (
    <div
      className="ek-home"
      style={{
        width: "100%",
        boxSizing: "border-box",
        overflowX: "hidden",
      }}
    >
      <BuyerNavbar />

      <main id="main-content">
      <MakerNavigator items={bestSellerProducts} offer={homeOffer} />

      {/* ── 5.05 Signature Fragrance Campaign Videos (retained directly below Shop by Category) ── */}
      <CampaignVideosSection />

      {/* ── 5.1 Best Sellers Section (original image style & product names) ── */}
      <div id="bestsellers" style={{ scrollMarginTop: 170 }}>
        <BestSellersSection initialItems={bestSellerProducts} />
      </div>

      {/* ── 5.2 Why Source from Ekora? ── */}
      <WhySourceFromEkora />

      {/* ── 6. Swipe Collection Showcase ── */}
      <section
        id="collection"
        style={{
          padding: "clamp(32px, 5vw, 56px) 0 clamp(24px, 4vw, 40px)",
          display: "flex",
          flexDirection: "column",
          gap: "20px",
        }}
      >
        <div
          style={{
            maxWidth: "1360px",
            width: "100%",
            margin: "0 auto",
            padding: "0 clamp(16px, 4vw, 40px)",
            boxSizing: "border-box",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: "1 1 280px" }}>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "#A8520F",
              }}
            >
              What do you want to make?
            </span>
            <h2
              style={{
                margin: 0,
                fontFamily: "var(--font-playfair), Georgia, serif",
                fontWeight: 400,
                fontSize: "clamp(28px, 3.4vw, 42px)",
                lineHeight: 1.12,
                letterSpacing: "-0.03em",
                color: "#291E17",
              }}
            >
              Swipe through everything
            </h2>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span
              className="anim-nudge"
              style={{
                fontSize: "14px",
                fontWeight: 700,
                color: "#A8520F",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              Swipe{" "}
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#A8520F"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14M13 6l6 6-6 6"></path>
              </svg>
            </span>
            <button
              aria-label="Previous card"
              onClick={() => scrollTrack(-1)}
              className="hover:bg-[#1A1613] hover:text-white transition-colors group"
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "50%",
                border: "1.5px solid #1A1613",
                background: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M15 6l-6 6 6 6"></path>
              </svg>
            </button>
            <button
              aria-label="Next card"
              onClick={() => scrollTrack(1)}
              className="hover:bg-[#1A1613] hover:text-white transition-colors group"
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "50%",
                border: "1.5px solid #1A1613",
                background: "#fff",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 6l6 6-6 6"></path>
              </svg>
            </button>
          </div>
        </div>

        {/* Quick Jump Pills Tabs */}
        <div
          className="no-scrollbar"
          style={{
            display: "flex",
            gap: "10px",
            overflowX: "auto",
            padding: "2px clamp(16px, 4vw, 40px)",
          }}
        >
          {slides.map((s) => (
            <button
              key={s.id}
              onClick={() => scrollToCover(s.id)}
              className="hover:bg-[#1A1613] hover:text-white transition-all"
              style={{
                flex: "none",
                minHeight: "44px",
                padding: "0 18px",
                borderRadius: "999px",
                border: "1.5px solid #1A1613",
                background: "#fff",
                color: "#1A1613",
                fontFamily: "inherit",
                fontSize: "14px",
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {s.tab}
            </button>
          ))}
        </div>

        {/* Swipe Track of 9 Cards */}
        <div
          id="cover-track"
          ref={coverTrackRef}
          className="no-scrollbar ek-track"
          style={{
            display: "flex",
            gap: "20px",
            overflowX: "auto",
            scrollSnapType: "x mandatory",
            scrollPadding: "0 clamp(16px, 4vw, 40px)",
            padding: "8px clamp(16px, 4vw, 40px) 24px",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {slides.map((slide) => (
            <article
              key={slide.id}
              id={`cover-${slide.id}`}
              style={{
                flex: "0 0 min(88vw, 920px)",
                scrollSnapAlign: "start",
                position: "relative",
                overflow: "hidden",
                background: slide.bg,
                borderRadius: "28px",
                minHeight: "440px",
                padding: "clamp(24px, 3.5vw, 44px)",
                boxSizing: "border-box",
                display: "flex",
                flexWrap: "wrap",
                gap: "24px 36px",
                alignItems: "center",
              }}
            >
              {/* Background ambient watermarks & circles */}
              <div
                aria-hidden="true"
                className="anim-floaty"
                style={{
                  position: "absolute",
                  right: "-70px",
                  top: "-70px",
                  width: "260px",
                  height: "260px",
                  borderRadius: "50%",
                  background: "rgba(26,22,19,0.06)",
                  pointerEvents: "none",
                }}
              />
              <div
                aria-hidden="true"
                className="anim-floaty2"
                style={{
                  position: "absolute",
                  left: "42%",
                  bottom: "-90px",
                  width: "200px",
                  height: "200px",
                  borderRadius: "50%",
                  background: "rgba(255,255,255,0.5)",
                  pointerEvents: "none",
                }}
              />
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  right: "28px",
                  top: "6px",
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: "120px",
                  lineHeight: 1,
                  fontWeight: 700,
                  color: "rgba(26,22,19,0.09)",
                  pointerEvents: "none",
                }}
              >
                {slide.no}
              </span>

              {/* Left Column of Card */}
              <div
                style={{
                  position: "relative",
                  flex: "1 1 280px",
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                  alignItems: "flex-start",
                }}
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    color: "#4A423B",
                  }}
                >
                  {slide.no} / 09
                </span>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: "'Playfair Display', Georgia, serif",
                    fontWeight: 700,
                    fontSize: "clamp(32px, 4vw, 48px)",
                    lineHeight: 1.1,
                  }}
                >
                  {slide.name}
                </h3>
                <p style={{ margin: 0, fontSize: "18px", lineHeight: 1.5, color: "#2A241F" }}>{slide.tagline}</p>
                <span
                  style={{
                    background: "#1A1613",
                    color: "#fff",
                    fontSize: "14px",
                    fontWeight: 700,
                    padding: "8px 14px",
                    borderRadius: "999px",
                  }}
                >
                  {slide.price}
                </span>
                <Link
                  href={slide.href}
                  className="hover:bg-[#1A1613] hover:text-white transition-colors"
                  style={{
                    marginTop: "6px",
                    background: "#fff",
                    color: "#1A1613",
                    border: "1.5px solid #1A1613",
                    fontWeight: 700,
                    fontSize: "14px",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    padding: "14px 22px",
                    borderRadius: "8px",
                    display: "inline-flex",
                    alignItems: "center",
                    textDecoration: "none",
                  }}
                >
                  {slide.cta} →
                </Link>
              </div>

              {/* Right Column of Card: Chips */}
              <div
                style={{
                  position: "relative",
                  flex: "1 1 260px",
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: "#4A423B",
                  }}
                >
                  What you can buy
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                  {slide.chips.map((chip, cIdx) => (
                    <Link
                      key={cIdx}
                      href={chip.href}
                      className="anim-pop hover:scale-105 transition-transform"
                      style={{
                        background: "#fff",
                        borderRadius: "999px",
                        padding: "12px 18px",
                        fontWeight: 700,
                        fontSize: "15px",
                        lineHeight: "20px",
                        boxShadow: "0 2px 0 rgba(26,22,19,0.14)",
                        color: "#1A1613",
                        textDecoration: "none",
                      }}
                    >
                      {chip.label}
                    </Link>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ── 7. Trending in the Studio (Curated Real Products Shelf) ── */}
      {trendingProducts && trendingProducts.length > 0 && (
        <section
          style={{
            maxWidth: "1360px",
            margin: "0 auto",
            padding: "clamp(24px, 4vw, 48px) clamp(16px, 4vw, 40px)",
            boxSizing: "border-box",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
              marginBottom: "24px",
              paddingBottom: "12px",
              borderBottom: "1px solid #E8E2D9",
            }}
          >
            <div>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: "#A8520F",
                  display: "block",
                  marginBottom: "4px",
                }}
              >
                Real-Time Demand
              </span>
              <h2
                style={{
                  margin: 0,
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: "clamp(24px, 3vw, 32px)",
                  fontWeight: 600,
                  letterSpacing: "-0.01em",
                }}
              >
                Trending in the Studio
              </h2>
            </div>
            <Link
              href="/shop"
              style={{
                fontSize: "13px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#A8520F",
                textDecoration: "underline",
                textUnderlineOffset: "4px",
              }}
            >
              View All SKUs →
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {trendingProducts.map((p) => {
              const hasMultipleVariants = Boolean(p.variants && p.variants.length > 1);
              const rawPrice =
                p.variants && p.variants.length > 0
                  ? p.variants[0].price
                  : typeof p.price === "number"
                  ? p.price
                  : parseFloat(String(p.price || "0"));
              const isZeroOrMissing = p.isQuoteOnly === true || isNaN(rawPrice) || rawPrice <= 0 || p.inStock === false;
              const price = !isZeroOrMissing ? rawPrice : 0;
              const singleUnit = !hasMultipleVariants ? (p.packagingUnit || p.variants?.[0]?.size || null) : null;

              return (
                <div
                  key={p.id}
                  style={{
                    background: "#fff",
                    border: "1px solid #E8E2D9",
                    borderRadius: "16px",
                    padding: "16px",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <Link
                    href={`/products/${p.id}`}
                    style={{ textDecoration: "none", color: "inherit", display: "flex", flexDirection: "column", flex: 1 }}
                  >
                    <div
                      style={{
                        aspectRatio: "1 / 1",
                        width: "100%",
                        background: "#FAF8F5",
                        borderRadius: "10px",
                        overflow: "hidden",
                        position: "relative",
                        marginBottom: "12px",
                      }}
                    >
                      <ProductImageClient
                        src={p.image}
                        alt={p.name}
                        quality={85}
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        ambientFrame
                        className="hover:scale-105 transition-transform"
                        fallbackSrc="/og-image.jpg"
                      />
                    </div>
                    <span
                      style={{
                        fontSize: "11px",
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "#6B625A",
                        marginBottom: "4px",
                      }}
                    >
                      {p.category}
                    </span>
                    <h3
                      style={{
                        margin: 0,
                        fontFamily: "'Playfair Display', Georgia, serif",
                        fontSize: "16px",
                        fontWeight: 600,
                        lineHeight: 1.3,
                        marginBottom: "8px",
                        minHeight: "2.6em",
                      }}
                    >
                      {p.name}
                    </h3>
                    <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginBottom: "12px" }}>
                      {isZeroOrMissing ? (
                        <span style={{ fontSize: "13px", fontStyle: "italic", color: "#6B625A" }}>Quote on Request</span>
                      ) : (
                        <>
                          <span style={{ fontSize: "16px", fontWeight: 700, color: "#1A1613" }}>
                            {hasMultipleVariants ? `From ₹${price.toLocaleString()}` : `₹${price.toLocaleString()}`}
                          </span>
                          {singleUnit && (
                            <span style={{ fontSize: "12px", color: "#6B625A", fontWeight: 500 }}>/ {singleUnit}</span>
                          )}
                        </>
                      )}
                    </div>
                  </Link>

                  {!isZeroOrMissing && (
                    <div style={{ marginTop: "auto" }}>
                      <QuickAddButton
                        productId={String(p.id)}
                        productName={p.name}
                        basePrice={price}
                        category={p.category}
                        inStock={!isZeroOrMissing}
                        variantLabel={
                          Array.isArray(p.variants) && p.variants.length > 0
                            ? p.variants[0].size
                            : p.packagingUnit || undefined
                        }
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── 8. Trust Strip ── */}
      <section
        aria-label="Why Ekora Bazaar"
        style={{
          background: "#FFFFFF",
          borderTop: "1px solid #E8E2D9",
          borderBottom: "1px solid #E8E2D9",
        }}
      >
        <div
          style={{
            maxWidth: "1360px",
            margin: "0 auto",
            padding: "22px clamp(16px, 4vw, 40px)",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "16px 28px",
            boxSizing: "border-box",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            <strong style={{ fontSize: "16px", color: "#1A1613" }}>100% Transit Damage Guarantee</strong>
            <span style={{ fontSize: "14px", color: "#5C534B" }}>Hassle-free replacement with uncut unboxing video</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            <strong style={{ fontSize: "16px", color: "#1A1613" }}>GST Invoiced &amp; B2B Input Credit</strong>
            <span style={{ fontSize: "14px", color: "#5C534B" }}>Registered tax invoice dispatched with every batch</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            <strong style={{ fontSize: "16px", color: "#1A1613" }}>IFRA Certified &amp; Lab Tested</strong>
            <span style={{ fontSize: "14px", color: "#5C534B" }}>Skin-safe fragrance compounds &amp; pure waxes</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            <strong style={{ fontSize: "16px", color: "#1A1613" }}>Direct Factory Sourcing Desk</strong>
            <span style={{ fontSize: "14px", color: "#5C534B" }}>WhatsApp assistance on +91 9041500605</span>
          </div>
        </div>
      </section>

      {/* ── 9. Department Directory ── */}
      <section
        id="departments"
        style={{
          maxWidth: "1360px",
          margin: "0 auto",
          padding: "clamp(36px, 5vw, 64px) clamp(16px, 4vw, 40px)",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: "28px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <span
            style={{
              fontSize: "12px",
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#A8520F",
            }}
          >
            Full list
          </span>
          <h2
            style={{
              margin: 0,
              fontFamily: "'Playfair Display', Georgia, serif",
              fontWeight: 600,
              fontSize: "clamp(26px, 3vw, 38px)",
              lineHeight: 1.15,
            }}
          >
            Every product, in six simple groups
          </h2>
          <p style={{ margin: 0, fontSize: "16px", color: "#4A423B", maxWidth: "640px", lineHeight: 1.55 }}>
            Tap anything below to see the products.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: "20px" }}>
          {departments.map((dept, dIdx) => (
            <div
              key={dIdx}
              style={{
                background: "#fff",
                border: "1px solid #E8E2D9",
                borderRadius: "16px",
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
                boxSizing: "border-box",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <h3
                  style={{
                    margin: 0,
                    fontFamily: "'Playfair Display', Georgia, serif",
                    fontWeight: 600,
                    fontSize: "22px",
                    lineHeight: 1.2,
                  }}
                >
                  {dept.name}
                </h3>
                <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.5, color: "#6B625A" }}>{dept.blurb}</p>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", flex: 1, alignContent: "flex-start" }}>
                {dept.chips.map((chip, cIdx) => (
                  <Link
                    key={cIdx}
                    href={chip.href}
                    className="hover:bg-[#FBEBD9] transition-colors"
                    style={{
                      background: "#F5F2EC",
                      borderRadius: "999px",
                      padding: "12px 14px",
                      fontSize: "13px",
                      lineHeight: "20px",
                      color: "#2A241F",
                      textDecoration: "none",
                    }}
                  >
                    {chip.label}
                  </Link>
                ))}
              </div>
              <Link
                href={dept.seeAllHref}
                style={{
                  fontSize: "13px",
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "#A8520F",
                  paddingTop: "4px",
                  textDecoration: "none",
                }}
              >
                See all →
              </Link>
            </div>
          ))}

          {/* Starter Kits Banner */}
          <div
            style={{
              gridColumn: "1 / -1",
              background: "#1A1613",
              color: "#fff",
              borderRadius: "16px",
              padding: "clamp(24px, 3vw, 36px)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "20px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", flex: "1 1 320px" }}>
              <h3
                style={{
                  margin: 0,
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontWeight: 600,
                  fontSize: "26px",
                }}
              >
                Never made anything before? Start here.
              </h3>
              <p style={{ margin: 0, fontSize: "15px", lineHeight: 1.5, color: "#D9D0C4" }}>
                Starter kits are the easiest way to try a new craft.
              </p>
            </div>
            <Link
              href="/classes"
              className="hover:scale-105 transition-transform"
              style={{
                background: "#F3C48F",
                color: "#1A1613",
                fontWeight: 700,
                fontSize: "14px",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                padding: "16px 24px",
                borderRadius: "8px",
                textDecoration: "none",
              }}
            >
              See starter kits →
            </Link>
          </div>
        </div>
      </section>

      {/* ── 10. How It Works: Three Easy Steps ── */}
      <section style={{ background: "#F3EEE6", borderTop: "1px solid #E8E2D9" }}>
        <div
          style={{
            maxWidth: "1360px",
            margin: "0 auto",
            padding: "clamp(36px, 5vw, 64px) clamp(16px, 4vw, 40px)",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: "28px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "#A8520F",
              }}
            >
              Not sure where to start?
            </span>
            <h2
              style={{
                margin: 0,
                fontFamily: "'Playfair Display', Georgia, serif",
                fontWeight: 600,
                fontSize: "clamp(26px, 3vw, 38px)",
                lineHeight: 1.15,
              }}
            >
              Three easy steps
            </h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "20px" }}>
            <div
              style={{
                background: "#fff",
                borderRadius: "16px",
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <span
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: "32px",
                  color: "#A8520F",
                  lineHeight: 1,
                  fontWeight: 700,
                }}
              >
                1
              </span>
              <strong style={{ fontSize: "17px" }}>Pick what you want to make</strong>
              <span style={{ fontSize: "14px", lineHeight: 1.55, color: "#4A423B" }}>
                Candles, soap, resin art, perfume or something else. Swipe through the pages above.
              </span>
            </div>

            <div
              style={{
                background: "#fff",
                borderRadius: "16px",
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <span
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: "32px",
                  color: "#A8520F",
                  lineHeight: 1,
                  fontWeight: 700,
                }}
              >
                2
              </span>
              <strong style={{ fontSize: "17px" }}>Add what you need to your cart</strong>
              <span style={{ fontSize: "14px", lineHeight: 1.55, color: "#4A423B" }}>
                Most crafts need something to pour, a scent, a colour, a mould and a jar. We keep them all in one place.
              </span>
            </div>

            <div
              style={{
                background: "#fff",
                borderRadius: "16px",
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <span
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: "32px",
                  color: "#A8520F",
                  lineHeight: 1,
                  fontWeight: 700,
                }}
              >
                3
              </span>
              <strong style={{ fontSize: "17px" }}>We send it from the factory</strong>
              <span style={{ fontSize: "14px", lineHeight: 1.55, color: "#4A423B" }}>
                No middleman, so the price stays low. Moulds start at just ₹38.
              </span>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: "15px", color: "#4A423B" }}>
            Need help choosing?{" "}
            <Link href="/about" style={{ color: "#A8520F", fontWeight: 700, textDecoration: "underline" }}>
              Learn how it's done
            </Link>{" "}
            or{" "}
            <a
              href="https://wa.me/919041500605?text=Hi%20Ekora!%20I%20need%20help%20choosing%20craft%20supplies."
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#A8520F", fontWeight: 700, textDecoration: "underline" }}
            >
              chat with us on WhatsApp
            </a>
            .
          </p>
        </div>
      </section>

      {/* ── 10.1 The Maker Academy & Free Studio Resources ── */}
      <section
        id="academy-tools"
        style={{
          background: "#FCF9F4",
          borderTop: "1px solid #E5DAD0",
          borderBottom: "1px solid #E5DAD0",
        }}
      >
        <div
          style={{
            maxWidth: "1440px",
            margin: "0 auto",
            padding: "clamp(40px, 6vw, 72px) clamp(20px, 4.7vw, 72px)",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: "32px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 600,
                letterSpacing: "0.16em",
                textTransform: "uppercase",
                color: "#9F481C",
              }}
            >
              The Maker Academy &bull; Free Studio Resources
            </span>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: "var(--font-playfair), Georgia, serif",
                    fontWeight: 400,
                    fontSize: "clamp(28px, 3.5vw, 42px)",
                    lineHeight: 1.12,
                    letterSpacing: "-0.03em",
                    color: "#291E17",
                  }}
                >
                  Master recipes, testing guides &amp; free studio calculators
                </h2>
                <p style={{ margin: "8px 0 0", fontSize: "16px", color: "#66584F", maxWidth: "700px", lineHeight: 1.55 }}>
                  Everything you need to formulate, calculate, build custom starter kits with Scent Quest, and batch-produce with consistency.
                </p>
              </div>
              <Link
                href="/formulations"
                className="hidden md:inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#9F481C] hover:underline shrink-0"
              >
                <span>View all formulations &rarr;</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
            {/* Card 1: Master Formulations */}
            <div className="bg-white border border-[#E5DAD0] rounded-2xl p-6 flex flex-col justify-between hover:border-[#291E17] hover:shadow-md transition-all group">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-11 h-11 rounded-xl bg-[#F5EEE5] text-[#9F481C] flex items-center justify-center group-hover:bg-[#9F481C] group-hover:text-white transition-colors">
                    <FlaskConical className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#9F481C] bg-[#FCF9F4] px-2.5 py-1 rounded-full border border-[#E5DAD0]">
                    20+ Formulations
                  </span>
                </div>
                <div>
                  <h3 className="font-serif text-[22px] font-normal tracking-[-0.02em] text-[#291E17] mb-2 group-hover:text-[#9F481C] transition-colors">
                    Master Formulations
                  </h3>
                  <p className="text-sm text-[#66584F] leading-relaxed m-0">
                    Batch-tested recipes for soy candles, melt &amp; pour soaps, hair serums, and fine fragrances with exact percentages and pour temperatures.
                  </p>
                </div>
              </div>
              <div className="pt-5 mt-5 border-t border-[#F0E8DE]">
                <Link
                  href="/formulations"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#9F481C] hover:underline"
                >
                  <span>Explore Master Recipes &rarr;</span>
                </Link>
              </div>
            </div>

            {/* Card 2: Sourcing & Quality Guides */}
            <div className="bg-white border border-[#E5DAD0] rounded-2xl p-6 flex flex-col justify-between hover:border-[#291E17] hover:shadow-md transition-all group">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-11 h-11 rounded-xl bg-[#F5EEE5] text-[#291E17] flex items-center justify-center group-hover:bg-[#291E17] group-hover:text-white transition-colors">
                    <BookOpen className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#66584F] bg-[#FCF9F4] px-2.5 py-1 rounded-full border border-[#E5DAD0]">
                    Quality Specs
                  </span>
                </div>
                <div>
                  <h3 className="font-serif text-[22px] font-normal tracking-[-0.02em] text-[#291E17] mb-2 group-hover:text-[#9F481C] transition-colors">
                    Sourcing &amp; Quality Guides
                  </h3>
                  <p className="text-sm text-[#66584F] leading-relaxed m-0">
                    Critical specs and test benchmarks: heavy metal test certificates for gypsum, IFRA compliance limits, and wax melt point comparisons.
                  </p>
                </div>
              </div>
              <div className="pt-5 mt-5 border-t border-[#F0E8DE]">
                <Link
                  href="/guides"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#9F481C] hover:underline"
                >
                  <span>Read Sourcing Guides &rarr;</span>
                </Link>
              </div>
            </div>

            {/* Card 3: Fragrance Load Calculator */}
            <div className="bg-white border border-[#E5DAD0] rounded-2xl p-6 flex flex-col justify-between hover:border-[#291E17] hover:shadow-md transition-all group">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-11 h-11 rounded-xl bg-[#E3F5EE] text-[#0B6B4E] flex items-center justify-center group-hover:bg-[#0B6B4E] group-hover:text-white transition-colors">
                    <Scale className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#0B6B4E] bg-[#E3F5EE] px-2.5 py-1 rounded-full border border-[#BCE3D4]">
                    100% Free Tool
                  </span>
                </div>
                <div>
                  <h3 className="font-serif text-[22px] font-normal tracking-[-0.02em] text-[#291E17] mb-2 group-hover:text-[#0B6B4E] transition-colors">
                    Fragrance Load Calculator
                  </h3>
                  <p className="text-sm text-[#66584F] leading-relaxed m-0">
                    Never guess fragrance grams again. Enter your batch weight and desired load (6%–12%) for instant, exact wax and oil weights.
                  </p>
                </div>
              </div>
              <div className="pt-5 mt-5 border-t border-[#F0E8DE]">
                <Link
                  href="/tools/fragrance-load-calculator"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#0B6B4E] hover:underline"
                >
                  <span>Launch Free Calculator &rarr;</span>
                </Link>
              </div>
            </div>

            {/* Card 4: Scent Quest Custom Workbench */}
            <div className="bg-[#291E17] border border-[#291E17] rounded-2xl p-6 flex flex-col justify-between hover:shadow-lg transition-all group text-[#FCF9F4]">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-11 h-11 rounded-xl bg-[#9F481C] text-white flex items-center justify-center group-hover:bg-[#F3C48F] group-hover:text-[#291E17] transition-colors">
                    <Compass className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F3C48F] bg-white/10 px-2.5 py-1 rounded-full border border-white/15">
                    Interactive Builder
                  </span>
                </div>
                <div>
                  <h3 className="font-serif text-[22px] font-normal tracking-[-0.02em] text-white mb-2">
                    Scent Quest
                  </h3>
                  <p className="text-sm text-[#E5DAD0] leading-relaxed m-0">
                    Build your custom candle, soap, or perfume kit step by step — pick your base, scent, colour &amp; vessel from live in-stock SKUs.
                  </p>
                </div>
              </div>
              <div className="pt-5 mt-5 border-t border-white/15">
                <Link
                  href="/classes#scent-quest"
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#F3C48F] hover:text-white hover:underline"
                >
                  <span>Launch Scent Quest &rarr;</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Extra Studio Tools Strip */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-[#66584F]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9F481C] mr-1">
              More Free Tools:
            </span>
            <Link
              href="/tools/soap-lye-calculator"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E5DAD0] text-[#291E17] hover:border-[#9F481C] hover:text-[#9F481C] transition-colors no-underline"
            >
              <Calculator className="w-3.5 h-3.5 text-[#9F481C]" aria-hidden="true" />
              <span>Soap Lye Calculator</span>
            </Link>
            <Link
              href="/tools/batch-cost-and-test-log"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E5DAD0] text-[#291E17] hover:border-[#9F481C] hover:text-[#9F481C] transition-colors no-underline"
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#9F481C]" aria-hidden="true" />
              <span>Batch Cost &amp; Test Log</span>
            </Link>
            <Link
              href="/samples"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E5DAD0] text-[#291E17] hover:border-[#9F481C] hover:text-[#9F481C] transition-colors no-underline"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#9F481C]" aria-hidden="true" />
              <span>Fragrance Sample Packs</span>
            </Link>
          </div>

          <div className="bg-white border border-[#E5DAD0] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9F481C] block">
                Maker Knowledge Base &bull; 125+ Tutorials
              </span>
              <p className="text-base sm:text-lg font-serif font-normal text-[#291E17] m-0">
                Explore step-by-step guides for candle making, soap crafting, perfumery, and shampoo bases
              </p>
            </div>
            <Link
              href="/blog"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#291E17] hover:bg-[#9F481C] text-white text-xs font-semibold uppercase tracking-[0.1em] transition-colors shrink-0 no-underline"
            >
              <span>Read Maker Blog &rarr;</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ── 11. SEO & FAQ Accordion ── */}
      <section className="max-w-6xl mx-auto px-5 sm:px-6 py-12 sm:py-16" aria-labelledby="aeo-faq-heading">
        <h2 id="aeo-faq-heading" className="sr-only">
          About Ekora Bazaar Wholesale &amp; Raw Materials
        </h2>
        <HomepageFaqAccordion />
      </section>
      </main>

      {/* ── 12. Consolidated Dark Footer ── */}
      <footer className="ek-footer bg-[#1A1613] text-[#D9D0C4] font-sans">
        <div
          style={{
            maxWidth: "1440px",
            margin: "0 auto",
            padding: "48px clamp(20px, 4.7vw, 72px) 32px",
            boxSizing: "border-box",
          }}
        >
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-[#332A22]">
            {/* Brand & Contact */}
            <div className="col-span-2 md:col-span-4 lg:col-span-4 flex flex-col gap-3">
              <Link
                href="/"
                prefetch={true}
                aria-label="Ekora Bazaar home"
                onClick={() => window.scrollTo({ top: 0, behavior: "instant" })}
                className="font-serif self-start hover:opacity-85 transition-opacity no-underline cursor-pointer"
                style={{
                  fontSize: "24px",
                  fontWeight: 400,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "#FCF9F4",
                }}
              >
                Ekora Bazaar
              </Link>
              <p className="m-0 text-sm leading-relaxed text-[#D9D0C4] max-w-sm">
                Factory-direct supplies for Indian craft makers. Batch-tested raw materials, low trial MOQs, and GST invoicing on every order.
              </p>
              <div className="pt-2 space-y-1 text-xs sm:text-sm text-[#C4B8AA] leading-relaxed">
                <p className="m-0">
                  Near Shyam Mandir Marg, Sutapatti, Muzaffarpur, Bihar - 842001
                </p>
                <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                  <a href="tel:+919041500605" className="text-[#FCF9F4] hover:text-[#F3C48F] transition-colors no-underline">
                    +91 9041500605
                  </a>
                  <a href="mailto:ekorabazaar@gmail.com" className="text-[#FCF9F4] hover:text-[#F3C48F] transition-colors no-underline">
                    ekorabazaar@gmail.com
                  </a>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#C4B8AA]">
                <a href="https://www.instagram.com/ekorabazaar" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors no-underline">
                  Instagram
                </a>
                <a href="https://www.facebook.com/ekorabazaar" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors no-underline">
                  Facebook
                </a>
                <a href="https://twitter.com/ekorabazaar" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors no-underline">
                  Twitter
                </a>
                <a href="https://www.linkedin.com/company/ekorabazaar" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors no-underline">
                  LinkedIn
                </a>
              </div>
            </div>

            {/* Shop */}
            <div className="lg:col-span-2 flex flex-col gap-1.5 text-sm">
              <strong className="text-[#FCF9F4] mb-1.5 text-xs uppercase tracking-[0.14em]">Shop</strong>
              <Link href="/shop" className="py-0.5 hover:text-white transition-colors no-underline">
                All products
              </Link>
              <Link href="/classes" className="py-0.5 hover:text-white transition-colors no-underline">
                Starter kits
              </Link>
              <Link href="/shop?sort=new" className="py-0.5 hover:text-white transition-colors no-underline">
                New arrivals
              </Link>
              <Link href="/samples" className="py-0.5 hover:text-white transition-colors no-underline">
                Sample packs
              </Link>
              <Link href="/sell/categories" className="py-0.5 hover:text-white transition-colors no-underline">
                All wholesale categories
              </Link>
              <Link href="/wholesale/fragrance-oils" className="py-0.5 hover:text-white transition-colors no-underline">
                Fragrance oils
              </Link>
              <Link href="/wholesale/essential-oils" className="py-0.5 hover:text-white transition-colors no-underline">
                Essential oils
              </Link>
              <Link href="/wholesale/candle-waxes-additives" className="py-0.5 hover:text-white transition-colors no-underline">
                Candle waxes &amp; additives
              </Link>
              <Link href="/wholesale/artisan-soap-bases" className="py-0.5 hover:text-white transition-colors no-underline">
                Artisan soap bases
              </Link>
              <Link href="/shop?department=Precision%20Studio%20Moulds" className="py-0.5 hover:text-white transition-colors no-underline">
                Silicone moulds
              </Link>
              <Link href="/shop?department=Vessels%20%26%20Packaging%20Studio" className="py-0.5 hover:text-white transition-colors no-underline">
                Jars, bottles &amp; packing
              </Link>
            </div>

            {/* The Academy & Tools */}
            <div className="lg:col-span-3 flex flex-col gap-1.5 text-sm">
              <strong className="text-[#FCF9F4] mb-1.5 text-xs uppercase tracking-[0.14em]">The Academy &amp; Tools</strong>
              <Link href="/formulations" className="py-0.5 hover:text-white transition-colors no-underline">
                Master Formulations
              </Link>
              <Link href="/guides" className="py-0.5 hover:text-white transition-colors no-underline">
                Sourcing &amp; Quality Guides
              </Link>
              <Link href="/blog" className="py-0.5 hover:text-white transition-colors no-underline">
                Maker Tutorial Blog
              </Link>
              <Link href="/tools/fragrance-load-calculator" className="py-0.5 hover:text-white transition-colors no-underline">
                Fragrance Load Calculator
              </Link>
              <Link href="/tools/soap-lye-calculator" className="py-0.5 hover:text-white transition-colors no-underline">
                Soap Lye Calculator
              </Link>
              <Link href="/tools/batch-cost-and-test-log" className="py-0.5 hover:text-white transition-colors no-underline">
                Batch Cost &amp; Test Log
              </Link>
              <Link href="/classes#scent-quest" className="py-0.5 text-[#F3C48F] hover:text-white transition-colors no-underline">
                Scent Quest Workbench
              </Link>
              <Link href="/classes" className="py-0.5 hover:text-white transition-colors no-underline">
                Workshops &amp; Classes
              </Link>
              <Link href="/faq" className="py-0.5 hover:text-white transition-colors no-underline">
                Buyer FAQ
              </Link>
            </div>

            {/* Partner, Company & Contact */}
            <div className="col-span-2 md:col-span-2 lg:col-span-3 flex flex-col gap-1.5 text-sm">
              <strong className="text-[#FCF9F4] mb-1.5 text-xs uppercase tracking-[0.14em]">Partner &amp; Company</strong>
              <Link href="/about" className="py-0.5 hover:text-white transition-colors no-underline">
                About Ekora
              </Link>
              <Link href="/contact" className="py-0.5 hover:text-white transition-colors no-underline">
                Contact us
              </Link>
              <Link href="/reselling" className="py-0.5 text-[#F3C48F] hover:text-white font-semibold transition-colors no-underline">
                Resell with us
              </Link>
              <Link href="/sell" className="py-0.5 hover:text-white transition-colors no-underline">
                Become a supplier
              </Link>
              <Link href="/private-label" className="py-0.5 hover:text-white transition-colors no-underline">
                Private Label
              </Link>
              <Link href="/export" className="py-0.5 hover:text-white transition-colors no-underline">
                Global Export
              </Link>
              <Link href="/sell/platform" className="py-0.5 hover:text-white transition-colors no-underline">
                Seller Tools
              </Link>
              <Link href="/sell/how-it-works" className="py-0.5 hover:text-white transition-colors no-underline">
                How Selling Works
              </Link>
              <Link href="/sell/why-ekora" className="py-0.5 hover:text-white transition-colors no-underline">
                Why Sell With Us
              </Link>
              <Link href="/sell/faq" className="py-0.5 hover:text-white transition-colors no-underline">
                Supplier FAQ
              </Link>
              <Link href="/start-selling" className="py-0.5 hover:text-white transition-colors no-underline">
                Start Selling
              </Link>
              <Link href="/creator-guidelines" className="py-0.5 hover:text-white transition-colors no-underline">
                Creator Guidelines
              </Link>
              <a
                href="https://wa.me/919041500605?text=Hi%20Ekora!%20I'm%20interested%20in%20becoming%20a%20supplier."
                target="_blank"
                rel="noopener noreferrer"
                className="py-0.5 hover:text-white transition-colors no-underline"
              >
                Supplier WhatsApp desk
              </a>
              <a
                href="https://wa.me/919041500605"
                target="_blank"
                rel="noopener noreferrer"
                className="py-0.5 hover:text-white transition-colors no-underline"
              >
                Chat on WhatsApp
              </a>
            </div>
          </div>

          {/* Policies & Legal Bar */}
          <div className="pt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs text-[#B5A899]">
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 list-none p-0 m-0">
              <li>
                <Link href="/terms" className="hover:text-white transition-colors no-underline">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors no-underline">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/refund-policy" className="hover:text-white transition-colors no-underline">
                  Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/shipping-policy" className="hover:text-white transition-colors no-underline">
                  Shipping Policy
                </Link>
              </li>
              <li>
                <Link href="/seller-agreement" className="hover:text-white transition-colors no-underline">
                  Seller Agreement
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent("ekora:open-consent"))}
                  className="bg-transparent border-0 p-0 text-inherit hover:text-white transition-colors cursor-pointer"
                >
                  Cookie Preferences
                </button>
              </li>
            </ul>
            <p className="m-0 leading-relaxed">
              Ekora Technologies | MSME Registered Enterprise &middot; GST invoice provided on every order. &copy; {new Date().getFullYear()} Ekora Bazaar. All rights reserved. &middot; Made in India
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
