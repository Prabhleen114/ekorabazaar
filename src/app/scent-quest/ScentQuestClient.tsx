"use client";

import React, { useEffect, useMemo, useState } from "react";
import { MotionConfig, motion, AnimatePresence } from "framer-motion";
import { openMiniCart } from "@/components/MiniCartDrawer";
import { addGuestCartItem, notifyCartUpdated } from "@/lib/guest-cart";
import type {
  CraftDiscipline,
  QuestBaseItem,
  QuestColourItem,
  QuestOilItem,
  QuestVesselItem,
  ScentFamilyKey,
  ScentQuestCatalog,
} from "@/lib/scent-quest-catalog";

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

const FAMILIES: Record<
  ScentFamilyKey,
  { label: string; tagline: string; color: string; softBg: string }
> = {
  woody: {
    label: "Woody",
    tagline: "Cedar, sandalwood, warm spice",
    color: "#A3521D",
    softBg: "rgba(163, 82, 29, 0.10)",
  },
  fresh: {
    label: "Fresh",
    tagline: "Citrus, sea salt, crushed mint",
    color: "#0F766E",
    softBg: "rgba(15, 118, 110, 0.10)",
  },
  floral: {
    label: "Floral",
    tagline: "Rose, mogra, lavender, jasmine",
    color: "#B83B5E",
    softBg: "rgba(184, 59, 94, 0.10)",
  },
  sweet: {
    label: "Sweet",
    tagline: "Espresso, berry, vanilla, honey",
    color: "#C46B2D",
    softBg: "rgba(196, 107, 45, 0.10)",
  },
};

const CRAFTS: Record<
  CraftDiscipline,
  { label: string; mask: number; loadPct: number; batchG: number; catLabel: string; hint: string }
> = {
  candle: {
    label: "Candle",
    mask: 1,
    loadPct: 8,
    batchG: 500,
    catLabel: "Candle Waxes & Additives",
    hint: "All in-stock candle & essential oils + candle dyes & micas",
  },
  soap: {
    label: "Soap",
    mask: 2,
    loadPct: 2,
    batchG: 500,
    catLabel: "Artisan Soap Bases",
    hint: "Calibrated: cosmetic-safe fragrances, skin-safe tints & micas only",
  },
  perfume: {
    label: "Perfume",
    mask: 4,
    loadPct: 18,
    batchG: 100,
    catLabel: "Perfume Bases & Carriers",
    hint: "Calibrated: skin-safe fragrances & cosmetic micas only",
  },
};

const COLOR_GROUPS = [
  { id: "ALL", label: "All Shades" },
  { id: "B", label: "Blue" },
  { id: "G", label: "Green" },
  { id: "Y", label: "Yellow & Gold" },
  { id: "R", label: "Red" },
  { id: "K", label: "Pink" },
  { id: "O", label: "Orange & Brown" },
  { id: "P", label: "Purple" },
  { id: "N", label: "Black / White / Silver" },
];

const STEPS: { key: SlotKey; num: string; title: string }[] = [
  { key: "base", num: "01", title: "Base" },
  { key: "scent", num: "02", title: "Scent" },
  { key: "colour", num: "03", title: "Colour" },
  { key: "label", num: "04", title: "Vessel" },
];

const PRESETS: {
  id: string;
  name: string;
  craft: CraftDiscipline;
  baseId: string;
  oilId: string;
  colourId: string;
  labelId: string;
}[] = [
  { id: "soy", name: "Soy Espresso", craft: "candle", baseId: "854", oilId: "8002", colourId: "86", labelId: "12" },
  { id: "aloe", name: "Aloe Mint Soap", craft: "soap", baseId: "2409", oilId: "8004", colourId: "skip-colour", labelId: "167" },
  { id: "rose", name: "Rose Mica Soap", craft: "soap", baseId: "2414", oilId: "417", colourId: "5901", labelId: "167" },
];

const STORAGE_SAVED_KEY = "ekora_scent_quest_saved_v2";

function blendHex(hexA: string, hexB: string, weightB = 0.72): string {
  const parse = (h: string) => {
    const clean = h.startsWith("#") && h.length === 7 ? h : "#EFE8DC";
    return [parseInt(clean.slice(1, 3), 16), parseInt(clean.slice(3, 5), 16), parseInt(clean.slice(5, 7), 16)];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const r = Math.round(r1 * (1 - weightB) + r2 * weightB);
  const g = Math.round(g1 * (1 - weightB) + g2 * weightB);
  const b = Math.round(b1 * (1 - weightB) + b2 * weightB);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function FamilyCrest({ family }: { family: ScentFamilyKey }) {
  if (family === "woody") {
    return (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5.5" />
        <circle cx="12" cy="12" r="2" />
        <path d="M12 3v3M19 17l-2.5-1.5" />
      </svg>
    );
  }
  if (family === "fresh") {
    return (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M3 9c2.5-2 4.5-2 7 0s4.5 2 7 0 3.5-1 4 0" />
        <path d="M3 15c2.5-2 4.5-2 7 0s4.5 2 7 0 3.5-1 4 0" />
        <circle cx="16.5" cy="5.5" r="1.5" />
      </svg>
    );
  }
  if (family === "floral") {
    return (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 12c0-3.5 2.5-6 5.5-6 0 3-2 5.5-5.5 6z" />
        <path d="M12 12c0-3.5-2.5-6-5.5-6 0 3 2 5.5 5.5 6z" />
        <path d="M12 12c3.5 0 6 2.5 6 5.5-3 0-5.5-2-6-5.5z" />
        <path d="M12 12c-3.5 0-6 2.5-6 5.5 3 0 5.5-2 6-5.5z" />
        <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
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
      <svg viewBox="0 0 260 210" className="w-56 h-48 overflow-visible" aria-label="Interactive candle vessel preview">
        <defs>
          <linearGradient id="glassSheen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
            <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.08" />
            <stop offset="85%" stopColor="#181715" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.35" />
          </linearGradient>
          <clipPath id="jarInnerClip">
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
        <g clipPath="url(#jarInnerClip)">
          <rect
            x="60"
            y={waxY}
            width="140"
            height={waxHeight + 10}
            fill={finalHex}
            fillOpacity={base?.finish === "clear" && !hasAddedPigment ? 0.55 : 0.96}
            style={{ transition: "all 400ms cubic-bezier(0.22,1,0.36,1)" }}
          />
          {hasBase && <ellipse cx="130" cy={waxY} rx="68" ry="8" fill="#FFFFFF" fillOpacity="0.28" />}
          {hasAddedPigment && (
            <path
              d={`M70 ${waxY + 28} Q115 ${waxY + 14} 145 ${waxY + 32} T190 ${waxY + 22}`}
              fill="none"
              stroke={pigmentHex}
              strokeOpacity="0.65"
              strokeWidth="5"
              strokeLinecap="round"
            />
          )}
        </g>
        <rect x="62" y="52" width="136" height="130" rx="14" fill="url(#glassSheen)" pointerEvents="none" />
        <ellipse cx="130" cy="52" rx="68" ry="7" fill="none" stroke="#181715" strokeWidth="1.6" />
        <g opacity={vessel || hasScent || customLabel ? 1 : 0.55}>
          <rect x="76" y="96" width="108" height="62" rx="6" fill="#FAF8F5" stroke="#181715" strokeWidth="1.5" />
          <rect x="80" y="100" width="100" height="54" rx="4" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="2 2" />
          <text x="130" y="114" textAnchor="middle" fontSize="7" fontFamily="ui-monospace, monospace" fill="#78746D" letterSpacing="1.4">
            EKORA APOTHECARY
          </text>
          <text x="130" y="131" textAnchor="middle" fontSize="10.5" fontWeight="700" fontFamily="Georgia, serif" fill="#181715">
            {labelText.slice(0, 15)}
          </text>
          <text x="130" y="146" textAnchor="middle" fontSize="7" fontFamily="ui-monospace, monospace" fill={accent} fontWeight="700">
            {subLabel}
          </text>
        </g>
      </svg>
    );
  }

  if (craft === "soap") {
    const opacity = !hasBase
      ? 0.9
      : base?.finish === "clear" && !hasAddedPigment
        ? 0.55
        : base?.finish === "translucent" && !hasAddedPigment
          ? 0.85
          : 0.98;
    const swirlColor = hasAddedPigment ? pigmentHex : hasBase ? "#FFFFFF" : accent;
    return (
      <svg viewBox="0 0 260 210" className="w-56 h-48 overflow-visible" aria-label="Interactive artisan soap bar preview">
        <defs>
          <linearGradient id="soapGloss" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.38" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#181715" stopOpacity="0.14" />
          </linearGradient>
        </defs>
        <ellipse cx="130" cy="184" rx="82" ry="9" fill="#181715" opacity="0.12" />
        <rect
          x="48"
          y="64"
          width="164"
          height="106"
          rx="22"
          fill={finalHex}
          fillOpacity={opacity}
          stroke="#181715"
          strokeWidth="2"
          style={{ transition: "fill 380ms ease" }}
        />
        <rect
          x="48"
          y="54"
          width="164"
          height="96"
          rx="22"
          fill={finalHex}
          fillOpacity={opacity}
          stroke="#181715"
          strokeWidth="2"
          style={{ transition: "fill 380ms ease" }}
        />
        <rect x="48" y="54" width="164" height="96" rx="22" fill="url(#soapGloss)" pointerEvents="none" />
        <path
          d="M62 88 Q105 70 140 94 T198 84"
          fill="none"
          stroke={swirlColor}
          strokeWidth={hasAddedPigment ? 6 : 3}
          strokeOpacity={hasAddedPigment ? 0.72 : 0.32}
          strokeLinecap="round"
        />
        <path
          d="M66 122 Q125 138 194 114"
          fill="none"
          stroke={hasAddedPigment ? pigmentHex : "#FFFFFF"}
          strokeWidth="4"
          strokeOpacity={hasAddedPigment ? 0.45 : 0.35}
          strokeLinecap="round"
        />
        <rect x="92" y="52" width="76" height="102" rx="4" fill="#FAF8F5" stroke="#181715" strokeWidth="1.5" />
        <line x1="98" y1="58" x2="98" y2="148" stroke={accent} strokeWidth="1.2" />
        <line x1="162" y1="58" x2="162" y2="148" stroke={accent} strokeWidth="1.2" />
        <text x="130" y="86" textAnchor="middle" fontSize="6.8" fontFamily="ui-monospace, monospace" fill="#78746D" letterSpacing="1.1">
          ARTISAN SOAP
        </text>
        <text x="130" y="106" textAnchor="middle" fontSize="9.5" fontWeight="700" fontFamily="Georgia, serif" fill="#181715">
          {labelText.slice(0, 11)}
        </text>
        <text x="130" y="122" textAnchor="middle" fontSize="6.8" fontFamily="ui-monospace, monospace" fill={accent} fontWeight="700">
          {subLabel.slice(0, 16)}
        </text>
      </svg>
    );
  }

  const liquidH = hasBase ? (hasScent ? 88 : 66) : 14;
  const liquidY = 178 - liquidH;
  return (
    <svg viewBox="0 0 260 210" className="w-56 h-48 overflow-visible" aria-label="Interactive perfume bottle preview">
      <defs>
        <clipPath id="flaconClip">
          <rect x="78" y="66" width="104" height="114" rx="18" />
        </clipPath>
      </defs>
      <ellipse cx="130" cy="190" rx="58" ry="7" fill="#181715" opacity="0.10" />
      <rect x="112" y="24" width="36" height="28" rx="4" fill="#8C734B" stroke="#181715" strokeWidth="1.8" />
      <rect x="116" y="52" width="28" height="12" fill="#D6C7AE" stroke="#181715" strokeWidth="1.6" />
      <rect x="74" y="62" width="112" height="122" rx="20" fill="#FFFFFF" fillOpacity="0.7" stroke="#181715" strokeWidth="2" />
      <g clipPath="url(#flaconClip)">
        <rect
          x="74"
          y={liquidY}
          width="112"
          height={liquidH + 8}
          fill={finalHex}
          fillOpacity={0.85}
          style={{ transition: "all 420ms ease" }}
        />
        <line x1="130" y1="62" x2="130" y2="176" stroke="#181715" strokeOpacity="0.22" strokeWidth="2" />
      </g>
      <rect x="88" y="92" width="84" height="62" rx="6" fill="#FAF8F5" stroke="#181715" strokeWidth="1.5" />
      <text x="130" y="108" textAnchor="middle" fontSize="7" fontFamily="ui-monospace, monospace" fill="#78746D">
        EKORA ATELIER
      </text>
      <text x="130" y="125" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="Georgia, serif" fill="#181715">
        {labelText.slice(0, 12)}
      </text>
      <text x="130" y="140" textAnchor="middle" fontSize="6.8" fontFamily="ui-monospace, monospace" fill={accent} fontWeight="700">
        {subLabel.slice(0, 15)}
      </text>
    </svg>
  );
}

export default function ScentQuestClient({ initialCatalog }: { initialCatalog: ScentQuestCatalog }) {
  const [catalog, setCatalog] = useState<ScentQuestCatalog>(initialCatalog);
  const [craft, setCraft] = useState<CraftDiscipline>("soap");
  const [activeStep, setActiveStep] = useState<SlotKey>("base");
  const [family, setFamily] = useState<ScentFamilyKey>("fresh");

  const [slotQuery, setSlotQuery] = useState<Record<SlotKey, string>>({ base: "", scent: "", colour: "", label: "" });
  const [slotOffset, setSlotOffset] = useState<Record<SlotKey, number>>({ base: 0, scent: 0, colour: 0, label: 0 });
  const [showAll, setShowAll] = useState<Record<SlotKey, boolean>>({ base: true, scent: false, colour: false, label: false });
  const [colourGroup, setColourGroup] = useState<string>("ALL");
  const [colourSafety, setColourSafety] = useState<string>("ALL");
  const [vesselSub, setVesselSub] = useState<string>("ALL");

  const [customLabel, setCustomLabel] = useState("");
  const [reduceMotion, setReduceMotion] = useState(false);
  const [firstBlendShown, setFirstBlendShown] = useState(false);
  const [dripColor, setDripColor] = useState<string | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);

  const [selectedBase, setSelectedBase] = useState<QuestBaseItem | null>(null);
  const [selectedScent, setSelectedScent] = useState<QuestOilItem | null>(null);
  const [selectedColour, setSelectedColour] = useState<SelectedColour | null>(null);
  const [selectedVessel, setSelectedVessel] = useState<QuestVesselItem | null>(null);
  const [packOverrides, setPackOverrides] = useState<Record<string, number>>({});

  // Modals
  const [retrieveOpen, setRetrieveOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [savedBlends, setSavedBlends] = useState<SavedBlendEntry[]>([]);

  const [quizOpen, setQuizOpen] = useState(false);
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<{ craft?: CraftDiscipline; family?: ScentFamilyKey }>({});

  useEffect(() => {
    fetch("/api/scent-quest/options")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.bases && data?.oils && data?.colours && data?.vessels) {
          setCatalog(data);
        }
      })
      .catch(() => {});
  }, []);

  const accent = useMemo(() => {
    if (selectedScent) return FAMILIES[selectedScent.family].color;
    if (activeStep === "scent") return FAMILIES[family].color;
    return "#8C734B";
  }, [selectedScent, activeStep, family]);

  const getColourPrice = (col: SelectedColour | QuestColourItem | null, idxOverride?: number) => {
    if (!col) return 0;
    const idx = idxOverride ?? ("selectedPackIdx" in col ? col.selectedPackIdx : 0);
    return col.packs[idx]?.price ?? col.packs[0]?.price ?? 0;
  };

  const getColourPack = (col: SelectedColour | QuestColourItem | null, idxOverride?: number) => {
    if (!col) return "";
    const idx = idxOverride ?? ("selectedPackIdx" in col ? col.selectedPackIdx : 0);
    return col.packs[idx]?.size ?? col.packs[0]?.size ?? "";
  };

  const getColourVariantId = (col: SelectedColour | QuestColourItem | null, idxOverride?: number) => {
    if (!col) return "0";
    const idx = idxOverride ?? ("selectedPackIdx" in col ? col.selectedPackIdx : 0);
    return col.packs[idx]?.variantId ?? col.id;
  };

  const formulaCode = useMemo(() => {
    const b = selectedBase?.id || "0";
    const s = selectedScent?.id || "0";
    const c = selectedColour ? getColourVariantId(selectedColour) : "0";
    const l = selectedVessel?.id || "0";
    return `SQ:${craft}:${b}:${s}:${c}:${l}`;
  }, [craft, selectedBase, selectedScent, selectedColour, selectedVessel]);

  const getSlotOptions = (slotKey: SlotKey) => {
    const q = (slotQuery[slotKey] || "").trim().toLowerCase();
    if (slotKey === "base") {
      return catalog.bases.filter((b) => b.craft === craft && (!q || b.name.toLowerCase().includes(q) || b.id.toLowerCase().includes(q)));
    }
    if (slotKey === "scent") {
      return catalog.oils.filter((o) => {
        if (o.family !== family) return false;
        if ((craft === "soap" || craft === "perfume") && !o.cosmeticSafe) return false;
        if (!q) return true;
        return o.name.toLowerCase().includes(q) || o.notes.toLowerCase().includes(q) || o.id.toLowerCase().includes(q);
      });
    }
    if (slotKey === "colour") {
      return catalog.colours.filter((c) => {
        if (craft === "candle" && !c.forCandle) return false;
        if ((craft === "soap" || craft === "perfume") && !c.forSoap) return false;
        if (colourGroup !== "ALL" && c.group !== colourGroup) return false;
        if (colourSafety === "M" && c.badgeCode !== "M") return false;
        if (colourSafety === "S" && c.badgeCode !== "S" && c.badgeCode !== "M") return false;
        if (colourSafety === "C" && c.badgeCode !== "C") return false;
        if (!q) return true;
        return c.colorName.toLowerCase().includes(q) || c.badge.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
      });
    }
    const mask = CRAFTS[craft].mask;
    return catalog.vessels.filter((v) => {
      if ((v.mask & mask) === 0) return false;
      if (vesselSub !== "ALL" && v.sub !== vesselSub) return false;
      if (!q) return true;
      return v.name.toLowerCase().includes(q) || v.id.toLowerCase().includes(q);
    });
  };

  const triggerDrip = (color: string) => {
    if (reduceMotion) return;
    setDripColor(color);
    setTimeout(() => setDripColor(null), 700);
  };

  const checkCompletion = (b: unknown, s: unknown, c: unknown, l: unknown) => {
    if (b && s && c && l && !firstBlendShown) {
      setFirstBlendShown(true);
    }
  };

  const equipBase = (item: QuestBaseItem) => {
    setSelectedBase(item);
    if (!selectedScent) setActiveStep("scent");
    checkCompletion(item, selectedScent, selectedColour, selectedVessel);
  };

  const equipScent = (item: QuestOilItem) => {
    setSelectedScent(item);
    setFamily(item.family);
    triggerDrip(FAMILIES[item.family].color);
    if (!selectedColour) setActiveStep("colour");
    checkCompletion(selectedBase, item, selectedColour, selectedVessel);
  };

  const equipColour = (item: QuestColourItem) => {
    const key = `${item.id}:${item.badgeCode}`;
    const idx = packOverrides[key] ?? 0;
    const next: SelectedColour = { ...item, selectedPackIdx: idx };
    setSelectedColour(next);
    if (getColourPrice(next) > 0) triggerDrip(item.hex);
    if (!selectedVessel) setActiveStep("label");
    checkCompletion(selectedBase, selectedScent, next, selectedVessel);
  };

  const equipVessel = (item: QuestVesselItem) => {
    setSelectedVessel(item);
    checkCompletion(selectedBase, selectedScent, selectedColour, item);
  };

  const switchCraft = (nextCraft: CraftDiscipline) => {
    setCraft(nextCraft);
    setSelectedBase(null);
    setSelectedScent(null);
    setSelectedColour(null);
    setSelectedVessel(null);
    setActiveStep("base");
    setSlotOffset({ base: 0, scent: 0, colour: 0, label: 0 });
    setColourGroup("ALL");
    setColourSafety("ALL");
    setVesselSub("ALL");
    setToast(null);
  };

  const applyPreset = (presetId: string) => {
    const p = PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setCraft(p.craft);
    const b = catalog.bases.find((x) => x.id === p.baseId) || null;
    const s = catalog.oils.find((x) => x.id === p.oilId) || null;
    const colBase = catalog.colours.find((x) => x.id === p.colourId) || catalog.colours[0] || null;
    const c: SelectedColour | null = colBase ? { ...colBase, selectedPackIdx: 0 } : null;
    const l = catalog.vessels.find((x) => x.id === p.labelId) || null;
    setSelectedBase(b);
    setSelectedScent(s);
    setSelectedColour(c);
    setSelectedVessel(l);
    if (s) setFamily(s.family);
    checkCompletion(b, s, c, l);
    setToast(null);
  };

  const loadFormulaCode = (rawCode: string): string | null => {
    const cleaned = (rawCode || "").trim();
    const parts = cleaned.split(":");
    if (parts.length !== 6 || parts[0].toUpperCase() !== "SQ" || !CRAFTS[parts[1].toLowerCase() as CraftDiscipline]) {
      return "Invalid code. Example: SQ:soap:2409:8004:skip-colour:167";
    }
    const [, rawCraft, bId, sId, cId, lId] = parts;
    const nextCraft = rawCraft.toLowerCase() as CraftDiscipline;
    setCraft(nextCraft);
    const b = bId !== "0" ? catalog.bases.find((x) => x.id === bId) || null : null;
    const s = sId !== "0" ? catalog.oils.find((x) => x.id === sId) || null : null;
    let c: SelectedColour | null = null;
    if (cId !== "0") {
      for (const col of catalog.colours) {
        const idx = col.packs.findIndex((pk) => pk.variantId === cId);
        if (idx >= 0 || col.id === cId) {
          c = { ...col, selectedPackIdx: idx >= 0 ? idx : 0 };
          break;
        }
      }
    }
    const l = lId !== "0" ? catalog.vessels.find((x) => x.id === lId) || null : null;
    setSelectedBase(b);
    setSelectedScent(s);
    setSelectedColour(c);
    setSelectedVessel(l);
    if (s) setFamily(s.family);
    checkCompletion(b, s, c, l);
    setToast(`Retrieved Base, Scent, Colour & Vessel from ${cleaned}`);
    return null;
  };

  const openRetrieveModal = () => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      setSavedBlends(Array.isArray(parsed) ? parsed : []);
    } catch {
      setSavedBlends([]);
    }
    setCodeError(null);
    setRetrieveOpen(true);
  };

  const saveCurrentBlend = () => {
    if (!selectedBase && !selectedScent && !selectedColour && !selectedVessel) {
      setToast("Equip at least one slot before saving.");
      return;
    }
    const entry: SavedBlendEntry = {
      code: formulaCode,
      craft,
      customLabel: customLabel.trim() || selectedScent?.name || "Custom Blend",
      baseName: selectedBase?.name || "—",
      scentName: selectedScent?.name || "—",
      colourName: selectedColour ? `${selectedColour.colorName} (${getColourPack(selectedColour)})` : "—",
      labelName: selectedVessel?.name || "—",
      savedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    const next = [entry, ...savedBlends.filter((x) => x.code !== formulaCode)].slice(0, 8);
    setSavedBlends(next);
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(next));
    } catch {}
    setToast(`Saved "${formulaCode}" — click Retrieve Blend anytime.`);
  };

  const handleAddKitToCart = async () => {
    const itemsToAdd: { productId: string; title: string; price: number }[] = [];
    if (selectedBase) itemsToAdd.push({ productId: selectedBase.id, title: selectedBase.name, price: selectedBase.price });
    if (selectedScent) itemsToAdd.push({ productId: selectedScent.id, title: selectedScent.name, price: selectedScent.price });
    if (selectedColour && getColourPrice(selectedColour) > 0) {
      itemsToAdd.push({
        productId: selectedColour.productId,
        title: `${selectedColour.colorName} (${getColourPack(selectedColour)} · ${selectedColour.badge})`,
        price: getColourPrice(selectedColour),
      });
    }
    if (selectedVessel) itemsToAdd.push({ productId: selectedVessel.id, title: selectedVessel.name, price: selectedVessel.price });

    if (itemsToAdd.length === 0) return;
    setAddingToCart(true);
    setToast(null);
    try {
      let guestFallback = false;
      for (const item of itemsToAdd) {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: item.productId, quantity: 1 }),
        });
        if (res.status === 401 || res.status === 403) {
          guestFallback = true;
          addGuestCartItem({
            productId: item.productId,
            quantity: 1,
            title: item.title,
            basePrice: item.price,
          });
        } else if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || `Could not add ${item.title}`);
        }
      }
      if (!guestFallback) {
        notifyCartUpdated();
      }
      openMiniCart();
      setToast(`Added ${itemsToAdd.length} kit items to your Ekora Bazaar cart.`);
    } catch (err: any) {
      setToast(err?.message || "Failed to add kit to cart.");
    } finally {
      setAddingToCart(false);
    }
  };

  const filledCount = [selectedBase, selectedScent, selectedColour, selectedVessel].filter(Boolean).length;
  const pct = Math.round((filledCount / 4) * 100);
  const colourPrice = getColourPrice(selectedColour);
  const kitTotal =
    (selectedBase?.price || 0) + (selectedScent?.price || 0) + colourPrice + (selectedVessel?.price || 0);
  const ekoraPoints = Math.floor(kitTotal / 20);
  const craftCfg = CRAFTS[craft];

  const activeOptions = getSlotOptions(activeStep);
  const pageSize = activeStep === "colour" ? 12 : 6;
  const isAll = showAll[activeStep];
  const offset = isAll ? 0 : slotOffset[activeStep] || 0;
  const visibleOptions = isAll ? activeOptions : activeOptions.slice(offset, offset + pageSize);

  const sampleBlends: SavedBlendEntry[] = [
    {
      code: "SQ:soap:2409:8004:skip-colour:167",
      craft: "soap",
      customLabel: "Aloe Mint Botanical Bar",
      baseName: "Aloevera Soap Base",
      scentName: "Bergamot Mint",
      colourName: "Natural Green Base",
      labelName: "Thank You Stickers",
    },
    {
      code: "SQ:candle:854:8002:86:12",
      craft: "candle",
      customLabel: "Soy Espresso Candle",
      baseName: "464 Soy Wax",
      scentName: "Americano",
      colourName: "Yellow (10g)",
      labelName: "Frosted Glass Jar",
    },
    {
      code: "SQ:soap:2421:8027:5961:167",
      craft: "soap",
      customLabel: "Charcoal Oud Gold Bar",
      baseName: "Charcoal Soap Base",
      scentName: "Moroccan Oud",
      colourName: "Gold Dust 24K Mica",
      labelName: "Thank You Stickers",
    },
  ];
  const combinedSaved = [
    ...savedBlends,
    ...sampleBlends.filter((s) => !savedBlends.some((x) => x.code === s.code)),
  ];

  return (
    <MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-4">
        {/* Top Studio Ribbon */}
        <header className="rounded-2xl border border-brand-linen bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border border-brand-brass/40 bg-brand-bg text-brand-charcoal font-[family-name:var(--font-quest-serif)] font-bold text-base shrink-0">
              E
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-[family-name:var(--font-quest-serif)] font-bold text-lg sm:text-xl tracking-tight text-brand-charcoal">
                  Scent Quest
                </h1>
                <span className="hidden sm:inline-block font-mono text-[11px] px-2 py-0.5 rounded-full border border-brand-brass/35 text-brand-brass">
                  {catalog.bases.length} Bases · {catalog.oils.length} Oils · {catalog.colours.length - 1} Shades
                </span>
              </div>
              <p className="text-xs text-brand-stone">
                In-stock only · Calibrated safety &amp; category retrieval from ekorabazaar.in
              </p>
            </div>
          </div>

          <div className="flex items-center p-1 rounded-xl border border-brand-linen bg-brand-bg gap-1">
            {(Object.entries(CRAFTS) as [CraftDiscipline, typeof CRAFTS.candle][]).map(([id, cfg]) => {
              const active = craft === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchCraft(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    active ? "bg-brand-charcoal text-brand-bg" : "text-brand-stone hover:text-brand-charcoal"
                  }`}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openRetrieveModal}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-brand-brass/60 bg-brand-bg text-brand-charcoal hover:border-brand-charcoal transition-colors cursor-pointer"
            >
              Retrieve Blend
            </button>
            <button
              type="button"
              onClick={() => {
                setQuizStep(0);
                setQuizAnswers({});
                setQuizOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-brand-terracotta/50 bg-brand-bg text-brand-charcoal hover:border-brand-terracotta transition-colors cursor-pointer"
            >
              ✦ Side Quest
            </button>
            <button
              type="button"
              aria-pressed={reduceMotion}
              onClick={() => setReduceMotion((v) => !v)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium border border-brand-linen text-brand-stone hover:text-brand-charcoal cursor-pointer"
            >
              {reduceMotion ? "Motion: Reduced" : "Motion: On"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedBase(null);
                setSelectedScent(null);
                setSelectedColour(null);
                setSelectedVessel(null);
                setActiveStep("base");
                setCustomLabel("");
                setToast(null);
              }}
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium border border-brand-linen text-brand-stone hover:text-brand-charcoal cursor-pointer"
            >
              Clear
            </button>
          </div>
        </header>

        {/* Main Split Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Sticky Apothecary Bench */}
          <section className="lg:col-span-5 lg:sticky lg:top-24 space-y-3.5">
            <div className="relative overflow-hidden rounded-3xl border-2 border-[#E2DDD3] bg-[#FAF8F5] text-[#181715] p-5 shadow-xs">
              <div
                className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full opacity-20 blur-3xl transition-colors duration-500"
                style={{ background: accent }}
              />

              <div className="relative z-10 flex items-center justify-between gap-2 mb-2">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-brand-stone">Formula Bench</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-brand-charcoal text-brand-bg">
                      {pct}% MIXED
                    </span>
                    <span className="text-[11px] font-medium text-brand-umber">{craftCfg.hint}</span>
                  </div>
                </div>
                {firstBlendShown && (
                  <motion.div
                    initial={{ scale: 1.4, rotate: -14, opacity: 0 }}
                    animate={{ scale: 1, rotate: -6, opacity: 1 }}
                    className="px-2.5 py-1 rounded-full border-2 border-brand-brass bg-[#F5EFE4] text-brand-brass font-[family-name:var(--font-quest-serif)] italic font-bold text-xs"
                  >
                    ★ First Blend!
                  </motion.div>
                )}
              </div>

              <div className="relative z-10 my-2 flex flex-col items-center justify-center min-h-[245px] rounded-2xl border border-[#E6E0D6] bg-gradient-to-b from-white/80 to-[#F3EFE7] px-4 py-4">
                <AnimatePresence>
                  {dripColor && (
                    <motion.div
                      initial={{ y: -16, opacity: 0, scale: 0.7 }}
                      animate={{ y: 38, opacity: [0, 1, 1, 0], scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.6 }}
                      className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20"
                    >
                      <svg width="24" height="32" viewBox="0 0 24 32">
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
                  reduceMotion={reduceMotion}
                />

                <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-[11px] text-brand-umber">
                  {selectedBase && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white border border-[#E2DDD3]">
                      <span className="w-3 h-3 rounded-full border border-black/20" style={{ background: selectedBase.hex }} />
                      Base: <strong>{selectedBase.name.replace(/Soap Base|for Candle Making.*/gi, "").trim().slice(0, 22)}</strong>
                    </span>
                  )}
                  {selectedColour && colourPrice > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white border border-[#E2DDD3]">
                      <span className="w-3 h-3 rounded-full border border-black/20" style={{ background: selectedColour.hex }} />
                      Tint: <strong>{selectedColour.colorName}</strong>
                    </span>
                  )}
                </div>

                <div className="w-full mt-2.5 pt-2.5 border-t border-[#E6E0D6] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-[family-name:var(--font-quest-serif)] font-bold text-sm text-brand-charcoal block truncate">
                      {customLabel.trim() ||
                        (selectedBase && selectedScent
                          ? `${selectedScent.name} · ${craftCfg.label}`
                          : selectedBase?.name || `Unblended ${craftCfg.label} Vessel`)}
                    </span>
                    <span className="text-[11px] text-brand-stone block truncate">
                      {selectedBase && selectedScent
                        ? `${selectedScent.notes} (${selectedScent.kindLabel})`
                        : selectedBase
                          ? `Base colour preview active · Now pick a ${craft === "candle" ? "fragrance oil" : "cosmetic-safe scent"} →`
                          : `Step 1: Choose from ${getSlotOptions("base").length} ${craftCfg.catLabel}`}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#EFECE6] text-brand-charcoal shrink-0">
                    {selectedBase && selectedScent
                      ? `${craftCfg.loadPct}% · ${Math.round(craftCfg.batchG * (craftCfg.loadPct / 100))}g / ${craftCfg.batchG}g`
                      : "Load: —"}
                  </div>
                </div>
              </div>

              {/* Label Engraver + Formula Code */}
              <div className="relative z-10 mt-3 flex items-center gap-2">
                <input
                  type="text"
                  maxLength={22}
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="Name your batch label (e.g. Aloe Mint 04)"
                  className="flex-1 pl-3 pr-3 py-2 rounded-xl text-xs bg-white border border-[#DCD6CB] text-brand-charcoal placeholder:text-[#9A948B] focus:outline-none focus:border-brand-brass"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(formulaCode).catch(() => {});
                    setToast(`Copied formula code "${formulaCode}"!`);
                  }}
                  title="Copy Formula Code to retrieve later"
                  className="font-mono text-[11px] px-2.5 py-2 rounded-xl bg-[#EFECE6] hover:bg-[#E5DFD3] text-brand-charcoal border border-[#DCD6CB] shrink-0 cursor-pointer"
                >
                  {formulaCode}
                </button>
              </div>

              {/* Progress Bar & 4 Loadout Slots */}
              <div className="relative z-10 mt-3.5 space-y-1.5">
                <div className="w-full h-2.5 rounded-full bg-[#E8E2D7] overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, background: accent }}
                  />
                </div>
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {STEPS.map((s) => {
                    const item =
                      s.key === "base"
                        ? selectedBase
                        : s.key === "scent"
                          ? selectedScent
                          : s.key === "colour"
                            ? selectedColour
                            : selectedVessel;
                    const active = activeStep === s.key;
                    const softLocked = (s.key === "colour" || s.key === "label") && !selectedScent && !item;
                    const priceText = !item
                      ? "Empty"
                      : s.key === "colour"
                        ? colourPrice === 0
                          ? "Natural"
                          : `₹${colourPrice}`
                        : `₹${(item as QuestBaseItem | QuestOilItem | QuestVesselItem).price}`;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setActiveStep(s.key)}
                        className={`text-left p-2 rounded-xl border-2 transition-all cursor-pointer ${
                          softLocked ? "opacity-55" : ""
                        }`}
                        style={{
                          borderColor: active ? accent : item ? "#8C734B" : "#E2DDD3",
                          background: active ? "#FFFFFF" : "#F4F0E8",
                        }}
                      >
                        <div
                          className="flex items-center justify-between text-[10px] font-mono font-bold"
                          style={{ color: active ? accent : "#78746D" }}
                        >
                          <span>{s.num}</span>
                          <span>{item ? "✓" : softLocked ? "🔒" : "·"}</span>
                        </div>
                        <div className="text-[11px] font-bold text-brand-charcoal truncate mt-0.5">{s.title}</div>
                        <div className="text-[10px] text-brand-stone truncate">{priceText}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Presets */}
              <div className="relative z-10 mt-3.5 pt-3 border-t border-[#E6E0D6] flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-brand-stone">Quick Load:</span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-[#D8D1C5] bg-white text-brand-charcoal hover:border-brand-brass cursor-pointer transition-colors"
                    >
                      ⚡ {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Kit Checkout Summary */}
            <div className="rounded-2xl border border-brand-linen bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-brand-stone">Ekora Multi-SKU Kit</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-bold font-mono text-brand-charcoal">
                      ₹{kitTotal.toLocaleString("en-IN")}
                    </span>
                    <span className="text-xs font-semibold text-brand-sage">+{ekoraPoints} Ekora Pts</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={saveCurrentBlend}
                    className="text-xs font-semibold text-brand-brass hover:underline underline-offset-4 cursor-pointer"
                  >
                    Save Blend
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReceipt((v) => !v)}
                    className="text-xs font-semibold underline underline-offset-4 text-brand-stone hover:text-brand-charcoal cursor-pointer"
                  >
                    View 4 Options
                  </button>
                </div>
              </div>

              {showReceipt && (
                <div className="pt-2 border-t border-brand-linen space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <button type="button" onClick={() => setActiveStep("base")} className="text-left text-brand-stone hover:text-brand-charcoal truncate cursor-pointer">
                      <strong className="text-brand-charcoal">Base:</strong> {selectedBase ? `#${selectedBase.id} · ${selectedBase.name}` : "Click to choose"}
                    </button>
                    <span className="font-mono shrink-0">{selectedBase ? `₹${selectedBase.price}` : "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <button type="button" onClick={() => setActiveStep("scent")} className="text-left text-brand-stone hover:text-brand-charcoal truncate cursor-pointer">
                      <strong className="text-brand-charcoal">Scent:</strong> {selectedScent ? `#${selectedScent.id} · ${selectedScent.name}` : "Click to choose"}
                    </button>
                    <span className="font-mono shrink-0">{selectedScent ? `₹${selectedScent.price}` : "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <button type="button" onClick={() => setActiveStep("colour")} className="text-left text-brand-stone hover:text-brand-charcoal truncate cursor-pointer">
                      <strong className="text-brand-charcoal">Colour:</strong>{" "}
                      {selectedColour ? `#${getColourVariantId(selectedColour)} · ${selectedColour.colorName} (${getColourPack(selectedColour)})` : "Click to choose"}
                    </button>
                    <span className="font-mono shrink-0">{selectedColour ? `₹${colourPrice}` : "—"}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <button type="button" onClick={() => setActiveStep("label")} className="text-left text-brand-stone hover:text-brand-charcoal truncate cursor-pointer">
                      <strong className="text-brand-charcoal">Vessel:</strong> {selectedVessel ? `#${selectedVessel.id} · ${selectedVessel.name}` : "Click to choose"}
                    </button>
                    <span className="font-mono shrink-0">{selectedVessel ? `₹${selectedVessel.price}` : "—"}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  disabled={!(selectedBase && selectedScent) || addingToCart}
                  onClick={handleAddKitToCart}
                  className="py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-widest text-[#FAF8F5] disabled:opacity-35 cursor-pointer transition-opacity"
                  style={{ background: selectedBase && selectedScent ? accent : "#181715" }}
                >
                  {addingToCart
                    ? "Adding Kit..."
                    : filledCount === 4
                      ? `Add Complete Loadout (₹${kitTotal.toLocaleString("en-IN")}) →`
                      : selectedBase && selectedScent
                        ? `Add ${filledCount} Equipped SKUs (₹${kitTotal.toLocaleString("en-IN")}) →`
                        : "Equip Base + Scent to Continue"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const payload = {
                      formulaCode,
                      craft,
                      customLabel: customLabel.trim() || null,
                      recommendedLoadPct: craftCfg.loadPct,
                      options: {
                        base: selectedBase,
                        scent: selectedScent,
                        colour: selectedColour
                          ? {
                              variantId: getColourVariantId(selectedColour),
                              productId: selectedColour.productId,
                              shade: selectedColour.colorName,
                              size: getColourPack(selectedColour),
                              safety: selectedColour.badge,
                              hex: selectedColour.hex,
                              priceINR: colourPrice,
                            }
                          : null,
                        vessel: selectedVessel,
                      },
                    };
                    navigator.clipboard?.writeText(JSON.stringify(payload, null, 2)).catch(() => {});
                    setToast(`Retrieved & copied 4-slot JSON (${formulaCode})`);
                  }}
                  className="py-3 px-3 rounded-xl text-xs font-semibold border border-brand-linen bg-brand-bg text-brand-charcoal hover:border-brand-brass cursor-pointer"
                >
                  {"{ }"} JSON
                </button>
              </div>
              {toast && (
                <div className="text-xs text-center font-medium text-brand-sage bg-brand-sage/10 border border-brand-sage/30 rounded-xl py-2 px-3">
                  {toast}
                </div>
              )}
            </div>
          </section>

          {/* Right Column: Apothecary Cabinet */}
          <main className="lg:col-span-7 rounded-3xl border border-brand-linen bg-white p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-brand-linen">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-widest" style={{ color: accent }}>
                  {activeStep === "base" && `Slot 01 · ${craftCfg.catLabel}`}
                  {activeStep === "scent" &&
                    (craft === "candle"
                      ? "Slot 02 · Candle-safe & essential oils (all in-stock)"
                      : "Slot 02 · Calibrated: Cosmetic-safe & skin-safe oils only")}
                  {activeStep === "colour" && "Slot 03 · Color Variants"}
                  {activeStep === "label" && "Slot 04 · Vessels & Labels"}
                </span>
                <h2 className="font-[family-name:var(--font-quest-serif)] text-xl sm:text-2xl font-bold text-brand-charcoal">
                  {activeStep === "base" && `Full In-Stock ${craftCfg.label} Bases`}
                  {activeStep === "scent" && `Equip a ${FAMILIES[family].label} Scent`}
                  {activeStep === "colour" &&
                    `Pick a Color Shade (${craft === "candle" ? "Candle & Mica" : "Cosmetic-Safe"})`}
                  {activeStep === "label" && `Choose ${craftCfg.label} Packaging & Labels`}
                </h2>
              </div>
              <span className="font-mono text-xs text-brand-stone">
                Showing <strong>{visibleOptions.length}</strong> of <strong>{activeOptions.length}</strong> in stock
              </span>
            </div>

            {/* Slot Sub-controls */}
            {activeStep === "scent" && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(Object.entries(FAMILIES) as [ScentFamilyKey, typeof FAMILIES.woody][]).map(([k, f]) => {
                  const active = family === k;
                  const famCount = catalog.oils.filter((o) => o.family === k && (craft === "candle" || o.cosmeticSafe)).length;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setFamily(k);
                        setSlotOffset((prev) => ({ ...prev, scent: 0 }));
                      }}
                      className="p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer"
                      style={{
                        borderColor: active ? f.color : "#E8E5DF",
                        background: active ? f.softBg : "#FAF8F5",
                      }}
                    >
                      <div
                        className="flex items-center justify-between gap-1 text-xs font-bold"
                        style={{ color: active ? f.color : "#181715" }}
                      >
                        <span className="flex items-center gap-1.5">
                          <FamilyCrest family={k} />
                          <span>{f.label}</span>
                        </span>
                        <span className="font-mono text-[10px]">{famCount}</span>
                      </div>
                      <div className="text-[11px] text-brand-stone truncate mt-1">{f.tagline}</div>
                    </button>
                  );
                })}
              </div>
            )}

            {activeStep === "colour" && (
              <div className="space-y-2.5">
                <div className="text-[11px] text-brand-stone">
                  {craft === "candle"
                    ? "Showing in-stock Candle Dyes & Cosmetic-Safe Micas"
                    : "Calibrated: Cosmetic-Safe & Mica shades only (candle-only dyes hidden)"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_GROUPS.map((g) => {
                    const active = colourGroup === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setColourGroup(g.id);
                          setSlotOffset((prev) => ({ ...prev, colour: 0 }));
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                          active
                            ? "border-brand-brass bg-brand-brass/15 text-brand-charcoal"
                            : "border-brand-linen bg-brand-bg text-brand-stone"
                        }`}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(craft === "candle"
                    ? [
                        { id: "ALL", label: "All Candle-Safe" },
                        { id: "C", label: "Candle Color" },
                        { id: "M", label: "Cosmetic-Safe · Mica" },
                      ]
                    : [
                        { id: "ALL", label: "All Cosmetic-Safe" },
                        { id: "S", label: "Liquid Cosmetic-Safe" },
                        { id: "M", label: "Cosmetic-Safe · Mica" },
                      ]
                  ).map((s) => {
                    const active = colourSafety === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setColourSafety(s.id);
                          setSlotOffset((prev) => ({ ...prev, colour: 0 }));
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                          active
                            ? "border-[#0F766E] bg-[#0F766E]/15 text-brand-charcoal font-bold"
                            : "border-brand-linen bg-brand-bg text-brand-stone"
                        }`}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeStep === "label" && (
              <div className="flex flex-wrap gap-1.5">
                {(craft === "candle"
                  ? [
                      { id: "ALL", label: "All" },
                      { id: "Jar", label: "Candle Jars" },
                      { id: "Tin", label: "Metal Tins" },
                      { id: "Label", label: "Labels & Pouches" },
                    ]
                  : craft === "soap"
                    ? [
                        { id: "ALL", label: "All" },
                        { id: "Tin", label: "Metal Tins" },
                        { id: "Cosmetic", label: "Cosmetic Jars" },
                        { id: "Label", label: "Labels & Pouches" },
                      ]
                    : [
                        { id: "ALL", label: "All" },
                        { id: "Bottle", label: "Attar & Perfume Bottles" },
                        { id: "Cosmetic", label: "Droppers & Jars" },
                        { id: "Label", label: "Labels & Pouches" },
                      ]
                ).map((s) => {
                  const active = vesselSub === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setVesselSub(s.id);
                        setSlotOffset((prev) => ({ ...prev, label: 0 }));
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        active
                          ? "border-brand-brass bg-brand-brass/15 text-brand-charcoal"
                          : "border-brand-linen bg-brand-bg text-brand-stone"
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Search + Pagination */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={slotQuery[activeStep]}
                onChange={(e) => {
                  const val = e.target.value;
                  setSlotQuery((prev) => ({ ...prev, [activeStep]: val }));
                  setSlotOffset((prev) => ({ ...prev, [activeStep]: 0 }));
                }}
                placeholder={
                  activeStep === "base"
                    ? `Search ${craftCfg.label.toLowerCase()} bases (e.g. Aloe, Goat Milk, Soy 464)...`
                    : activeStep === "scent"
                      ? `Search ${FAMILIES[family].label.toLowerCase()} scents (e.g. Sandalwood, Mogra, Mint)...`
                      : activeStep === "colour"
                        ? "Filter shade by color name (e.g. Blue, Yellow, Green, Pink, Gold)..."
                        : "Search jars, tins, bottles, or labels..."
                }
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl text-xs border border-brand-linen bg-brand-bg text-brand-charcoal focus:outline-none focus:border-brand-brass"
              />
              {activeStep !== "base" && activeOptions.length > pageSize && !isAll && (
                <button
                  type="button"
                  onClick={() =>
                    setSlotOffset((prev) => ({
                      ...prev,
                      [activeStep]: (prev[activeStep] || 0) + pageSize >= activeOptions.length ? 0 : (prev[activeStep] || 0) + pageSize,
                    }))
                  }
                  className="px-3 py-2 rounded-xl text-xs font-semibold border border-brand-linen bg-brand-bg text-brand-charcoal hover:border-brand-brass cursor-pointer whitespace-nowrap"
                >
                  Next {pageSize} ↻
                </button>
              )}
              {activeStep !== "base" && activeOptions.length > pageSize && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAll((prev) => ({ ...prev, [activeStep]: !prev[activeStep] }));
                    setSlotOffset((prev) => ({ ...prev, [activeStep]: 0 }));
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-semibold border border-brand-brass/50 text-brand-brass cursor-pointer whitespace-nowrap"
                >
                  {isAll ? `Collapse to ${pageSize}` : `Show All (${activeOptions.length})`}
                </button>
              )}
            </div>

            {/* Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {visibleOptions.length === 0 && (
                <div className="col-span-full p-8 text-center rounded-2xl border border-dashed border-brand-linen text-xs text-brand-stone space-y-2">
                  <div>No in-stock options matched your filter.</div>
                  <button
                    type="button"
                    onClick={() => {
                      setSlotQuery((prev) => ({ ...prev, [activeStep]: "" }));
                      setSlotOffset((prev) => ({ ...prev, [activeStep]: 0 }));
                      if (activeStep === "colour") {
                        setColourGroup("ALL");
                        setColourSafety("ALL");
                      }
                      if (activeStep === "label") setVesselSub("ALL");
                    }}
                    className="px-3 py-1.5 rounded-xl border border-brand-linen font-semibold text-brand-charcoal cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              )}

              {activeStep === "base" &&
                (visibleOptions as QuestBaseItem[]).map((b) => {
                  const equipped = selectedBase?.id === b.id;
                  return (
                    <article
                      key={b.id}
                      className="rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-3 bg-white transition-colors"
                      style={{ borderColor: equipped ? "#8C734B" : "#E8E5DF" }}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase text-[#0F766E] font-bold">
                            {b.stock && b.stock <= 5 ? `Only ${b.stock} left` : `In Stock · ${b.pack}`}
                          </span>
                          <span className="font-mono text-sm font-bold text-brand-charcoal">₹{b.price}</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <div
                            className="w-9 h-9 rounded-xl border-2 border-black/20 shrink-0 shadow-inner"
                            style={{ background: b.hex }}
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold leading-snug text-brand-charcoal">{b.name}</h3>
                            <span className="font-mono text-[10px] text-brand-stone">
                              #{b.id} · {b.finish} finish
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => equipBase(b)}
                        className="w-full py-2 px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                        style={{
                          background: equipped ? "#8C734B" : "#FAF8F5",
                          color: equipped ? "#FAF8F5" : "#181715",
                          border: `1.5px solid ${equipped ? "#8C734B" : "#E8E5DF"}`,
                        }}
                      >
                        {equipped ? "✓ Equipped Base" : "Equip Base"}
                      </button>
                    </article>
                  );
                })}

              {activeStep === "scent" &&
                (visibleOptions as QuestOilItem[]).map((o) => {
                  const equipped = selectedScent?.id === o.id;
                  const famColor = FAMILIES[family].color;
                  return (
                    <article
                      key={o.id}
                      className="rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-3 bg-white transition-colors"
                      style={{ borderColor: equipped ? famColor : "#E8E5DF" }}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ background: `${famColor}18`, color: famColor }}
                          >
                            {o.cosmeticSafe ? "Cosmetic-Safe" : "Candle-Only"}
                          </span>
                          <span className="font-mono text-sm font-bold text-brand-charcoal">₹{o.price}</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <div className="w-9 h-11 rounded-lg border border-black/20 bg-brand-bg flex flex-col items-center justify-between p-1 shrink-0">
                            <div className="w-3.5 h-1.5 rounded-xs bg-brand-charcoal" />
                            <div className="w-5 h-5 rounded-full border border-black/15" style={{ background: famColor, opacity: 0.85 }} />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold leading-snug text-brand-charcoal">{o.name}</h3>
                            <span className="font-mono text-[10px] text-brand-stone">
                              #{o.id} · {o.pack}
                            </span>
                          </div>
                        </div>
                        <div className="text-[11px] text-brand-stone leading-snug">{o.notes}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => equipScent(o)}
                        className="w-full py-2 px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                        style={{
                          background: equipped ? famColor : "#FAF8F5",
                          color: equipped ? "#FAF8F5" : "#181715",
                          border: `1.5px solid ${equipped ? famColor : "#E8E5DF"}`,
                        }}
                      >
                        {equipped ? "✓ Equipped Scent" : "Equip Scent"}
                      </button>
                    </article>
                  );
                })}

              {activeStep === "colour" &&
                (visibleOptions as QuestColourItem[]).map((c) => {
                  const key = `${c.id}:${c.badgeCode}`;
                  const curIdx = packOverrides[key] ?? 0;
                  const activePack = c.packs[curIdx] || c.packs[0];
                  const equipped = selectedColour?.id === c.id && selectedColour?.badgeCode === c.badgeCode;
                  const badgeTone = c.badgeCode === "M" ? "#0F766E" : c.badgeCode === "S" ? "#B83B5E" : "#A3521D";
                  return (
                    <article
                      key={key}
                      className="rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-2.5 bg-white transition-colors"
                      style={{ borderColor: equipped ? accent : "#E8E5DF" }}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ background: `${badgeTone}18`, color: badgeTone }}
                          >
                            {c.badge}
                          </span>
                          <span className="font-mono text-sm font-bold text-brand-charcoal">
                            {activePack.price === 0 ? "₹0" : `₹${activePack.price}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-full border-2 border-black/20 shrink-0 shadow-inner"
                            style={{ background: c.hex }}
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold leading-snug text-brand-charcoal">{c.colorName}</h3>
                            {c.packs.length > 1 ? (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {c.packs.map((pk, idx) => (
                                  <button
                                    key={pk.size}
                                    type="button"
                                    onClick={() => {
                                      setPackOverrides((prev) => ({ ...prev, [key]: idx }));
                                      if (equipped) setSelectedColour({ ...c, selectedPackIdx: idx });
                                    }}
                                    className={`px-2 py-0.5 rounded-md font-mono text-[10px] border cursor-pointer ${
                                      idx === curIdx
                                        ? "border-brand-charcoal bg-brand-charcoal text-brand-bg font-bold"
                                        : "border-brand-linen bg-brand-bg text-brand-stone"
                                    }`}
                                  >
                                    {pk.size}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <span className="font-mono text-[10px] text-brand-stone">{activePack.size} · In Stock</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => equipColour(c)}
                        className="w-full py-2 px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                        style={{
                          background: equipped ? accent : "#FAF8F5",
                          color: equipped ? "#FAF8F5" : "#181715",
                          border: `1.5px solid ${equipped ? accent : "#E8E5DF"}`,
                        }}
                      >
                        {equipped ? "✓ Equipped Shade" : "Equip Shade"}
                      </button>
                    </article>
                  );
                })}

              {activeStep === "label" &&
                (visibleOptions as QuestVesselItem[]).map((v) => {
                  const equipped = selectedVessel?.id === v.id;
                  return (
                    <article
                      key={v.id}
                      className="rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-3 bg-white transition-colors"
                      style={{ borderColor: equipped ? accent : "#E8E5DF" }}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase text-[#0F766E]">
                            {v.sub} · In Stock
                          </span>
                          <span className="font-mono text-sm font-bold text-brand-charcoal">₹{v.price}</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <div className="w-9 h-9 rounded-xl border border-brand-linen bg-brand-bg flex items-center justify-center font-mono text-[10px] font-bold shrink-0 text-brand-charcoal">
                            #{v.id.slice(0, 5)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold leading-snug text-brand-charcoal">{v.name}</h3>
                            <span className="font-mono text-[10px] text-brand-stone">{v.pack}</span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => equipVessel(v)}
                        className="w-full py-2 px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                        style={{
                          background: equipped ? accent : "#FAF8F5",
                          color: equipped ? "#FAF8F5" : "#181715",
                          border: `1.5px solid ${equipped ? accent : "#E8E5DF"}`,
                        }}
                      >
                        {equipped ? "✓ Equipped Finishing" : "Equip Finishing"}
                      </button>
                    </article>
                  );
                })}
            </div>
          </main>
        </div>

        {/* Retrieve Blend Modal */}
        {retrieveOpen && (
          <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="rounded-3xl border-2 border-[#E2DDD3] bg-[#FAF8F5] text-brand-charcoal max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[88vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-[#0F766E] font-bold">
                    Loadout Retrieval
                  </span>
                  <h3 className="font-[family-name:var(--font-quest-serif)] text-lg font-bold">
                    Retrieve Base, Scent, Colour &amp; Vessel
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRetrieveOpen(false)}
                  className="text-xs font-semibold text-brand-stone hover:text-brand-charcoal cursor-pointer"
                >
                  Close ✕
                </button>
              </div>

              <div className="p-3.5 rounded-2xl border border-[#DCD6CB] bg-white space-y-2">
                <label htmlFor="sq-formula-code" className="block text-xs font-bold">
                  Paste Formula Code
                </label>
                <div className="flex gap-2">
                  <input
                    id="sq-formula-code"
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="e.g. SQ:soap:2409:8004:skip-colour:167"
                    className="flex-1 px-3 py-2 rounded-xl text-xs font-mono border border-[#DCD6CB] bg-brand-bg focus:outline-none focus:border-[#0F766E]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const err = loadFormulaCode(codeInput);
                      if (err) setCodeError(err);
                      else setRetrieveOpen(false);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0F766E] text-white cursor-pointer"
                  >
                    Retrieve
                  </button>
                </div>
                {codeError && <p className="text-[11px] text-[#B83B5E] font-medium">{codeError}</p>}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-brand-stone">
                    Saved &amp; Sample Blends
                  </span>
                  <span className="text-[11px] text-brand-stone">Click to load all 4 slots</span>
                </div>
                {combinedSaved.map((item) => (
                  <div
                    key={item.code}
                    className="p-3 rounded-2xl border border-[#DCD6CB] bg-white flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-bold truncate">
                        {item.customLabel}{" "}
                        <span className="font-mono text-[10px] font-normal text-brand-stone">
                          {item.savedAt ? `· Saved ${item.savedAt}` : "· Studio Sample"}
                        </span>
                      </div>
                      <div className="text-[11px] text-brand-umber truncate">
                        {item.baseName} · {item.scentName} · {item.colourName}
                      </div>
                      <div className="font-mono text-[10px] text-brand-brass truncate">{item.code}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        loadFormulaCode(item.code);
                        setRetrieveOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-brand-charcoal text-brand-bg shrink-0 cursor-pointer"
                    >
                      Load 4 Slots
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Side Quest Modal */}
        {quizOpen && (
          <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="rounded-3xl border-2 border-[#E2DDD3] bg-[#FAF8F5] text-brand-charcoal max-w-md w-full p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-widest text-brand-brass font-bold">
                  Side Quest · 3-Question Matcher
                </span>
                <button
                  type="button"
                  onClick={() => setQuizOpen(false)}
                  className="text-xs font-semibold text-brand-stone hover:text-brand-charcoal cursor-pointer"
                >
                  Close ✕
                </button>
              </div>

              {quizStep === 0 && (
                <div className="space-y-2">
                  <div className="font-[family-name:var(--font-quest-serif)] text-lg font-bold">
                    1/3 · What are we formulating?
                  </div>
                  {(
                    [
                      { id: "candle", label: "Soy / Paraffin / Beeswax Candles" },
                      { id: "soap", label: "Artisan Melt & Pour Soaps (Cosmetic-Safe Only)" },
                      { id: "perfume", label: "Fine Perfume / Roll-On Attar" },
                    ] as { id: CraftDiscipline; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setQuizAnswers((prev) => ({ ...prev, craft: opt.id }));
                        setQuizStep(1);
                      }}
                      className="w-full p-3 rounded-xl border border-[#DCD6CB] bg-white text-left text-xs font-bold hover:border-brand-brass cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {quizStep === 1 && (
                <div className="space-y-2">
                  <div className="font-[family-name:var(--font-quest-serif)] text-lg font-bold">
                    2/3 · Pick your signature scent class
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.entries(FAMILIES) as [ScentFamilyKey, typeof FAMILIES.woody][]).map(([k, f]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          setQuizAnswers((prev) => ({ ...prev, family: k }));
                          setQuizStep(2);
                        }}
                        className="p-3 rounded-xl border border-[#DCD6CB] bg-white text-left hover:border-brand-brass cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: f.color }}>
                          <FamilyCrest family={k} />
                          <span>{f.label}</span>
                        </div>
                        <div className="text-[11px] text-brand-stone mt-1">{f.tagline}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {quizStep === 2 && (
                <div className="space-y-2">
                  <div className="font-[family-name:var(--font-quest-serif)] text-lg font-bold">
                    3/3 · Colour &amp; Finishing Style
                  </div>
                  {(
                    [
                      { id: "natural", label: "Keep Base's Natural Colour + Trial Finishing" },
                      { id: "tinted", label: "Add Matching Shade / Mica + Boutique Packaging" },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        const targetCraft = quizAnswers.craft || "soap";
                        const targetFam = quizAnswers.family || "fresh";
                        const bases = catalog.bases.filter((b) => b.craft === targetCraft);
                        const b = bases.find((x) => x.id === "2409" || x.id === "854") || bases[0] || null;
                        const oils = catalog.oils.filter(
                          (o) => o.family === targetFam && (targetCraft === "candle" || o.cosmeticSafe)
                        );
                        const s = oils[0] || null;
                        const cols = catalog.colours.filter((c) =>
                          targetCraft === "candle" ? c.forCandle : c.forSoap
                        );
                        const colRaw =
                          mode.id === "natural"
                            ? cols[0]
                            : cols.find((c) => c.badgeCode === "M" || c.badgeCode === "C") || cols[0];
                        const c: SelectedColour | null = colRaw ? { ...colRaw, selectedPackIdx: 0 } : null;
                        const vList = catalog.vessels.filter((v) => (v.mask & CRAFTS[targetCraft].mask) !== 0);
                        const l = vList[0] || null;

                        setCraft(targetCraft);
                        setFamily(targetFam);
                        setSelectedBase(b);
                        setSelectedScent(s);
                        setSelectedColour(c);
                        setSelectedVessel(l);
                        setActiveStep("base");
                        setQuizOpen(false);
                        checkCompletion(b, s, c, l);
                      }}
                      className="w-full p-3 rounded-xl border border-[#DCD6CB] bg-white text-left text-xs font-bold hover:border-brand-brass cursor-pointer"
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
