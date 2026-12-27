import { Metadata } from "next";
import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import ShopClient from "./ShopClient";
import { Suspense, cache } from "react";
import serialize from "serialize-javascript";
import {
  computeCatalogFacets,
  CatalogFacetCounts,
  filterAndSortCatalogProducts,
  NormalizedProduct,
  ProductFilterParams,
  toProductCardDto,
} from "@/lib/product-filters";
import { getUnifiedCatalog } from "@/lib/catalog";

interface ResolvedShopData {
  products: NormalizedProduct[];
  total: number;
  totalPages: number;
  page: number;
  facets: CatalogFacetCounts;
  source: "db" | "catalog";
}

const getProductsData = cache(async (params: any): Promise<ResolvedShopData> => {
  const filterParams: ProductFilterParams = {
    q: params.q ? String(params.q) : undefined,
    category: params.category ? String(params.category) : undefined,
    department: params.department ? String(params.department) : undefined,
    discipline: params.discipline ? String(params.discipline) : undefined,
    auditDomain: params.auditDomain ? String(params.auditDomain) : (params.domain ? String(params.domain) : undefined),
    subdomain: params.subdomain ? String(params.subdomain) : undefined,
    cue: params.cue ? String(params.cue) : undefined,
    audience: params.audience ? String(params.audience) : undefined,
    season: params.season ? String(params.season) : undefined,
    style: params.style ? String(params.style) : undefined,
    baseType: params.baseType ? String(params.baseType) : undefined,
    scentFormat: params.scentFormat ? String(params.scentFormat) : undefined,
    house: params.house ? String(params.house) : undefined,
    scentFamily: params.scentFamily ? String(params.scentFamily) : (params.family ? String(params.family) : undefined),
    compat: params.compat ? String(params.compat) : undefined,
    priceOption: params.priceOption ? String(params.priceOption) : undefined,
    minPrice: params.minPrice ? String(params.minPrice) : undefined,
    maxPrice: params.maxPrice ? String(params.maxPrice) : undefined,
    inStockOnly: params.inStockOnly ?? params.inStock,
    sort: params.sort ? String(params.sort) : undefined,
    sortBy: params.sortBy ? String(params.sortBy) : undefined,
    order: params.order ? String(params.order) : undefined,
    page: params.page ? String(params.page) : "1",
    limit: params.limit ? String(params.limit) : "48",
  };

  // Unified Catalog Engine: Searches the complete authoritative catalog (2,072 products)
  // merged with active 3rd-party marketplace seller products
  const { catalog: allProducts } = await getUnifiedCatalog();
  const result = filterAndSortCatalogProducts(allProducts, filterParams);
  const facets = computeCatalogFacets(allProducts, filterParams);

  return {
    products: result.items.map(toProductCardDto),
    total: result.total,
    totalPages: result.totalPages,
    page: result.page,
    facets,
    source: "catalog"
  };
});

export async function generateMetadata({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const data = await getProductsData(params);

  const filterKeys = ["q", "category", "department", "discipline", "auditDomain", "domain", "subdomain", "cue", "audience", "season", "style", "baseType", "scentFormat", "house", "scentFamily", "family", "compat", "priceOption", "minPrice", "maxPrice", "inStockOnly", "inStock", "sort", "sortBy", "order"];
  const hasFilterOrSort = filterKeys.some(k => params[k] !== undefined && params[k] !== "");

  const canonicalUrl =
    !hasFilterOrSort && data.page > 1
      ? `https://ekorabazaar.in/shop?page=${data.page}`
      : "https://ekorabazaar.in/shop";

  if (data.total === 0) {
    return {
      title: "No Results Found",
      robots: { index: false, follow: true },
      alternates: { canonical: "https://ekorabazaar.in/shop" },
      openGraph: {
        title: "No Results Found | Ekora Bazaar",
        url: "https://ekorabazaar.in/shop",
        type: "website",
        images: [{ url: "https://ekorabazaar.in/og-image.jpg", width: 1200, height: 630, alt: "Ekora Bazaar Shop" }],
      },
    };
  }

  if (hasFilterOrSort) {
    return {
      title: "Filtered Wholesale Products",
      description: "Browse filtered and sorted wholesale candle waxes, aroma chemicals, fragrance oils, and craft raw materials on Ekora Bazaar.",
      robots: { index: false, follow: true },
      alternates: { canonical: "https://ekorabazaar.in/shop" },
      openGraph: {
        title: "Filtered Wholesale Products | Ekora Bazaar",
        description: "Browse filtered and sorted wholesale candle waxes, aroma chemicals, and craft raw materials.",
        url: "https://ekorabazaar.in/shop",
        type: "website",
        images: [{ url: "https://ekorabazaar.in/og-image.jpg", width: 1200, height: 630, alt: "Ekora Bazaar Wholesale Shop" }],
      },
    };
  }

  const pageTitle =
    data.page > 1
      ? `Wholesale Craft Supplies & Raw Materials (Page ${data.page})`
      : "Wholesale Craft Supplies & Raw Materials";

  return {
    title: pageTitle,
    description: "Browse our extensive catalog of batch-tested candle waxes, epoxy resins, fragrance oils, and silicone molds at wholesale prices.",
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: pageTitle,
      description: "Browse our extensive catalog of batch-tested candle waxes, epoxy resins, fragrance oils, and silicone molds.",
      url: canonicalUrl,
      type: "website",
      images: [{ url: "https://ekorabazaar.in/og-image.jpg", width: 1200, height: 630, alt: pageTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: "Browse our extensive catalog of batch-tested candle waxes, epoxy resins, fragrance oils, and silicone molds.",
      images: ["https://ekorabazaar.in/og-image.jpg"],
    },
  };
}

export default async function ShopPage({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const data = await getProductsData(params);

  // Serialize stable query string for client component keying
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      qs.set(k, Array.isArray(v) ? v.join(",") : String(v));
    }
  }
  const stableKey = qs.toString() || "default";

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Wholesale Raw Materials Catalog",
    url: "https://ekorabazaar.in/shop",
    description: "Browse our extensive catalog of batch-tested candle waxes, epoxy resins, fragrance oils, and silicone molds at wholesale prices.",
  };

  return (
    <main id="main-content" className="min-h-screen bg-brand-bg flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serialize(collectionSchema, { isJSON: true }) }}
      />

      <BuyerNavbar />
      
      <Suspense fallback={<div className="pt-24 pb-12 px-4 md:px-6 max-w-7xl mx-auto w-full min-h-screen animate-pulse bg-brand-linen/10" />}>
        <ShopClient
          key={stableKey}
          initialProducts={data.products}
          initialTotal={data.total}
          initialPage={data.page}
          initialTotalPages={data.totalPages}
          initialFacets={data.facets}
        />
      </Suspense>

      <BuyerFooter />
    </main>
  );
}
