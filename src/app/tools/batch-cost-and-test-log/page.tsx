import { Metadata } from "next";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import BatchCostAndTestLogClient from "./BatchCostAndTestLogClient";
import serialize from "serialize-javascript";
import { generateFaqSchema } from "@/lib/seo";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://ekorabazaar.in";

export const metadata: Metadata = {
  title: "Candle & Soap Batch Cost Calculator + Wick Test Log (INR)",
  description:
    "Calculate true per-unit candle and soap costs in INR with wastage buffers, wholesale/retail margins, and download free CSV wick burn test logs and batch sheets.",
  alternates: { canonical: `${BASE_URL}/tools/batch-cost-and-test-log` },
};

const COST_FAQS = [
  {
    question: "How much wastage should Indian candle and soap makers include in costing?",
    answer:
      "Always add a 3% to 5% wastage buffer to account for wax or soap base left clinging to pouring pitchers, fragrance evaporation, and test samples.",
  },
  {
    question: "What markup multipliers work for handmade candles and soaps in India?",
    answer:
      "Most small studios aim for at least 2.0×–2.2× landed material cost for wholesale orders and 3.0×–4.0× for direct retail MRP so packaging, shipping fees, and marketing remain profitable.",
  },
  {
    question: "What columns should a candle wick burn test log track?",
    answer:
      "Record batch ID, jar internal diameter (mm), wax and fragrance load %, wick size, cure days, melt pool width and depth at Hours 1–4, flame height (cm), soot or mushrooming, and outer glass temperature.",
  },
];

export default function BatchCostAndTestLogPage() {
  const toolSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Ekora Bazaar Batch Cost Calculator & Wick Burn Test Log",
    applicationCategory: "BusinessApplication",
    operatingSystem: "All",
    url: `${BASE_URL}/tools/batch-cost-and-test-log`,
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
      { "@type": "ListItem", position: 2, name: "Guides", item: `${BASE_URL}/guides` },
      { "@type": "ListItem", position: 3, name: "Batch Cost & Test Log", item: `${BASE_URL}/tools/batch-cost-and-test-log` },
    ],
  };

  return (
    <main className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize([toolSchema, breadcrumbSchema, generateFaqSchema(COST_FAQS)], { isJSON: true }),
        }}
      />
      <div className="pt-24 pb-16 px-4 md:px-6 max-w-5xl mx-auto w-full flex-1 space-y-12">
        <BatchCostAndTestLogClient />

        <section className="bg-white p-6 md:p-8 rounded-3xl border border-brand-linen space-y-4">
          <h2 className="text-2xl font-serif font-bold text-brand-charcoal">
            Costing &amp; Test Log FAQs
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {COST_FAQS.map((faq, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-stone-50 border border-brand-linen/80 space-y-1">
                <h3 className="font-bold text-sm text-brand-charcoal">{faq.question}</h3>
                <p className="text-xs sm:text-sm text-brand-charcoal/75 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
      <BuyerFooter />
    </main>
  );
}
