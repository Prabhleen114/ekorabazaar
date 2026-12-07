import { Metadata } from "next";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import SoapLyeCalculatorClient from "./SoapLyeCalculatorClient";
import serialize from "serialize-javascript";
import { generateFaqSchema } from "@/lib/seo";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://ekorabazaar.in";

export const metadata: Metadata = {
  title: "Soap Lye & Fatty Acid Calculator (NaOH / KOH) | Ekora Bazaar",
  description:
    "Free cold-process and hot-process soap lye calculator in grams. Calculate NaOH, KOH (90% purity), distilled water, 5% superfat, and bar hardness profile.",
  alternates: { canonical: `${BASE_URL}/tools/soap-lye-calculator` },
};

const SOAP_LYE_FAQS = [
  {
    question: "How is NaOH lye weight calculated for cold process soap?",
    answer:
      "Multiply each oil's weight in grams by its saponification (SAP) value, sum the totals, and reduce by your chosen superfat percentage (typically 5%–8% for gentle everyday bars).",
  },
  {
    question: "What lye concentration should Indian soap makers start with?",
    answer:
      "A 30% to 33% lye concentration (roughly 2:1 water-to-lye by weight) balances smooth pouring time for beginners with faster unmoulding in humid weather.",
  },
  {
    question: "Why does KOH calculation adjust for 90% purity?",
    answer:
      "Commercial potassium hydroxide (KOH) flakes for liquid soap typically ship around 90% purity rather than 100%, so dividing the calculated KOH requirement by 0.90 prevents an unintentionally high superfat.",
  },
  {
    question: "What are the safe fatty acid quality ranges for bar soap?",
    answer:
      "Standard guidelines target Hardness 29–54, Cleansing 12–22, Conditioning 44–69, Bubbly 14–46, and Creamy 16–48—though 100% olive or 100% coconut salt bars intentionally break these rules.",
  },
];

export default function SoapLyeCalculatorPage() {
  const toolSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Ekora Bazaar Soap Lye & Fatty Acid Calculator",
    applicationCategory: "UtilityApplication",
    operatingSystem: "All",
    url: `${BASE_URL}/tools/soap-lye-calculator`,
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: BASE_URL },
      { "@type": "ListItem", position: 2, name: "Guides", item: `${BASE_URL}/guides` },
      { "@type": "ListItem", position: 3, name: "Soap Lye Calculator", item: `${BASE_URL}/tools/soap-lye-calculator` },
    ],
  };

  return (
    <main className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize([toolSchema, breadcrumbSchema, generateFaqSchema(SOAP_LYE_FAQS)], { isJSON: true }),
        }}
      />
      <div className="pt-24 pb-16 px-4 md:px-6 max-w-5xl mx-auto w-full flex-1 space-y-12">
        <SoapLyeCalculatorClient />

        <section className="bg-white p-6 md:p-8 rounded-3xl border border-brand-linen space-y-4">
          <h2 className="text-2xl font-serif font-bold text-brand-charcoal">
            Soap Lye Calculator FAQs
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SOAP_LYE_FAQS.map((faq, idx) => (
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
