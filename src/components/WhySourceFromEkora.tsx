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
      className="py-12 sm:py-16 md:py-20 bg-[#FCF9F4] border-b border-[#E5DAD0] w-full font-sans"
    >
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-[72px]">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 bg-[#F5EEE5] text-[#9F481C] text-[11px] sm:text-xs font-semibold uppercase tracking-[0.16em] px-3.5 py-1.5 rounded-full mb-3 border border-[#E5DAD0]">
            <ShieldCheck className="w-4 h-4 text-[#9F481C]" aria-hidden="true" />
            <span>Built for Modern Makers &amp; Studios</span>
          </div>
          <h2 className="text-[30px] sm:text-[38px] lg:text-[42px] font-serif font-normal text-[#291E17] tracking-[-0.03em] leading-[1.12]">
            Why Source from Ekora?
          </h2>
          <p className="text-sm sm:text-base text-[#66584F] mt-2.5 leading-relaxed">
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
                className="bg-white border border-[#E5DAD0] rounded-2xl p-6 sm:p-8 flex flex-col justify-between hover:border-[#291E17] hover:shadow-lg transition-all duration-300 group"
              >
                <div>
                  {/* Icon & Pill */}
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-xl bg-[#F5EEE5] border border-[#E5DAD0] flex items-center justify-center text-[#9F481C] shadow-2xs group-hover:bg-[#291E17] group-hover:text-white transition-colors">
                      <Icon className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9F481C] bg-[#FCF9F4] border border-[#E5DAD0] px-2.5 py-1 rounded-full">
                      Pillar 0{idx + 1}
                    </span>
                  </div>

                  {/* Title & Tagline */}
                  <h3 className="text-[22px] font-serif font-normal text-[#291E17] tracking-[-0.02em] mb-1">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-[#9F481C] mb-3">
                    {pillar.tagline}
                  </p>

                  {/* Description */}
                  <p className="text-sm text-[#66584F] leading-relaxed mb-5">
                    {pillar.description}
                  </p>

                  {/* Bullet points */}
                  <ul className="space-y-2 mb-6">
                    {pillar.points.map((pt, pIdx) => (
                      <li key={pIdx} className="flex items-center gap-2 text-xs sm:text-sm text-[#3A2F28]">
                        <CheckCircle2 className="w-4 h-4 text-[#0B6B4E] shrink-0" aria-hidden="true" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* CTA Link */}
                <div className="pt-4 border-t border-[#E5DAD0]">
                  {pillar.isExternal ? (
                    <a
                      href={pillar.ctaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#291E17] hover:text-[#9F481C] transition-colors"
                    >
                      <span>{pillar.ctaText}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <Link
                      href={pillar.ctaHref}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#291E17] hover:text-[#9F481C] transition-colors"
                    >
                      <span>{pillar.ctaText}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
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
