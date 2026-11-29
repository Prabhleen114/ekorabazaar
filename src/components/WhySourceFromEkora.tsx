"use client";

import { Award, FileText, Headphones, ArrowRight, ShieldCheck, CheckCircle2 } from "lucide-react";
import Link from "next/link";

export default function WhySourceFromEkora() {
  const pillars = [
    {
      icon: Award,
      title: "Transparent Pricing",
      tagline: "Direct Manufacturer Rates",
      description:
        "No inflated retail markups or surprise courier charges. Real factory-direct pricing with tiered wholesale volume slabs starting from trial quantities up to 50kg+ production lots.",
      points: ["True starting prices from ₹38", "Explicit wholesale tier slabs", "Zero middleman markups"],
      ctaText: "Browse Wholesale Catalog",
      ctaHref: "/shop",
    },
    {
      icon: FileText,
      title: "Product Documentation",
      tagline: "Batch Verified Where Available",
      description:
        "Formulate with complete technical confidence. Certified product documentation including Certificate of Analysis (COA), Technical Data Sheets (TDS), MSDS, and IFRA safety dossiers.",
      points: ["COA & TDS batch dossiers", "IFRA safety guidelines", "Heavy-metal tested raw materials"],
      ctaText: "Learn About Certifications",
      ctaHref: "/guides",
    },
    {
      icon: Headphones,
      title: "Business Sourcing Assistance",
      tagline: "Dedicated Studio Concierge",
      description:
        "Direct access to our formulation and procurement team. Get expert assistance with custom fragrance matching, bulk freight optimization, custom silicone mould fabrication, and GST input invoices.",
      points: ["WhatsApp procurement desk", "Custom mould fabrication", "Instant GST B2B tax invoicing"],
      ctaText: "Chat on WhatsApp (+91 9041500605)",
      ctaHref: "https://wa.me/919041500605?text=Hi%20Ekora!%20I%20need%20business%20sourcing%20assistance%20for%20my%20studio.",
      isExternal: true,
    },
  ];

  return (
    <section
      aria-label="Why source from Ekora"
      className="py-12 sm:py-16 md:py-20 bg-white border-y border-[#E8E2D9] w-full"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 bg-[#F3EDE2] text-[#8C734B] text-xs sm:text-sm font-bold uppercase tracking-[0.16em] px-3.5 py-1.5 rounded-full mb-3">
            <ShieldCheck className="w-4 h-4 text-[#8C734B]" />
            <span>Built for Modern Makers &amp; Studios</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-serif font-bold text-[#1A1613] tracking-tight">
            Why Source from Ekora?
          </h2>
          <p className="text-sm sm:text-base text-[#5C534B] mt-2.5 leading-relaxed">
            We bridge the gap between heavy industrial chemical factories and independent makers, providing tested, small-batch raw materials with complete transparency.
          </p>
        </div>

        {/* 3 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {pillars.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <div
                key={idx}
                className="bg-[#FAF8F5] border border-[#E8E2D9] rounded-2xl p-6 sm:p-8 flex flex-col justify-between hover:border-[#1A1613] hover:shadow-lg transition-all duration-300 group"
              >
                <div>
                  {/* Icon & Pill */}
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-xl bg-white border border-[#E8E2D9] flex items-center justify-center text-[#1A1613] shadow-2xs group-hover:bg-[#1A1613] group-hover:text-white transition-colors">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#A8520F] bg-white border border-[#E8E2D9] px-2.5 py-1 rounded-full">
                      Pillar 0{idx + 1}
                    </span>
                  </div>

                  {/* Title & Tagline */}
                  <h3 className="text-xl font-serif font-bold text-[#1A1613] mb-1">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-[#8C734B] mb-3">
                    {pillar.tagline}
                  </p>

                  {/* Description */}
                  <p className="text-sm text-[#5C534B] leading-relaxed mb-5">
                    {pillar.description}
                  </p>

                  {/* Bullet points */}
                  <ul className="space-y-2 mb-6">
                    {pillar.points.map((pt, pIdx) => (
                      <li key={pIdx} className="flex items-center gap-2 text-xs sm:text-sm text-[#38332E]">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* CTA Link */}
                <div className="pt-4 border-t border-[#E8E2D9]">
                  {pillar.isExternal ? (
                    <a
                      href={pillar.ctaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1A1613] hover:text-[#A8520F] transition-colors"
                    >
                      <span>{pillar.ctaText}</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>
                  ) : (
                    <Link
                      href={pillar.ctaHref}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1A1613] hover:text-[#A8520F] transition-colors"
                    >
                      <span>{pillar.ctaText}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
