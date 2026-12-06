"use client";

import { trackWhatsAppClick } from "@/lib/tracking";

interface WhatsAppCheckoutAssistantProps {
  itemCount?: number;
  totalAmount?: number;
  location: "mini_cart" | "cart_page" | "checkout_page";
  variant?: "card" | "compact" | "subtle";
  className?: string;
}

export default function WhatsAppCheckoutAssistant({
  itemCount,
  totalAmount,
  location,
  variant = "card",
  className = "",
}: WhatsAppCheckoutAssistantProps) {
  // Construct a clear query
  const cartInfo =
    itemCount && itemCount > 0
      ? ` (${itemCount} items, Total: ₹${Math.round(totalAmount || 0).toLocaleString('en-IN')})`
      : "";

  const prefilledText =
    variant === "subtle"
      ? `Hi Ekora Bazaar, I need assistance with my checkout order${cartInfo}.`
      : `Namaste Ekora Bazaar! Mujhe apne order ke baare mein help chahiye${cartInfo}. Delivery date aur dispatch confirm kar dijiye.`;
  const whatsappUrl = `https://wa.me/919041500605?text=${encodeURIComponent(prefilledText)}`;

  const handleClick = () => {
    trackWhatsAppClick({
      location: `checkout_assistant_${location}`,
      extra: {
        itemCount,
        totalAmount,
      },
    });
  };

  if (variant === "subtle") {
    return (
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/80 px-3.5 py-2.5 text-stone-800 ${className}`}
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-stone-900">Need dispatch or bulk order help?</p>
          <p className="text-[11px] text-stone-500">WhatsApp support &middot; Replies in ~5 mins</p>
        </div>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 shrink-0 rounded-lg bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-semibold px-3 py-1.5 transition-colors"
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
          </svg>
          <span>Chat</span>
        </a>
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div
        className={`bg-emerald-50/90 border border-emerald-200/90 rounded-xl p-2.5 text-stone-900 overflow-hidden ${className}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 fill-[#25D366] shrink-0"
              aria-hidden="true"
            >
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
            </svg>
            <p className="text-xs font-semibold text-emerald-950 truncate">
              Order karne mein help chahiye?
            </p>
          </div>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleClick}
            className="shrink-0 bg-[#25D366] hover:bg-[#20ba5a] text-white font-medium text-[11px] px-2.5 py-1 rounded-md transition-colors"
          >
            Chat Karein
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`bg-linear-to-r from-emerald-50 via-teal-50/30 to-emerald-50/60 border border-emerald-200/90 rounded-2xl p-4 text-stone-900 shadow-xs overflow-hidden w-full max-w-full ${className}`}
    >
      {/* Header: Icon + Heading in one aligned group */}
      <div className="flex items-center gap-2.5 mb-2">
        <div className="w-8 h-8 rounded-xl bg-emerald-100/90 border border-emerald-200/60 flex items-center justify-center shrink-0">
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4 fill-[#25D366]"
            aria-hidden="true"
          >
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
          </svg>
        </div>
        <h4 className="font-sans font-bold text-xs sm:text-sm text-emerald-950 leading-snug break-words flex-1 min-w-0">
          Koi sawaal ya delivery date poochna hai?
        </h4>
      </div>

      {/* Description text wrapping full width */}
      <p className="text-xs text-stone-600 font-sans leading-relaxed break-words mb-3">
        Direct factory dispatch team se WhatsApp par baat karein. Delivery date, courier partner ya payment mein turant help payein.
      </p>

      {/* CTA Button and Reply Time */}
      <div className="space-y-2 w-full">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClick}
          className="w-full flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-semibold py-2.5 px-3 rounded-xl shadow-xs transition-colors"
        >
          <span>WhatsApp par Baat Karein</span>
          <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded font-mono font-medium">
            Online
          </span>
        </a>
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500 font-sans">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Average reply: 5 mins</span>
        </div>
      </div>
    </div>
  );
}
