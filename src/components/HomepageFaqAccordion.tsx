import { ChevronDown } from "lucide-react";
import { HOMEPAGE_FAQS, FaqItem } from "@/lib/faqs";

export { HOMEPAGE_FAQS, type FaqItem };

export default function HomepageFaqAccordion() {
  return (
    <div className="ek-faq max-w-4xl mx-auto w-full font-sans">
      <div className="text-center mb-8 sm:mb-10">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9F481C] block mb-2">
          Frequently Asked Questions
        </span>
        <h2 className="font-serif text-[30px] sm:text-[38px] text-[#291E17] font-normal tracking-[-0.03em] leading-[1.12]">
          Wholesale &amp; Sourcing Essentials
        </h2>
        <p className="text-sm sm:text-base text-[#66584F] mt-2 max-w-xl mx-auto leading-relaxed">
          Quick answers on GST billing, shipping rates, sample packs, and factory-direct ordering.
        </p>
      </div>

      <div className="divide-y divide-[#E5DAD0] border border-[#E5DAD0] rounded-2xl bg-white overflow-hidden shadow-[0_6px_24px_-16px_rgba(41,30,23,0.18)]">
        {HOMEPAGE_FAQS.map((faq, idx) => (
          <details
            key={idx}
            open={idx === 0}
            className="group transition-colors hover:bg-[#FCF9F4]"
          >
            <summary className="w-full text-left py-4 sm:py-5 px-5 sm:px-6 flex items-center justify-between gap-4 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9F481C]">
              <span className="font-sans text-[15px] sm:text-base text-[#291E17] font-semibold leading-snug">
                {faq.question}
              </span>
              <span className="w-7 h-7 rounded-full border border-[#E5DAD0] bg-[#FCF9F4] flex items-center justify-center shrink-0 text-[#9F481C] transition-transform duration-200 motion-reduce:transition-none group-open:rotate-180 group-open:bg-[#291E17] group-open:border-[#291E17] group-open:text-white">
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </span>
            </summary>
            <div className="px-5 sm:px-6 pb-5 pt-2 text-[14px] sm:text-[15px] text-[#66584F] font-sans leading-relaxed border-t border-[#F0E8DE] bg-[#FCF9F4]/60">
              {faq.answer}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
