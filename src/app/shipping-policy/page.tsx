import type { Metadata } from "next";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";

export const metadata: Metadata = {
  title: "Shipping & Export Policy",
  description: "Weight-based shipping across India (₹100/kg Standard, ₹200/kg Express) within 48h, plus ₹2,000/kg worldwide air export.",
  alternates: {
    canonical: "https://ekorabazaar.in/shipping-policy",
  },
  openGraph: {
    title: "Shipping & Export Policy",
    description: "Weight-based shipping across India (₹100/kg Standard, ₹200/kg Express) and ₹2,000/kg worldwide air export.",
    url: "https://ekorabazaar.in/shipping-policy",
    type: "website",
    images: [{ url: "https://ekorabazaar.in/og-image.jpg", width: 1200, height: 630, alt: "Ekora Bazaar Shipping Policy" }],
  },
};

export default function ShippingPolicyPage() {
  return (
    <main className="min-h-screen bg-brand-bg text-brand-charcoal flex flex-col">
      <BuyerNavbar />
      <div className="flex-1 pt-32 pb-24">
      <div className="max-w-4xl mx-auto px-4 md:px-8">
        <h1 className="text-4xl md:text-5xl font-bold font-serif mb-8 text-brand-charcoal">Shipping Policy</h1>
        
        <div className="prose prose-orange max-w-none text-brand-charcoal/80">
          <p className="text-lg">
            At Ekora Bazaar, we strive to make sourcing wholesale raw materials and handmade products as seamless as possible. Our shipping policy is designed to be transparent and fair for small businesses and creators across India.
          </p>

          <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-4">1. Weight-Based Shipping Rates</h2>
          <p>
            Shipping is calculated automatically at checkout based on the total parcel weight of your order (rounded up to the nearest 1 kg slab, minimum 1 kg):
          </p>
          <ul className="list-disc pl-5 mt-3 space-y-2">
            <li>
              <strong>Domestic Standard (India): ₹100 per kg</strong> &mdash; Standard tracked surface/courier delivery across India (4&ndash;7 business days).
            </li>
            <li>
              <strong>Domestic Express (India): ₹200 per kg</strong> &mdash; Priority express dispatch across India (2&ndash;3 business days).
            </li>
            <li>
              <strong>International Shipping: ₹2,000 per kg</strong> &mdash; Worldwide air express via DHL, FedEx, or Aramex. Destination customs duties &amp; import taxes are payable by the customer.
            </li>
          </ul>

          <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-4">2. Processing & Dispatch Time</h2>
          <p>
            Orders are typically processed and dispatched within <strong>24 to 48 hours</strong> of payment confirmation. Our wholesale raw materials are shipped directly from our warehouse to ensure strict quality control and fast turnaround. Products ordered from independent creators may have specific preparation times listed on their respective product pages.
          </p>

          <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-4">3. Delivery Timelines</h2>
          <p>
            Once dispatched, standard delivery within India generally takes <strong>4 to 7 business days</strong>, depending on your region and accessibility. You will receive tracking information via email or SMS as soon as your order leaves our facility.
          </p>

          <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-4">4. Shipping Partners</h2>
          <p>
            We partner with reliable, national logistics providers to ensure your bulk supplies arrive safely. For particularly large wholesale orders (e.g., bulk waxes, heavy moulds), we use specialized freight carriers optimized for safe handling.
          </p>

          <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-4">5. International Shipping &amp; Worldwide Export</h2>
          <p>
            Ekora Bazaar exports wholesale fragrance oils, essential oils, soap bases, candle waxes, and silicone moulds worldwide—including the United States, United Kingdom, UAE, Singapore, Australia, Canada, and Europe—via DHL, FedEx, and Aramex Air Express.
          </p>
          <ul className="list-disc pl-5 mt-3 space-y-2">
            <li>
              <strong>Flat ₹2,000/kg International Rate:</strong> Overseas shipping is automatically estimated from your order weight at <strong>₹2,000 per kg</strong> (1 kg minimum slab) right inside checkout—replacing domestic rates with transparent global air courier pricing.
            </li>
            <li>
              <strong>Export Documentation Included:</strong> Commercial Invoice, Packing List, Certificate of Analysis (COA), MSDS, and IFRA compliance certificates are supplied where applicable for smooth export clearance.
            </li>
            <li>
              <strong>Customs Duties &amp; Import Taxes:</strong> All destination customs duties, VAT/GST, import permits, and local clearance charges are strictly the buyer&apos;s responsibility and are payable directly to the courier/customs authority upon arrival.
            </li>
          </ul>
          <p className="mt-4">
            Ready to place an international order? Visit our <a href="/export" className="text-brand-orange font-semibold underline">Global Export &amp; International Wholesale</a> page or chat with our Export Desk on WhatsApp (+91 9041500605).
          </p>
        </div>
      </div>
      </div>
      <BuyerFooter />
    </main>
  );
}
