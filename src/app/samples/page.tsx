import type { Metadata } from "next";
import serialize from "serialize-javascript";
import BuyerNavbar from "@/components/BuyerNavbar";
import Footer from "@/components/Footer";
import SamplePackBuilder from "@/components/SamplePackBuilder";
import { getEligibleSampleOils } from "@/lib/studio-offerings";

export const metadata: Metadata = {
  title: "Buy 5 Fragrance Samples for ₹444 or 10 for ₹840",
  description:
    "Build your custom fragrance oil sample box on Ekora Bazaar. Pick 5 × 15 ml bottles for ₹444 (save ₹101) or 10 × 15 ml bottles for ₹840 (save ₹250).",
  alternates: {
    canonical: "https://ekorabazaar.in/samples",
  },
  openGraph: {
    title: "Build Your Fragrance Sample Set — 5 for ₹444 | 10 for ₹840",
    description:
      "Select 5 or 10 IFRA-compliant 15 ml fragrance oils with interactive slot tracking and add the whole bundle to cart in one click.",
    url: "https://ekorabazaar.in/samples",
    siteName: "Ekora Bazaar",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "https://ekorabazaar.in/og-image.jpg",
        secureUrl: "https://ekorabazaar.in/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Ekora Bazaar Fragrance Sample Box",
        type: "image/jpeg",
      },
    ],
  },
};

export default function SamplesPage() {
  const oils = getEligibleSampleOils();
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://ekorabazaar.in" },
      { "@type": "ListItem", position: 2, name: "Fragrance Samples", item: "https://ekorabazaar.in/samples" },
    ],
  };

  return (
    <main id="main-content" className="min-h-screen bg-[#FAF8F5] text-[#181715]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize(breadcrumbSchema, { isJSON: true }),
        }}
      />
      <BuyerNavbar />
      <SamplePackBuilder oils={oils} />
      <Footer />
    </main>
  );
}
