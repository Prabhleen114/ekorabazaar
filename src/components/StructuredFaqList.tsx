import { ChevronDown } from "lucide-react";

export interface StructuredFaqItem {
  question: string;
  answer: string;
  tag?: string;
}

interface StructuredFaqListProps {
  items: StructuredFaqItem[];
  defaultOpenIndex?: number;
}

export default function StructuredFaqList({
  items,
  defaultOpenIndex = 0,
}: StructuredFaqListProps) {
  return (
    <div className="divide-y divide-brand-linen rounded-2xl border border-brand-linen bg-white overflow-hidden">
      {items.map((item, index) => (
        <details
          key={item.question}
          open={index === defaultOpenIndex}
          className="group open:bg-[#FAF8F5]/60 transition-colors"
        >
          <summary className="flex items-start justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden select-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-orange">
            <div className="min-w-0 flex-1">
              {item.tag && (
                <span className="inline-block text-[10px] font-bold uppercase tracking-[0.14em] text-[#A8520F] mb-1">
                  {item.tag}
                </span>
              )}
              <h3 className="font-serif text-base sm:text-lg font-bold text-brand-charcoal leading-snug m-0">
                {item.question}
              </h3>
            </div>
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-500 transition-transform duration-200 group-open:rotate-180 group-open:border-[#A8520F]/40 group-open:text-[#A8520F]"
            >
              <ChevronDown className="w-4 h-4" />
            </span>
          </summary>
          <div className="px-5 pb-5 sm:px-6 sm:pb-6 pt-0 text-sm sm:text-[15px] text-brand-charcoal/75 leading-relaxed max-w-4xl">
            <p className="m-0">{item.answer}</p>
          </div>
        </details>
      ))}
    </div>
  );
}
