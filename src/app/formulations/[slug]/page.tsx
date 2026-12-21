import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, ShoppingBag } from "lucide-react";
import dataRaw from "@/lib/data/formulations.json";
import ProductImageClient from "@/components/ProductImageClient";
import QuickAddButton from "@/components/QuickAddButton";
import { sanitizeHtml } from "@/lib/sanitize";
import { cleanFormulationHtml } from "@/lib/formulation-content";
import { getMatchedFormulationProducts, injectBuyableLinksIntoHtml } from "@/lib/formulation-products";
import serialize from "serialize-javascript";
import { getFormulationFaqs } from "@/lib/faqs";
import { generateFaqSchema } from "@/lib/seo";

type Formulation = {
  title: string;
  url: string;
  imageUrl: string;
  excerpt: string;
  content: string;
};

// Generate static params for build time
export async function generateStaticParams() {
  const data: Formulation[] = dataRaw as Formulation[];

  return data.map((item) => ({
    slug: item.url.split("/").pop() || "",
  }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data: Formulation[] = dataRaw as Formulation[];
  const formulation = data.find(f => (f.url.split("/").pop() || "") === slug);

  if (!formulation) return { title: "Not Found" };

  const canonicalUrl = `https://ekorabazaar.in/formulations/${slug}`;
  return {
    title: `${formulation.title} | Formulations`,
    description: formulation.excerpt,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${formulation.title} | Formulations`,
      description: formulation.excerpt,
      url: canonicalUrl,
      type: "article",
      images: formulation.imageUrl ? [{ url: formulation.imageUrl }] : undefined,
    },
  };
}

export default async function FormulationSinglePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data: Formulation[] = dataRaw as Formulation[];

  const formulation = data.find(f => decodeURIComponent(f.url.split("/").pop() || "") === decodeURIComponent(slug));

  if (!formulation) {
    notFound();
  }

  const canonicalUrl = `https://ekorabazaar.in/formulations/${slug}`;

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: formulation.title,
    description: formulation.excerpt,
    url: canonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    image: [formulation.imageUrl || "https://ekorabazaar.in/og-image.jpg"],
    author: {
      "@type": "Organization",
      name: "Ekora Formulation Lab",
      url: "https://ekorabazaar.in/formulations",
    },
    publisher: {
      "@type": "Organization",
      "@id": "https://ekorabazaar.in/#organization",
      name: "Ekora Bazaar",
      url: "https://ekorabazaar.in",
      logo: { "@type": "ImageObject", url: "https://ekorabazaar.in/images/rectangle%20logo%20ekora%20bazaar.jpeg" },
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://ekorabazaar.in" },
      { "@type": "ListItem", position: 2, name: "Formulations", item: "https://ekorabazaar.in/formulations" },
      { "@type": "ListItem", position: 3, name: formulation.title, item: canonicalUrl },
    ],
  };

  const formulationFaqs = getFormulationFaqs(formulation.title, formulation.excerpt);
  const faqSchema = generateFaqSchema(formulationFaqs);
  const cleanedHtml = cleanFormulationHtml(formulation.content, formulation.title);
  const linkedHtml = injectBuyableLinksIntoHtml(cleanedHtml, 14);
  const matchedIngredients = getMatchedFormulationProducts(formulation, 8);

  return (
    <div className="min-h-screen bg-brand-bg text-brand-charcoal selection:bg-brand-orange/20">
      <BuyerNavbar />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serialize([articleSchema, breadcrumbSchema, faqSchema], { isJSON: true }) }}
      />

      <main className="pt-6 md:pt-8 pb-16 px-4 md:px-6 max-w-3xl mx-auto">
        <Link
          href="/formulations"
          className="inline-flex items-center gap-2 text-brand-charcoal/60 hover:text-brand-orange transition-colors font-medium text-sm mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to all formulations
        </Link>

        <article className="w-full">
          <div className="mb-8 text-center">
            <h1 className="text-3xl md:text-4xl font-serif font-bold text-brand-charcoal mb-4 leading-snug">
              {formulation.title}
            </h1>
            <div className="w-16 h-1 bg-brand-orange mx-auto rounded-full mb-6"></div>
            <p className="text-sm md:text-base text-brand-charcoal/75 max-w-2xl mx-auto leading-relaxed">
              {formulation.excerpt}
            </p>
          </div>

          {/* Direct Answer Formulation Summary Card — avoid water-based pH/preservative claims on anhydrous formulas */}
          {(() => {
            const formulaText = `${formulation.title} ${formulation.excerpt}`.toLowerCase();
            const isAnhydrous =
              /\b(oil|balm|butter|wax|candle|salve|pomade|perfume|attar|diffuser|reed|bath salt|scrub|powder|anhydrous|solid)\b/.test(formulaText) &&
              !/\b(lotion|cream|shampoo|conditioner|body wash|face wash|cleanser|serum|toner|mist|gel|emulsion|water)\b/.test(formulaText);
            return (
              <div className="mb-10 p-5 bg-white rounded-2xl border border-brand-linen shadow-xs grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-stone-50 rounded-xl">
                  <span className="text-[10px] font-mono uppercase text-brand-charcoal/50 block">
                    {isAnhydrous ? "Formula Type" : "Target pH"}
                  </span>
                  <strong className="text-xs sm:text-sm text-brand-charcoal">
                    {isAnhydrous ? "Anhydrous (pH N/A)" : "Verify per batch (5.0–5.5 typical)"}
                  </strong>
                </div>
                <div className="p-3 bg-stone-50 rounded-xl">
                  <span className="text-[10px] font-mono uppercase text-brand-charcoal/50 block">Preservation</span>
                  <strong className="text-xs sm:text-sm text-brand-charcoal">
                    {isAnhydrous ? "Antioxidant if needed" : "Broad-Spectrum (follow guide)"}
                  </strong>
                </div>
                <div className="p-3 bg-stone-50 rounded-xl">
                  <span className="text-[10px] font-mono uppercase text-brand-charcoal/50 block">Stability</span>
                  <strong className="text-xs sm:text-sm text-brand-charcoal">Test before scale-up</strong>
                </div>
                <div className="p-3 bg-stone-50 rounded-xl">
                  <span className="text-[10px] font-mono uppercase text-brand-charcoal/50 block">Batch Scale</span>
                  <strong className="text-xs sm:text-sm text-brand-charcoal">100g to 50kg Proportional</strong>
                </div>
              </div>
            );
          })()}

          {formulation.imageUrl && (
            <div className="w-full mb-12 aspect-[16/9] bg-[#FAF8F5] border border-brand-linen/70 relative rounded-2xl overflow-hidden shadow-md max-h-[500px] flex items-center justify-center">
              <ProductImageClient
                src={formulation.imageUrl}
                alt={formulation.title}
                sizes="(max-width: 1024px) 100vw, 800px"
                priority
                ambientFrame
                className=""
              />
            </div>
          )}

          {/* Render the cleaned, buyable-linked & sanitized HTML content */}
          <div
            className="prose prose-lg max-w-none prose-headings:font-serif prose-headings:text-brand-charcoal prose-p:text-brand-charcoal/80 prose-p:leading-relaxed prose-a:text-brand-orange prose-a:underline prose-a:underline-offset-2 prose-a:font-semibold hover:prose-a:text-brand-orange/80 prose-li:text-brand-charcoal/80 prose-img:rounded-xl prose-img:shadow-sm prose-img:w-auto prose-img:max-w-full prose-img:h-auto prose-img:mx-auto prose-img:object-contain"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(linkedHtml) }}
          />

          {/* Buyable Ingredients Shop Grid */}
          {matchedIngredients.length > 0 && (
            <section
              aria-labelledby="buy-ingredients-heading"
              className="mt-12 p-5 sm:p-6 bg-white border border-brand-linen rounded-2xl shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-brand-linen">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-brand-orange shrink-0" />
                  <h2
                    id="buy-ingredients-heading"
                    className="text-xl sm:text-2xl font-serif font-bold text-brand-charcoal m-0"
                  >
                    Shop Ingredients in This Formula
                  </h2>
                </div>
                <span className="text-xs text-stone-500 font-medium">
                  {matchedIngredients.length} buyable {matchedIngredients.length === 1 ? "item" : "items"} in stock
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {matchedIngredients.map((item) => (
                  <div
                    key={item.id}
                    className="group flex flex-col rounded-xl border border-stone-200 bg-[#FAF8F5]/70 p-2.5 hover:border-brand-orange/50 transition-colors"
                  >
                    <Link href={`/products/${item.id}`} className="flex flex-col flex-1">
                      <div className="relative aspect-square w-full rounded-lg bg-white border border-stone-100 overflow-hidden mb-2 flex items-center justify-center">
                        <ProductImageClient
                          src={item.image}
                          alt={item.name}
                          sizes="(max-width: 640px) 45vw, 180px"
                          ambientFrame
                          className=""
                          fallbackSrc="/og-image.jpg"
                        />
                      </div>
                      <span className="text-[10px] uppercase tracking-wider text-brand-orange font-bold line-clamp-1 mb-0.5">
                        {item.matchedLabel}
                      </span>
                      <h3 className="text-xs font-bold text-stone-900 leading-snug line-clamp-2 min-h-[2rem] mb-1 group-hover:text-brand-orange transition-colors">
                        {item.name}
                      </h3>
                      <div className="mt-auto text-xs font-bold text-stone-950">
                        {item.variants.length > 1 ? `From ₹${item.price.toLocaleString("en-IN")}` : `₹${item.price.toLocaleString("en-IN")}`}
                        {item.variants.length <= 1 && item.packagingUnit ? (
                          <span className="text-[10px] font-normal text-stone-500"> / {item.packagingUnit}</span>
                        ) : null}
                      </div>
                    </Link>
                    <QuickAddButton
                      productId={item.id}
                      productName={item.name}
                      basePrice={item.price}
                      category={item.category}
                      inStock={item.inStock}
                      variantLabel={item.variants[0]?.size || item.packagingUnit || undefined}
                      alwaysVisible
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Formulator Q&A & Troubleshooting Section */}
          <div className="mt-14 pt-8 border-t border-brand-linen">
            <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-6">
              Formulation Technical Q&amp;As &amp; Scale-Up Guide
            </h2>
            <div className="space-y-4">
              {formulationFaqs.map((faq, idx) => (
                <div key={idx} className="p-5 bg-stone-50/80 rounded-2xl border border-brand-linen">
                  <h3 className="font-bold text-sm sm:text-base text-brand-charcoal mb-2 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{faq.question}</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-brand-charcoal/75 leading-relaxed pl-6">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Source Wholesale Ingredients Callout */}
          <div className="mt-12 p-6 sm:p-8 bg-stone-50 border border-stone-200 rounded-2xl">
            <h3 className="text-xl font-serif font-bold text-brand-charcoal mb-2">
              Source Professional Ingredients for This Formulation
            </h3>
            <p className="text-sm text-stone-600 mb-5 leading-relaxed">
              Ekora Bazaar supplies batch-tested raw ingredients, cosmetic bases, essential oils, and packaging containers with transparent INR pricing and weight-based delivery (Standard ₹90 up to 1 kg + ₹25/500g, ₹200/kg Express across India; ₹2,000/kg International).
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/wholesale/cosmetic-preservatives-chemicals"
                className="inline-flex items-center text-xs font-mono uppercase tracking-wider px-3.5 py-2 bg-white border border-stone-300 hover:border-brand-orange hover:text-brand-orange transition-colors rounded-lg"
              >
                Cosmetic Actives &amp; Preservatives →
              </Link>
              <Link
                href="/wholesale/raw-butters-carrier-oils"
                className="inline-flex items-center text-xs font-mono uppercase tracking-wider px-3.5 py-2 bg-white border border-stone-300 hover:border-brand-orange hover:text-brand-orange transition-colors rounded-lg"
              >
                Raw Butters &amp; Carrier Oils →
              </Link>
              <Link
                href="/wholesale/cosmetic-jars-bottles"
                className="inline-flex items-center text-xs font-mono uppercase tracking-wider px-3.5 py-2 bg-white border border-stone-300 hover:border-brand-orange hover:text-brand-orange transition-colors rounded-lg"
              >
                Bottles, Droppers &amp; Jars →
              </Link>
              <Link
                href="/shop"
                className="inline-flex items-center text-xs font-mono uppercase tracking-wider px-3.5 py-2 bg-brand-charcoal text-white hover:bg-brand-charcoal/90 transition-colors rounded-lg"
              >
                Browse All Wholesale Supplies →
              </Link>
            </div>
          </div>
        </article>
      </main>

      <BuyerFooter />
    </div>
  );
}
