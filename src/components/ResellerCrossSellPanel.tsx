import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import type { ResellerCrossSellKit } from "@/lib/cross-sell";

export default function ResellerCrossSellPanel({
  kits,
  compact = false,
}: {
  kits: ResellerCrossSellKit[];
  compact?: boolean;
}) {
  if (!kits || kits.length === 0) return null;

  return (
    <section
      aria-label="Recommended reseller fillers and packaging cross-sells"
      className={compact ? "space-y-3" : "max-w-6xl mx-auto px-4 md:px-6 w-full pb-10"}
    >
      {kits.map((kit) => (
        <div
          key={kit.key}
          className="bg-[#FAF8F5] border border-[#E2DDD3] rounded-2xl p-4 sm:p-6 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-[#8C734B] font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                Pair With Compatible Fillers &amp; Packing
              </span>
              <h2 className="text-lg sm:text-xl font-serif font-bold text-stone-900 mt-0.5">
                {kit.title}
              </h2>
              <p className="text-xs text-stone-600">{kit.subtitle}</p>
            </div>
            <Link
              href="/samples"
              className="text-xs font-semibold text-[#A8520F] hover:underline shrink-0"
            >
              Build Trial Set &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {kit.items.map((item) => (
              <Link
                key={`${kit.key}-${item.label}`}
                href={item.href}
                className="group flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 hover:border-[#C46B2D] transition-colors"
              >
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8C734B]">
                    {item.tag}
                  </span>
                  <span className="block text-xs font-semibold text-stone-900 group-hover:text-[#A8520F] truncate">
                    {item.label}
                  </span>
                </div>
                <span className="flex items-center gap-1 shrink-0 text-xs font-bold text-stone-700">
                  {item.priceINR ? `₹${item.priceINR}` : ""}
                  <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#C46B2D]" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
