"use client";
import { useState, useEffect, useRef, useMemo, useId } from "react";
import { Minus, Plus, ShoppingCart, Loader2, Check, Truck, ShieldCheck, Lock, CreditCard, ChevronDown, MessageCircle, Globe, Star, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { safeSendGAEvent, trackWhatsAppClick, trackEvent } from "@/lib/tracking";
import { resolveAvailabilityMeta } from "@/lib/availability";
import { formatPricePerStandardUnit } from "@/lib/variants";
import { openMiniCart } from "@/components/MiniCartDrawer";
import {
  calculateWeightBasedShipping,
  resolveItemUnitWeightKg,
  STANDARD_SHIPPING_BASE_INR,
  STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G,
  EXPRESS_SHIPPING_RATE_PER_KG,
  INTERNATIONAL_SHIPPING_RATE_PER_KG,
} from "@/lib/shipping";

type Tier = {
  minQty: number;
  maxQty: number | null;
  price: number;
  discountPct: number;
};

export type ProductVariant = {
  id?: string;
  size: string;
  price: number;
  tiers?: Tier[];
  inStock?: boolean;
  color?: string;
  hex?: string;
  weightKg?: number | null;
};

export type ProductColor = string | { name: string; hex?: string };

function getColorHex(colorName: string): string {
  const map: Record<string, string> = {
    "black": "#1a1a1a",
    "brown": "#5d4037",
    "green": "#2e7d32",
    "orange": "#f57c00",
    "red": "#d32f2f",
    "blue": "#1976d2",
    "yellow": "#fbc02d",
    "pink": "#e91e63",
    "bright orange": "#ff9800",
    "scarlet": "#c62828",
    "purple": "#7b1fa2",
    "sapphire blue": "#0d47a1",
    "sky blue": "#00bcd4",
    "sunny yellow": "#ffeb3b",
    "brown black": "#263238",
    "chocolate brown": "#4e342e",
    "ruby red": "#b71c1c",
    "lovely pink": "#f06292",
    "pumpkin orange": "#ff7043",
    "wonderful violet": "#512da8",
    "royal violet": "#6d28d9",
    "dreamy yellow": "#fff176",
    "sunshine yellow": "#fff176",
    "admiral blue": "#1a237e",
    "vibrant green": "#00bfa5",
    "forest green": "#1b5e20",
    "baby pink": "#f8bbd0",
    "biscoff": "#a16207",
    "cadmium yellow": "#ffd54f",
    "cherry red": "#b71c1c",
    "halloween": "#f97316",
    "java plum": "#4a148c",
    "ocean blue": "#0284c7",
    "cobalt blue": "#0284c7",
    "coral orange": "#f57c00",
    "royal purple": "#7b1fa2",
    "fresh green": "#2e7d32",
    "blossom pink": "#e91e63",
    "warm brown": "#5d4037",
    "deep charcoal": "#111827",
    "jet black": "#111827",
    "emerald": "#059669",
    "emerald green": "#059669",
    "sunset coral": "#fb7185",
    "cream": "#f4ede0",
    "natural": "#c8a97e",
    "ivory": "#f8f4e8",
    "beige": "#e4d5b7",
  };
  const key = colorName.toLowerCase().trim();
  return map[key] || "#888888";
}

export default function PricingWidget({
  productId,
  productName,
  sellerId,
  basePrice,
  mrp = null,
  tiers = [],
  variants = [],
  packagingUnit = null,
  colors = [],
  moq = 1,
  category,
  isQuoteOnly = false,
  inStock = true,
  weightKg = null,
  isGlass = undefined,
  reviewStats,
}: {
  productId?: string;
  productName?: string;
  sellerId?: string | null;
  basePrice?: number;
  mrp?: number | null;
  tiers: Tier[];
  variants?: ProductVariant[];
  packagingUnit?: string | null;
  colors?: ProductColor[];
  moq?: number;
  category?: string;
  isQuoteOnly?: boolean;
  inStock?: boolean;
  weightKg?: number | null;
  isGlass?: boolean;
  reviewStats?: { totalReviews: number; averageRating: number };
}) {
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    variants && variants.length > 0
      ? (variants.find(v => v.inStock !== false) || variants[0])
      : null
  );
  const [selectedColor, setSelectedColor] = useState<string | null>(
    colors && colors.length > 0
      ? (typeof colors[0] === 'string' ? colors[0] : colors[0].name)
      : null
  );
  const [quantity, setQuantity] = useState(moq);
  const [errorMsg, setErrorMsg] = useState("");
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isAddedSuccess, setIsAddedSuccess] = useState(false);
  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [pincode, setPincode] = useState("");
  const [pincodeChecked, setPincodeChecked] = useState(false);
  const [showExportEstimator, setShowExportEstimator] = useState(false);
  const [exportCountry, setExportCountry] = useState("United States");
  const [available, setAvailable] = useState<boolean>(Boolean(inStock && !isQuoteOnly));

  useEffect(() => {
    setAvailable(Boolean(inStock && !isQuoteOnly));
  }, [inStock, isQuoteOnly]);
  const hasTrackedTierView = useRef(false);
  const ctaRef = useRef<HTMLDivElement>(null);

  const router = useRouter();
  const variantGroupBaseId = useId();

  const isColorVariant = useMemo(() => {
    return (
      (colors && colors.length > 0) ||
      variants.some(v => v.color || (v as any).hex || (category && category.toLowerCase().includes("pigment")))
    );
  }, [colors, variants, category]);

  const isFlowerVariant = useMemo(() => {
    const text = ((productName || "") + " " + (category || "")).toLowerCase();
    return (
      text.includes("flower") ||
      variants.some(v => {
        const s = v.size.toLowerCase();
        return (
          s.includes("peony") ||
          s.includes("chamomile") ||
          s.includes("camellia") ||
          s.includes("flower") ||
          s.includes("rose")
        );
      })
    );
  }, [productName, category, variants]);

  // Detect compound 2-dimensional variant matrix (e.g. "Size / Color", "10 GRAM / PEACH")
  const normalizeCompoundPartKey = (raw: string) =>
    raw
      .trim()
      .replace(/\s+/g, " ")
      .replace(/(\S)\(/g, "$1 (")
      .replace(/\b(\d+(?:\.\d+)?)\s*(grams?|gms?|gm|g)\b/gi, "$1 g")
      .replace(/\b(\d+(?:\.\d+)?)\s*(kilograms?|kgs?|kg)\b/gi, "$1 kg")
      .replace(/\b(\d+(?:\.\d+)?)\s*(ml)\b/gi, "$1 ml")
      .replace(/\b(\d+(?:\.\d+)?)\s*(litres?|liters?|ltrs?|ltr|l)\b/gi, "$1 l")
      .replace(/\b(\d+(?:\.\d+)?)\s*(pieces?|pcs?|pc)\b/gi, "$1 pcs")
      .toLowerCase();

  const pickBetterCompoundLabel = (existing: string | undefined, candidate: string) => {
    const clean = candidate.trim().replace(/\s+/g, " ").replace(/(\S)\(/g, "$1 (");
    if (!existing) return clean;
    const isAllCaps = (s: string) => s === s.toUpperCase() && s !== s.toLowerCase();
    const isAllLower = (s: string) => s === s.toLowerCase() && s !== s.toUpperCase();
    if (isAllCaps(existing) && !isAllCaps(clean)) return clean;
    if (isAllLower(existing) && !isAllLower(clean) && !isAllCaps(clean)) return clean;
    return existing;
  };

  const compoundVariantData = useMemo(() => {
    if (!variants || variants.length < 2) return null;

    const partsList = variants.map(v => (v.size || "").split(" / ").map(s => s.trim()));
    if (!partsList.every(p => p.length === 2 && p[0] && p[1])) return null;

    const dim1Map = new Map<string, string>();
    const dim2Map = new Map<string, string>();
    for (const p of partsList) {
      const k1 = normalizeCompoundPartKey(p[0]);
      const k2 = normalizeCompoundPartKey(p[1]);
      dim1Map.set(k1, pickBetterCompoundLabel(dim1Map.get(k1), p[0]));
      dim2Map.set(k2, pickBetterCompoundLabel(dim2Map.get(k2), p[1]));
    }

    const rawDim1 = Array.from(dim1Map.values());
    const rawDim2 = Array.from(dim2Map.values());

    if (rawDim1.length < 2 && rawDim2.length < 2) return null;

    const isSizeLike = (vals: string[]) =>
      vals.some(v => /\b(\d+\s*(g|gm|gram|grams|kg|ml|l|litre|litres|liter|liters|ltr|cm|mm|inch|pcs|pc|pack|set))\b/i.test(v) || /^\d+$/.test(v.trim()));

    const isColorLike = (vals: string[]) => {
      const knownColors = ["black", "white", "brown", "green", "orange", "red", "blue", "yellow", "pink", "purple", "gold", "silver", "peach", "gray", "grey", "violet", "teal", "rose", "coral", "amber", "golden", "ruby", "sapphire", "emerald", "cream", "natural", "ivory", "beige"];
      return vals.some(v => knownColors.some(c => v.toLowerCase().includes(c)));
    };

    let sizeVals = rawDim1;
    let colorVals = rawDim2;
    let sizeIndex = 0;
    let colorIndex = 1;

    if (isSizeLike(rawDim2) && !isSizeLike(rawDim1)) {
      sizeVals = rawDim2;
      colorVals = rawDim1;
      sizeIndex = 1;
      colorIndex = 0;
    } else if (isColorLike(rawDim1) && !isColorLike(rawDim2)) {
      sizeVals = rawDim2;
      colorVals = rawDim1;
      sizeIndex = 1;
      colorIndex = 0;
    }

    const parseWeight = (s: string) => {
      const m = s.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gram|grams|ml|litres?|liters?|ltrs?|ltr|l|pcs|pc|pack)?/i);
      if (!m) return 0;
      const num = parseFloat(m[1]);
      const unit = (m[2] || "").toLowerCase();
      if (unit === "kg" || unit.startsWith("l")) return num * 1000;
      return num;
    };
    sizeVals.sort((a, b) => parseWeight(a) - parseWeight(b));

    const isContainerLike = (vals: string[]) =>
      vals.some(v => /\b(bottle|can|canister|tin|container|jar|pouch|drum|pump)\b/i.test(v));

    const isTextureLike = (vals: string[]) =>
      vals.some(v => /\b(honey\s+attar|plain\s+attar|texture|absorbing)\b/i.test(v));

    const isColor = isColorLike(colorVals);
    const isContainer = !isColor && isContainerLike(colorVals);
    const isTexture = !isColor && !isContainer && isTextureLike(colorVals);

    const colorLabel = isColor
      ? `Choose Shade / Color (${colorVals.length} Shades Available)`
      : isContainer
        ? `Select Container (${colorVals.length} Options)`
        : isTexture
          ? `Select Base Texture (${colorVals.length} Options)`
          : `Choose Option (${colorVals.length} Available)`;

    const sizeLabel = isSizeLike(sizeVals)
      ? `Select Weight / Size (${sizeVals.length} Options)`
      : `Select Specification`;

    const sizeDisplayByKey = new Map<string, string>();
    for (const sv of sizeVals) sizeDisplayByKey.set(normalizeCompoundPartKey(sv), sv);
    const colorDisplayByKey = new Map<string, string>();
    for (const cv of colorVals) colorDisplayByKey.set(normalizeCompoundPartKey(cv), cv);

    const matrixMap = new Map<string, ProductVariant>();
    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      const p = partsList[i];
      const sKey = normalizeCompoundPartKey(p[sizeIndex]);
      const cKey = normalizeCompoundPartKey(p[colorIndex]);
      const cellKey = `${sKey}:::${cKey}`;
      const prev = matrixMap.get(cellKey);
      if (!prev || (prev.inStock === false && v.inStock !== false)) {
        matrixMap.set(cellKey, v);
      }
    }

    return {
      sizeVals,
      colorVals,
      sizeIndex,
      colorIndex,
      sizeLabel,
      colorLabel,
      sizeDisplayByKey,
      colorDisplayByKey,
      matrixMap,
      isColor,
      isContainer,
    };
  }, [variants]);

  const currentCompoundSelection = useMemo(() => {
    if (!compoundVariantData || !selectedVariant) return null;
    const parts = (selectedVariant.size || "").split(" / ").map(s => s.trim());
    const rawS = parts[compoundVariantData.sizeIndex] || compoundVariantData.sizeVals[0];
    const rawC = parts[compoundVariantData.colorIndex] || compoundVariantData.colorVals[0];
    const sKey = normalizeCompoundPartKey(rawS);
    const cKey = normalizeCompoundPartKey(rawC);
    return {
      activeSize: compoundVariantData.sizeDisplayByKey.get(sKey) || rawS,
      activeColor: compoundVariantData.colorDisplayByKey.get(cKey) || rawC,
      activeSizeKey: sKey,
      activeColorKey: cKey,
    };
  }, [compoundVariantData, selectedVariant]);

  const handleCompoundSizeSelect = (s: string) => {
    if (!compoundVariantData) return;
    const sKey = normalizeCompoundPartKey(s);
    const cKey = currentCompoundSelection?.activeColorKey || normalizeCompoundPartKey(compoundVariantData.colorVals[0]);
    let match = compoundVariantData.matrixMap.get(`${sKey}:::${cKey}`);
    if (!match) {
      match = variants.find(v => {
        const parts = v.size.split(" / ").map(p => p.trim());
        return normalizeCompoundPartKey(parts[compoundVariantData.sizeIndex] || "") === sKey;
      });
    }
    if (match) {
      setSelectedVariant(match);
      if (match.color) setSelectedColor(match.color);
      trackEvent("variant_select", { productId, productName, size: match.size, price: match.price });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("product:variant-change", { detail: { variant: match } }));
      }
    }
  };

  const handleCompoundColorSelect = (c: string) => {
    if (!compoundVariantData) return;
    const cKey = normalizeCompoundPartKey(c);
    const sKey = currentCompoundSelection?.activeSizeKey || normalizeCompoundPartKey(compoundVariantData.sizeVals[0]);
    let match = compoundVariantData.matrixMap.get(`${sKey}:::${cKey}`);
    if (!match) {
      match = variants.find(v => {
        const parts = v.size.split(" / ").map(p => p.trim());
        return normalizeCompoundPartKey(parts[compoundVariantData.colorIndex] || "") === cKey;
      });
    }
    if (match) {
      setSelectedVariant(match);
      if (match.color) setSelectedColor(match.color);
      trackEvent("variant_select", { productId, productName, size: match.size, price: match.price });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("product:variant-change", { detail: { variant: match } }));
      }
    }
  };

  // Load saved pincode from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedPin = localStorage.getItem("ekora_delivery_pincode");
      if (savedPin && savedPin.length === 6) {
        setPincode(savedPin);
        setPincodeChecked(true);
      }
    }
  }, []);

  // Calculate policy-aligned estimated delivery window: 24-48h dispatch + 4-7 business days transit (5-9 calendar days)
  const estimatedDeliveryWindow = useMemo(() => {
    const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
    const minD = new Date();
    minD.setDate(minD.getDate() + 5);
    const maxD = new Date();
    maxD.setDate(maxD.getDate() + 9);
    return `${fmt.format(minD)} – ${fmt.format(maxD)} (Dispatches within 24–48 hrs · 4–7 business days delivery)`;
  }, []);

  // Active tiers and price derived from selectedVariant if present
  const rawActiveTiers = (selectedVariant && selectedVariant.tiers && selectedVariant.tiers.length > 0)
    ? selectedVariant.tiers
    : tiers;

  // Safeguard: Filter out any invalid / zero-price tiers so UI components and discount lines never encounter ₹0
  const activeTiers = useMemo(() => {
    if (!rawActiveTiers || !Array.isArray(rawActiveTiers)) return [];
    return rawActiveTiers.filter(t => t && Number(t.price) > 0);
  }, [rawActiveTiers]);

  const activeBasePrice = selectedVariant
    ? selectedVariant.price
    : (basePrice ?? (activeTiers.length > 0 ? activeTiers[0].price : 0));

  // Determine current active tier based on quantity
  const currentTier = useMemo(() => {
    if (!activeTiers || activeTiers.length === 0) return null;
    const sorted = [...activeTiers].sort((a, b) => b.minQty - a.minQty);
    return sorted.find(t => quantity >= t.minQty) || null;
  }, [activeTiers, quantity]);

  const hasMultipleVariants = Array.isArray(variants) && variants.length > 1;
  const currentUnitLabel =
    (selectedVariant && selectedVariant.size) ||
    (packagingUnit && packagingUnit.trim() ? packagingUnit.trim() : null);
  const priceUnitSuffix = currentUnitLabel || "unit";

  // Flat unit price per selected variant (bulk quantity discounts have been removed platform-wide)
  const displayPrice = activeBasePrice > 0 ? activeBasePrice : 0;
  const effectiveAvailable = available && !(selectedVariant && selectedVariant.inStock === false);
  const isQuoteOnlyEffective = isQuoteOnly || !displayPrice || displayPrice <= 0 || !activeBasePrice || activeBasePrice <= 0;
  const subtotal = displayPrice * quantity;
  const activeUnitWeightKg = resolveItemUnitWeightKg({
    product: {
      title: productName,
      category,
      weightKg: selectedVariant?.weightKg ?? weightKg,
      ...(typeof isGlass === "boolean" ? { isGlass } : {}),
    },
    catalogItem: variants.length > 0 ? { variants } : null,
    variantLabel: selectedVariant?.size || null,
    packagingUnit,
  });
  const domesticStandardEst = calculateWeightBasedShipping({
    items: [{ weightKg: activeUnitWeightKg, quantity }],
    shippingMethod: "STANDARD",
    country: "India",
  });
  const domesticExpressEst = calculateWeightBasedShipping({
    items: [{ weightKg: activeUnitWeightKg, quantity }],
    shippingMethod: "EXPRESS",
    country: "India",
  });
  const internationalEst = calculateWeightBasedShipping({
    items: [{ weightKg: activeUnitWeightKg, quantity }],
    shippingMethod: "INTERNATIONAL",
    country: exportCountry,
  });

  // Track sticky bar visibility when main CTAs leave viewport
  useEffect(() => {
    if (!ctaRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        // Show sticky bar only once main CTA scrolls out of view
        setShowStickyBar(!entries[0].isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(ctaRef.current);
    return () => observer.disconnect();
  }, []);

  // Track tier_pricing_view
  useEffect(() => {
    if (!hasTrackedTierView.current && tiers && tiers.length > 0) {
      hasTrackedTierView.current = true;
      trackEvent("tier_pricing_view", {
        productId,
        productName,
        category,
        tiersCount: tiers.length,
        basePrice,
        tiers,
      });
    }
  }, [productId, productName, category, basePrice, tiers]);

  const handleQuantityChange = (newQty: number) => {
    const validQty = Math.max(moq, newQty);
    setQuantity(validQty);
  };

  const handleAction = async (actionType: 'cart' | 'buy_now') => {
    if (!effectiveAvailable) {
      setErrorMsg("This product option is currently out of stock.");
      return;
    }

    if (isQuoteOnlyEffective || displayPrice <= 0) {
      setErrorMsg("This product is available on quotation only. Please click Request Wholesale Quotation below.");
      return;
    }

    if (quantity < moq) {
      setErrorMsg(`Minimum order quantity is ${moq}`);
      return;
    }

    const isProcessing = isAddingToCart || isBuyingNow;
    if (isProcessing) return;

    const variantLabel = selectedVariant ? selectedVariant.size : (selectedColor || "");
    const itemTitle = productName ? (variantLabel ? `${productName} — ${variantLabel}` : productName) : "Wholesale Item";

    if (actionType === 'cart') {
      setIsAddingToCart(true);
      setErrorMsg("");
      try {
        const { getClientAuthUser, setCachedClientAuthUser } = await import('@/lib/client-auth');
        const authUser = await getClientAuthUser(false, '/api/auth/me');
        let res: Response | null = null;
        if (authUser) {
          res = await fetch('/api/cart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              productId: String(productId),
              quantity,
              variantLabel: variantLabel || undefined,
            })
          });
        }
        if (!res || res.status === 401 || res.status === 403) {
          if (res) setCachedClientAuthUser(null);
          const { addGuestCartItem } = await import('@/lib/guest-cart');
          addGuestCartItem({
            productId: productId || "unknown",
            quantity,
            variantLabel: variantLabel || undefined,
            title: itemTitle,
            basePrice: displayPrice
          });
          setIsAddedSuccess(true);

          safeSendGAEvent('add_to_cart', {
            currency: 'INR',
            value: displayPrice * quantity,
            items: [
              {
                item_id: productId,
                item_name: itemTitle,
                item_category: category,
                price: displayPrice,
                quantity: quantity
              }
            ]
          });

          openMiniCart();

          setTimeout(() => {
            setIsAddedSuccess(false);
            setIsAddingToCart(false);
          }, 2500);
          return;
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          const errMsg = errData.error || 'Failed to add to cart';
          if (errMsg.includes('0 units') || errMsg.toLowerCase().includes('out of stock') || errMsg.toLowerCase().includes('quotation only')) {
            setAvailable(false);
          }
          throw new Error(errMsg);
        }

        setIsAddedSuccess(true);
        const { notifyCartUpdated } = await import('@/lib/guest-cart');
        notifyCartUpdated({ source: 'server', skipDrawerReload: true });

        safeSendGAEvent('add_to_cart', {
          currency: 'INR',
          value: displayPrice * quantity,
          items: [
            {
              item_id: productId,
              item_name: itemTitle,
              item_category: category,
              price: displayPrice,
              quantity: quantity
            }
          ]
        });

        openMiniCart();

        setTimeout(() => {
          setIsAddedSuccess(false);
          setIsAddingToCart(false);
        }, 2500);

      } catch (err: any) {
        setErrorMsg(err.message);
        setIsAddingToCart(false);
      }
      return;
    }

    if (actionType === 'buy_now') {
      setIsBuyingNow(true);
      setErrorMsg("");
      try {
        const { getClientAuthUser, setCachedClientAuthUser } = await import('@/lib/client-auth');
        const authUser = await getClientAuthUser(false, '/api/auth/me');
        let res: Response | null = null;
        if (authUser) {
          res = await fetch('/api/cart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              productId: String(productId),
              quantity,
              variantLabel: variantLabel || undefined,
            })
          });
        }

        if (!res || res.status === 401 || res.status === 403) {
          if (res) setCachedClientAuthUser(null);
          const { addGuestCartItem } = await import('@/lib/guest-cart');
          addGuestCartItem({
            productId: String(productId || "unknown"),
            quantity,
            variantLabel: variantLabel || undefined,
            title: itemTitle,
            basePrice: displayPrice
          });
        } else if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to prepare item for checkout');
        } else {
          const { notifyCartUpdated } = await import('@/lib/guest-cart');
          notifyCartUpdated({ source: 'server', skipDrawerReload: true });
        }

        safeSendGAEvent('add_to_cart', {
          currency: 'INR',
          value: displayPrice * quantity,
          items: [
            { item_id: String(productId), item_name: itemTitle, item_category: category, price: displayPrice, quantity }
          ]
        });

        if (pincode && pincode.length === 6) {
          localStorage.setItem('ekora_delivery_pincode', pincode);
        }

        router.push('/checkout');
      } catch (err: any) {
        setErrorMsg(err.message);
        setIsBuyingNow(false);
      }
    }
  };

  const isProcessing = isAddingToCart || isBuyingNow;

  return (
    <>
      <div className="bg-white p-4 sm:p-6 border border-stone-200 mt-4 sm:mt-6 space-y-5 shadow-xs">
        {/* VARIANT / OPTION SELECTOR (ABOVE PRICE) — ONLY SHOWN FOR MULTI-VARIANT PRODUCTS */}
        {hasMultipleVariants ? (
          <div className="pb-4 border-b border-stone-200 space-y-4">
            {compoundVariantData ? (
              <div className="space-y-4">
                {/* DIMENSION 1: Size / Weight / Quantity */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      id={`${variantGroupBaseId}-size-label`}
                      className="text-[10px] uppercase tracking-[0.2em] text-stone-500 font-sans font-semibold"
                    >
                      {compoundVariantData.sizeLabel}
                    </span>
                    <span className="text-xs font-sans font-semibold text-stone-900 bg-stone-100 border border-stone-200 px-2.5 py-0.5 rounded-xs">
                      {currentCompoundSelection?.activeSize}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-labelledby={`${variantGroupBaseId}-size-label`}
                    className="flex flex-wrap gap-2"
                  >
                    {compoundVariantData.sizeVals.map((s, idx) => {
                      const sKey = normalizeCompoundPartKey(s);
                      const isSelected = currentCompoundSelection?.activeSizeKey === sKey;
                      const matchVariant =
                        compoundVariantData.matrixMap.get(`${sKey}:::${currentCompoundSelection?.activeColorKey}`) ||
                        variants.find(
                          v => normalizeCompoundPartKey(v.size.split(" / ").map(p => p.trim())[compoundVariantData.sizeIndex] || "") === sKey
                        );
                      const priceLabel = matchVariant && matchVariant.price > 0 ? `₹${matchVariant.price.toLocaleString("en-IN")}` : "";
                      const isVarOutOfStock = matchVariant?.inStock === false;
                      return (
                        <button
                          key={idx}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleCompoundSizeSelect(s)}
                          className={`min-h-[44px] px-3.5 py-1.5 text-xs sm:text-sm font-sans font-medium transition-all border rounded-xs flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 ${
                            isSelected
                              ? "bg-stone-900 text-stone-50 border-stone-900 shadow-xs font-semibold"
                              : isVarOutOfStock
                                ? "bg-stone-50 text-stone-400 border-stone-200 hover:border-stone-300 opacity-75"
                                : "bg-white text-stone-800 border-stone-200 hover:border-stone-400"
                          }`}
                        >
                          <span className={isVarOutOfStock && !isSelected ? "line-through" : ""}>{s}</span>
                          {priceLabel && (
                            <span className={isSelected ? "text-amber-200 font-bold ml-0.5" : isVarOutOfStock ? "text-stone-400 font-normal ml-0.5" : "text-stone-500 font-medium ml-0.5"}>
                              {priceLabel}
                            </span>
                          )}
                          {isVarOutOfStock && (
                            <span className={`text-[10px] font-semibold uppercase tracking-wide ${isSelected ? "text-red-300" : "text-stone-400"}`}>
                              OOS
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* DIMENSION 2: Color / Container / Option */}
                <div className="space-y-2 pt-2 border-t border-stone-100">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      id={`${variantGroupBaseId}-option-label`}
                      className="text-[10px] uppercase tracking-[0.2em] text-stone-500 font-sans font-semibold"
                    >
                      {compoundVariantData.colorLabel}
                    </span>
                    <span className="text-xs font-sans font-semibold text-stone-900 bg-stone-100 border border-stone-200 px-2.5 py-0.5 rounded-xs">
                      {currentCompoundSelection?.activeColor} &bull; {displayPrice > 0 ? `₹${displayPrice.toLocaleString("en-IN")}` : "Price on Request"}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-labelledby={`${variantGroupBaseId}-option-label`}
                    className="flex flex-wrap gap-2"
                  >
                    {(() => {
                      const activeSizeKey = currentCompoundSelection?.activeSizeKey || "";
                      const activeSizePrices = compoundVariantData.colorVals
                        .map((opt) => compoundVariantData.matrixMap.get(`${activeSizeKey}:::${normalizeCompoundPartKey(opt)}`)?.price)
                        .filter((p): p is number => typeof p === "number" && p > 0);
                      const minOptionPrice = activeSizePrices.length > 0 ? Math.min(...activeSizePrices) : 0;
                      const maxOptionPrice = activeSizePrices.length > 0 ? Math.max(...activeSizePrices) : 0;
                      const hasOptionPriceDiff = minOptionPrice > 0 && maxOptionPrice > minOptionPrice;

                      return compoundVariantData.colorVals.map((c, idx) => {
                        const cKey = normalizeCompoundPartKey(c);
                        const isSelected = currentCompoundSelection?.activeColorKey === cKey;
                        const colorHex = getColorHex(c);
                        const optionVariant = compoundVariantData.matrixMap.get(`${activeSizeKey}:::${cKey}`);
                        const existsForSize = Boolean(optionVariant);
                        const priceDelta =
                          hasOptionPriceDiff && optionVariant && optionVariant.price > 0
                            ? optionVariant.price - minOptionPrice
                            : 0;
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={!existsForSize}
                            aria-pressed={isSelected}
                            onClick={() => handleCompoundColorSelect(c)}
                            className={`min-h-[44px] px-3 py-1.5 text-xs font-sans font-medium transition-all border rounded-xs flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 ${
                              isSelected
                                ? "bg-stone-900 text-stone-50 border-stone-900 shadow-xs font-semibold"
                                : existsForSize
                                  ? "bg-white text-stone-800 border-stone-200 hover:border-stone-400"
                                  : "bg-stone-50 text-stone-400 border-stone-200 opacity-40 cursor-not-allowed"
                            }`}
                          >
                            {compoundVariantData.isColor && (
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 shadow-2xs"
                                style={{ backgroundColor: colorHex }}
                              />
                            )}
                            <span>{c}</span>
                            {hasOptionPriceDiff && optionVariant && (
                              priceDelta > 0 ? (
                                <span className={isSelected ? "text-amber-200 font-bold ml-0.5" : "text-stone-600 font-semibold ml-0.5"}>
                                  +₹{priceDelta.toLocaleString("en-IN")}
                                </span>
                              ) : compoundVariantData.isContainer ? (
                                <span className={isSelected ? "text-stone-300 font-normal ml-0.5" : "text-stone-400 font-normal ml-0.5"}>
                                  Included
                                </span>
                              ) : null
                            )}
                          </button>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <label htmlFor={`variant-select-${productId}`} className="text-[10px] uppercase tracking-[0.2em] text-stone-500 font-sans font-semibold">
                    {isFlowerVariant ? "Choose Flower Design" : (isColorVariant ? "Choose Variant / Color" : "Select Variant / Size")}
                  </label>
                  <span className="text-xs font-sans font-semibold text-stone-900 bg-stone-100 border border-stone-200 px-2.5 py-0.5 rounded-xs">
                    {selectedVariant?.size} &bull; {!effectiveAvailable ? "Out of Stock" : (displayPrice > 0 ? `₹${displayPrice.toLocaleString()}` : "Price on Request")}
                  </span>
                </div>

                {/* Quick Option Dropdown specifying each variant/color available */}
                <div className="relative">
                  <select
                    id={`variant-select-${productId}`}
                    value={selectedVariant?.size || ""}
                    onChange={(e) => {
                      const found = variants.find(v => v.size === e.target.value);
                      if (found) {
                        setSelectedVariant(found);
                        if (found.color) setSelectedColor(found.color);
                        trackEvent("variant_select", {
                          productId,
                          productName,
                          size: found.size,
                          price: found.price
                        });
                        if (typeof window !== "undefined") {
                          window.dispatchEvent(new CustomEvent("product:variant-change", { detail: { variant: found } }));
                        }
                      }
                    }}
                    className="w-full h-11 px-3 py-2 text-xs sm:text-sm font-sans font-medium bg-stone-50 border border-stone-300 rounded text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900 appearance-none pr-8 cursor-pointer"
                  >
                    {variants.map((v, idx) => {
                      const vPriceText = v.price > 0 ? `₹${v.price}` : "Quote on Request";
                      const validTiers = v.tiers ? v.tiers.filter((t: any) => t && t.price > 0) : [];
                      const tierText = validTiers.length > 1 ? `(Tiers from ₹${validTiers[validTiers.length - 1].price})` : "";
                      const isVarOutOfStock = v.inStock === false;
                      return (
                        <option key={idx} value={v.size}>
                          {v.size} — {isVarOutOfStock ? `Out of Stock (${vPriceText})` : `${vPriceText} ${tierText}`}
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="w-4 h-4 text-stone-500 absolute right-3 top-3.5 pointer-events-none" />
                </div>

                {/* Visual Swatch / Option Chips */}
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {variants.map((v, idx) => {
                    const isSelected = selectedVariant?.size === v.size;
                    const isVarOutOfStock = v.inStock === false;
                    const colorHex = v.hex || (v.color ? getColorHex(v.color) : getColorHex(v.size));
                    return (
                      <button
                        key={idx}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedVariant(v);
                          if (v.color) setSelectedColor(v.color);
                          trackEvent("variant_select", {
                            productId,
                            productName,
                            size: v.size,
                            price: v.price
                          });
                          if (typeof window !== "undefined") {
                            window.dispatchEvent(new CustomEvent("product:variant-change", { detail: { variant: v } }));
                          }
                        }}
                        className={`min-h-[40px] px-3 py-1.5 text-xs font-sans font-medium transition-all border rounded-xs flex items-center gap-2 ${
                          isSelected
                            ? isVarOutOfStock
                              ? "bg-red-700 text-white border-red-700 shadow-xs font-semibold"
                              : "bg-stone-900 text-stone-50 border-stone-900 shadow-xs font-semibold"
                            : isVarOutOfStock
                              ? "bg-stone-100 text-stone-500 border-stone-200 border-dashed hover:border-stone-400"
                              : "bg-white text-stone-800 border-stone-200 hover:border-stone-400"
                        }`}
                      >
                        {isColorVariant && (
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 shadow-2xs"
                            style={{ backgroundColor: colorHex }}
                          />
                        )}
                        <span className={isVarOutOfStock ? "line-through decoration-stone-400" : ""}>{v.color || v.size}</span>
                        <span className={
                          isSelected
                            ? isVarOutOfStock ? "text-red-100 font-semibold ml-0.5" : "text-amber-200 font-bold ml-0.5"
                            : isVarOutOfStock ? "text-red-600 font-semibold ml-0.5" : "text-stone-500 font-medium ml-0.5"
                        }>
                          {isVarOutOfStock ? "Out of Stock" : (v.price > 0 ? `₹${v.price}` : "Quote")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        ) : (
          colors && colors.length > 0 && (
            <div className="pb-4 border-b border-stone-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] uppercase tracking-[0.2em] text-stone-500 font-sans font-semibold">
                  Select Shade / Color
                </label>
                {selectedColor && (
                  <span className="text-xs font-sans font-semibold text-stone-900 bg-stone-100 border border-stone-200 px-2.5 py-0.5 rounded-xs">
                    {selectedColor}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2 pt-0.5">
                {colors.map((c, idx) => {
                  const colorName = typeof c === "string" ? c : c.name;
                  const colorHex = typeof c === "string" ? getColorHex(c) : (c.hex || getColorHex(c.name));
                  const isSelected = selectedColor === colorName;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedColor(colorName);
                        trackEvent("color_select", {
                          productId,
                          productName,
                          color: colorName
                        });
                      }}
                      className={`min-h-[38px] px-3 py-1.5 text-xs font-sans font-medium transition-all border rounded-xs flex items-center gap-2 ${
                        isSelected
                          ? "bg-stone-900 text-stone-50 border-stone-900 shadow-xs font-semibold"
                          : "bg-white text-stone-800 border-stone-200 hover:border-stone-400"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 shadow-2xs"
                        style={{ backgroundColor: colorHex }}
                      />
                      <span>{colorName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )
        )}

        {/* SINGLE PACKAGING SIZE BADGE (NO FAKE VARIANT SELECTOR) */}
        {!hasMultipleVariants && currentUnitLabel && (
          <div className="pb-3 border-b border-stone-200 flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-[0.2em] text-stone-500 font-sans font-semibold">
              Pack Size / Unit
            </span>
            <span className="text-xs font-sans font-semibold text-stone-900 bg-stone-100 border border-stone-200 px-2.5 py-0.5 rounded-xs">
              {currentUnitLabel}
            </span>
          </div>
        )}

        {/* 1. PRICE HIERARCHY HEADER */}
        <div className="pb-3 border-b border-stone-200 flex items-baseline justify-between flex-wrap gap-2">
          <div>
            <span className="text-[10px] uppercase tracking-[0.2em] text-stone-500 font-sans block mb-1">
              Wholesale Price
            </span>
            <div className="flex items-baseline gap-2">
              {isQuoteOnlyEffective ? (
                <span className="text-2xl sm:text-3xl font-sans font-bold text-stone-800">
                  Price on Request
                </span>
              ) : (
                <>
                  <span className="text-3xl font-sans font-bold text-stone-900">
                    ₹{displayPrice.toLocaleString()}
                  </span>
                  {mrp !== null && mrp !== undefined && mrp > displayPrice && (
                    <span className="text-base text-stone-400 line-through font-sans">
                      ₹{mrp.toLocaleString('en-IN')}
                    </span>
                  )}
                  <span className="text-xs text-stone-500 font-sans">/ {priceUnitSuffix}</span>
                  {(() => {
                    const stdPrice = formatPricePerStandardUnit(
                      displayPrice,
                      selectedVariant?.size || currentUnitLabel
                    );
                    if (!stdPrice) return null;
                    return (
                      <span className="text-[11px] font-mono text-stone-600 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded-xs">
                        {stdPrice}
                      </span>
                    );
                  })()}
                </>
              )}
              {(() => {
                const avail = resolveAvailabilityMeta({
                  id: productId,
                  category,
                  inStock: effectiveAvailable,
                  isQuoteOnly: isQuoteOnlyEffective,
                  price: displayPrice,
                });
                if (avail.status !== "IN_STOCK") {
                  return (
                    <span className={`ml-2 text-[11px] font-sans font-bold border px-2.5 py-0.5 uppercase tracking-wider shadow-xs ${avail.badgeClass}`}>
                      {avail.label}
                    </span>
                  );
                }
                return null;
              })()}
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase tracking-[0.18em] text-stone-500 font-sans block">
              Subtotal
            </span>
            <span className="text-lg font-sans font-bold text-stone-950">
              {isQuoteOnlyEffective ? "Custom Quote" : `₹${subtotal.toLocaleString()}`}
            </span>
          </div>
        </div>

        {/* BUY BOX SOCIAL PROOF & DISPATCH BAR */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans bg-[#FAF8F5] border border-stone-200/80 px-3 py-2 text-stone-700">
          <div className="flex items-center gap-2 flex-wrap">
            {reviewStats && reviewStats.totalReviews > 0 ? (
              <a href="#reviews-section" className="inline-flex items-center gap-1 font-semibold text-stone-900 hover:underline">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                <span>{reviewStats.averageRating.toFixed(1)}</span>
                <span className="text-stone-500 font-normal">({reviewStats.totalReviews} verified)</span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Batch-Tested Studio Grade</span>
              </span>
            )}
            <span className="text-stone-300">&bull;</span>
            <span className="font-medium text-stone-800">Dispatches within 48 hrs</span>
          </div>
          <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8C734B]">
            India &amp; Worldwide Export
          </span>
        </div>

        {/* 3. QUANTITY: 44PX STEPPER & QUICK-PICK BUTTONS */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] uppercase tracking-[0.2em] text-stone-500 font-sans">
              Quantity
            </label>
            <div className="text-xs font-sans text-right">
              <span className="text-stone-400">Standard Atelier Price</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* 44px Stepper */}
            <div className={`flex items-center border border-stone-300 h-11 shrink-0 ${!effectiveAvailable ? 'bg-stone-100 opacity-60' : 'bg-white'}`}>
              <button
                type="button"
                onClick={() => handleQuantityChange(quantity - 1)}
                disabled={!effectiveAvailable}
                className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-700 hover:text-stone-950 hover:bg-stone-100 transition-colors disabled:cursor-not-allowed"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={quantity}
                disabled={!effectiveAvailable}
                onChange={(e) => {
                  const val = parseInt(e.target.value.replace(/[^0-9]/g, '')) || moq;
                  handleQuantityChange(val);
                }}
                className="w-14 text-center text-base font-sans font-bold text-stone-900 focus:outline-none disabled:cursor-not-allowed bg-transparent"
              />
              <button
                type="button"
                onClick={() => handleQuantityChange(quantity + 1)}
                disabled={!effectiveAvailable}
                className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-700 hover:text-stone-950 hover:bg-stone-100 transition-colors disabled:cursor-not-allowed"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Quick-Pick Pills for 1, 10, 50 */}
            <div className="flex items-center gap-1.5">
              {[1, 10, 50].map((quickQty) => (
                <button
                  key={quickQty}
                  type="button"
                  disabled={!effectiveAvailable}
                  onClick={() => handleQuantityChange(quickQty)}
                  className={`min-h-[44px] min-w-[44px] px-3.5 h-11 text-xs font-sans font-semibold border transition-all ${
                    !effectiveAvailable
                      ? "bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed opacity-60"
                      : quantity === quickQty
                        ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                        : "bg-white text-stone-700 border-stone-200 hover:border-stone-400 hover:bg-stone-50"
                  }`}
                >
                  {quickQty}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4. PINCODE DELIVERY ESTIMATOR & INTERNATIONAL EXPORT DESK */}
        <div className="p-3.5 bg-stone-50 border border-stone-200/90 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-[10px] uppercase tracking-[0.18em] text-stone-600 font-sans font-semibold flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-stone-600" />
              <span>Delivery &amp; Shipping Estimate</span>
            </label>
            <button
              type="button"
              onClick={() => setShowExportEstimator((prev) => !prev)}
              className="text-[11px] font-sans font-semibold text-[#A8520F] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Globe className="w-3 h-3" />
              <span>{showExportEstimator ? "India Pincode Check" : "Shipping Outside India?"}</span>
            </button>
          </div>

          {!showExportEstimator ? (
            <>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="Enter 6-digit Pincode"
                  value={pincode}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                    setPincode(val);
                    if (typeof window !== 'undefined') {
                      localStorage.setItem('ekora_delivery_pincode', val);
                    }
                  }}
                  className="flex-1 bg-white border border-stone-300 px-3 py-2 text-base font-sans text-stone-900 rounded-none focus:outline-none focus:border-stone-900 min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (pincode.length === 6) {
                      setPincodeChecked(true);
                    }
                  }}
                  className="min-h-[44px] px-4 bg-stone-900 text-white text-xs uppercase tracking-wider font-semibold hover:bg-black transition-colors"
                >
                  Check
                </button>
              </div>

              {pincodeChecked && pincode.length === 6 ? (
                <div className="text-xs font-sans text-stone-700 pt-1 space-y-0.5">
                  <p className="font-semibold text-emerald-800 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>Estimated Delivery ({pincode}): {estimatedDeliveryWindow}</span>
                  </p>
                  <p className="text-[11px] text-stone-600">
                    Est. Shipping ({domesticStandardEst.totalWeightKg} kg &rarr; {domesticStandardEst.billableWeightKg} kg slab): <strong className="text-stone-900">₹{domesticStandardEst.shippingChargeINR.toLocaleString("en-IN")}</strong> Standard &bull; <strong className="text-stone-900">₹{domesticExpressEst.shippingChargeINR.toLocaleString("en-IN")}</strong> Express (₹{EXPRESS_SHIPPING_RATE_PER_KG}/kg)
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-stone-500 font-sans">
                  Weight-matrix shipping across India: Standard ₹{STANDARD_SHIPPING_BASE_INR} up to 1 kg (+₹{STANDARD_SHIPPING_ADDITIONAL_RATE_PER_500G}/500g) &bull; Express ₹{EXPRESS_SHIPPING_RATE_PER_KG}/kg &bull; Dispatches within 48 hrs
                </p>
              )}
            </>
          ) : (
            <div className="pt-1 space-y-2.5 text-xs font-sans">
              <p className="text-[11px] text-stone-700 leading-relaxed">
                International Air Express: <strong>₹{INTERNATIONAL_SHIPPING_RATE_PER_KG.toLocaleString("en-IN")}/kg</strong> (est. <strong>₹{internationalEst.shippingChargeINR.toLocaleString("en-IN")}</strong> for {internationalEst.billableWeightKg} kg slab) via DHL / FedEx / Aramex with <strong>COA, MSDS &amp; IFRA</strong> docs. Destination customs duties &amp; import taxes are payable by the customer.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Destination country for export quote"
                  value={exportCountry}
                  onChange={(e) => setExportCountry(e.target.value)}
                  className="flex-1 bg-white border border-stone-300 px-3 py-2 text-xs font-sans text-stone-900 min-h-[40px]"
                >
                  <option value="United States">United States</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="United Arab Emirates">United Arab Emirates</option>
                  <option value="Singapore">Singapore</option>
                  <option value="Australia">Australia</option>
                  <option value="Canada">Canada</option>
                  <option value="Germany">Germany</option>
                  <option value="Saudi Arabia">Saudi Arabia</option>
                  <option value="Other International">Other Country</option>
                </select>
                <a
                  href={`https://wa.me/919041500605?text=${encodeURIComponent(
                    `Hi Ekora Export Desk! Please share a landed air freight quote to ${exportCountry} for ${quantity} x ${productName || "Wholesale Item"} (ID: ${productId || ""}${selectedVariant ? `, Option: ${selectedVariant.size}` : ""}).`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackWhatsAppClick({
                      location: "pdp_export_quote",
                      productId: productId || "",
                      productName: productName || "",
                      category: category || "",
                      customIntent: `export_quote_${exportCountry}`,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 bg-[#25D366] hover:bg-[#20ba59] text-white px-3.5 py-2 text-[11px] uppercase tracking-wider font-semibold min-h-[40px] shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Freight Quote</span>
                </a>
                <a
                  href={`mailto:ekorabazaar@gmail.com?subject=${encodeURIComponent(
                    `Export Freight Quote Request: ${productName || "Product"} to ${exportCountry}`
                  )}&body=${encodeURIComponent(
                    `Destination Country: ${exportCountry}\nProduct: ${productName || ""} (ID: ${productId || ""})\nOption: ${selectedVariant?.size || "Standard"}\nQuantity: ${quantity}\n\nPlease share air freight cost and proforma invoice.`
                  )}`}
                  className="inline-flex items-center justify-center gap-1.5 bg-white border border-stone-300 hover:border-stone-900 text-stone-800 px-3 py-2 text-[11px] uppercase tracking-wider font-semibold min-h-[40px] shrink-0"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="text-red-700 text-xs font-sans bg-red-50 p-2.5 border border-red-200">
            {errorMsg}
          </div>
        )}

        {/* 5. PRIMARY ACTION BUTTONS: ADD TO CART & BUY NOW / OUT OF STOCK */}
        <div className="space-y-2.5 pt-1" ref={ctaRef}>
          {!effectiveAvailable && (() => {
            const avail = resolveAvailabilityMeta({
              id: productId,
              category,
              inStock: effectiveAvailable,
              isQuoteOnly: isQuoteOnlyEffective,
              price: displayPrice,
            });
            return (
              <div className={`mb-2 p-3.5 border rounded-none flex flex-col gap-1 shadow-sm ${avail.badgeClass}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans font-bold text-xs uppercase tracking-wider">
                    {avail.label}
                  </span>
                  <span className="text-[10px] font-sans uppercase tracking-widest font-semibold opacity-85 px-2 py-0.5 border border-current/25">
                    {avail.isQuoteFlow ? "Enquire" : "Unavailable"}
                  </span>
                </div>
                <span className="text-[11px] font-sans opacity-90 leading-snug">
                  {avail.reason}
                </span>
              </div>
            );
          })()}

          {!effectiveAvailable ? (
            <>
              <button
                type="button"
                disabled={true}
                className="w-full bg-stone-200 border border-stone-300 text-stone-400 text-xs uppercase tracking-[0.2em] font-semibold py-4 rounded-none cursor-not-allowed flex items-center justify-center gap-2 min-h-[48px] select-none"
                aria-disabled="true"
              >
                <ShoppingCart className="w-4 h-4 text-stone-400" />
                <span>{resolveAvailabilityMeta({ id: productId, category, inStock: effectiveAvailable, isQuoteOnly: isQuoteOnlyEffective, price: displayPrice }).label}</span>
              </button>

              <button
                type="button"
                disabled={true}
                className="w-full border border-stone-300 bg-stone-100 text-stone-400 text-xs uppercase tracking-[0.18em] font-semibold py-3.5 rounded-none cursor-not-allowed flex items-center justify-center gap-2 min-h-[48px] select-none"
                aria-disabled="true"
              >
                <span>Buy Now (Unavailable)</span>
              </button>

              <a
                href={`https://wa.me/919041500605?text=${encodeURIComponent(`Hi Ekora Team, I would like to inquire about restock timeline for: ${productName || 'Wholesale Product'} (ID: ${productId || ''})`)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick({
                  location: 'pdp_quote',
                  productId: productId || '',
                  productName: productName || '',
                  category: category || '',
                  customIntent: 'out_of_stock_inquiry'
                })}
                className="w-full bg-[#25D366] hover:bg-[#20ba59] text-white text-xs uppercase tracking-[0.18em] font-semibold py-3.5 rounded-none transition-colors duration-200 flex items-center justify-center gap-2 min-h-[48px] shadow-sm font-sans"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Inquire Restock via WhatsApp</span>
              </a>
            </>
          ) : isQuoteOnlyEffective ? (
            <a
              href={`https://wa.me/919041500605?text=${encodeURIComponent(`Hi Ekora Team, I would like to request a wholesale quotation for: ${productName || 'Wholesale Product'} (ID: ${productId || ''})`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({
                location: 'pdp_quote',
                productId: productId || '',
                productName: productName || '',
                category: category || '',
                customIntent: 'wholesale_quote'
              })}
              className="w-full bg-stone-900 hover:bg-black text-white text-xs uppercase tracking-[0.2em] font-semibold py-4 rounded-none transition-colors duration-200 flex items-center justify-center gap-2 min-h-[48px]"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>Request Wholesale Quotation</span>
            </a>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleAction('cart')}
                disabled={isProcessing}
                className="w-full bg-stone-900 hover:bg-black text-white text-xs uppercase tracking-[0.2em] font-semibold py-4 rounded-none transition-colors duration-200 flex items-center justify-center gap-2 disabled:opacity-75 shadow-xs min-h-[48px]"
              >
                {isAddingToCart ? <Loader2 className="w-4 h-4 animate-spin" /> : (isAddedSuccess ? <Check className="w-4 h-4 text-emerald-400" /> : <ShoppingCart className="w-4 h-4" />)}
                <span>{isAddingToCart ? "Adding to Cart..." : (isAddedSuccess ? "Added ✓" : "Add to Cart")}</span>
              </button>

              <button
                type="button"
                onClick={() => handleAction('buy_now')}
                disabled={isProcessing}
                className="w-full border border-stone-900 bg-brand-orange text-stone-50 hover:bg-brand-terracotta text-xs uppercase tracking-[0.18em] font-semibold py-3.5 rounded-none transition-colors duration-200 flex items-center justify-center gap-2 disabled:opacity-75 min-h-[48px]"
              >
                {isBuyingNow ? <Loader2 className="w-4 h-4 animate-spin" /> : "Buy Now"}
              </button>
            </>
          )}
        </div>

        {/* 6. POSITIVE RISK-REVERSAL & TRUST LINES DIRECTLY BENEATH CTAS */}
        <div className="pt-3 border-t border-stone-200 space-y-2 text-[11px] font-sans text-stone-600">
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <strong className="text-stone-900">Leak-Proof Packaging Guarantee:</strong> Free transit damage replacement within 48h (keep uncut unboxing video). <a href="#returns-policy" className="text-stone-900 underline font-medium">Policy &rarr;</a>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-800 shrink-0 mt-0.5" />
            <div>
              <strong className="text-stone-900">Batch COA Included &bull; 18% GST Invoice:</strong> Verified purity dossiers &amp; Input Tax Credit (ITC) invoice on every domestic order.
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CreditCard className="w-3.5 h-3.5 text-stone-800 shrink-0 mt-0.5" />
            <div>
              <strong className="text-stone-900">Secure Prepaid Dispatch:</strong> UPI, Cards, NetBanking &amp; International Cards (Export orders quoted prior to payment).
            </div>
          </div>
        </div>
      </div>

      {/* 7. STICKY BOTTOM ACTION BAR (Appears only when main buttons scroll out of view) */}
      {showStickyBar && (
        <div
          className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-stone-200 p-3 z-40 flex items-center justify-between shadow-[0_-4px_10px_-2px_rgba(0,0,0,0.08)]"
          style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="flex flex-col pr-2">
            <span className="text-[9px] uppercase tracking-wider text-stone-500 font-sans truncate max-w-[140px]">
              {currentUnitLabel ? `${currentUnitLabel} • ` : (selectedColor ? `${selectedColor} • ` : "")}Qty: {quantity}
            </span>
            <span className="text-base font-sans font-bold text-stone-900">
              {isQuoteOnlyEffective ? "Price on Request" : `₹${subtotal.toLocaleString()}`}
            </span>
          </div>
          {!effectiveAvailable ? (
            <div className="flex gap-2 items-center">
              <span className="bg-red-600 text-white px-2.5 py-2 text-[10px] font-sans font-bold uppercase tracking-wider border border-red-700 flex items-center gap-1.5 shrink-0 shadow-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse"></span>
                Out of Stock
              </span>
              <button
                type="button"
                disabled={true}
                className="bg-stone-200 text-stone-400 px-3 py-2 text-xs uppercase tracking-wider font-sans font-semibold flex items-center justify-center min-h-[44px] cursor-not-allowed border border-stone-300 select-none"
                aria-disabled="true"
              >
                Add to Cart
              </button>
              <a
                href={`https://wa.me/919041500605?text=${encodeURIComponent(`Hi Ekora Team, I would like to inquire about restock timeline for: ${productName || 'Wholesale Product'} (ID: ${productId || ''})`)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick({
                  location: 'pdp_quote_sticky',
                  productId: productId || '',
                  productName: productName || '',
                  category: category || '',
                  customIntent: 'out_of_stock_inquiry'
                })}
                className="bg-[#25D366] hover:bg-[#20ba59] text-white px-3 py-2 text-xs uppercase tracking-wider font-sans font-semibold flex items-center justify-center min-h-[44px] gap-1.5 shadow-xs"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Inquire</span>
              </a>
            </div>
          ) : isQuoteOnlyEffective ? (
            <a
              href={`https://wa.me/919041500605?text=${encodeURIComponent(`Hi Ekora Team, I would like to request a wholesale quotation for: ${productName || 'Wholesale Product'} (ID: ${productId || ''})`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({
                location: 'pdp_quote_sticky',
                productId: productId || '',
                productName: productName || '',
                category: category || '',
                customIntent: 'wholesale_quote'
              })}
              className="bg-stone-900 text-stone-50 px-4 py-3 text-xs uppercase tracking-wider font-sans font-semibold flex items-center justify-center min-h-[44px]"
            >
              Request Quote
            </a>
          ) : (
            <div className="flex gap-2 items-center">
              <button
                type="button"
                onClick={() => handleAction('cart')}
                disabled={isProcessing}
                className="bg-stone-900 text-stone-50 px-4 py-3 text-xs uppercase tracking-wider font-sans font-semibold flex items-center justify-center min-h-[44px]"
              >
                {isAddedSuccess ? "Added ✓" : "Add to Cart"}
              </button>
              <button
                type="button"
                onClick={() => handleAction('buy_now')}
                disabled={isProcessing}
                className="bg-brand-orange text-stone-50 px-4 py-3 text-xs uppercase tracking-wider font-sans font-semibold flex items-center justify-center min-h-[44px]"
              >
                {isBuyingNow ? <Loader2 className="w-4 h-4 animate-spin" /> : "Buy Now"}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
