"use client";

import { Droplet, Flame, Sparkles, ShieldCheck } from "lucide-react";
import { formatPricePerStandardUnit } from "@/lib/variants";
import { extractFragranceFamilies, extractReferenceHouse } from "@/lib/fine-fragrances";

interface Props {
  product: {
    category: string;
    fragranceNotes?: any;
    usageLevels?: any;
    name: string;
    packagingUnit?: string | null;
    price?: number;
    moq?: number;
    tags?: string[];
  };
}

export default function ProductKeySpecs({ product }: Props) {
  const lowerCat = product.category.toLowerCase();
  const isFragranceOrOil =
    lowerCat.includes("fragrance") ||
    lowerCat.includes("essential") ||
    lowerCat.includes("scent");
  const isReadyToUseBase =
    lowerCat.includes("scented reed diffuser base") ||
    lowerCat.includes("car diffuser base") ||
    lowerCat.includes("ready-to-use attar");
  const isFineFragrance = lowerCat === "fine fragrances";
  const isRawPerfumeBase = lowerCat === "perfume bases";
  const showRawFragranceDosageTable = isFragranceOrOil && !isReadyToUseBase && !isRawPerfumeBase && !isFineFragrance;
  const isFlammableSolvent =
    isRawPerfumeBase &&
    (product.name.toLowerCase().includes("alcohol") || product.name.toLowerCase().includes("ethanol"));

  // 1. Scent Notes
  let scentNotesText = "Natural craft formulation grade aroma";
  if (product.fragranceNotes) {
    const top = Array.isArray(product.fragranceNotes.top) ? product.fragranceNotes.top.join(", ") : product.fragranceNotes.top;
    const heart = Array.isArray(product.fragranceNotes.heart) ? product.fragranceNotes.heart.join(", ") : product.fragranceNotes.heart;
    const base = Array.isArray(product.fragranceNotes.base) ? product.fragranceNotes.base.join(", ") : product.fragranceNotes.base;
    scentNotesText = [top && `Top: ${top}`, heart && `Heart: ${heart}`, base && `Base: ${base}`].filter(Boolean).join(" • ");
  } else if (isFineFragrance) {
    scentNotesText = "Concentrated Fine Fragrance Oil (EDP, EDT, Roll-On Attar & Personal Care Grade)";
  } else if (isRawPerfumeBase) {
    scentNotesText = "Neutral / Unscented ready-to-blend carrier base";
  } else if (isFragranceOrOil) {
    if (lowerCat.includes("essential")) {
      scentNotesText = "100% Pure Botanical Essential Oil • Batch Tested GC-MS Verified";
    } else {
      scentNotesText = "Premium Concentrated Aroma Compound • IFRA 50th Standards Compliant";
    }
  } else if (lowerCat.includes("wax")) {
    scentNotesText = "Neutral / Unscented natural base wax (compatible with all oil-soluble fragrances)";
  } else if (lowerCat.includes("mould") || lowerCat.includes("mold")) {
    scentNotesText = "Flexible studio silicone / casting cavity (check SKU listing for culinary suitability)";
  } else {
    scentNotesText = "Standard studio craft formulation profile";
  }

  // 2. Usage Rate
  let usageRateText = "Standard formulation guidelines";
  if (product.usageLevels && typeof product.usageLevels === "object") {
    usageRateText = Object.entries(product.usageLevels)
      .slice(0, 3)
      .map(([k, v]) => `${k}: ${v}`)
      .join(" • ");
  } else if (isReadyToUseBase) {
    if (lowerCat.includes("scented reed")) {
      usageRateText = "Ready to use — pour directly into your glass diffuser bottle and insert rattan or fibre reed sticks";
    } else if (lowerCat.includes("car diffuser")) {
      usageRateText = "Ready to use — fill directly into hanging wooden-cap car diffuser bottles and invert briefly to diffuse";
    } else {
      usageRateText = "Ready to use — fill directly into roll-on vials or apply lightly on pulse points";
    }
  } else if (isFineFragrance) {
    usageRateText = "EDP: 15–25% • EDT: 8–15% • Roll-On Attars: 15–30% in Attar Base • Pair with Ekora Perfume Bases";
  } else if (isRawPerfumeBase) {
    usageRateText = "Just add fragrance oil (no complex compounding needed). Contact us on WhatsApp for custom formulations";
  } else if (isFragranceOrOil) {
    usageRateText = "Candles: 6–10% • Soap: 2–3% • Diffusers: 15–20% (See Dosage Table below)";
  } else if (lowerCat.includes("wax")) {
    usageRateText = "100% pure or blend up to 30% with botanical waxes";
  } else if (lowerCat.includes("pigment") || lowerCat.includes("mica")) {
    usageRateText = "0.1% to 1% by weight for deep, vibrant opacity";
  } else {
    usageRateText = "As per batch formulation requirement";
  }

  // 3. Flash Point
  let flashPointText = "> 93°C / 200°F (High flash point candle & wax melt safe; prevents flash off during pouring)";
  if (isFlammableSolvent) {
    flashPointText = "Flammable liquid — keep away from open flames, heat sources, and sparks; use only in cold blending";
  } else if (isReadyToUseBase) {
    flashPointText = "Ambient flameless fragrance use — keep tightly capped away from direct flame and high heat";
  } else if (lowerCat.includes("essential")) {
    flashPointText = "Varies by botanical distillate (~45°C–55°C for citrus, 75°C+ for woody/resin oils; check batch SDS)";
  } else if (!isFragranceOrOil && !lowerCat.includes("wax")) {
    flashPointText = "Non-combustible under standard ambient studio processing";
  }

  // 4. Shelf Life — only state shelf life for consumable formulations/oils/waxes, not durable moulds or hardware
  const isMouldOrHardware =
    lowerCat.includes("mould") ||
    lowerCat.includes("mold") ||
    lowerCat.includes("jar") ||
    lowerCat.includes("bottle") ||
    lowerCat.includes("container") ||
    lowerCat.includes("tin") ||
    lowerCat.includes("equipment") ||
    lowerCat.includes("tool") ||
    lowerCat.includes("box") ||
    lowerCat.includes("pouch") ||
    lowerCat.includes("wick");
  const shelfLifeText = isMouldOrHardware
    ? null
    : "Check batch label for manufacturing & expiry date (store sealed away from UV & moisture)";

  // 5. Storage
  let storageText = "Store in original amber glass / HDPE container at 15°C–25°C away from direct sunlight & heat.";
  if (product.category.toLowerCase().includes("mould") || product.category.toLowerCase().includes("mold")) {
    storageText = "Wash with mild soapy warm water. Store flat on level surface away from sharp objects and UV.";
  } else if (product.category.toLowerCase().includes("wax")) {
    storageText = "Store slabs/pellets in a cool, ventilated dry area below 25°C away from direct heat.";
  }

  const appTags = Array.isArray(product.tags)
    ? Array.from(
        new Set(
          product.tags
            .filter((t) => String(t).startsWith("app:") || String(t).startsWith("suitable-for:"))
            .map((t) => {
              const s = String(t);
              if (s.startsWith("app:")) {
                return s
                  .slice(4)
                  .replace(/-/g, " ")
                  .replace(/\b\w/g, (c) => c.toUpperCase());
              }
              return s.slice("suitable-for:".length);
            })
        )
      ).slice(0, 6)
    : [];

  const pricePerStd =
    typeof product.price === "number" && product.price > 0 && product.packagingUnit
      ? formatPricePerStandardUnit(product.price, product.packagingUnit)
      : null;

  const refHouse = isFineFragrance ? extractReferenceHouse(product) : null;
  const fragranceFamilies = isFineFragrance || isFragranceOrOil ? extractFragranceFamilies(product) : [];

  const rows = [
    ...(product.packagingUnit
      ? [
          {
            label: "Pack Unit & Basis",
            value: pricePerStd ? `${product.packagingUnit} (Approx. ${pricePerStd})` : product.packagingUnit,
          },
        ]
      : []),
    ...(Number(product.moq || 0) > 1
      ? [{ label: "Minimum Order (MOQ)", value: `${product.moq} units per order` }]
      : []),
    ...(refHouse
      ? [{ label: "Reference Profile", value: `Inspired by ${refHouse} (Independent Concentrate — Non-Affiliated)` }]
      : []),
    ...(fragranceFamilies.length > 0
      ? [{ label: "Olfactive Families", value: fragranceFamilies.join(" • ") }]
      : []),
    ...(appTags.length > 0
      ? [{ label: "Suitable Applications", value: appTags.join(" • ") }]
      : []),
    { label: "Material / Notes", value: scentNotesText },
    { label: "Recommended Usage", value: usageRateText },
    { label: "Flash Point", value: flashPointText },
    ...(shelfLifeText ? [{ label: "Shelf Life", value: shelfLifeText }] : []),
    { label: "Studio Storage", value: storageText },
  ];

  // Fragrance dosage table data
  const dosageRows = [
    {
      application: "Soy & Vegetable Wax Candles",
      suggested: "6% – 10%",
      maxLimit: "10% (100g/kg)",
      notes: "Add at 65°C–70°C; stir slowly for 2 minutes for optimal hot throw.",
    },
    {
      application: "Melt & Pour (M&P) Soap Bases",
      suggested: "1% – 3%",
      maxLimit: "3% (30g/kg)",
      notes: "Add after melting base right before pouring to prevent haze.",
    },
    {
      application: "Cold Process (CP) Soap",
      suggested: "2% – 4%",
      maxLimit: "5% (50g/kg)",
      notes: "Formulated for minimal acceleration, ricing, or discoloration.",
    },
    {
      application: "Reed Diffusers & Room Sprays",
      suggested: "15% – 25%",
      maxLimit: "25% (250g/kg)",
      notes: "Compatible with DPM, MMB, Augeo, or cosmetic ethanol solvents.",
    },
    {
      application: "Body Lotions & Butters",
      suggested: "0.5% – 1.5%",
      maxLimit: "2% (20g/kg)",
      notes: "IFRA Category 5 skin-safe compliant for leave-on formulations.",
    },
    {
      application: "Wax Melts & Scented Tarts",
      suggested: "8% – 12%",
      maxLimit: "12% (120g/kg)",
      notes: "High scent loading for powerful flameless room diffusion.",
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Main Technical Specs Card */}
      <div className="border border-stone-200 bg-white overflow-hidden shadow-2xs">
        <div className="bg-stone-50/80 px-4 py-3 border-b border-stone-200 flex items-center justify-between">
          <h3 className="text-xs uppercase tracking-[0.18em] font-sans font-bold text-stone-900">
            Key Technical Specifications
          </h3>
          <span className="text-[11px] text-stone-500 font-sans uppercase">
            Studio Reference
          </span>
        </div>
        <div className="divide-y divide-stone-100 text-xs sm:text-sm font-sans">
          {rows.map((row, idx) => (
            <div key={idx} className="flex flex-col sm:flex-row sm:items-center px-4 py-3 gap-1 sm:gap-4 hover:bg-stone-50/40 transition-colors">
              <span className="w-44 shrink-0 text-stone-500 font-medium text-xs uppercase tracking-wider">
                {row.label}
              </span>
              <span className="text-stone-800 font-normal leading-relaxed">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Fragrance Intensity & Tabular Dosage Guide (Only for Raw Fragrances & Oils) */}
      {showRawFragranceDosageTable && (
        <div className="border border-amber-200/80 bg-white rounded-lg overflow-hidden shadow-xs">
          {/* Header with Intensity Indicator */}
          <div className="bg-[#FAF7F2] px-4 py-3 border-b border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Droplet className="w-4 h-4 text-amber-700" />
              <h3 className="text-xs sm:text-sm uppercase tracking-[0.14em] font-sans font-bold text-stone-900">
                Fragrance Intensity &amp; Formulation Dosage Guide
              </h3>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-xs font-medium text-stone-600">
                Typical usage guidance — throw varies by wax, wick &amp; oil load
              </span>
            </div>
          </div>

          {/* Tabular Dosage Guide */}
          <div className="p-4">
            <p className="text-xs sm:text-sm text-stone-600 mb-3 leading-relaxed">
              Formulation dosage guidelines tested for optimal cold/hot scent throw without sweating or compromising wax and soap stability:
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm font-sans">
                <thead>
                  <tr className="bg-stone-100 text-stone-800 border-b border-stone-200">
                    <th className="py-2.5 px-3 font-bold uppercase tracking-wider text-[11px]">Craft Application</th>
                    <th className="py-2.5 px-3 font-bold uppercase tracking-wider text-[11px]">Suggested Usage (%)</th>
                    <th className="py-2.5 px-3 font-bold uppercase tracking-wider text-[11px] hidden sm:table-cell">Max Safe Limit</th>
                    <th className="py-2.5 px-3 font-bold uppercase tracking-wider text-[11px]">Studio Formulation Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {dosageRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-amber-50/40 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-stone-900">{row.application}</td>
                      <td className="py-2.5 px-3 font-bold text-amber-800 whitespace-nowrap">{row.suggested}</td>
                      <td className="py-2.5 px-3 text-stone-600 hidden sm:table-cell whitespace-nowrap">{row.maxLimit}</td>
                      <td className="py-2.5 px-3 text-stone-600 leading-snug">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 pt-3 border-t border-stone-100 flex items-center gap-2 text-xs text-stone-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Complies with IFRA 50th amendment guidelines. Batch COA and IFRA certificates available on request.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
