import type { Metadata } from "next";
import Link from "next/link";
import serialize from "serialize-javascript";
import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  FileCheck2,
  FlaskConical,
  Layers,
  Mail,
  MessageCircle,
  Package,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import StructuredFaqList, { type StructuredFaqItem } from "@/components/StructuredFaqList";
import { BASE_URL, generateBreadcrumbSchema, generateFaqSchema } from "@/lib/seo";

const PAGE_PATH = "/private-label";
const PAGE_URL = `${BASE_URL}${PAGE_PATH}`;
const OG_IMAGE = `${BASE_URL}/og-image.jpg`;

export const metadata: Metadata = {
  title: "Private Label & White Label Essential Oils",
  description:
    "Launch your own brand with white label & private label pure essential oils, blends, carrier oils, massage oils & custom R&D products from Ekora Bazaar.",
  keywords: [
    "private label essential oils India",
    "white label essential oils",
    "white label vs private label",
    "contract manufacturing essential oils",
    "private label carrier oils",
    "private label massage oils",
    "custom fragrance blends India",
    "private label personal care products",
    "Ekora Bazaar private label",
  ],
  alternates: {
    canonical: PAGE_URL,
  },
  openGraph: {
    title: "Private Label & White Label Essential Oils | Ekora Bazaar",
    description:
      "Source white label & private label pure essential oils, blends, carrier oils, massage oils, personal care & custom R&D formulations under your brand.",
    url: PAGE_URL,
    siteName: "Ekora Bazaar",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Private Label & White Label Essential Oils — Ekora Bazaar",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Private Label & White Label Essential Oils | Ekora Bazaar",
    description:
      "Build your own-brand line of essential oils, blends, carrier oils, massage oils & custom plant-based products with Ekora Bazaar.",
    images: [OG_IMAGE],
  },
};

const SUPPLY_LINES = [
  {
    title: "Pure Essential Oils",
    description:
      "Steam-distilled and cold-pressed single-origin botanical oils supplied in bulk or retail-ready amber dropper bottles under your brand name.",
    href: "/wholesale/essential-oils",
    linkLabel: "Browse Essential Oils",
    badge: "Single-Origin",
    icon: Droplets,
  },
  {
    title: "Essential Oil Blends",
    description:
      "Ready-to-brand synergistic blends crafted for aromatherapy, sleep, focus, spa rituals, and ultrasonic diffusers — or tailored to your scent brief.",
    href: "/wholesale/aromatherapy-oils",
    linkLabel: "Browse Aromatherapy Oils",
    badge: "Ready Blends",
    icon: Sparkles,
  },
  {
    title: "Carrier Oils",
    description:
      "Light and rich base oils including sweet almond, jojoba, grapeseed, castor, and botanical oils ideal for skincare serums, hair oils, and dilutions.",
    href: "/wholesale/raw-butters-carrier-oils",
    linkLabel: "Browse Carrier Oils",
    badge: "Cold-Pressed & Refined",
    icon: Droplets,
  },
  {
    title: "Massage Oils",
    description:
      "Non-sticky, spa-grade massage oil formulations combining balanced carrier oils with relaxing or invigorating essential oil notes for salons and wellness brands.",
    href: "/shop?category=Raw%20Butters%20%26%20Carrier%20Oils",
    linkLabel: "Explore Oil Bases",
    badge: "Spa & Wellness",
    icon: Layers,
  },
  {
    title: "Personal Care Products",
    description:
      "Melt-and-pour soap bases, sulphate-free washes, shampoos, body scrubs, lotions, and gel bases prepared for private-label finishing and packaging.",
    href: "/wholesale/skincare-body-bases",
    linkLabel: "Browse Skincare Bases",
    badge: "Clean-Label Bases",
    icon: Package,
  },
  {
    title: "Custom Blends",
    description:
      "If you have a particular formula, aroma profile, or dilution percentage in mind, our blending desk can develop and sample a custom blend specifically for your label.",
    href: "https://wa.me/919041500605?text=Hi%20Ekora!%20I%20would%20like%20to%20create%20a%20custom%20essential%20oil%20or%20fragrance%20blend%20for%20my%20brand.",
    linkLabel: "Discuss a Custom Blend",
    badge: "Bespoke Formula",
    icon: FlaskConical,
    external: true,
  },
  {
    title: "Custom Products",
    description:
      "If you have a natural plant-based product concept in mind, our research and development team works with you to formulate, test, and scale a product around your vision.",
    href: "https://wa.me/919041500605?text=Hi%20Ekora!%20I%20have%20a%20custom%20natural%20plant-based%20product%20idea%20for%20private%20label%20R%26D.",
    linkLabel: "Start an R&D Brief",
    badge: "R&D Formulation",
    icon: ShieldCheck,
    external: true,
  },
];

const COMPARISON_ROWS = [
  {
    feature: "How It Works",
    whiteLabel: "Pre-formulated product manufactured by us, branded with your logo and label.",
    privateLabel: "Product built to your specifications — custom formula, scent, texture, and packaging.",
  },
  {
    feature: "Customization Level",
    whiteLabel: "Branding, label artwork, and bottle/box finish on proven catalog formulas.",
    privateLabel: "Full control over ingredients, blends, viscosity, packaging, and product specs.",
  },
  {
    feature: "Time to Market",
    whiteLabel: "Fastest — ready to sample, approve artwork, and launch quickly.",
    privateLabel: "Moderate — includes R&D lab iterations, sample sign-off, and stability checks.",
  },
  {
    feature: "Upfront Cost & R&D",
    whiteLabel: "Lowest — saves production setup, lab R&D, and formulation costs.",
    privateLabel: "Tailored to formula complexity, custom packaging moulds, and batch MOQ.",
  },
  {
    feature: "Brand Exclusivity",
    whiteLabel: "Core base formula may also be sold to other retailers under their own labels.",
    privateLabel: "Exclusive custom blend or product specification developed for your brand.",
  },
  {
    feature: "Best For",
    whiteLabel: "New D2C brands, spas, boutiques, and big-box retailers expanding ranges fast.",
    privateLabel: "Established brands wanting signature, differentiated own-brand hero products.",
  },
];

const PROCESS_STEPS = [
  {
    step: "01",
    title: "Share Your Brand Brief",
    detail:
      "Tell us your target product category (essential oils, blends, carrier oils, massage oils, personal care, or custom R&D), pack sizes, preferred packaging, and initial order quantity.",
  },
  {
    step: "02",
    title: "Select Formulas & Test Samples",
    detail:
      "Evaluate ready white-label bases or request custom R&D sample iterations to verify aroma, skin feel, absorption, color, and stability before committing to production.",
  },
  {
    step: "03",
    title: "Finalize Specs & Packaging",
    detail:
      "Choose amber/frosted glass dropper bottles, roll-ons, cosmetic jars, tins, caps, outer cartons, and submit your brand label artwork.",
  },
  {
    step: "04",
    title: "Batch Production & Documentation",
    detail:
      "We fill, pack, and label your batch according to the approved spec sheet, with supporting technical documentation (COA, TDS, MSDS/SDS, IFRA where applicable).",
  },
  {
    step: "05",
    title: "GST Billing & Dispatch",
    detail:
      "Receive a compliant B2B GST invoice with HSN codes. Orders ship pan-India or via DHL/FedEx/Aramex air freight for international brands.",
  },
];

const PRIVATE_LABEL_FAQS: StructuredFaqItem[] = [
  {
    tag: "Definitions",
    question: "What is the difference between white label and private label products?",
    answer:
      "White label products are ready-made formulations manufactured by a third party that different retailers sell under their own branding and logo — saving time, R&D, and production costs. Private label products are manufactured specifically for one retailer according to their own specifications, including custom formulas, packaging, and product features, so consumers experience them strictly as the brand's own exclusive line.",
  },
  {
    tag: "Benefits",
    question: "Why do retailers and big-box brands use white label and private label branding?",
    answer:
      "Private and white labeling has grown steadily worldwide since the late 1990s because it eliminates the need to build factories, hire in-house formulation chemists, or carry heavy equipment overhead. Brands focus their energy and budget on storytelling, customer acquisition, and retail distribution while partnering with a specialized manufacturer for consistent product quality.",
  },
  {
    tag: "Catalog",
    question: "Which products does Ekora Bazaar supply for private labeling?",
    answer:
      "We supply Pure Natural Essential Oils, Essential Oil Blends, Carrier Oils, Massage Oils, and Personal Care Products (including soap, skincare, wash, and scrub bases), as well as Custom Blends when you already have a specific formula in mind and Custom Products developed with our research and development team for natural plant-based product concepts.",
  },
  {
    tag: "MOQ",
    question: "What is the minimum order quantity (MOQ) for private label or white label orders?",
    answer:
      "MOQs depend on whether you choose a catalog white-label SKU or a custom R&D product, plus bottle size and label printing format. Trial raw-material packs start from 1 unit for testing on our shop, while filled and branded private-label runs are quoted flexibly based on batch size. Message our WhatsApp desk with your SKU list for exact tier MOQs.",
  },
  {
    tag: "Custom R&D",
    question: "Can you develop a completely custom plant-based product or signature blend?",
    answer:
      "Yes. Share your inspiration, target benefits, texture, scent notes, or desired botanical ingredients. Our blending and R&D team can create custom essential oil blends or formulate bespoke natural plant-based products, provide pilot samples for your feedback, and prepare them for production once approved.",
  },
  {
    tag: "Sampling",
    question: "Can I order samples before committing to a bulk private-label run?",
    answer:
      "Yes — we strongly encourage sampling first. You can order trial sizes of our essential oils, carrier oils, and personal care bases directly online or request custom lab samples for bespoke briefs so you can test aroma, stability, shelf appeal, and packaging fit before scaling.",
  },
  {
    tag: "Packaging",
    question: "Do you supply bottles, jars, labels, and outer packaging too?",
    answer:
      "Yes. Ekora Bazaar supplies a wide range of amber and flint dropper bottles, attar roll-ons, cosmetic jars, candle vessels, metal tins, gift pouches, and mailer boxes. You can source packaging alongside your oils and bases or coordinate your own brand label artwork for finished white-label packs.",
  },
  {
    tag: "Compliance",
    question: "What compliance and quality documents are provided for private-label products?",
    answer:
      "Supported raw materials and bulk batches come with Certificate of Analysis (COA), Technical Data Sheets (TDS), Material Safety Data Sheets (MSDS/SDS), and IFRA conformity guidance where applicable. Note that brands marketing finished cosmetics or therapeutic claims under their own label in India remain responsible for obtaining applicable CDSCO/BIS/State licensing and compliant label declarations — consult a qualified regulatory specialist before retail launch.",
  },
  {
    tag: "Billing & Taxes",
    question: "Do private-label orders include GST invoicing?",
    answer:
      "Yes. Every B2B order includes a compliant GST tax invoice with itemized HSN/SAC codes so registered businesses can claim eligible Input Tax Credit (ITC).",
  },
  {
    tag: "Shipping & Export",
    question: "Can you ship private-label orders internationally?",
    answer:
      "Yes. In addition to pan-India dispatch, we support international wholesale and export orders to the US, UK, UAE, Singapore, Australia, Canada, and Europe with DHL/FedEx/Aramex air freight and export compliance paperwork. Visit our Global Export page (/export) for freight rates and customs terms.",
  },
];

export default function PrivateLabelPage() {
  const whatsappUrl =
    "https://wa.me/919041500605?text=" +
    encodeURIComponent(
      "Hi Ekora Bazaar! I am interested in Private Label / White Label manufacturing for my brand. Please share MOQ, sampling, and pricing details."
    );

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: BASE_URL },
    { name: "Private Label & White Label", url: PAGE_URL },
  ]);
  const faqSchema = generateFaqSchema(
    PRIVATE_LABEL_FAQS.map(({ question, answer }) => ({ question, answer }))
  );
  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Private Label & White Label Essential Oils and Natural Personal Care",
    provider: { "@id": `${BASE_URL}/#organization` },
    url: PAGE_URL,
    areaServed: ["IN", "US", "GB", "AE", "SG", "AU", "CA", "DE"],
    serviceType: "White Label & Private Label Manufacturing",
    description:
      "Supply of pure essential oils, essential oil blends, carrier oils, massage oils, personal care products, custom blends, and custom plant-based R&D formulations for private and white label brands.",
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
            <li className="text-brand-charcoal font-medium">Private Label &amp; White Label</li>
          </ol>
        </nav>

        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-3xl border border-brand-linen bg-[#181715] text-[#FAF8F5] p-7 sm:p-10 md:p-12 mb-8 shadow-sm">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-orange/20 blur-3xl"
          />
          <div className="relative max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E6A266]/40 bg-[#C46B2D]/20 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#F3C48F] mb-4">
              <Tag className="w-3.5 h-3.5" />
              <span>White Label &amp; Private Label Manufacturing</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold leading-tight tracking-tight mb-4">
              Launch Your Own Brand of Pure Essential Oils &amp; Botanical Care
            </h1>
            <p className="text-sm sm:text-base md:text-lg text-[#E6DFD5] leading-relaxed mb-7">
              From ready-to-brand white label essentials to fully custom R&amp;D formulations, Ekora Bazaar manufactures and supplies pure essential oils, blends, carrier oils, massage oils, and personal care products — ready for your brand name and logo.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white px-5 py-3 text-sm font-bold transition-colors shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Request Private Label Quote</span>
              </a>
              <a
                href="mailto:ekorabazaar@gmail.com?subject=Private%20Label%20%26%20White%20Label%20Inquiry"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FAF8F5] hover:bg-white text-[#181715] px-5 py-3 text-sm font-bold transition-colors"
              >
                <Mail className="w-4 h-4" />
                <span>Email Formulation Desk</span>
              </a>
              <a
                href="#faq"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 hover:border-white/60 text-[#FAF8F5] px-5 py-3 text-sm font-semibold transition-colors"
              >
                <span>Read FAQ</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </section>

        {/* Quick Facts Strip */}
        <section
          aria-label="Private label highlights"
          className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10"
        >
          {[
            { label: "Supply Categories", value: "7 Core & Custom Lines" },
            { label: "Formulation Support", value: "Custom Blends & R&D Lab" },
            { label: "Documentation", value: "COA, TDS, MSDS & IFRA*" },
            { label: "Billing & Reach", value: "GST Invoice • India & Export" },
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

        {/* White Label & Private Label Definitions */}
        <section className="mb-12" aria-labelledby="definitions-heading">
          <div className="mb-6">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] block mb-1">
              Understanding the Model
            </span>
            <h2
              id="definitions-heading"
              className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal"
            >
              White Label vs. Private Label Products
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <article className="rounded-2xl border border-brand-linen bg-white p-6 sm:p-7">
              <span className="inline-block rounded-full bg-amber-50 border border-amber-200 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#A8520F] mb-3">
                White Label
              </span>
              <h3 className="font-serif text-xl font-bold text-brand-charcoal mb-3">
                Proven Products, Your Brand Name
              </h3>
              <p className="text-sm sm:text-[15px] text-brand-charcoal/75 leading-relaxed mb-4">
                White label products are sold by retailers with their own branding and logo while being manufactured by a third party. The manufacturer applies the branding requested by the purchaser or marketer instead of its own — so the finished product appears as though it was produced by your brand.
              </p>
              <ul className="space-y-2 text-sm text-brand-charcoal/80">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>Made by one manufacturer, packaged and sold by multiple brands under unique labels.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>Widely adopted by big-box retailers and growing globally since the late 1990s.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>Saves significant time, energy, and money across production, R&amp;D, and launch marketing.</span>
                </li>
              </ul>
            </article>

            <article className="rounded-2xl border border-brand-linen bg-white p-6 sm:p-7">
              <span className="inline-block rounded-full bg-stone-900 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#FAF8F5] mb-3">
                Private Label
              </span>
              <h3 className="font-serif text-xl font-bold text-brand-charcoal mb-3">
                Full Control Over Spec, Formula &amp; Pack
              </h3>
              <p className="text-sm sm:text-[15px] text-brand-charcoal/75 leading-relaxed mb-4">
                A private label product is produced by a third-party manufacturer exclusively for a retailer and sold as that company&apos;s own-brand line. The retailer controls everything about the product — from the exact formulation specifications to how it is bottled, packaged, and presented.
              </p>
              <ul className="space-y-2 text-sm text-brand-charcoal/80">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#A8520F] shrink-0 mt-0.5" />
                  <span>Tailored formulation specs, fragrance intensity, botanical actives, and carrier ratios.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#A8520F] shrink-0 mt-0.5" />
                  <span>Delivered directly to your brand or warehouse ready to sell as your own signature product.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#A8520F] shrink-0 mt-0.5" />
                  <span>Ideal for expanding into new categories without building your own manufacturing plant.</span>
                </li>
              </ul>
            </article>
          </div>

          {/* Side-by-Side Comparison Table */}
          <div className="overflow-x-auto rounded-2xl border border-brand-linen bg-white">
            <table className="w-full min-w-[600px] text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-brand-linen bg-[#FAF8F5]">
                  <th scope="col" className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-stone-500 w-1/4">
                    Comparison
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[#A8520F] w-[37.5%]">
                    White Label
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-brand-charcoal w-[37.5%]">
                    Private Label
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="align-top">
                    <th scope="row" className="px-5 py-3.5 font-semibold text-brand-charcoal bg-stone-50/40">
                      {row.feature}
                    </th>
                    <td className="px-5 py-3.5 text-brand-charcoal/75 leading-relaxed">
                      {row.whiteLabel}
                    </td>
                    <td className="px-5 py-3.5 text-brand-charcoal/75 leading-relaxed">
                      {row.privateLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* What We Supply */}
        <section className="mb-12" aria-labelledby="supply-heading">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] block mb-1">
                Manufacturing &amp; Supply Range
              </span>
              <h2
                id="supply-heading"
                className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal"
              >
                What We Supply for Private Labeling
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-sm font-semibold text-[#A8520F] hover:underline whitespace-nowrap"
            >
              Browse Raw Materials &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {SUPPLY_LINES.map((line) => {
              const Icon = line.icon;
              return (
                <article
                  key={line.title}
                  className="flex flex-col rounded-2xl border border-brand-linen bg-white p-6 hover:border-[#C46B2D]/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#A8520F] border border-amber-200/70">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 bg-stone-100 px-2.5 py-1 rounded-full">
                      {line.badge}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-bold text-brand-charcoal mb-2">
                    {line.title}
                  </h3>
                  <p className="text-sm text-brand-charcoal/70 leading-relaxed mb-4 flex-1">
                    {line.description}
                  </p>
                  {line.external ? (
                    <a
                      href={line.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 hover:underline mt-auto"
                    >
                      <span>{line.linkLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <Link
                      href={line.href}
                      className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#A8520F] hover:underline mt-auto"
                    >
                      <span>{line.linkLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section className="mb-12 rounded-3xl border border-brand-linen bg-white p-6 sm:p-8 md:p-10">
          <div className="mb-6">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] block mb-1">
              From Idea to Shelf
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal">
              How Our Private Label Process Works
            </h2>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-5 gap-4 list-none p-0 m-0">
            {PROCESS_STEPS.map((item) => (
              <li
                key={item.step}
                className="rounded-2xl bg-[#FAF8F5] border border-brand-linen p-4 flex flex-col"
              >
                <span className="font-serif text-2xl font-bold text-[#C46B2D] mb-2">
                  {item.step}
                </span>
                <h3 className="text-sm font-bold text-brand-charcoal mb-1.5 leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-brand-charcoal/70 leading-relaxed m-0">
                  {item.detail}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Compliance Note */}
        <section className="mb-12 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6 flex flex-col sm:flex-row gap-4 items-start">
          <FileCheck2 className="w-6 h-6 text-[#A8520F] shrink-0 mt-0.5" />
          <div className="text-sm text-brand-charcoal/80 leading-relaxed">
            <strong className="text-brand-charcoal block mb-1">
              Quality Documentation &amp; Regulatory Guidance
            </strong>
            <p className="m-0">
              *Available technical packs (COA, TDS, MSDS/SDS, and IFRA conformity limits) vary by SKU and supplier — ask our formulation desk before ordering. Brands selling finished cosmetics or personal care items in India or overseas should verify applicable regulatory licensing (such as CDSCO/BIS, FSSAI, or destination-market labelling rules) prior to retail distribution.
            </p>
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="mb-12 scroll-mt-24" aria-labelledby="pl-faq-heading">
          <div className="mb-6">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#A8520F] block mb-1">
              Common Questions
            </span>
            <h2
              id="pl-faq-heading"
              className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal"
            >
              Private Label &amp; White Label FAQ
            </h2>
          </div>
          <StructuredFaqList items={PRIVATE_LABEL_FAQS} defaultOpenIndex={0} />
        </section>

        {/* Bottom CTA */}
        <section className="rounded-3xl border border-brand-linen bg-white p-7 sm:p-10 text-center">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal mb-3">
            Ready to Build Your Own Brand Line?
          </h2>
          <p className="text-sm sm:text-base text-brand-charcoal/70 max-w-2xl mx-auto mb-6 leading-relaxed">
            Send us your product concept, target pack sizes, or formula brief. Prefer buying wholesale stock to resell right away? Explore our{" "}
            <Link href="/reselling" className="text-[#A8520F] font-semibold underline underline-offset-2">
              Reselling Program
            </Link>{" "}
            or{" "}
            <Link href="/export" className="text-[#A8520F] font-semibold underline underline-offset-2">
              Global Export Desk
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
            <Link
              href="/reselling"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-charcoal hover:bg-black text-white px-6 py-3 text-sm font-bold transition-colors"
            >
              <span>Explore Reselling Program</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white hover:border-brand-charcoal text-brand-charcoal px-6 py-3 text-sm font-semibold transition-colors"
            >
              <span>Contact Form</span>
            </Link>
          </div>
        </section>
      </div>

      <BuyerFooter />
    </main>
  );
}
