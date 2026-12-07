import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import Link from "next/link";
import { Metadata } from "next";
import { getAllTopicBankLinks, getGuidesDirectoryEntries } from "@/lib/guides";
import GuidesDirectoryClient from "./GuidesDirectoryClient";
import serialize from "serialize-javascript";
import {
  BookOpen,
  Calculator,
  Compass,
  FlaskConical,
  LifeBuoy,
  ShieldAlert,
} from "lucide-react";
import { generateFaqSchema } from "@/lib/seo";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://ekorabazaar.in";

export const metadata: Metadata = {
  title: "Beginner Craft & Formulation Guides (India)",
  description:
    "Step-by-step beginner guides for candle, soap, perfume, attar, reed diffuser, chocolate, shampoo & cream makers in India — avoid costly first-batch mistakes.",
  alternates: {
    canonical: `${BASE_URL}/guides`,
  },
  openGraph: {
    title: "Beginner Craft & Formulation Guides (India)",
    description:
      "Avoid costly first-batch mistakes across candles, soaps, perfumes, attars, reed diffusers, chocolates, shampoo bases, and creams in India.",
    url: `${BASE_URL}/guides`,
    type: "website",
    images: [
      {
        url: `${BASE_URL}/og-image.jpg`,
        width: 1200,
        height: 630,
        alt: "Ekora Bazaar Beginner Craft & Formulation Guides",
      },
    ],
  },
  robots: { index: true, follow: true },
};

const GUIDES_HUB_FAQS = [
  {
    question: "I'm a complete beginner — what should I read before buying my first materials?",
    answer:
      "Start with the Complete Playbook for your craft (such as Candle Making Supplies, Candle Wax, Artisan Soap Bases, or Fragrance Oils). Each playbook tells you the exact ₹350–₹2,100 trial kit to buy first, which specs actually matter, and the single mistake that ruins most first batches.",
  },
  {
    question: "Why do beginners lose money on their first candle, soap, or skincare batch?",
    answer:
      "The biggest culprits are buying the wrong grade for the job—like pouring soft container soy wax into a pillar mould, putting DPG-diluted perfume oil into candle wax, adding water-based essence to melted chocolate, or skipping preservatives in cream and shampoo bases.",
  },
  {
    question: "Can one fragrance oil work for candles, soaps, perfumes, and lip balms?",
    answer:
      "No. Candle oils are built for hot wax, skin-safe oils follow IFRA dermal limits for soap and lotions, perfume oils often use DPG/ethanol carriers that separate in wax, and lip balms or chocolates require oil-soluble food-grade flavour oils.",
  },
  {
    question: "How do Indian 40°C+ summers and monsoon humidity change how I make things?",
    answer:
      "Summer heat softens 48°C soy wax during courier transit, while 75%–90% monsoon humidity makes unwrapped glycerin soaps sweat and dampens cotton or wooden wicks. Every guide here includes Indian climate storage limits and simple summer/monsoon fixes.",
  },
];

export default function GuidesIndexPage() {
  const entries = getGuidesDirectoryEntries();
  const topicLinks = getAllTopicBankLinks();

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
      { "@type": "ListItem", position: 2, name: "Guides", item: `${BASE_URL}/guides` },
    ],
  };

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Beginner Craft & Formulation Guides",
    description:
      "Practical beginner guides across candle making, soap making, perfumes, attars, reed diffusers, chocolates, shampoo bases, cream bases, and resin.",
    url: `${BASE_URL}/guides`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: entries.map((guide, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: guide.title,
        url: `${BASE_URL}/guides/${guide.slug}`,
      })),
    },
  };

  const faqSchema = generateFaqSchema(GUIDES_HUB_FAQS);

  return (
    <div className="min-h-screen bg-brand-bg text-brand-charcoal selection:bg-brand-orange/20 flex flex-col">
      <BuyerNavbar />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize([breadcrumbSchema, collectionSchema, faqSchema], { isJSON: true }),
        }}
      />

      <main className="flex-1 pt-6 md:pt-8 pb-12 px-4 md:px-6 max-w-7xl mx-auto w-full space-y-6">
        {/* Compact Breadcrumb + Hero */}
        <section className="bg-white rounded-3xl border border-brand-linen p-5 sm:p-7 shadow-xs space-y-4">
          <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-brand-charcoal/60">
            <ol className="flex items-center gap-2">
              <li>
                <Link href="/" className="hover:text-brand-orange transition-colors">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">&rsaquo;</li>
              <li className="text-brand-charcoal font-medium">Beginner Guides</li>
            </ol>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-orange/10 text-brand-terracotta text-xs font-semibold uppercase tracking-wider">
                <LifeBuoy aria-hidden="true" className="w-3.5 h-3.5" />
                <span>First-Batch Lifesaver &bull; Beginner Knowledge Base</span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold text-brand-charcoal leading-tight">
                Learn Before You Spend: Guides for Every Craft
              </h1>
              <p className="text-brand-charcoal/75 text-base sm:text-lg leading-relaxed">
                New to making candles, soaps, perfumes, attars, reed diffusers, chocolates, shampoo bases, or creams? Read the plain-English playbook for your craft first so you buy the right grade once and skip ruined batches.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link
                href="/tools/fragrance-load-calculator"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-brand-charcoal text-xs sm:text-sm font-semibold transition-colors"
              >
                <Calculator aria-hidden="true" className="w-4 h-4 text-brand-orange" />
                <span>Fragrance Load Calculator</span>
              </Link>
              <Link
                href="/tools/soap-lye-calculator"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-brand-charcoal text-xs sm:text-sm font-semibold transition-colors"
              >
                <Calculator aria-hidden="true" className="w-4 h-4 text-brand-orange" />
                <span>Soap Lye Calculator</span>
              </Link>
              <Link
                href="/tools/batch-cost-and-test-log"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-brand-charcoal text-xs sm:text-sm font-semibold transition-colors"
              >
                <BookOpen aria-hidden="true" className="w-4 h-4 text-brand-orange" />
                <span>Cost &amp; Wick Logs</span>
              </Link>
              <Link
                href="/formulations"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-brand-charcoal text-xs sm:text-sm font-semibold transition-colors"
              >
                <FlaskConical aria-hidden="true" className="w-4 h-4 text-brand-orange" />
                <span>Free Recipes</span>
              </Link>
            </div>
          </div>

          {/* 3-Card Beginner Survival Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
            <div className="p-4 rounded-2xl bg-brand-bg border border-brand-linen/90 flex items-start gap-3">
              <Compass aria-hidden="true" className="w-5 h-5 text-brand-orange shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm leading-relaxed">
                <strong className="block text-brand-charcoal font-semibold mb-0.5">
                  1. Match Material to End Use
                </strong>
                <span className="text-brand-charcoal/75">
                  Know which wax, scent grade, base, or mould fits your product before adding to cart.
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-brand-bg border border-brand-linen/90 flex items-start gap-3">
              <BookOpen aria-hidden="true" className="w-5 h-5 text-brand-orange shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm leading-relaxed">
                <strong className="block text-brand-charcoal font-semibold mb-0.5">
                  2. Run Small ₹350–₹1,500 Trials
                </strong>
                <span className="text-brand-charcoal/75">
                  Every playbook lists exact starter weights, INR test budgets, and pass/fail checks.
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-brand-bg border border-brand-linen/90 flex items-start gap-3">
              <ShieldAlert aria-hidden="true" className="w-5 h-5 text-brand-orange shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm leading-relaxed">
                <strong className="block text-brand-charcoal font-semibold mb-0.5">
                  3. Built for Indian Climate
                </strong>
                <span className="text-brand-charcoal/75">
                  Practical fixes for 40°C+ courier heat, 80% monsoon humidity, and local safety norms.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Categorised Domain Directory */}
        <GuidesDirectoryClient entries={entries} topicLinks={topicLinks} />

        {/* Beginner Troubleshooting FAQs */}
        <section
          aria-labelledby="guides-faq-heading"
          className="bg-white rounded-3xl border border-brand-linen p-6 sm:p-8"
        >
          <div className="mb-5">
            <span className="text-xs font-mono uppercase tracking-wider text-brand-orange block mb-1">
              Beginner Quick Answers
            </span>
            <h2
              id="guides-faq-heading"
              className="text-2xl font-bold font-serif text-brand-charcoal"
            >
              Common First-Batch Questions Answered
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GUIDES_HUB_FAQS.map((faq, idx) => (
              <div
                key={idx}
                className="p-4 sm:p-5 bg-stone-50/80 rounded-2xl border border-brand-linen/80 space-y-1.5"
              >
                <h3 className="font-bold text-brand-charcoal text-sm sm:text-base">
                  {faq.question}
                </h3>
                <p className="text-xs sm:text-sm text-brand-charcoal/75 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Non-Pushy Next-Step Helper Strip */}
        <section className="bg-white rounded-3xl border border-brand-linen p-6 sm:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-1 max-w-2xl">
            <h2 className="font-serif font-bold text-xl text-brand-charcoal">
              Still deciding what your first recipe needs?
            </h2>
            <p className="text-sm text-brand-charcoal/75 leading-relaxed">
              Browse step-by-step skincare and soap recipes in Formulations, read deep-dive troubleshooting articles on our blog, or check exact wax-to-oil grams before ordering a single gram.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/formulations"
              className="px-4 py-2.5 bg-brand-charcoal hover:bg-black text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors"
            >
              Read Free Recipes
            </Link>
            <Link
              href="/blog"
              className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-brand-charcoal rounded-xl text-xs sm:text-sm font-semibold transition-colors"
            >
              Troubleshooting Blog
            </Link>
            <Link
              href="/shop"
              className="px-3 py-2 text-xs sm:text-sm font-semibold text-brand-orange hover:text-brand-terracotta underline underline-offset-4"
            >
              Browse starter packs
            </Link>
          </div>
        </section>
      </main>

      <BuyerFooter />
    </div>
  );
}
