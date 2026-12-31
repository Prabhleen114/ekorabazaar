import { getHomeOffer } from "@/lib/home-offer";
import HomepageClient from "@/components/HomepageClient";
import { getCatalogProductsByIds } from "@/lib/catalog";
import { getDailyDiversifiedBestSellers } from "@/lib/trending-showcase";
import { HOMEPAGE_FAQS } from "@/lib/faqs";
import type { Metadata } from "next";
import { generateFaqSchema } from "@/lib/seo";
import { normalizeProductTitle } from "@/lib/product-title";
import serialize from "serialize-javascript";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: {
    absolute: "Ekora Bazaar | Fragrance Oils & Craft Supplies India",
  },
  description:
    "Buy perfume fragrance oils, essential oils, soy wax, soap bases & silicone moulds online in India. Trial packs to bulk wholesale with GST invoicing.",
  alternates: {
    canonical: "https://ekorabazaar.in",
    languages: {
      "en-IN": "https://ekorabazaar.in",
    },
  },
  openGraph: {
    title: "Ekora Bazaar | Fragrance Oils & Craft Supplies India",
    description:
      "Buy perfume fragrance oils, essential oils, soy wax, soap bases & silicone moulds online in India. Trial packs to bulk wholesale with GST invoicing.",
    url: "https://ekorabazaar.in",
    siteName: "Ekora Bazaar",
    type: "website",
    images: [
      {
        url: "https://ekorabazaar.in/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Ekora Bazaar — Wholesale Craft Raw Materials & Fragrance Oils India",
      },
    ],
  },
};

export default async function BuyerHomePage() {
  const faqSchema = generateFaqSchema(HOMEPAGE_FAQS);

  const trendingProductIds = ["790", "904", "907", "905"];
  const [resolvedTrending, bestSellerProducts, homeOffer] = await Promise.all([
    getCatalogProductsByIds(trendingProductIds),
    getDailyDiversifiedBestSellers(12),
    getHomeOffer(),
  ]);
  const trendingProducts = trendingProductIds
    .map((id) => resolvedTrending.find((p) => String(p.id) === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({
      id: p.id,
      name: normalizeProductTitle(p.name),
      category: p.category,
      image: p.image || "/og-image.jpg",
      price: p.price,
      isQuoteOnly: p.isQuoteOnly,
      inStock: p.inStock,
      packagingUnit: p.packagingUnit,
      variants: p.variants,
      tiers: p.tiers,
    }));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serialize(faqSchema, { isJSON: true }) }}
      />
      <HomepageClient homeOffer={homeOffer} trendingProducts={trendingProducts} bestSellerProducts={bestSellerProducts} />
    </>
  );
}
