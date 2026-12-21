import serialize from "serialize-javascript";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { GraduationCap, Package, Sparkles } from "lucide-react";
import BuyerNavbar from "@/components/BuyerNavbar";
import Footer from "@/components/Footer";
import ClassesStorefront from "@/components/ClassesStorefront";
import ScentQuestWorkbench from "@/components/ScentQuestWorkbench";
import {
  buildCuratedBusinessKits,
  getWorkbenchScentQuestCatalog,
} from "@/lib/scent-quest-catalog";

export const metadata: Metadata = {
  title: "Luxury Candle-Making Classes, Supply Kits & Business Kits",
  description:
    "Book live candle-making classes with selectable batch slots, buy separate professional supply kits, or build custom Scent Quest business kits from real in-stock raw materials.",
  alternates: {
    canonical: "https://ekorabazaar.in/classes",
  },
  openGraph: {
    title: "Luxury Candle-Making Classes & Business Kits",
    description:
      "Book live classes, order matching supply kits separately, and launch your brand with interactive Scent Quest business kits.",
    url: "https://ekorabazaar.in/classes",
    siteName: "Ekora Bazaar",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "https://ekorabazaar.in/og-image.jpg",
        secureUrl: "https://ekorabazaar.in/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Ekora Bazaar — Classes, Supply Kits & Business Kits",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Candle-Making Classes & Business Kits | Ekora Bazaar",
    description:
      "Book live candle-making classes, order supply kits separately, and build custom Scent Quest business kits.",
    images: ["https://ekorabazaar.in/og-image.jpg"],
  },
};

export default function ClassesPage() {
  const workbenchCatalog = getWorkbenchScentQuestCatalog();
  const businessKits = buildCuratedBusinessKits(workbenchCatalog);

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://ekorabazaar.in" },
      { "@type": "ListItem", position: 2, name: "Classes & Kits", item: "https://ekorabazaar.in/classes" },
    ],
  };

  return (
    <main className="min-h-screen bg-[#FAF8F5] text-[#181715] selection:bg-brand-orange/20" id="main-content">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize(breadcrumbSchema, { isJSON: true }),
        }}
      />
      <BuyerNavbar />

      {/* ── COMPACT EDITORIAL HERO ── */}
      <section className="relative pt-10 pb-10 md:pt-14 md:pb-12 overflow-hidden border-b border-[#E8E2D9]">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-gradient-to-r from-[#FAF8F5] via-[#FAF8F5]/95 to-[#FAF8F5]/65 z-10" />
          <Image
            src="/images/candle_making_process.jpg"
            alt="Hand-pouring candles at Ekora Studio"
            fill
            className="object-cover object-center opacity-25"
            priority
          />
        </div>
        <div className="max-w-6xl mx-auto px-4 md:px-6 relative z-20">
          <div className="max-w-2xl">
            <p className="text-[#A8520F] font-bold uppercase tracking-[0.2em] mb-3 text-xs flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" /> The Ekora Studio
            </p>
            <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#181715] leading-[1.1] mb-4">
              Classes, Supply Kits &amp;{" "}
              <span className="text-[#181715]/65">Business Launch Kits</span>
            </h1>
            <p className="text-sm sm:text-base text-[#4A4742] mb-6 leading-relaxed max-w-xl">
              Three clearly separate ways to start: book a live instructor-led <strong>class seat</strong>, order a physical <strong>supply kit</strong>, or build your own brand kit inside the <strong>Scent Quest</strong> workbench.
            </p>

            {/* Clear 3-Way Navigation Pills (zero confusion!) */}
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="#courses"
                className="inline-flex items-center gap-2 rounded-full bg-[#181715] hover:bg-black text-[#FAF8F5] px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors shadow-sm"
              >
                <GraduationCap className="w-4 h-4 text-[#F3C48F]" />
                <span>Book a Class Seat</span>
              </Link>
              <Link
                href="#supply-kits"
                className="inline-flex items-center gap-2 rounded-full bg-[#A8520F] hover:bg-[#8f440b] text-white px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors shadow-sm"
              >
                <Package className="w-4 h-4" />
                <span>Order Supply Kits</span>
              </Link>
              <Link
                href="#scent-quest"
                className="inline-flex items-center gap-2 rounded-full border border-[#8C734B] bg-white hover:bg-amber-50 text-[#181715] px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#8C734B]" />
                <span>Business Kits &amp; Scent Quest</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── LIVE CLASSES (+ CHOOSE YOUR SLOT) & SEPARATE SUPPLY KITS ── */}
      <ClassesStorefront />

      {/* ── BUSINESS KITS + INTERACTIVE SCENT QUEST LINE-ART WORKBENCH ── */}
      <ScentQuestWorkbench catalog={workbenchCatalog} businessKits={businessKits} />

      {/* ── FRAGRANCE SAMPLE CROSS-SELL STRIP ── */}
      <section className="py-12 px-4 md:px-6 bg-white border-t border-[#E8E2D9]">
        <div className="max-w-5xl mx-auto rounded-3xl border border-[#E2DDD3] bg-[#FAF8F5] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="max-w-xl">
            <span className="inline-block font-mono text-[10px] font-bold uppercase tracking-widest text-[#A8520F] mb-1.5">
              Low-Risk Testing
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#181715] m-0">
              Not sure which scents to launch with?
            </h2>
            <p className="text-sm text-[#4A4742] mt-1.5 mb-0">
              Pick <strong>5 Fragrance Samples for ₹444</strong> (save ₹101) or <strong>10 for ₹840</strong> (save ₹250) in 15 ml glass bottles before committing to 1 kg bulk packs.
            </p>
          </div>
          <Link
            href="/samples"
            className="inline-flex items-center justify-center rounded-full bg-[#C46B2D] hover:bg-[#A3521D] text-white px-6 py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap shadow-sm transition-colors"
          >
            Build Sample Set &rarr;
          </Link>
        </div>
      </section>

      {/* ── DARK CLOSING CTA ── */}
      <section className="py-14 md:py-18 bg-[#181715] text-white text-center px-4 md:px-6">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold mb-4">
            Have a custom batch or studio question?
          </h2>
          <p className="text-[#D9D0C4] text-sm sm:text-base mb-8">
            Our instructors and formulation team can help you pick the right class slot, bulk kit, or private-label MOQ.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <a
              href="https://wa.me/919041500605?text=Hi%20Ekora!%20I%20have%20a%20question%20about%20classes%20and%20business%20kits."
              target="_blank"
              rel="noopener noreferrer"
              className="bg-[#C46B2D] hover:bg-[#A3521D] text-white rounded-full px-7 py-3.5 text-sm font-bold transition-colors"
            >
              Chat on WhatsApp
            </a>
            <Link
              href="/shop"
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-full px-7 py-3.5 text-sm font-bold transition-colors"
            >
              Shop Raw Materials
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
