"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Flame,
  Flower2,
  Droplets,
  Sparkles,
  RotateCcw,
  MessageCircle,
  Package,
  Leaf,
  Trees,
  Coffee,
  Wind,
} from "lucide-react";
import ProductImageClient from "@/components/ProductImageClient";
import QuickAddButton from "@/components/QuickAddButton";
import type { ScentQuestPool, ScentQuestProduct } from "@/lib/scent-quest";

type CraftId = "candles" | "perfumes" | "soap" | "diffusers";
type VibeId = "warm" | "fresh" | "floral" | "woody" | "sweet" | "herbal";
type GoalId = "beginner" | "hobbyist" | "brand" | "gifting";
type PackId = "trial" | "starter" | "studio";

interface QuestAnswers {
  craft: CraftId | null;
  vibe: VibeId | null;
  goal: GoalId | null;
  pack: PackId | null;
}

const CRAFTS: Array<{
  id: CraftId;
  label: string;
  tagline: string;
  icon: typeof Flame;
  kitMatch: string;
}> = [
  { id: "candles", label: "Candles & Home Glow", tagline: "Soy wax, wicks, jars & sculptural pours", icon: Flame, kitMatch: "Kit Level 1" },
  { id: "perfumes", label: "Perfumes & Attars", tagline: "Roll-on attars, EDP sprays & fine scents", icon: Droplets, kitMatch: "Kit Level 1" },
  { id: "soap", label: "Artisan Soaps & Bath", tagline: "Melt & pour bars, skin-safe oils & clays", icon: Flower2, kitMatch: "Kit Level 1" },
  { id: "diffusers", label: "Diffusers & Spaces", tagline: "Reed bottles, car hanging scents & mists", icon: Wind, kitMatch: "Kit Level 1" },
];

const VIBES: Array<{
  id: VibeId;
  label: string;
  notes: string;
  swatch: string;
  icon: typeof Sparkles;
  archetype: string;
  pyramid: { top: string; heart: string; base: string };
}> = [
  {
    id: "warm",
    label: "Warm & Cozy",
    notes: "Amber · Vanilla · Honey · Spice",
    swatch: "from-amber-200 via-orange-200 to-amber-100",
    icon: Flame,
    archetype: "The Golden Hearth Maker",
    pyramid: { top: "Spiced Citrus", heart: "Honeyed Amber", base: "Vanilla & Soft Musk" },
  },
  {
    id: "fresh",
    label: "Fresh & Crisp",
    notes: "Citrus · White Tea · Rain · Mint",
    swatch: "from-sky-100 via-emerald-100 to-stone-100",
    icon: Wind,
    archetype: "The Morning Mist Curator",
    pyramid: { top: "Lemon Zest & Bergamot", heart: "White Tea & Rain", base: "Clean Cedar" },
  },
  {
    id: "floral",
    label: "Floral & Romantic",
    notes: "Rose · Mogra · Jasmine · Peony",
    swatch: "from-rose-100 via-pink-100 to-amber-50",
    icon: Flower2,
    archetype: "The Petal Atelier Artisan",
    pyramid: { top: "Dewy Peony", heart: "Mogra & Damask Rose", base: "Velvet Musk" },
  },
  {
    id: "woody",
    label: "Rich & Woody",
    notes: "Oud · Sandalwood · Cedar · Vetiver",
    swatch: "from-stone-300 via-amber-100 to-stone-200",
    icon: Trees,
    archetype: "The Midnight Perfumer",
    pyramid: { top: "Dry Spice", heart: "Sandalwood & Cedar", base: "Smoked Oud & Vetiver" },
  },
  {
    id: "sweet",
    label: "Sweet & Gourmand",
    notes: "Coffee · Caramel · Berry · Mango",
    swatch: "from-orange-200 via-rose-100 to-amber-100",
    icon: Coffee,
    archetype: "The Bakery & Cafe Alchemist",
    pyramid: { top: "Wild Berry", heart: "Roasted Coffee & Caramel", base: "Warm Cream" },
  },
  {
    id: "herbal",
    label: "Sacred & Herbal",
    notes: "Lavender · Incense · Rosemary · Clove",
    swatch: "from-emerald-100 via-stone-200 to-amber-50",
    icon: Leaf,
    archetype: "The Botanical Sanctuary Maker",
    pyramid: { top: "Rosemary & Eucalyptus", heart: "Lavender & Clove", base: "Sacred Olibanum" },
  },
];

const GOALS: Array<{
  id: GoalId;
  label: string;
  tagline: string;
  recommendedKit: string;
  recommendedCourse: string;
  kitPrice: string;
}> = [
  {
    id: "beginner",
    label: "First-Time Beginner",
    tagline: "Guide me through my very first pour",
    recommendedKit: "Kit Level 1",
    recommendedCourse: "Level 1 — Foundations / Beginner (₹1,800)",
    kitPrice: "₹3,400",
  },
  {
    id: "hobbyist",
    label: "Creative Hobbyist",
    tagline: "I want bakery, drink & designer-style builds",
    recommendedKit: "Kit Level 2 - Bakery",
    recommendedCourse: "Level 2 — Intermediate Bakery (₹3,200)",
    kitPrice: "₹3,400",
  },
  {
    id: "brand",
    label: "Launching My Own Brand",
    tagline: "Testing hero scents before scaling up",
    recommendedKit: "Kit Level 2 - Drinks",
    recommendedCourse: "Level 2 — Intermediate Drinks (₹3,400)",
    kitPrice: "₹3,400",
  },
  {
    id: "gifting",
    label: "Festive & Gifting",
    tagline: "Diwali, weddings & handcrafted hampers",
    recommendedKit: "Kit Level 2 - Indian Festivities",
    recommendedCourse: "Level 2 — Indian Festives (₹2,200)",
    kitPrice: "₹3,400",
  },
];

const PACKS: Array<{
  id: PackId;
  label: string;
  tagline: string;
  tip: string;
}> = [
  {
    id: "trial",
    label: "Trial Sampler Path",
    tagline: "Start small with 1-unit trial packs & oils",
    tip: "Low risk — test throw, scent stability & customer feedback first.",
  },
  {
    id: "starter",
    label: "Guided Starter Kit",
    tagline: "Matched materials + moulds + workshop pairing",
    tip: "Zero guesswork — everything pre-paired for your first collection.",
  },
  {
    id: "studio",
    label: "Studio Builder Bundle",
    tagline: "Ready to scale into bulk packs or private label",
    tip: "Eligible for volume tier pricing & GST billing for ITC claims.",
  },
];

const STEP_TITLES = [
  "Choose your craft",
  "Pick your scent vibe",
  "What is your goal?",
  "Select your pack style",
];

export default function ScentQuest({ catalogPool }: { catalogPool: ScentQuestPool }) {
  const [step, setStep] = useState(0); // 0..3 = quiz steps, 4 = result
  const [answers, setAnswers] = useState<QuestAnswers>({
    craft: null,
    vibe: null,
    goal: null,
    pack: null,
  });

  const activeCraft = CRAFTS.find((c) => c.id === answers.craft) || CRAFTS[0];
  const activeVibe = VIBES.find((v) => v.id === answers.vibe) || VIBES[0];
  const activeGoal = GOALS.find((g) => g.id === answers.goal) || GOALS[0];
  const activePack = PACKS.find((p) => p.id === answers.pack) || PACKS[1];

  const matchedProducts = useMemo<ScentQuestProduct[]>(() => {
    const pool = catalogPool[activeCraft.id] || [];
    const bases = pool.filter((p) => p.role === "base" || p.role === "tool").slice(0, 2);
    const matchingScents = pool.filter(
      (p) => p.role === "scent" && p.vibes.includes(activeVibe.id)
    );
    const fallbackScents = pool.filter(
      (p) => p.role === "scent" && !p.vibes.includes(activeVibe.id)
    );
    const scents = [...matchingScents, ...fallbackScents].slice(0, 4);
    return [...bases, ...scents].slice(0, 6);
  }, [catalogPool, activeCraft.id, activeVibe.id]);

  const selectAndAdvance = <K extends keyof QuestAnswers>(key: K, value: QuestAnswers[K]) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setStep((s) => Math.min(4, s + 1));
  };

  const resetQuest = () => {
    setAnswers({ craft: null, vibe: null, goal: null, pack: null });
    setStep(0);
  };

  const whatsappMessage = encodeURIComponent(
    `Hi Ekora Bazaar! My Scent Quest result is "${activeVibe.archetype}" (${activeCraft.label} · ${activeVibe.label} · ${activeGoal.label}). I'm interested in ${activeGoal.recommendedKit} (${activeGoal.kitPrice}) and the ${activePack.label}.`
  );

  return (
    <section
      id="scent-quest"
      aria-labelledby="scent-quest-heading"
      className="py-10 md:py-14 px-4 md:px-6 bg-[#FAF8F5] scroll-mt-20"
    >
      <div className="max-w-5xl mx-auto">
        <div className="rounded-3xl border border-brand-linen bg-white shadow-sm overflow-hidden">
          {/* Top Quest Bar */}
          <div className="bg-[#181715] text-[#FAF8F5] px-5 py-4 sm:px-8 sm:py-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#C46B2D]/25 border border-[#E6A266]/40 text-[#F3C48F]">
                <Compass className="w-4.5 h-4.5" />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F3C48F] m-0">
                  Interactive Starter Kit Matcher
                </p>
                <h2
                  id="scent-quest-heading"
                  className="font-serif text-xl sm:text-2xl font-bold leading-tight m-0"
                >
                  The Scent Quest
                </h2>
              </div>
            </div>

            {step < 4 ? (
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#D9D0C4]">
                  Step {step + 1} of 4
                </span>
                <div className="w-24 sm:w-32 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-[#E6A266] transition-all duration-300"
                    style={{ width: `${((step + 1) / 4) * 100}%` }}
                  />
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={resetQuest}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 hover:border-[#E6A266] px-3.5 py-1.5 text-xs font-semibold text-[#FAF8F5] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retake Quest</span>
              </button>
            )}
          </div>

          {/* Quest Body */}
          <div className="p-5 sm:p-8">
            {step < 4 && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-5">
                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-brand-charcoal m-0">
                    {STEP_TITLES[step]}
                  </h3>
                  {step > 0 && (
                    <button
                      type="button"
                      onClick={() => setStep((s) => Math.max(0, s - 1))}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-brand-charcoal transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                  )}
                </div>

                {/* Step 0: Craft */}
                {step === 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {CRAFTS.map((craft) => {
                      const Icon = craft.icon;
                      const selected = answers.craft === craft.id;
                      return (
                        <button
                          key={craft.id}
                          type="button"
                          onClick={() => selectAndAdvance("craft", craft.id)}
                          className={`text-left rounded-2xl border p-4 sm:p-5 flex items-start gap-3.5 transition-all cursor-pointer group ${
                            selected
                              ? "border-[#C46B2D] bg-amber-50/70"
                              : "border-brand-linen bg-[#FAF8F5]/60 hover:border-[#C46B2D]/70 hover:bg-white"
                          }`}
                        >
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-brand-linen text-[#A8520F] group-hover:bg-[#A8520F] group-hover:text-white transition-colors">
                            <Icon className="w-5 h-5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <span className="block font-serif text-base sm:text-lg font-bold text-brand-charcoal mb-0.5">
                              {craft.label}
                            </span>
                            <span className="block text-xs sm:text-sm text-brand-charcoal/70 leading-snug">
                              {craft.tagline}
                            </span>
                          </div>
                          <ArrowRight className="w-4 h-4 text-stone-300 group-hover:text-[#A8520F] shrink-0 mt-1 transition-colors" />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Step 1: Scent Vibe */}
                {step === 1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {VIBES.map((vibe) => {
                      const Icon = vibe.icon;
                      const selected = answers.vibe === vibe.id;
                      return (
                        <button
                          key={vibe.id}
                          type="button"
                          onClick={() => selectAndAdvance("vibe", vibe.id)}
                          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer group ${
                            selected
                              ? "border-[#C46B2D] bg-amber-50/70"
                              : "border-brand-linen bg-white hover:border-[#C46B2D]/70"
                          }`}
                        >
                          <div
                            className={`h-2 w-full rounded-full bg-gradient-to-r ${vibe.swatch} mb-3`}
                          />
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-serif text-base font-bold text-brand-charcoal">
                              {vibe.label}
                            </span>
                            <Icon className="w-4 h-4 text-[#A8520F] shrink-0" />
                          </div>
                          <span className="block text-xs text-stone-600">{vibe.notes}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Step 2: Goal */}
                {step === 2 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {GOALS.map((goal) => {
                      const selected = answers.goal === goal.id;
                      return (
                        <button
                          key={goal.id}
                          type="button"
                          onClick={() => selectAndAdvance("goal", goal.id)}
                          className={`text-left rounded-2xl border p-4 sm:p-5 flex items-center justify-between gap-3 transition-all cursor-pointer group ${
                            selected
                              ? "border-[#C46B2D] bg-amber-50/70"
                              : "border-brand-linen bg-[#FAF8F5]/60 hover:border-[#C46B2D]/70 hover:bg-white"
                          }`}
                        >
                          <div>
                            <span className="block font-serif text-base sm:text-lg font-bold text-brand-charcoal mb-0.5">
                              {goal.label}
                            </span>
                            <span className="block text-xs sm:text-sm text-brand-charcoal/70">
                              {goal.tagline}
                            </span>
                          </div>
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-400 group-hover:border-[#A8520F] group-hover:text-[#A8520F]">
                            {selected ? <Check className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Step 3: Pack Style */}
                {step === 3 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {PACKS.map((pack) => {
                      const selected = answers.pack === pack.id;
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => selectAndAdvance("pack", pack.id)}
                          className={`text-left rounded-2xl border p-5 flex flex-col justify-between transition-all cursor-pointer group ${
                            selected
                              ? "border-[#C46B2D] bg-amber-50/70"
                              : "border-brand-linen bg-[#FAF8F5]/60 hover:border-[#C46B2D]/70 hover:bg-white"
                          }`}
                        >
                          <div>
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#A8520F] mb-2">
                              <Sparkles className="w-3 h-3" />
                              Reveal Match
                            </span>
                            <span className="block font-serif text-lg font-bold text-brand-charcoal mb-1.5">
                              {pack.label}
                            </span>
                            <span className="block text-xs sm:text-sm text-brand-charcoal/75 mb-3">
                              {pack.tagline}
                            </span>
                          </div>
                          <span className="block text-[11px] text-stone-500 pt-2 border-t border-brand-linen">
                            {pack.tip}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Result Reveal */}
            {step === 4 && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/80 via-white to-[#FAF8F5] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="space-y-2 max-w-2xl">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-charcoal text-[#F3C48F] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em]">
                      <Sparkles className="w-3 h-3" />
                      Your Scent Quest Result
                    </span>
                    <h3 className="font-serif text-2xl sm:text-3xl font-bold text-brand-charcoal m-0">
                      {activeVibe.archetype}
                    </h3>
                    <p className="text-xs sm:text-sm text-brand-charcoal/75 m-0 leading-relaxed">
                      <strong>{activeCraft.label}</strong> &middot;{" "}
                      <strong>{activeVibe.label}</strong> ({activeVibe.notes}) &middot;{" "}
                      <strong>{activePack.label}</strong>
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                      <span className="rounded-full bg-white border border-brand-linen px-3 py-1">
                        <strong>Top:</strong> {activeVibe.pyramid.top}
                      </span>
                      <span className="rounded-full bg-white border border-brand-linen px-3 py-1">
                        <strong>Heart:</strong> {activeVibe.pyramid.heart}
                      </span>
                      <span className="rounded-full bg-white border border-brand-linen px-3 py-1">
                        <strong>Base:</strong> {activeVibe.pyramid.base}
                      </span>
                    </div>
                  </div>

                  {/* Matched Kit CTA */}
                  <div className="rounded-2xl border border-brand-linen bg-white p-4 shrink-0 lg:w-72">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A8520F] mb-1">
                      <Package className="w-4 h-4" />
                      <span>Recommended Kit</span>
                    </div>
                    <p className="font-serif text-lg font-bold text-brand-charcoal m-0">
                      {activeGoal.recommendedKit} ({activeGoal.kitPrice})
                    </p>
                    <p className="text-xs text-stone-500 mt-0.5 mb-3">
                      Pairs with {activeGoal.recommendedCourse}
                    </p>
                    <a
                      href={`https://wa.me/919041500605?text=${whatsappMessage}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white px-4 py-2.5 text-xs font-bold transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Order Kit on WhatsApp</span>
                    </a>
                    {activePack.id === "studio" && (
                      <Link
                        href="/private-label"
                        className="mt-2 block text-center text-[11px] font-bold text-[#A8520F] hover:underline"
                      >
                        Scaling a brand? See Private Label &rarr;
                      </Link>
                    )}
                  </div>
                </div>

                {/* Real Matched Catalog Products */}
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                    <h4 className="font-serif text-lg sm:text-xl font-bold text-brand-charcoal m-0">
                      Your Curated Starter Basket ({matchedProducts.length} Live Picks)
                    </h4>
                    <Link
                      href="/shop"
                      className="text-xs font-bold text-[#A8520F] hover:underline"
                    >
                      Browse Full Catalog &rarr;
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {matchedProducts.map((item) => (
                      <div
                        key={item.id}
                        className="group flex flex-col rounded-xl border border-stone-200 bg-[#FAF8F5]/70 p-2.5 hover:border-[#C46B2D]/60 transition-colors"
                      >
                        <Link href={`/products/${item.id}`} className="flex flex-col flex-1">
                          <div className="relative aspect-square w-full rounded-lg bg-white border border-stone-100 overflow-hidden mb-2 flex items-center justify-center">
                            <ProductImageClient
                              src={item.image}
                              alt={item.name}
                              sizes="(max-width: 640px) 45vw, 180px"
                              ambientFrame
                              className=""
                              fallbackSrc="/og-image.jpg"
                            />
                          </div>
                          <span className="text-[9px] uppercase tracking-wider text-[#A8520F] font-bold line-clamp-1 mb-0.5">
                            {item.role === "base" ? "Base / Wax" : item.role === "tool" ? "Essential Tool" : activeVibe.label}
                          </span>
                          <span className="text-xs font-bold text-stone-900 leading-snug line-clamp-2 min-h-[2rem] mb-1 group-hover:text-[#A8520F] transition-colors">
                            {item.name}
                          </span>
                          <span className="mt-auto text-xs font-bold text-stone-950">
                            {item.hasMultipleVariants
                              ? `From ₹${item.price.toLocaleString("en-IN")}`
                              : `₹${item.price.toLocaleString("en-IN")}`}
                          </span>
                        </Link>
                        <QuickAddButton
                          productId={item.id}
                          productName={item.name}
                          basePrice={item.price}
                          category={item.category}
                          inStock={item.inStock}
                          variantLabel={item.firstVariant || item.packagingUnit || undefined}
                          alwaysVisible
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
