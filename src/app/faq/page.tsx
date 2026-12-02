import serialize from "serialize-javascript";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Link from "next/link";
import FAQAccordion, { type FAQFlag } from "@/components/FAQAccordion";
import type { Metadata } from "next";

const BUYER_FAQS: FAQFlag[] = [
  {
    question: "What minimum order quantities (MOQs) apply on Ekora Bazaar?",
    answer:
      "Most fragrance oils, essential oils, waxes, soap bases, and silicone moulds are available from low trial packs (15 ml, 100 g, or 1 pc) up to tiered wholesale cartons and drums.",
  },
  {
    question: "Do I get a GST tax invoice for Input Tax Credit (ITC)?",
    answer:
      "Yes. Add your GSTIN during checkout and Ekora Bazaar issues a compliant B2B GST invoice with itemized HSN/SAC codes so eligible businesses can claim full ITC.",
  },
  {
    question: "How fast are wholesale orders dispatched across India?",
    answer:
      "Standard orders dispatch within 24–48 business hours from verified regional warehouses and typically deliver across metro and tier-2/3 pin codes in 3–7 business days.",
  },
  {
    question: "Can I order small sample sizes before buying in bulk?",
    answer:
      "Yes. Nearly every fragrance oil, essential oil, wax, and cosmetic base lists a starter trial tier on the product page so you can run stability and cold/hot-throw tests first.",
  },
  {
    question: "What documentation is available for fragrance oils and cosmetic bases?",
    answer:
      "Verified suppliers provide IFRA conformity limits, batch Certificates of Analysis (COA), and MSDS/SDS sheets upon request on supported raw material listings.",
  },
  {
    question: "How are damaged items or transit shortages handled?",
    answer:
      "Report any leakage, breakage, or quantity discrepancy within 48 hours of delivery with an unboxing video or photos via our Contact Support page or WhatsApp desk for replacement or refund.",
  },
  {
    question: "Which payment methods are supported for B2B purchases?",
    answer:
      "Checkout supports UPI, credit/debit cards, net banking, and bulk wire transfers for large studio or commercial factory orders.",
  },
  {
    question: "Where can suppliers find seller onboarding answers?",
    answer:
      "Manufacturers and studio suppliers looking to sell wholesale on Ekora Bazaar can visit our dedicated Supplier FAQ at /sell/faq.",
  },
];

export const metadata: Metadata = {
  title: "Buyer & Wholesale Ordering FAQ",
  description:
    "Answers to common buyer questions on MOQs, sample sizes, B2B GST invoices, pan-India wholesale shipping, documentation, and returns on Ekora Bazaar.",
  alternates: {
    canonical: "https://ekorabazaar.in/faq",
  },
  openGraph: {
    title: "Buyer & Wholesale Ordering FAQ | Ekora Bazaar",
    description:
      "Answers to common buyer questions on MOQs, sample sizes, B2B GST invoices, pan-India wholesale shipping, and returns on Ekora Bazaar.",
    url: "https://ekorabazaar.in/faq",
    siteName: "Ekora Bazaar",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "https://ekorabazaar.in/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Ekora Bazaar — Buyer & Wholesale Ordering FAQ",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Buyer & Wholesale Ordering FAQ | Ekora Bazaar",
    description:
      "Answers to common buyer questions on MOQs, sample sizes, B2B GST invoices, and wholesale shipping on Ekora Bazaar.",
    images: ["https://ekorabazaar.in/og-image.jpg"],
  },
};

export default function FAQServerPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: BUYER_FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <main className="min-h-screen bg-brand-bg text-brand-charcoal">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize(faqSchema, { isJSON: true }),
        }}
      />
      <Navbar />

      <section className="pt-16 md:pt-20 pb-2 px-4 md:px-6 text-center bg-brand-bg">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold font-serif tracking-tight text-brand-charcoal mb-6">
            Buyer &amp; Wholesale Ordering FAQ
          </h1>
          <p className="text-lg md:text-xl text-brand-charcoal/70 leading-relaxed">
            Everything buyers and independent makers need to know about MOQs, GST tax invoices, pan-India shipping, and testing packs on Ekora Bazaar.
          </p>
        </div>
      </section>

      <section className="pt-2 pb-16 bg-brand-bg">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <FAQAccordion items={BUYER_FAQS} />
        </div>
      </section>

      <section className="py-20 bg-white border-t border-brand-linen text-center px-4 md:px-6">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold font-serif text-brand-charcoal mb-4">Need help with an order?</h2>
          <p className="text-brand-charcoal/60 mb-8">
            Looking to sell raw materials instead? Read our{" "}
            <Link href="/sell/faq" className="text-brand-orange underline underline-offset-2">
              Supplier Onboarding FAQ
            </Link>
            .
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/shop"
              className="w-full sm:w-auto px-8 py-4 rounded-xl bg-brand-charcoal hover:bg-black text-white font-semibold transition-all shadow-sm"
            >
              Browse Raw Materials
            </Link>
            <Link
              href="/contact"
              className="w-full sm:w-auto px-8 py-4 rounded-xl border border-brand-linen hover:bg-stone-50 text-brand-charcoal font-medium transition-all"
            >
              Contact Support
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
