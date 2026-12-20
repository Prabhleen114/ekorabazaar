"use client";
import React from "react";
import Link from "next/link";
import QuickAddButton from "@/components/QuickAddButton";
import ProductImageClient from "@/components/ProductImageClient";
import { ALL_CATEGORIES } from "@/lib/categories";
import { calculateItemPrice, normalizeProductMrpToINR } from "@/lib/pricing";
import { extractPackagingUnitFromProduct } from "@/lib/variants";
import { normalizeProductTitle } from "@/lib/product-title";

export type ProductCardItem = {
  id: string;
  title: string;
  category: string | null;
  price: number;
  customerPrice?: number | null;
  mrp?: number | null;
  source?: string | null;
  imageUrl?: string | null;
  wholesaleTiers?: any;
  variants?: any[];
  packagingUnit?: string | null;
  inStock?: boolean;
  stock?: number;
  moq?: number;
  supplier?: string;
  currency?: "INR";
  isQuoteOnly?: boolean;
};

export default function ProductCard({ product, compact = false, priority = false }: { product: ProductCardItem; compact?: boolean; index?: number; priority?: boolean }) {
  const hasMultipleVariants = Array.isArray(product.variants) && product.variants.length > 1;
  const resolvedUnit =
    product.packagingUnit ??
    extractPackagingUnitFromProduct(
      product as unknown as Record<string, unknown>,
      null,
      Array.isArray(product.variants) ? product.variants : undefined
    );

  // Guard against missing, zero or invalid prices:
  const isZeroOrMissing =
    product.price == null ||
    isNaN(product.price) ||
    product.price <= 0 ||
    product.isQuoteOnly === true ||
    (product.customerPrice !== undefined && product.customerPrice !== null && product.customerPrice <= 0);

  const unitPriceINR = !isZeroOrMissing
    ? calculateItemPrice(product, 1)
    : 0;

  const isEffectivelyZero = isZeroOrMissing || unitPriceINR <= 0;
  // Central INR convention: unitPriceINR is strictly in Rupees. Never divide an already-rupee amount by 100.
  const rawEffective = unitPriceINR;
  const effectivePriceFormatted = rawEffective >= 1
    ? (rawEffective % 1 === 0 ? rawEffective.toLocaleString('en-IN') : rawEffective.toFixed(2))
    : rawEffective.toFixed(2);
  const mrpINR = normalizeProductMrpToINR(product);
  const showMrp = !isEffectivelyZero && mrpINR !== null && mrpINR > rawEffective;

  const categoryLabel = ALL_CATEGORIES.find(c => c.id === product.category || c.label === product.category)?.label || product.category || "Wholesale Craft Supplies";
  const displayTitle = normalizeProductTitle(product.title);

  const canAdd = compact && !hasMultipleVariants && !isEffectivelyZero && product.inStock !== false &&
    product.variants?.[0]?.inStock !== false && (product.moq ?? 1) <= 1 && (product.stock ?? 1) > 0;

  const details = (
    <Link
      href={`/products/${product.id}`}
      className="group flex flex-1 min-w-0 flex-col transition-colors focus-visible:outline-offset-2"
    >
      <div className={`w-full bg-[#FAF8F5] relative overflow-hidden flex items-center justify-center ${compact ? "aspect-[3/2] border-b border-brand-linen" : "aspect-[4/5] mb-3 border border-stone-200/60"}`}>
        <ProductImageClient
          src={product.imageUrl}
          alt={`${displayTitle} - ${categoryLabel}`}
          sizes={compact ? "(max-width: 640px) 48vw, (max-width: 960px) 33vw, 220px" : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"}
          priority={priority}
          quality={80}
          ambientFrame
          className=""
          fallbackSrc="/og-image.jpg"
        />
      </div>

      <div className={`flex flex-col flex-1 ${compact ? "p-2.5 sm:p-3 font-[system-ui]" : ""}`}>
        <span className="text-[11px] tracking-wide text-stone-600 mb-1 line-clamp-1">
          {categoryLabel}
        </span>
        <h3 className="text-sm text-stone-900 font-semibold leading-snug line-clamp-2 min-h-[2.5rem] mb-2 break-words group-hover:text-[#8C734B] transition-colors">
          {displayTitle}
        </h3>

        {compact && product.supplier && <span className="text-xs text-stone-600 truncate" title={product.supplier}>By {product.supplier}</span>}
        {compact && (product.moq || hasMultipleVariants) && (
          <span className="text-xs text-stone-600 mb-2">
            {[product.moq && `MOQ ${product.moq}`, hasMultipleVariants && `${product.variants?.length} options`].filter(Boolean).join(" · ")}
          </span>
        )}
        <div className="mt-auto pt-1 flex flex-wrap gap-1 items-baseline justify-between text-xs tabular-nums">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            {isEffectivelyZero ? (
              <span className="font-semibold text-xs text-stone-600 italic">Price on Request</span>
            ) : (
              <>
                <span className="font-bold text-sm text-stone-950">
                  {hasMultipleVariants ? `From ₹${effectivePriceFormatted}` : `₹${effectivePriceFormatted}`}
                </span>
                {!hasMultipleVariants && resolvedUnit && (
                  <span className="text-[11px] text-stone-500 font-medium">
                    / {resolvedUnit}
                  </span>
                )}
                {showMrp && mrpINR !== null && (
                  <span className="text-[11px] text-stone-400 line-through">
                    ₹{mrpINR.toLocaleString('en-IN')}
                  </span>
                )}
              </>
            )}
          </div>
          {!canAdd && <span className="text-xs font-semibold text-[#94460E] group-hover:underline">
            {hasMultipleVariants && !isEffectivelyZero ? "Options" : "View"} &rarr;
          </span>}
        </div>
      </div>
    </Link>
  );
  if (!compact) return details;
  return (
    <article className="group min-w-0 flex flex-col rounded-lg border border-brand-linen bg-white overflow-hidden hover:border-stone-400 focus-within:ring-2 focus-within:ring-[#A8520F]">
      {details}
      {canAdd && <div className="px-2.5 pb-2.5">
        <QuickAddButton productId={product.id} productName={displayTitle} category={product.category ?? undefined}
          basePrice={unitPriceINR} variantLabel={product.variants?.[0]?.size} />
      </div>}
    </article>
  );
}
