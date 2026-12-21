"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { MotionConfig, motion, AnimatePresence } from "framer-motion";
import { Check, Package, ShoppingBag, Sparkles, ArrowRight } from "lucide-react";
import type {
  BusinessKitBundle,
  CraftDiscipline,
  QuestBaseItem,
  QuestColourItem,
  QuestOilItem,
  QuestVesselItem,
  ScentFamilyKey,
  ScentQuestCatalog,
} from "@/lib/scent-quest-catalog";
import { addItemsToCart } from "@/lib/cart-actions";

type SlotKey = "base" | "scent" | "colour" | "label";

interface SelectedColour extends QuestColourItem {
  selectedPackIdx: number;
}

interface SavedBlendEntry {
  code: string;
  craft: CraftDiscipline;
  customLabel: string;
  baseName: string;
  scentName: string;
  colourName: string;
  labelName: string;
  savedAt?: string;
}

const FAMILIES: Record<ScentFamilyKey, { label: string; tagline: string; color: string; softBg: string }> = {
  woody: { label: "Woody", tagline: "Cedar, sandalwood, warm spice", color: "#A3521D", softBg: "rgba(163, 82, 29, 0.10)" },
  fresh: { label: "Fresh", tagline: "Citrus, sea salt, crushed mint", color: "#0F766E", softBg: "rgba(15, 118, 110, 0.10)" },
  floral: { label: "Floral", tagline: "Rose, mogra, lavender, jasmine", color: "#B83B5E", softBg: "rgba(184, 59, 94, 0.10)" },
  sweet: { label: "Sweet", tagline: "Espresso, berry, vanilla, honey", color: "#C46B2D", softBg: "rgba(196, 107, 45, 0.10)" },
};

const CRAFTS: Record<CraftDiscipline, { label: string; mask: number; loadPct: number; batchG: number; catLabel: string; hint: string }> = {
  candle: { label: "Candle", mask: 1, loadPct: 8, batchG: 500, catLabel: "Candle Waxes & Additives", hint: "Candle & essential oils + dyes & micas" },
  soap: { label: "Soap", mask: 2, loadPct: 2, batchG: 500, catLabel: "Artisan Soap Bases", hint: "Cosmetic-safe fragrances & micas only" },
  perfume: { label: "Perfume", mask: 4, loadPct: 18, batchG: 100, catLabel: "Perfume Bases & Carriers", hint: "Skin-safe fragrances & cosmetic micas only" },
};

const STEPS: { key: SlotKey; num: string; title: string }[] = [
  { key: "base", num: "01", title: "Base" },
  { key: "scent", num: "02", title: "Scent" },
  { key: "colour", num: "03", title: "Colour" },
  { key: "label", num: "04", title: "Vessel" },
];

const STORAGE_SAVED_KEY = "ekora_scent_quest_saved_v2";

function blendHex(hexA: string, hexB: string, weightB = 0.72): string {
  const parse = (h: string) => {
    const clean = h.startsWith("#") && h.length === 7 ? h : "#EFE8DC";
    return [parseInt(clean.slice(1, 3), 16), parseInt(clean.slice(3, 5), 16), parseInt(clean.slice(5, 7), 16)];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  return `#${[
    Math.round(r1 * (1 - weightB) + r2 * weightB),
    Math.round(g1 * (1 - weightB) + g2 * weightB),
    Math.round(b1 * (1 - weightB) + b2 * weightB),
  ]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}

function FamilyCrest({ family }: { family: ScentFamilyKey }) {
  if (family === "woody") {
    return (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5.5" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    );
  }
  if (family === "fresh") {
    return (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M3 9c2.5-2 4.5-2 7 0s4.5 2 7 0 3.5-1 4 0" />
        <path d="M3 15c2.5-2 4.5-2 7 0s4.5 2 7 0 3.5-1 4 0" />
      </svg>
    );
  }
  if (family === "floral") {
    return (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M12 12c0-3.5 2.5-6 5.5-6 0 3-2 5.5-5.5 6zM12 12c0-3.5-2.5-6-5.5-6 0 3 2 5.5 5.5 6zM12 12c3.5 0 6 2.5 6 5.5-3 0-5.5-2-6-5.5zM12 12c-3.5 0-6 2.5-6 5.5 3 0 5.5-2 6-5.5z" />
        <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M12 3l5 3v6l-5 3-5-3V6l5-3z" />
      <path d="M12 15v6M7 18l5 3 5-3" />
    </svg>
  );
}

function VesselPreviewSVG({
  craft,
  base,
  scent,
  colour,
  vessel,
  customLabel,
  accent,
  isComplete,
  reduceMotion,
}: {
  craft: CraftDiscipline;
  base: QuestBaseItem | null;
  scent: QuestOilItem | null;
  colour: SelectedColour | null;
  vessel: QuestVesselItem | null;
  customLabel: string;
  accent: string;
  isComplete: boolean;
  reduceMotion: boolean;
}) {
  const baseHex = base ? base.hex : craft === "perfume" ? "#EAD7AC" : "#EFE8DC";
  const activePack = colour ? colour.packs[colour.selectedPackIdx || 0] : null;
  const hasAddedPigment = Boolean(colour && activePack && activePack.price > 0);
  const pigmentHex = hasAddedPigment && colour ? colour.hex : "#FFFFFF";
  const finalHex = hasAddedPigment && colour ? blendHex(baseHex, colour.hex, 0.72) : baseHex;

  const hasBase = Boolean(base);
  const hasScent = Boolean(scent);
  const labelText = (
    customLabel.trim() ||
    (scent ? scent.name : base ? base.name.replace(/Soap Base|Wax/gi, "").trim() : "EKORA STUDIO")
  ).toUpperCase();
  const subLabel = scent
    ? `${FAMILIES[scent.family].label.toUpperCase()} · ${CRAFTS[craft].loadPct}% LOAD`
    : base
      ? `${base.finish.toUpperCase()} BASE`
      : "APOTHECARY DRAFT";

  if (craft === "candle") {
    const waxHeight = hasBase ? (hasScent ? 104 : 88) : 14;
    const waxY = 176 - waxHeight;
    return (
      <svg viewBox="0 0 260 210" className="w-52 h-44 overflow-visible" aria-label="Interactive candle vessel preview">
        <defs>
          <clipPath id="sqJarInnerClip">
            <rect x="64" y="54" width="132" height="126" rx="14" />
          </clipPath>
        </defs>
        <ellipse cx="130" cy="192" rx="76" ry="8" fill="#181715" opacity="0.10" />
        <line x1="130" y1="36" x2="130" y2="70" stroke="#4A4742" strokeWidth="2.5" strokeLinecap="round" />
        {isComplete && (
          <motion.g
            animate={reduceMotion ? undefined : { scale: [1, 1.05, 1], rotate: [-1, 2, -1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "130px 34px" }}
          >
            <ellipse cx="130" cy="24" rx="14" ry="18" fill={accent} opacity="0.20" />
            <path d="M130 8 C137 18 139 26 130 34 C121 26 123 18 130 8 Z" fill="#E07A2F" />
            <path d="M130 15 C134 21 134 27 130 32 C126 27 126 21 130 15 Z" fill="#FDE08D" />
          </motion.g>
        )}
        <rect x="60" y="50" width="140" height="134" rx="16" fill="#FFFFFF" fillOpacity="0.65" stroke="#181715" strokeWidth="2" />
        <g clipPath="url(#sqJarInnerClip)">
          <rect x="60" y={waxY} width="140" height={waxHeight + 10} fill={finalHex} fillOpacity={base?.finish === "clear" && !hasAddedPigment ? 0.55 : 0.96} style={{ transition: "all 400ms cubic-bezier(0.22,1,0.36,1)" }} />
          {hasBase && <ellipse cx="130" cy={waxY} rx="68" ry="8" fill="#FFFFFF" fillOpacity="0.28" />}
          {hasAddedPigment && <path d={`M70 ${waxY + 28} Q115 ${waxY + 14} 145 ${waxY + 32} T190 ${waxY + 22}`} fill="none" stroke={pigmentHex} strokeOpacity="0.65" strokeWidth="5" strokeLinecap="round" />}
        </g>
        <ellipse cx="130" cy="52" rx="68" ry="7" fill="none" stroke="#181715" strokeWidth="1.6" />
        <g opacity={vessel || hasScent || customLabel ? 1 : 0.55}>
          <rect x="76" y="96" width="108" height="62" rx="6" fill="#FAF8F5" stroke="#181715" strokeWidth="1.5" />
          <rect x="80" y="100" width="100" height="54" rx="4" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="2 2" />
          <text x="130" y="114" textAnchor="middle" fontSize="7" fontFamily="ui-monospace, monospace" fill="#78746D" letterSpacing="1.4">EKORA APOTHECARY</text>
          <text x="130" y="131" textAnchor="middle" fontSize="10.5" fontWeight="700" fontFamily="Georgia, serif" fill="#181715">{labelText.slice(0, 15)}</text>
          <text x="130" y="146" textAnchor="middle" fontSize="7" fontFamily="ui-monospace, monospace" fill={accent} fontWeight="700">{subLabel}</text>
        </g>
      </svg>
    );
  }

  if (craft === "soap") {
    const opacity = !hasBase ? 0.9 : base?.finish === "clear" && !hasAddedPigment ? 0.55 : base?.finish === "translucent" && !hasAddedPigment ? 0.85 : 0.98;
    const swirlColor = hasAddedPigment ? pigmentHex : hasBase ? "#FFFFFF" : accent;
    return (
      <svg viewBox="0 0 260 210" className="w-52 h-44 overflow-visible" aria-label="Interactive soap bar preview">
        <ellipse cx="130" cy="184" rx="82" ry="9" fill="#181715" opacity="0.12" />
        <rect x="48" y="64" width="164" height="106" rx="22" fill={finalHex} fillOpacity={opacity} stroke="#181715" strokeWidth="2" />
        <rect x="48" y="54" width="164" height="96" rx="22" fill={finalHex} fillOpacity={opacity} stroke="#181715" strokeWidth="2" />
        <path d="M62 88 Q105 70 140 94 T198 84" fill="none" stroke={swirlColor} strokeWidth={hasAddedPigment ? 6 : 3} strokeOpacity={hasAddedPigment ? 0.72 : 0.32} strokeLinecap="round" />
        <rect x="92" y="52" width="76" height="102" rx="4" fill="#FAF8F5" stroke="#181715" strokeWidth="1.5" />
        <line x1="98" y1="58" x2="98" y2="148" stroke={accent} strokeWidth="1.2" />
        <line x1="162" y1="58" x2="162" y2="148" stroke={accent} strokeWidth="1.2" />
        <text x="130" y="86" textAnchor="middle" fontSize="6.8" fontFamily="ui-monospace, monospace" fill="#78746D" letterSpacing="1.1">ARTISAN SOAP</text>
        <text x="130" y="106" textAnchor="middle" fontSize="9.5" fontWeight="700" fontFamily="Georgia, serif" fill="#181715">{labelText.slice(0, 11)}</text>
        <text x="130" y="122" textAnchor="middle" fontSize="6.8" fontFamily="ui-monospace, monospace" fill={accent} fontWeight="700">{subLabel.slice(0, 16)}</text>
      </svg>
    );
  }

  const liquidH = hasBase ? (hasScent ? 88 : 66) : 14;
  const liquidY = 178 - liquidH;
  return (
    <svg viewBox="0 0 260 210" className="w-52 h-44 overflow-visible" aria-label="Interactive perfume bottle preview">
      <defs>
        <clipPath id="sqFlaconClip">
          <rect x="78" y="66" width="104" height="114" rx="18" />
        </clipPath>
      </defs>
      <ellipse cx="130" cy="190" rx="58" ry="7" fill="#181715" opacity="0.10" />
      <rect x="112" y="24" width="36" height="28" rx="4" fill="#8C734B" stroke="#181715" strokeWidth="1.8" />
      <rect x="116" y="52" width="28" height="12" fill="#D6C7AE" stroke="#181715" strokeWidth="1.6" />
      <rect x="74" y="62" width="112" height="122" rx="20" fill="#FFFFFF" fillOpacity="0.7" stroke="#181715" strokeWidth="2" />
      <g clipPath="url(#sqFlaconClip)">
        <rect x="74" y={liquidY} width="112" height={liquidH + 8} fill={finalHex} fillOpacity={0.85} style={{ transition: "all 420ms ease" }} />
        <line x1="130" y1="62" x2="130" y2="176" stroke="#181715" strokeOpacity="0.22" strokeWidth="2" />
      </g>
      <rect x="88" y="92" width="84" height="62" rx="6" fill="#FAF8F5" stroke="#181715" strokeWidth="1.5" />
      <text x="130" y="108" textAnchor="middle" fontSize="7" fontFamily="ui-monospace, monospace" fill="#78746D">EKORA ATELIER</text>
      <text x="130" y="125" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="Georgia, serif" fill="#181715">{labelText.slice(0, 12)}</text>
      <text x="130" y="140" textAnchor="middle" fontSize="6.8" fontFamily="ui-monospace, monospace" fill={accent} fontWeight="700">{subLabel.slice(0, 15)}</text>
    </svg>
  );
}

export default function ScentQuestWorkbench({
  catalog,
  businessKits,
}: {
  catalog: ScentQuestCatalog;
  businessKits: BusinessKitBundle[];
}) {
  const [craft, setCraft] = useState<CraftDiscipline>("candle");
  const [activeStep, setActiveStep] = useState<SlotKey>("base");
  const [family, setFamily] = useState<ScentFamilyKey>("woody");
  const [slotQuery, setSlotQuery] = useState<Record<SlotKey, string>>({ base: "", scent: "", colour: "", label: "" });
  const [customLabel, setCustomLabel] = useState("");
  const [dripColor, setDripColor] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null);
  const [retrieveOpen, setRetrieveOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [savedBlends, setSavedBlends] = useState<SavedBlendEntry[]>([]);
  const [selectedBase, setSelectedBase] = useState<QuestBaseItem | null>(null);
  const [selectedScent, setSelectedScent] = useState<QuestOilItem | null>(null);
  const [selectedColour, setSelectedColour] = useState<SelectedColour | null>(null);
  const [selectedVessel, setSelectedVessel] = useState<QuestVesselItem | null>(null);

  const accent = useMemo(() => {
    if (selectedScent) return FAMILIES[selectedScent.family].color;
    if (activeStep === "scent") return FAMILIES[family].color;
    return "#8C734B";
  }, [selectedScent, activeStep, family]);

  const colourPrice = selectedColour ? selectedColour.packs[selectedColour.selectedPackIdx || 0]?.price || 0 : 0;
  const filledCount = [selectedBase, selectedScent, selectedColour, selectedVessel].filter(Boolean).length;
  const pct = Math.round((filledCount / 4) * 100);
  const kitTotal = (selectedBase?.price || 0) + (selectedScent?.price || 0) + colourPrice + (selectedVessel?.price || 0);
  const ekoraPoints = Math.floor(kitTotal / 20);
  const craftCfg = CRAFTS[craft];

  const formulaCode = useMemo(() => {
    const cId = selectedColour ? selectedColour.packs[selectedColour.selectedPackIdx || 0]?.variantId || selectedColour.id : "0";
    return `SQ:${craft}:${selectedBase?.id || "0"}:${selectedScent?.id || "0"}:${cId}:${selectedVessel?.id || "0"}`;
  }, [craft, selectedBase, selectedScent, selectedColour, selectedVessel]);

  const triggerDrip = (color: string) => {
    setDripColor(color);
    setTimeout(() => setDripColor(null), 650);
  };

  const activeOptions = useMemo(() => {
    const q = (slotQuery[activeStep] || "").trim().toLowerCase();
    if (activeStep === "base") {
      return catalog.bases.filter((b) => b.craft === craft && (!q || b.name.toLowerCase().includes(q)));
    }
    if (activeStep === "scent") {
      return catalog.oils.filter((o) => {
        if (o.family !== family) return false;
        if ((craft === "soap" || craft === "perfume") && !o.cosmeticSafe) return false;
        return !q || o.name.toLowerCase().includes(q) || o.notes.toLowerCase().includes(q);
      });
    }
    if (activeStep === "colour") {
      return catalog.colours.filter((c) => {
        if (craft === "candle" && !c.forCandle) return false;
        if ((craft === "soap" || craft === "perfume") && !c.forSoap) return false;
        return !q || c.colorName.toLowerCase().includes(q);
      });
    }
    return catalog.vessels.filter((v) => (v.mask & craftCfg.mask) !== 0 && (!q || v.name.toLowerCase().includes(q)));
  }, [activeStep, catalog, craft, craftCfg.mask, family, slotQuery]);

  const visibleOptions = activeOptions.slice(0, 12);

  const handleAddBusinessKit = async (kit: BusinessKitBundle) => {
    setBusyId(kit.id);
    const result = await addItemsToCart(
      kit.items.map((it) => ({
        productId: it.productId,
        quantity: 1,
        variantLabel: it.variantLabel,
        title: it.title,
        basePrice: it.price,
      }))
    );
    setBusyId(null);
    if (result.ok) {
      setDoneId(kit.id);
      setToast(`Added "${kit.title}" (${kit.items.length} real SKUs) to cart!`);
      setTimeout(() => setDoneId((p) => (p === kit.id ? null : p)), 2400);
    } else {
      setToast(result.error || "Unable to add business kit");
    }
  };

  const handleAddCustomBenchToCart = async () => {
    const items = [];
    if (selectedBase) items.push({ productId: selectedBase.id, quantity: 1, variantLabel: selectedBase.pack, title: selectedBase.name, basePrice: selectedBase.price });
    if (selectedScent) items.push({ productId: selectedScent.id, quantity: 1, variantLabel: selectedScent.pack, title: selectedScent.name, basePrice: selectedScent.price });
    if (selectedColour && colourPrice > 0) {
      const pk = selectedColour.packs[selectedColour.selectedPackIdx || 0];
      items.push({ productId: selectedColour.productId, quantity: 1, variantLabel: pk?.size, title: selectedColour.colorName, basePrice: colourPrice });
    }
    if (selectedVessel) items.push({ productId: selectedVessel.id, quantity: 1, variantLabel: selectedVessel.pack, title: selectedVessel.name, basePrice: selectedVessel.price });
    if (items.length === 0) return;
    setBusyId("custom-bench");
    const result = await addItemsToCart(items);
    setBusyId(null);
    if (result.ok) {
      setDoneId("custom-bench");
      setToast(`Added custom formula ${formulaCode} (${items.length} SKUs) to cart!`);
      setTimeout(() => setDoneId((p) => (p === "custom-bench" ? null : p)), 2400);
    } else {
      setToast(result.error || "Unable to add custom kit");
    }
  };

  const loadFormulaCode = (raw: string) => {
    const parts = raw.trim().split(":");
    if (parts.length !== 6 || parts[0].toUpperCase() !== "SQ") return false;
    const [, cRaw, bId, sId, colId, vId] = parts;
    const nextCraft = (["candle", "soap", "perfume"].includes(cRaw) ? cRaw : "candle") as CraftDiscipline;
    setCraft(nextCraft);
    setSelectedBase(catalog.bases.find((x) => x.id === bId) || null);
    const s = catalog.oils.find((x) => x.id === sId) || null;
    setSelectedScent(s);
    if (s) setFamily(s.family);
    const col = catalog.colours.find((x) => x.id === colId || x.packs.some((p) => p.variantId === colId)) || null;
    setSelectedColour(col ? { ...col, selectedPackIdx: 0 } : null);
    setSelectedVessel(catalog.vessels.find((x) => x.id === vId) || null);
    setToast(`Loaded formula ${raw.trim()}`);
    return true;
  };

  const saveBlend = () => {
    if (!selectedBase && !selectedScent) return;
    const entry: SavedBlendEntry = {
      code: formulaCode,
      craft,
      customLabel: customLabel.trim() || selectedScent?.name || "Custom Blend",
      baseName: selectedBase?.name || "—",
      scentName: selectedScent?.name || "—",
      colourName: selectedColour?.colorName || "—",
      labelName: selectedVessel?.name || "—",
      savedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    const next = [entry, ...savedBlends.filter((x) => x.code !== formulaCode)].slice(0, 6);
    setSavedBlends(next);
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(next));
    } catch {}
    setToast(`Saved "${formulaCode}" to this device.`);
  };

  return (
    <MotionConfig reducedMotion="user">
      <section id="scent-quest" className="py-14 md:py-20 bg-[#FAF8F5] scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 md:px-6 space-y-12">
          {/* ── READY-TO-LAUNCH BUSINESS KITS (from Scent Quest) ── */}
          <div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-5 border-b border-[#E8E2D9]">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8C734B]/40 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C734B] mb-3">
                  <Sparkles className="w-3.5 h-3.5" />
                  Scent Quest Business Kits · Real In-Stock SKUs
                </span>
                <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold text-[#181715] m-0">
                  Launch Your Own Brand Kits
                </h2>
                <p className="text-sm sm:text-base text-[#4A4742] mt-2 max-w-2xl">
                  Pre-paired base, fragrance, colour &amp; vessel bundles sourced directly from our live catalogue — add a complete starter line in one click, or customize every slot below.
                </p>
              </div>
              <Link href="/private-label" className="text-xs font-bold uppercase tracking-wider text-[#A8520F] hover:underline shrink-0">
                Scaling past 100 units? Private Label &rarr;
              </Link>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {businessKits.map((kit) => (
                <article
                  key={kit.id}
                  className="rounded-3xl border border-[#E8E2D9] bg-white p-6 flex flex-col hover:border-[#8C734B] transition-colors shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div>
                      <span className="inline-block rounded-full bg-amber-50 border border-amber-200/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#A8520F] mb-2">
                        {kit.badge}
                      </span>
                      <h3 className="font-serif text-xl font-bold text-[#181715] m-0">{kit.title}</h3>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-xl font-bold text-[#181715]">
                        ₹{kit.totalPrice.toLocaleString("en-IN")}
                      </span>
                      <span className="block text-[10px] text-emerald-700 font-semibold">{kit.yieldEstimate}</span>
                    </div>
                  </div>
                  <p className="text-xs text-[#4A4742] mb-4">{kit.tagline}</p>
                  <ul className="space-y-2 mb-5 flex-1">
                    {kit.items.map((it) => (
                      <li key={`${kit.id}-${it.slot}`} className="flex items-center justify-between gap-2 text-xs border-b border-[#F2EFE9] pb-1.5">
                        <span className="truncate text-[#4A4742]">
                          <strong className="text-[#181715]">{it.slot}:</strong> {it.title}
                        </span>
                        <span className="font-mono text-[11px] text-stone-600 shrink-0">₹{it.price}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddBusinessKit(kit)}
                      disabled={busyId === kit.id}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                        doneId === kit.id ? "bg-emerald-600 text-white" : "bg-[#181715] hover:bg-black text-[#FAF8F5]"
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{busyId === kit.id ? "Adding..." : doneId === kit.id ? "Added ✓" : "Add Full Kit"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        loadFormulaCode(kit.formulaCode);
                        document.getElementById("scent-quest-bench")?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="rounded-xl border border-[#DCD6CB] bg-[#FAF8F5] hover:border-[#8C734B] px-3 py-2.5 text-xs font-semibold text-[#181715] cursor-pointer"
                    >
                      Customize
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* ── INTERACTIVE SCENT QUEST LINE-ART WORKBENCH ── */}
          <div id="scent-quest-bench" className="space-y-4 scroll-mt-24">
            <div className="rounded-2xl border border-[#E8E2D9] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center border border-[#8C734B]/40 bg-[#FAF8F5] text-[#181715] font-serif font-bold text-base shrink-0">
                  E
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif font-bold text-lg sm:text-xl tracking-tight text-[#181715] m-0">
                      Scent Quest Custom Workbench
                    </h3>
                    <span className="hidden sm:inline-block font-mono text-[10px] px-2 py-0.5 rounded-full border border-[#8C734B]/35 text-[#8C734B]">
                      {catalog.bases.length} Bases · {catalog.oils.length} Oils · {catalog.colours.length - 1} Shades
                    </span>
                  </div>
                  <p className="text-[11px] text-[#78746D] m-0">
                    Hand-drawn vessel preview · Safety-calibrated live SKUs · 1-click add to cart
                  </p>
                </div>
              </div>

              <div className="flex items-center p-1 rounded-xl border border-[#E8E2D9] bg-[#FAF8F5] gap-1">
                {(Object.entries(CRAFTS) as [CraftDiscipline, typeof CRAFTS.candle][]).map(([id, cfg]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setCraft(id);
                      setSelectedBase(null);
                      setSelectedScent(null);
                      setSelectedColour(null);
                      setSelectedVessel(null);
                      setActiveStep("base");
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      craft === id ? "bg-[#181715] text-[#FAF8F5]" : "text-[#78746D] hover:text-[#181715]"
                    }`}
                  >
                    {cfg.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  try {
                    const raw = localStorage.getItem(STORAGE_SAVED_KEY);
                    if (raw) setSavedBlends(JSON.parse(raw));
                  } catch {}
                  setRetrieveOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#8C734B]/50 bg-[#FAF8F5] text-[#181715] hover:border-[#181715] cursor-pointer"
              >
                Retrieve Code
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Sticky Line-Art Formula Bench */}
              <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-3.5">
                <div className="relative overflow-hidden rounded-3xl border-2 border-[#E2DDD3] bg-[#FAF8F5] p-5">
                  <div
                    className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full opacity-20 blur-3xl transition-colors duration-500"
                    style={{ background: accent }}
                  />
                  <div className="relative z-10 flex items-center justify-between gap-2 mb-2">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[#78746D]">Formula Bench</span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[#181715] text-[#FAF8F5]">
                          {pct}% MIXED
                        </span>
                        <span className="text-[11px] text-[#4A4742]">{craftCfg.hint}</span>
                      </div>
                    </div>
                    {filledCount === 4 && (
                      <motion.span
                        initial={{ scale: 1.3, rotate: -10, opacity: 0 }}
                        animate={{ scale: 1, rotate: -5, opacity: 1 }}
                        className="px-2.5 py-1 rounded-full border-2 border-[#8C734B] bg-[#F5EFE4] text-[#8C734B] font-serif italic font-bold text-xs"
                      >
                        ★ Ready!
                      </motion.span>
                    )}
                  </div>

                  <div className="relative z-10 my-2 flex flex-col items-center justify-center min-h-[225px] rounded-2xl border border-[#E6E0D6] bg-gradient-to-b from-white/80 to-[#F3EFE7] px-4 py-3">
                    <AnimatePresence>
                      {dripColor && (
                        <motion.div
                          initial={{ y: -16, opacity: 0, scale: 0.7 }}
                          animate={{ y: 36, opacity: [0, 1, 1, 0], scale: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.55 }}
                          className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20"
                        >
                          <svg width="22" height="30" viewBox="0 0 24 32">
                            <path d="M12 2 C12 2 18 11 18 15 A6 6 0 1 1 6 15 C6 11 12 2 12 2 Z" fill={dripColor} />
                          </svg>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <VesselPreviewSVG
                      craft={craft}
                      base={selectedBase}
                      scent={selectedScent}
                      colour={selectedColour}
                      vessel={selectedVessel}
                      customLabel={customLabel}
                      accent={accent}
                      isComplete={filledCount === 4}
                      reduceMotion={false}
                    />
                  </div>

                  <div className="relative z-10 mt-3 flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={22}
                      value={customLabel}
                      onChange={(e) => setCustomLabel(e.target.value)}
                      placeholder="Name your label (e.g. Sandalwood 04)"
                      className="flex-1 px-3 py-2 rounded-xl text-xs bg-white border border-[#DCD6CB] text-[#181715] focus:outline-none focus:border-[#8C734B]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(formulaCode).catch(() => {});
                        setToast(`Copied "${formulaCode}"`);
                      }}
                      className="font-mono text-[10px] px-2.5 py-2 rounded-xl bg-[#EFECE6] text-[#181715] border border-[#DCD6CB] shrink-0 cursor-pointer max-w-[140px] truncate"
                      title={formulaCode}
                    >
                      {formulaCode}
                    </button>
                  </div>

                  <div className="relative z-10 mt-3 grid grid-cols-4 gap-1.5">
                    {STEPS.map((s) => {
                      const item = s.key === "base" ? selectedBase : s.key === "scent" ? selectedScent : s.key === "colour" ? selectedColour : selectedVessel;
                      const active = activeStep === s.key;
                      return (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => setActiveStep(s.key)}
                          className="text-left p-2 rounded-xl border-2 transition-all cursor-pointer"
                          style={{ borderColor: active ? accent : item ? "#8C734B" : "#E2DDD3", background: active ? "#FFFFFF" : "#F4F0E8" }}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono font-bold" style={{ color: active ? accent : "#78746D" }}>
                            <span>{s.num}</span>
                            <span>{item ? "✓" : "·"}</span>
                          </div>
                          <div className="text-[11px] font-bold text-[#181715] truncate">{s.title}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Add Complete Custom Kit Box */}
                <div className="rounded-2xl border border-[#E8E2D9] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#78746D]">Custom Multi-SKU Kit</span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-bold font-mono text-[#181715]">₹{kitTotal.toLocaleString("en-IN")}</span>
                        <span className="text-[11px] font-semibold text-emerald-700">+{ekoraPoints} Pts</span>
                      </div>
                    </div>
                    <button type="button" onClick={saveBlend} className="text-xs font-semibold text-[#8C734B] hover:underline cursor-pointer">
                      Save Blend
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={!(selectedBase && selectedScent) || busyId === "custom-bench"}
                    onClick={handleAddCustomBenchToCart}
                    className="w-full py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-widest text-[#FAF8F5] disabled:opacity-35 cursor-pointer transition-opacity inline-flex items-center justify-center gap-2"
                    style={{ background: doneId === "custom-bench" ? "#059669" : selectedBase && selectedScent ? accent : "#181715" }}
                  >
                    <Package className="w-4 h-4" />
                    <span>
                      {busyId === "custom-bench"
                        ? "Adding Kit..."
                        : doneId === "custom-bench"
                          ? "Custom Kit Added ✓"
                          : selectedBase && selectedScent
                            ? `Add ${filledCount} SKUs to Cart — ₹${kitTotal.toLocaleString("en-IN")}`
                            : "Equip Base + Scent to Add Kit"}
                    </span>
                  </button>
                  {toast && (
                    <div className="text-xs text-center font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl py-2 px-3">
                      {toast}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Live Ingredient Cabinet */}
              <div className="lg:col-span-7 rounded-3xl border border-[#E8E2D9] bg-white p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2 pb-3 border-b border-[#E8E2D9]">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: accent }}>
                      Slot {STEPS.find((s) => s.key === activeStep)?.num} · {activeStep === "base" ? craftCfg.catLabel : activeStep === "scent" ? "Fragrance Library" : activeStep === "colour" ? "Pigments & Micas" : "Jars, Bottles & Labels"}
                    </span>
                    <h4 className="font-serif text-xl font-bold text-[#181715] m-0">
                      {activeStep === "base" && `Pick a ${craftCfg.label} Base`}
                      {activeStep === "scent" && `Equip a ${FAMILIES[family].label} Oil`}
                      {activeStep === "colour" && "Pick a Safe Colour Shade"}
                      {activeStep === "label" && "Choose Finishing Vessel"}
                    </h4>
                  </div>
                  <span className="font-mono text-[11px] text-[#78746D]">
                    {activeOptions.length} in stock
                  </span>
                </div>

                {activeStep === "scent" && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(Object.entries(FAMILIES) as [ScentFamilyKey, typeof FAMILIES.woody][]).map(([k, f]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setFamily(k)}
                        className="p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer"
                        style={{ borderColor: family === k ? f.color : "#E8E5DF", background: family === k ? f.softBg : "#FAF8F5" }}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: family === k ? f.color : "#181715" }}>
                          <FamilyCrest family={k} />
                          <span>{f.label}</span>
                        </div>
                        <div className="text-[10px] text-[#78746D] truncate mt-0.5">{f.tagline}</div>
                      </button>
                    ))}
                  </div>
                )}

                <input
                  type="search"
                  value={slotQuery[activeStep]}
                  onChange={(e) => setSlotQuery((p) => ({ ...p, [activeStep]: e.target.value }))}
                  placeholder={`Search ${activeStep}...`}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-[#E8E2D9] bg-[#FAF8F5] focus:outline-none focus:border-[#8C734B]"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeStep === "base" &&
                    (visibleOptions as QuestBaseItem[]).map((b) => {
                      const eq = selectedBase?.id === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            setSelectedBase(b);
                            if (!selectedScent) setActiveStep("scent");
                          }}
                          className={`text-left rounded-2xl border-2 p-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            eq ? "border-[#8C734B] bg-amber-50/40" : "border-[#E8E2D9] hover:border-[#8C734B]/60"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-lg border border-black/15 shrink-0" style={{ background: b.hex }} />
                            <div className="min-w-0">
                              <span className="block text-xs font-bold text-[#181715] line-clamp-1">{b.name}</span>
                              <span className="font-mono text-[10px] text-[#78746D]">{b.pack} · ₹{b.price}</span>
                            </div>
                          </div>
                          {eq ? <Check className="w-4 h-4 text-[#8C734B] shrink-0" /> : <ArrowRight className="w-3.5 h-3.5 text-stone-300 shrink-0" />}
                        </button>
                      );
                    })}

                  {activeStep === "scent" &&
                    (visibleOptions as QuestOilItem[]).map((o) => {
                      const eq = selectedScent?.id === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => {
                            setSelectedScent(o);
                            triggerDrip(FAMILIES[o.family].color);
                            if (!selectedColour) setActiveStep("colour");
                          }}
                          className={`text-left rounded-2xl border-2 p-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            eq ? "border-[#C46B2D] bg-amber-50/40" : "border-[#E8E2D9] hover:border-[#C46B2D]/60"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-[#181715] line-clamp-1">{o.name}</span>
                            <span className="block text-[10px] text-[#78746D] truncate">{o.notes} · ₹{o.price}</span>
                          </div>
                          {eq ? <Check className="w-4 h-4 text-[#C46B2D] shrink-0" /> : <ArrowRight className="w-3.5 h-3.5 text-stone-300 shrink-0" />}
                        </button>
                      );
                    })}

                  {activeStep === "colour" &&
                    (visibleOptions as QuestColourItem[]).map((c) => {
                      const eq = selectedColour?.id === c.id;
                      const p0 = c.packs[0]?.price || 0;
                      return (
                        <button
                          key={`${c.id}-${c.badgeCode}`}
                          type="button"
                          onClick={() => {
                            setSelectedColour({ ...c, selectedPackIdx: 0 });
                            if (p0 > 0) triggerDrip(c.hex);
                            if (!selectedVessel) setActiveStep("label");
                          }}
                          className={`text-left rounded-2xl border-2 p-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            eq ? "border-[#8C734B] bg-amber-50/40" : "border-[#E8E2D9] hover:border-[#8C734B]/60"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-full border border-black/15 shrink-0" style={{ background: c.hex }} />
                            <div className="min-w-0">
                              <span className="block text-xs font-bold text-[#181715] truncate">{c.colorName}</span>
                              <span className="font-mono text-[10px] text-[#78746D]">{p0 === 0 ? "Free / Natural" : `${c.packs[0]?.size} · ₹${p0}`}</span>
                            </div>
                          </div>
                          {eq ? <Check className="w-4 h-4 text-[#8C734B] shrink-0" /> : <ArrowRight className="w-3.5 h-3.5 text-stone-300 shrink-0" />}
                        </button>
                      );
                    })}

                  {activeStep === "label" &&
                    (visibleOptions as QuestVesselItem[]).map((v) => {
                      const eq = selectedVessel?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVessel(v)}
                          className={`text-left rounded-2xl border-2 p-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            eq ? "border-[#8C734B] bg-amber-50/40" : "border-[#E8E2D9] hover:border-[#8C734B]/60"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-[#181715] line-clamp-1">{v.name}</span>
                            <span className="font-mono text-[10px] text-[#78746D]">{v.sub} · {v.pack} · ₹{v.price}</span>
                          </div>
                          {eq ? <Check className="w-4 h-4 text-[#8C734B] shrink-0" /> : <ArrowRight className="w-3.5 h-3.5 text-stone-300 shrink-0" />}
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Retrieve Formula Modal */}
        {retrieveOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="rounded-3xl border border-[#E2DDD3] bg-[#FAF8F5] max-w-md w-full p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h4 className="font-serif text-lg font-bold m-0">Retrieve Formula Code</h4>
                <button type="button" onClick={() => setRetrieveOpen(false)} className="text-xs text-stone-500 cursor-pointer">
                  Close ✕
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="SQ:candle:862:8046:..."
                  className="flex-1 px-3 py-2 rounded-xl text-xs font-mono border border-[#DCD6CB] bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (loadFormulaCode(codeInput)) setRetrieveOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#181715] text-white cursor-pointer"
                >
                  Load
                </button>
              </div>
              {savedBlends.length > 0 && (
                <div className="space-y-2">
                  {savedBlends.map((s) => (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => {
                        loadFormulaCode(s.code);
                        setRetrieveOpen(false);
                      }}
                      className="w-full text-left p-2.5 rounded-xl border border-[#E2DDD3] bg-white hover:border-[#8C734B] cursor-pointer"
                    >
                      <span className="block text-xs font-bold">{s.customLabel}</span>
                      <span className="block font-mono text-[10px] text-[#78746D]">{s.code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </MotionConfig>
  );
}
