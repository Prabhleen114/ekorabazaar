import type { Metadata } from "next";
import Link from "next/link";
import serialize from "serialize-javascript";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Mail,
  MessageCircle,
  PackageCheck,
  Repeat2,
  ShoppingBag,
  Store,
  TrendingUp,
  Truck,
} from "lucide-react";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import StructuredFaqList, { type StructuredFaqItem } from "@/components/StructuredFaqList";
import { BASE_URL, generateBreadcrumbSchema, generateFaqSchema } from "@/lib/seo";

const PAGE_PATH = "/reselling";
const PAGE_URL = `${BASE_URL}${PAGE_PATH}`;
const OG_IMAGE = `${BASE_URL}/og-image.jpg`;

export const metadata: Metadata = {
  title: "Wholesale Reselling Program for Retailers",
  description:
    "Buy factory-direct essential oils, fragrance oils, waxes, soap bases & moulds wholesale to resell in your store, spa, or online business across India.",
  keywords: [
    "wholesale reselling India",
    "essential oils reseller program",
    "fragrance oil wholesale reseller",
    "candle making supplies distributor",
    "buy wholesale to resell India",
    "craft supplies B2B reseller",
    "Ekora Bazaar reselling",
  ],
  alternates: {
    canonical: PAGE_URL,
  },
  openGraph: {
    title: "Wholesale Reselling Program for Retailers | Ekora Bazaar",
    description:
      "Source tiered wholesale fragrance oils, essential oils, waxes, soap bases, moulds & packaging to resell with GST invoicing and fast dispatch.",
    url: PAGE_URL,
    siteName: "Ekora Bazaar",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Wholesale Reselling Program — Ekora Bazaar",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Wholesale Reselling Program for Retailers | Ekora Bazaar",
    description:
      "Factory-direct raw materials, low trial packs & bulk tier pricing for retail stores, spas, distributors & online resellers.",
    images: [OG_IMAGE],
  },
};

const BUSINESS_MODELS = [
  {
    title: "Buy Wholesale & Resell",
    subtitle: "Lowest Setup • Fast Stocking",
    description:
      "Purchase bulk or retail-pack raw materials, essential oils, waxes, moulds, and packaging at tiered wholesale prices and resell them through your shop, studio, or distribution network.",
    ctaLabel: "Browse Wholesale Catalog",
    href: "/shop",
    icon: ShoppingBag,
    accent: "bg-amber-50 text-[#A8520F] border-amber-200",
  },
  {
    title: "White Label & Private Label",
    subtitle: "Sell Under Your Own Brand",
    description:
      "Want oils, blends, carrier oils, massage oils, or personal care items packaged under your own logo and brand identity? Partner with our private-label manufacturing desk.",
    ctaLabel: "Explore Private Label",
    href: "/private-label",
    icon: Repeat2,
    accent: "bg-stone-900 text-white border-stone-900",
  },
  {
    title: "Craft & Sell Finished Goods",
    subtitle: "Higher Retail Margins",
    description:
      "Source pure bases, fragrances, pigments, and containers to craft candles, soaps, perfumes, or hampers — and use our free formulations and calculators to standardize every batch.",
    ctaLabel: "View Free Formulations",
    href: "/formulations",
    icon: PackageCheck,
    accent: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
];

const RESELLER_PROFILES = [
  {
    title: "Retail Craft & Supply Stores",
    detail:
      "Stock high-turnover candle waxes, wicks, silicone moulds, micas, and fragrance oils for local hobbyists and makers without managing dozens of vendor accounts.",
    icon: Store,
  },
  {
    title: "Salons, Spas & Wellness Studios",
    detail:
      "Offer pure essential oils, aromatherapy blends, and carrier/massage oils both for in-studio treatments and retail shelf sales to repeat clients.",
    icon: TrendingUp,
  },
  {
    title: "Regional B2B Distributors",
    detail:
      "Tap into factory-direct tiered pricing and GST tax invoicing to supply bakeries, perfumers, soap makers, and gifting agencies across your city or state.",
    icon: Building2,
  },
  {
    title: "Online, WhatsApp & Social Resellers",
    detail:
      "Start lean with low trial quantities to validate demand before scaling into carton-level restocking for your website, WhatsApp catalog, or curated retail channels.",
    icon: ShoppingBag,
  },
  {
    title: "Workshop Instructors & Academies",
    detail:
      "Assemble dependable student starter kits for candle, soap, resin, or perfumery workshops with consistent batch quality and quick pan-India restocks.",
    icon: PackageCheck,
  },
  {
    title: "Corporate & Festive Hamper Curators",
    detail:
      "Source jars, tins, fragrance oils, diffuser bottles, and gift boxes in coordinated volumes for Diwali, wedding, and corporate gifting orders.",
    icon: Truck,
  },
];

const POPULAR_CATEGORIES = [
  { label: "Fragrance Oils", href: "/wholesale/fragrance-oils", note: "Fast-moving scents" },
  { label: "Pure Essential Oils", href: "/wholesale/essential-oils", note: "Botanical distillates" },
  { label: "Candle Waxes & Additives", href: "/wholesale/candle-waxes-additives", note: "Soy, paraffin & beeswax" },
  { label: "Artisan Soap Bases", href: "/wholesale/artisan-soap-bases", note: "Melt & pour blocks" },
  { label: "Raw Butters & Carrier Oils", href: "/wholesale/raw-butters-carrier-oils", note: "Skincare & massage" },
  { label: "Skincare & Body Bases", href: "/wholesale/skincare-body-bases", note: "Ready-to-finish bases" },
  { label: "Candle & Pillar Moulds", href: "/wholesale/candle-pillar-moulds", note: "Studio silicone" },
  { label: "Candle Jars & Containers", href: "/wholesale/candle-jars-containers", note: "Vessels & tins" },
  { label: "Attar & Perfume Bottles", href: "/wholesale/attar-perfume-bottles", note: "Roll-ons & sprays" },
];

const START_STEPS = [
  {
    step: "01",
    title: "Pick Your Best-Selling Categories",
    detail:
      "Shortlist fast-moving SKUs matched to your customers — fragrance oils, essential oils, waxes, soap bases, moulds, or packaging vessels.",
  },
  {
    step: "02",
    title: "Test With Low Trial Quantities",
    detail:
      "Order trial packs starting from 1 unit or small gram/ml tiers to inspect aroma, finish, shelf appeal, and demand before tying up working capital.",
  },
  {
    step: "03",
    title: "Unlock Bulk Tier Pricing",
    detail:
      "Scale into larger pack sizes and multi-kg wholesale tiers on our product pages — or request custom carton quotes directly on WhatsApp.",
  },
  {
    step: "04",
    title: "Reorder Fast With GST Billing",
    detail:
      "Receive compliant B2B GST invoices for Input Tax Credit (ITC) and 24–48 hour standard dispatch across India (or air export globally).",
  },
];

const RESELLING_FAQS: StructuredFaqItem[] = [
  {
    tag: "Eligibility",
    question: "Who can buy from Ekora Bazaar to resell?",
    answer:
      "Retail stores, salons, spas, craft supply shops, workshop instructors, regional distributors, corporate gifters, and independent online businesses can all purchase wholesale raw materials and supplies from Ekora Bazaar to resell through their own sales channels.",
  },
  {
    tag: "Marketplace Rule",
    question: "Is reselling Ekora raw materials allowed on my own store vs. listing on Ekora's creator marketplace?",
    answer:
      "Yes — reselling raw materials and craft supplies you purchase from Ekora Bazaar through your own retail store, website, studio, or B2B network is welcome. However, Ekora Bazaar's handmade creator storefronts (/creator-guidelines) strictly require products listed there as handmade to be crafted, designed, or finished by the seller rather than reselling mass-produced commercial goods.",
  },
  {
    tag: "MOQ & Trial Orders",
    question: "Do I need a large minimum investment to start reselling?",
    answer:
      "No. Most SKUs are available from small trial packs (such as 1 unit, 15 ml, or 100 g) all the way up to tiered bulk packs, drums, and cartons. That lets you test local demand with low inventory risk before scaling into higher-margin volume orders.",
  },
  {
    tag: "Pricing & Margins",
    question: "How do reseller margins and volume discounts work?",
    answer:
      "Wholesale tier pricing is displayed directly on eligible product pages — the higher your pack size or quantity, the lower your per-unit landed cost. Your retail margin is set by you based on your local market, packaging, and customer channel. For recurring bulk or carton orders, contact our WhatsApp desk for a tailored quote.",
  },
  {
    tag: "Tax & Invoicing",
    question: "Do I receive a GST tax invoice for resale purchases?",
    answer:
      "Yes. Add your GSTIN at checkout to receive a compliant B2B GST tax invoice with itemized HSN/SAC codes so registered resellers can claim eligible Input Tax Credit (ITC).",
  },
  {
    tag: "Branding",
    question: "Can I repackage or sell oils and bases under my own brand label?",
    answer:
      "Yes — if you want your own logo, label design, custom scent blend, or bespoke packaging, explore our Private Label & White Label page (/private-label). We help retailers move smoothly from unbranded bulk reselling into a dedicated own-brand product line.",
  },
  {
    tag: "Shipping",
    question: "How fast are reseller orders dispatched and what are shipping rates?",
    answer:
      "Standard wholesale orders typically dispatch within 24–48 business hours across India. Domestic shipping is calculated transparently by weight (₹90 base standard; ₹200/kg express options where available). Delivery generally takes 3–7 business days depending on your pin code.",
  },
  {
    tag: "Claims & Support",
    question: "What happens if items are damaged or missing in transit?",
    answer:
      "Because raw materials and bulk goods are hygiene- and purity-sensitive, standard change-of-mind returns do not apply after dispatch. If any parcel arrives damaged, leaking, or short, report it within 48 hours of delivery with a continuous unboxing video and photos via /contact or WhatsApp for replacement or refund review.",
  },
  {
    tag: "Documentation",
    question: "Can I request COA, TDS, MSDS, or IFRA documents for my retail customers?",
    answer:
      "Yes. On supported raw materials and oils, batch documentation such as Certificate of Analysis (COA), TDS, MSDS/SDS, and IFRA usage limits can be requested from our team for your studio compliance and customer transparency.",
  },
  {
    tag: "International",
    question: "Can international stores and overseas distributors resell Ekora products?",
    answer:
      "Yes. We ship globally to the US, UK, UAE, Singapore, Australia, Canada, and Europe via DHL, FedEx, or Aramex air freight (₹2,000/kg starting at 0.5 kg slab, with destination duties payable by the buyer). See /export for full export terms.",
  },
];

export default function ResellingPage() {
  const whatsappUrl =
    "https://wa.me/919041500605?text=" +
    encodeURIComponent(
      "Hi Ekora Bazaar! I want to inquire about buying wholesale to resell (bulk tier pricing, GST billing, and dispatch details)."
    );

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: BASE_URL },
    { name: "Wholesale Reselling Program", url: PAGE_URL },
  ]);
  const faqSchema = generateFaqSchema(
    RESELLING_FAQS.map(({ question, answer }) => ({ question, answer }))
  );
  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Ekora Bazaar Wholesale Reselling Program",
    provider: { "@id": `${BASE_URL}/#organization` },
    url: PAGE_URL,
    areaServed: ["IN", "US", "GB", "AE", "SG", "AU", "CA", "DE"],
    serviceType: "Wholesale Supply for Resellers & Retailers",
    description:
      "Factory-direct wholesale essential oils, fragrance oils, candle waxes, soap bases, moulds, and packaging supplied for retail reselling, distribution, and own-brand growth.",
  };

  return (
    <main id="main-content" className="min-h-screen bg-brand-bg text-brand-charcoal flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize([breadcrumbSchema, serviceSchema, faqSchema], { isJSON: true }),
        }}
      />
      <BuyerNavbar />

      <div className="flex-1 pt-5 md:pt-8 pb-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-4 text-xs text-brand-charcoal/55">
          <ol className="flex items-center gap-1.5 flex-wrap">
            <li>
              <Link href="/" className="hover:text-brand-orange transition-colors">
                Home
              </Link>
            </li>
            <li aria-hidden="true">&rsaquo;</li>
            <li className="text-brand-charcoal font-medium">Reselling Program</li>
          </ol>
        </nav>

        {/* Hero Section */}
        <section className="rounded-3xl border border-brand-linen bg-white p-7 sm:p-10 md:p-12 mb-8 shadow-xs">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] mb-4">
              <Store className="w-3.5 h-3.5" />
              <span>Factory-Direct Wholesale for Resellers</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-brand-charcoal leading-tight tracking-tight mb-4">
              Buy Wholesale &amp; Resell High-Demand Oils &amp; Craft Supplies
            </h1>
            <p className="text-sm sm:text-base md:text-lg text-brand-charcoal/70 leading-relaxed mb-7">
              Stock your retail store, spa, distribution channel, or online catalog with factory-direct fragrance oils, pure essential oils, waxes, soap bases, moulds, and packaging — starting with low trial packs and scaling into tiered wholesale pricing with GST invoicing.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white px-5 py-3 text-sm font-bold transition-colors shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Talk to Wholesale Desk</span>
              </a>
              <Link
                href="/shop"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-charcoal hover:bg-black text-white px-5 py-3 text-sm font-bold transition-colors"
              >
                <span>Browse Wholesale Catalog</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/private-label"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white hover:border-brand-orange hover:text-[#A8520F] text-brand-charcoal px-5 py-3 text-sm font-semibold transition-colors"
              >
                <span>Private Label Option</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Quick Facts Strip */}
        <section
          aria-label="Reselling highlights"
          className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10"
        >
          {[
            { label: "Entry Order", value: "Low Trial Packs (From 1 Unit)" },
            { label: "Pricing Model", value: "Tiered Bulk Discounts" },
            { label: "Dispatch Speed", value: "24–48h Across India" },
            { label: "Tax Compliance", value: "GST Tax Invoice with ITC" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-brand-linen bg-white px-4 py-3.5"
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                {stat.label}
              </span>
              <strong className="text-xs sm:text-sm font-bold text-brand-charcoal">
                {stat.value}
              </strong>
            </div>
          ))}
        </section>

        {/* 3 Paths to Sell */}
        <section className="mb-12" aria-labelledby="paths-heading">
          <div className="mb-6">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] block mb-1">
              Choose Your Model
            </span>
            <h2
              id="paths-heading"
              className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal"
            >
              Three Ways to Grow With Ekora Bazaar
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {BUSINESS_MODELS.map((model) => {
              const Icon = model.icon;
              return (
                <article
                  key={model.title}
                  className="flex flex-col rounded-2xl border border-brand-linen bg-white p-6"
                >
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border mb-4 ${model.accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                    {model.subtitle}
                  </span>
                  <h3 className="font-serif text-xl font-bold text-brand-charcoal mb-2">
                    {model.title}
                  </h3>
                  <p className="text-sm text-brand-charcoal/70 leading-relaxed mb-5 flex-1">
                    {model.description}
                  </p>
                  <Link
                    href={model.href}
                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#A8520F] hover:underline mt-auto"
                  >
                    <span>{model.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        {/* Who It's Built For */}
        <section className="mb-12" aria-labelledby="who-heading">
          <div className="mb-6">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] block mb-1">
              Partner Profiles
            </span>
            <h2
              id="who-heading"
              className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal"
            >
              Who Is Ekora Reselling Built For?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {RESELLER_PROFILES.map((profile) => {
              const Icon = profile.icon;
              return (
                <article
                  key={profile.title}
                  className="rounded-2xl border border-brand-linen bg-white p-5"
                >
                  <div className="flex items-center gap-3 mb-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FAF8F5] border border-brand-linen text-[#A8520F]">
                      <Icon className="w-4 h-4" />
                    </span>
                    <h3 className="font-serif text-base font-bold text-brand-charcoal leading-snug">
                      {profile.title}
                    </h3>
                  </div>
                  <p className="text-sm text-brand-charcoal/70 leading-relaxed m-0">
                    {profile.detail}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Fast-Moving Categories */}
        <section className="mb-12 rounded-3xl border border-brand-linen bg-white p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] block mb-1">
                Top Resale Inventory
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal">
                High-Demand Categories to Stock
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-sm font-semibold text-[#A8520F] hover:underline whitespace-nowrap"
            >
              View All Categories &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {POPULAR_CATEGORIES.map((cat) => (
              <Link
                key={cat.href}
                href={cat.href}
                className="group flex items-center justify-between gap-3 rounded-xl border border-brand-linen bg-[#FAF8F5] px-4 py-3 hover:border-[#C46B2D] hover:bg-white transition-colors"
              >
                <div className="min-w-0">
                  <span className="block text-sm font-bold text-brand-charcoal group-hover:text-[#A8520F] transition-colors truncate">
                    {cat.label}
                  </span>
                  <span className="block text-xs text-stone-500">{cat.note}</span>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-[#A8520F] group-hover:translate-x-0.5 transition-all shrink-0" />
              </Link>
            ))}
          </div>
        </section>

        {/* How to Start + Benefits */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-12">
          <div className="lg:col-span-7 rounded-3xl border border-brand-linen bg-white p-6 sm:p-8">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] block mb-1">
              Quick Onboarding
            </span>
            <h2 className="font-serif text-2xl font-bold text-brand-charcoal mb-5">
              Start Reselling in 4 Simple Steps
            </h2>
            <ol className="space-y-4 list-none p-0 m-0">
              {START_STEPS.map((item) => (
                <li key={item.step} className="flex gap-4">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-charcoal text-white text-xs font-bold mt-0.5">
                    {item.step}
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-brand-charcoal mb-0.5">
                      {item.title}
                    </h3>
                    <p className="text-sm text-brand-charcoal/70 leading-relaxed m-0">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-5 rounded-3xl border border-brand-linen bg-[#181715] text-[#FAF8F5] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#F3C48F] block mb-1">
                Why Ekora Bazaar
              </span>
              <h2 className="font-serif text-2xl font-bold mb-5">
                Built for Reliable Repeat Margins
              </h2>
              <ul className="space-y-3 text-sm text-[#E6DFD5]">
                {[
                  "Direct-from-factory pricing without multi-layer middlemen.",
                  "Low trial packs let you validate local demand before stocking cartons.",
                  "Transparent GST tax invoices on every order for eligible ITC claims.",
                  "Supporting COA, TDS, MSDS & IFRA documentation on supported SKUs.",
                  "Single-hub ordering across oils, waxes, bases, moulds, and packaging.",
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#F3C48F] shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-6 pt-5 border-t border-white/15 flex items-center gap-2 text-xs text-[#D9D0C4]">
              <FileText className="w-4 h-4 text-[#F3C48F] shrink-0" />
              <span>Need custom carton or distributor pricing? Message us directly.</span>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="mb-12 scroll-mt-24" aria-labelledby="resell-faq-heading">
          <div className="mb-6">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] block mb-1">
              Reseller Questions Answered
            </span>
            <h2
              id="resell-faq-heading"
              className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal"
            >
              Wholesale Reselling FAQ
            </h2>
          </div>
          <StructuredFaqList items={RESELLING_FAQS} defaultOpenIndex={0} />
        </section>

        {/* Bottom CTA */}
        <section className="rounded-3xl border border-brand-linen bg-white p-7 sm:p-10 text-center">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal mb-3">
            Ready to Stock Your Store or Studio?
          </h2>
          <p className="text-sm sm:text-base text-brand-charcoal/70 max-w-2xl mx-auto mb-6 leading-relaxed">
            Share the SKUs and volumes you plan to carry and our wholesale team will help with tiered quotes, trial packs, and dispatch timelines. Looking to launch your own branded line instead? Visit{" "}
            <Link href="/private-label" className="text-[#A8520F] font-semibold underline underline-offset-2">
              Private Label &amp; White Label
            </Link>
            .
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white px-6 py-3 text-sm font-bold transition-colors shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat on WhatsApp</span>
            </a>
            <a
              href="mailto:ekorabazaar@gmail.com?subject=Wholesale%20Reselling%20Inquiry"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-charcoal hover:bg-black text-white px-6 py-3 text-sm font-bold transition-colors"
            >
              <Mail className="w-4 h-4" />
              <span>Email Wholesale Desk</span>
            </a>
            <Link
              href="/shop"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white hover:border-brand-charcoal text-brand-charcoal px-6 py-3 text-sm font-semibold transition-colors"
            >
              <span>Shop Wholesale Catalog</span>
            </Link>
          </div>
        </section>
      </div>

      <BuyerFooter />
    </main>
  );
}
