import type { Metadata } from "next";
import Link from "next/link";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import { Globe, FileText, ShieldCheck, Plane, MessageCircle, Mail, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Global Export & International Wholesale",
  description:
    "Import wholesale Indian fragrance oils, essential oils, waxes & moulds worldwide via DHL/FedEx air freight with COA, MSDS & IFRA compliance docs.",
  alternates: {
    canonical: "https://ekorabazaar.in/export",
  },
  openGraph: {
    title: "Global Export & International Wholesale | Ekora Bazaar",
    description:
      "Worldwide DHL/FedEx air export for Indian fragrance oils, essential oils & craft raw materials with COA, MSDS & IFRA dossiers.",
    url: "https://ekorabazaar.in/export",
    type: "website",
    images: [
      {
        url: "https://ekorabazaar.in/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Ekora Bazaar Global Export & International Wholesale",
      },
    ],
  },
};

export default function ExportPage() {
  const whatsappExportUrl =
    "https://wa.me/919041500605?text=" +
    encodeURIComponent(
      "Hi Ekora Export Desk! I am inquiring from outside India for a wholesale export freight quote (COA/MSDS/IFRA required)."
    );

  return (
    <main id="main-content" className="min-h-screen bg-brand-bg text-brand-charcoal flex flex-col">
      <BuyerNavbar />

      <div className="flex-1 pt-28 pb-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full">
        {/* Hero */}
        <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 mb-8 shadow-2xs">
          <div className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4">
            <Globe className="w-3.5 h-3.5" />
            <span>Worldwide Air &amp; Sea Export from India</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold text-stone-950 leading-tight mb-4">
            International Wholesale &amp; Export Desk
          </h1>
          <p className="text-sm sm:text-base text-stone-600 max-w-3xl leading-relaxed mb-6">
            Source factory-direct Indian fragrance oils, pure essential oils, candle waxes, artisan soap bases, and silicone moulds for your overseas brand. We ship globally to the <strong>US, UK, UAE, Singapore, Australia, Canada, and Europe</strong> with complete export compliance documentation.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={whatsappExportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20ba5a] text-white px-5 py-3 rounded-xl text-sm font-bold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Get Export Quote on WhatsApp</span>
            </a>
            <a
              href="mailto:ekorabazaar@gmail.com?subject=International%20Wholesale%20Export%20Quote"
              className="inline-flex items-center justify-center gap-2 bg-stone-900 hover:bg-black text-white px-5 py-3 rounded-xl text-sm font-bold transition-colors"
            >
              <Mail className="w-4 h-4" />
              <span>Email Export Desk</span>
            </a>
            <Link
              href="/shop"
              className="inline-flex items-center justify-center gap-2 border border-stone-300 bg-white hover:border-stone-900 text-stone-900 px-5 py-3 rounded-xl text-sm font-bold transition-colors"
            >
              <span>Browse Full Catalog</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* 3 Export Pillars */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white border border-stone-200 rounded-2xl p-6">
            <FileText className="w-6 h-6 text-[#A8520F] mb-3" />
            <h2 className="font-serif text-lg font-bold text-stone-950 mb-2">
              Export-Ready Compliance Pack
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Every commercial shipment is supported with Certificate of Analysis (COA), MSDS, TDS, IFRA certificates (for oils), Commercial Invoice, and Packing List.
            </p>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-6">
            <Plane className="w-6 h-6 text-[#A8520F] mb-3" />
            <h2 className="font-serif text-lg font-bold text-stone-950 mb-2">
              Transparent ₹2,000/kg Air Freight
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Dispatched within 48 hours via DHL, FedEx, or Aramex Air Express. International shipping is calculated directly from total order weight at <strong>₹2,000 per kg</strong> (0.5 kg / 500g minimum slab).
            </p>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-6">
            <ShieldCheck className="w-6 h-6 text-[#A8520F] mb-3" />
            <h2 className="font-serif text-lg font-bold text-stone-950 mb-2">
              Clear Customs &amp; Payment Terms
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Pay directly in Checkout via International Card (or request a Proforma Invoice for wire transfer). All destination customs duties, import VAT/taxes, and local clearance charges are payable by the customer on arrival.
            </p>
          </div>
        </section>

        {/* How It Works */}
        <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-bold text-stone-950 mb-4">
            How to Order from Outside India
          </h2>
          <ol className="space-y-3 text-sm text-stone-700 list-decimal pl-5">
            <li>
              <strong>Add items to your cart</strong> on <Link href="/shop" className="text-[#A8520F] font-semibold underline">/shop</Link> and proceed to <Link href="/checkout" className="text-[#A8520F] font-semibold underline">/checkout</Link>.
            </li>
            <li>
              <strong>Select your destination country &amp; phone country code</strong> in Checkout, enter your postal/ZIP code, and review the automatic <strong>₹2,000/kg</strong> weight-based air shipping estimate.
            </li>
            <li>
              <strong>Pay securely online</strong> with your international card (or request a proforma invoice via our WhatsApp Export Desk). Destination customs duties are payable by the customer upon delivery.
            </li>
          </ol>
        </section>
      </div>

      <BuyerFooter />
    </main>
  );
}
