import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import serialize from "serialize-javascript";
import Link from "next/link";
import ProductImageClient from "@/components/ProductImageClient";


type Formulation = {
  title: string;
  url: string;
  imageUrl: string;
  excerpt: string;
  content: string;
};

export const metadata = {
  title: "Free Formulations",
  description: "Explore our collection of free cosmetic, skincare, and candle making formulations. High-quality recipes crafted by experts.",
  alternates: {
    canonical: "https://ekorabazaar.in/formulations",
  },
  openGraph: {
    title: "Free Formulations",
    description: "Explore our collection of free cosmetic, skincare, and candle making formulations. High-quality recipes crafted by experts.",
    url: "https://ekorabazaar.in/formulations",
    type: "website",
    images: [{ url: "https://ekorabazaar.in/og-image.jpg", width: 1200, height: 630, alt: "Ekora Bazaar Free Formulations" }],
  },
};

import dataRaw from "@/lib/data/formulations.json";

export default function FormulationsPage() {
  const data: Formulation[] = dataRaw as Formulation[];

  // Create slugs for internal routing
  const formulations = data.map((item) => {
    const slug = item.url.split("/").pop() || "";
    return { ...item, slug };
  });

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://ekorabazaar.in" },
      { "@type": "ListItem", "position": 2, "name": "Formulations", "item": "https://ekorabazaar.in/formulations" }
    ]
  };

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": "Ekora Maker Formulations Library",
    "description": "Lab-tested cosmetic, skincare, and candle formulation recipes for Indian makers and studios.",
    "url": "https://ekorabazaar.in/formulations",
    "mainEntity": {
      "@type": "ItemList",
      "itemListElement": formulations.map((f, idx) => ({
        "@type": "ListItem",
        "position": idx + 1,
        "name": f.title,
        "url": `https://ekorabazaar.in/formulations/${f.slug}`
      }))
    }
  };

  return (
    <div className="min-h-screen bg-brand-bg text-brand-charcoal selection:bg-brand-orange/20">
      <BuyerNavbar />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serialize([breadcrumbSchema, collectionSchema], { isJSON: true }),
        }}
      />

      <section className="pt-5 md:pt-8 pb-12 px-4 md:px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-8 md:mb-10">
          <p className="text-brand-orange font-bold uppercase tracking-[0.2em] mb-2 text-xs sm:text-sm">
            Expert Recipes
          </p>
          <h1 className="text-3xl md:text-5xl font-serif font-bold text-brand-charcoal mb-3">
            Free Formulations
          </h1>
          <p className="text-brand-charcoal/70 text-base md:text-lg leading-relaxed">
            Discover a library of professional formulations for skincare, haircare, and beyond. Designed for makers looking to elevate their craft.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {formulations.map((formulation, idx) => (
            <Link
              key={idx}
              href={`/formulations/${formulation.slug}`}
              className="group bg-white rounded-2xl overflow-hidden border border-brand-linen hover:border-brand-orange/50 hover:shadow-xl transition-all duration-300 flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#FAF8F5] relative overflow-hidden flex items-center justify-center border-b border-brand-linen/70">
                {formulation.imageUrl ? (
                  <ProductImageClient
                    src={formulation.imageUrl}
                    alt={formulation.title}
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 25vw"
                    ambientFrame
                    className=""
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="font-serif italic text-brand-charcoal/30">Ekora</span>
                  </div>
                )}
              </div>
              <div className="p-6 flex flex-col flex-1">
                <h3 className="font-serif font-bold text-xl text-brand-charcoal mb-3 line-clamp-2 group-hover:text-brand-orange transition-colors">
                  {formulation.title}
                </h3>
                <p className="text-brand-charcoal/70 text-sm leading-relaxed line-clamp-3 mb-6 flex-1">
                  {formulation.excerpt}
                </p>
                <div className="mt-auto flex items-center text-brand-orange font-bold text-sm tracking-wide uppercase">
                  Read Recipe <span className="ml-2 transition-transform group-hover:translate-x-1">→</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <BuyerFooter />
    </div>
  );
}
