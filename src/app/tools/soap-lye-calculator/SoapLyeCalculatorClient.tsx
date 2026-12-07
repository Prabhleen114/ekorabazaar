"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Calculator, Plus, Printer, Trash2 } from "lucide-react";

interface OilSpec {
  id: string;
  name: string;
  naohSap: number;
  kohSap: number;
  hardness: number;
  cleansing: number;
  conditioning: number;
  bubbly: number;
  creamy: number;
}

const SOAP_OILS: OilSpec[] = [
  { id: "coconut", name: "Coconut Oil (76°)", naohSap: 0.183, kohSap: 0.257, hardness: 79, cleansing: 67, conditioning: 10, bubbly: 67, creamy: 12 },
  { id: "olive", name: "Olive Oil (Pomace / Extra Virgin)", naohSap: 0.135, kohSap: 0.189, hardness: 17, cleansing: 0, conditioning: 82, bubbly: 0, creamy: 17 },
  { id: "palm", name: "Palm Oil", naohSap: 0.142, kohSap: 0.199, hardness: 50, cleansing: 1, conditioning: 49, bubbly: 1, creamy: 49 },
  { id: "rice-bran", name: "Rice Bran Oil", naohSap: 0.128, kohSap: 0.179, hardness: 26, cleansing: 1, conditioning: 69, bubbly: 1, creamy: 25 },
  { id: "castor", name: "Castor Oil", naohSap: 0.1286, kohSap: 0.180, hardness: 0, cleansing: 0, conditioning: 98, bubbly: 90, creamy: 90 },
  { id: "shea", name: "Shea Butter", naohSap: 0.128, kohSap: 0.179, hardness: 45, cleansing: 0, conditioning: 54, bubbly: 0, creamy: 45 },
  { id: "mango", name: "Mango Butter", naohSap: 0.128, kohSap: 0.180, hardness: 49, cleansing: 0, conditioning: 48, bubbly: 0, creamy: 49 },
  { id: "cocoa", name: "Cocoa Butter", naohSap: 0.137, kohSap: 0.192, hardness: 61, cleansing: 0, conditioning: 38, bubbly: 0, creamy: 61 },
  { id: "sunflower", name: "Sunflower Oil (Regular)", naohSap: 0.134, kohSap: 0.188, hardness: 11, cleansing: 0, conditioning: 87, bubbly: 0, creamy: 11 },
  { id: "neem", name: "Neem Oil", naohSap: 0.139, kohSap: 0.195, hardness: 39, cleansing: 2, conditioning: 58, bubbly: 2, creamy: 37 },
  { id: "sweet-almond", name: "Sweet Almond Oil", naohSap: 0.137, kohSap: 0.192, hardness: 7, cleansing: 0, conditioning: 89, bubbly: 0, creamy: 7 },
];

interface OilRow {
  oilId: string;
  grams: number;
}

export default function SoapLyeCalculatorClient() {
  const [alkali, setAlkali] = useState<"NaOH" | "KOH">("NaOH");
  const [kohPurity, setKohPurity] = useState<number>(90);
  const [superfat, setSuperfat] = useState<number>(5);
  const [lyeConcentration, setLyeConcentration] = useState<number>(32);
  const [fragrancePct, setFragrancePct] = useState<number>(2.5);
  const [rows, setRows] = useState<OilRow[]>([
    { oilId: "coconut", grams: 150 },
    { oilId: "olive", grams: 200 },
    { oilId: "shea", grams: 100 },
    { oilId: "castor", grams: 50 },
  ]);

  const oilMap = useMemo(() => {
    const m: Record<string, OilSpec> = {};
    for (const o of SOAP_OILS) m[o.id] = o;
    return m;
  }, []);

  const results = useMemo(() => {
    const totalOils = rows.reduce((sum, r) => sum + Math.max(0, Number(r.grams) || 0), 0);
    let rawLye = 0;
    let hardness = 0;
    let cleansing = 0;
    let conditioning = 0;
    let bubbly = 0;
    let creamy = 0;

    for (const r of rows) {
      const g = Math.max(0, Number(r.grams) || 0);
      const spec = oilMap[r.oilId];
      if (!spec || g === 0) continue;
      const sap = alkali === "NaOH" ? spec.naohSap : spec.kohSap;
      rawLye += g * sap;
      if (totalOils > 0) {
        const w = g / totalOils;
        hardness += spec.hardness * w;
        cleansing += spec.cleansing * w;
        conditioning += spec.conditioning * w;
        bubbly += spec.bubbly * w;
        creamy += spec.creamy * w;
      }
    }

    const sfFactor = Math.max(0, 1 - superfat / 100);
    let pureLye = rawLye * sfFactor;
    if (alkali === "KOH") {
      const purityFactor = Math.max(50, Math.min(100, kohPurity)) / 100;
      pureLye = pureLye / purityFactor;
    }

    const conc = Math.max(15, Math.min(50, lyeConcentration)) / 100;
    const waterGrams = conc > 0 ? pureLye * ((1 - conc) / conc) : 0;
    const fragranceGrams = totalOils * (Math.max(0, fragrancePct) / 100);
    const totalBatch = totalOils + pureLye + waterGrams + fragranceGrams;

    return {
      totalOils: Math.round(totalOils * 10) / 10,
      lyeGrams: Math.round(pureLye * 10) / 10,
      waterGrams: Math.round(waterGrams * 10) / 10,
      fragranceGrams: Math.round(fragranceGrams * 10) / 10,
      totalBatch: Math.round(totalBatch * 10) / 10,
      hardness: Math.round(hardness),
      cleansing: Math.round(cleansing),
      conditioning: Math.round(conditioning),
      bubbly: Math.round(bubbly),
      creamy: Math.round(creamy),
    };
  }, [rows, alkali, kohPurity, superfat, lyeConcentration, fragrancePct, oilMap]);

  const updateRow = (idx: number, patch: Partial<OilRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    setRows((prev) => [...prev, { oilId: "rice-bran", grams: 50 }]);
  };

  const removeRow = (idx: number) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-orange/10 text-brand-orange text-xs font-mono font-semibold uppercase tracking-wider mb-3">
          <Calculator className="w-3.5 h-3.5" />
          Cold &amp; Hot Process Studio Tool
        </div>
        <h1 className="text-3xl md:text-5xl font-bold font-serif text-brand-charcoal mb-3">
          Soap Lye &amp; Fatty Acid Calculator
        </h1>
        <p className="text-brand-charcoal/75 text-base md:text-lg max-w-3xl leading-relaxed">
          Compute exact NaOH or KOH lye weights, distilled water, superfatting, fragrance oil grams, and bar quality numbers before mixing your batch.
        </p>
      </div>

      {/* Safety Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-300 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
          <strong>Lye Safety First:</strong> Always wear chemical splash goggles and nitrile gloves, work in a ventilated area, and{" "}
          <strong>pour lye slowly into cold distilled water</strong>—never water into lye. Verify SAP values against your supplier&apos;s batch Certificate of Analysis (COA) before commercial runs.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-8">
        {/* Inputs */}
        <div className="bg-white p-6 md:p-8 rounded-3xl border border-brand-linen shadow-xs space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
                Alkali Type
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAlkali("NaOH")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                    alkali === "NaOH" ? "bg-white text-brand-charcoal shadow-xs" : "text-brand-charcoal/65"
                  }`}
                >
                  NaOH (Bar Soap)
                </button>
                <button
                  type="button"
                  onClick={() => setAlkali("KOH")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                    alkali === "KOH" ? "bg-white text-brand-charcoal shadow-xs" : "text-brand-charcoal/65"
                  }`}
                >
                  KOH (Liquid Soap)
                </button>
              </div>
            </div>

            {alkali === "KOH" && (
              <div>
                <label htmlFor="koh-purity" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
                  KOH Purity (%)
                </label>
                <input
                  id="koh-purity"
                  type="number"
                  min={80}
                  max={100}
                  value={kohPurity}
                  onChange={(e) => setKohPurity(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
                />
              </div>
            )}

            <div>
              <label htmlFor="superfat-pct" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
                Superfat / Lye Discount (%)
              </label>
              <input
                id="superfat-pct"
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={superfat}
                onChange={(e) => setSuperfat(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
              />
            </div>

            <div>
              <label htmlFor="lye-conc" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
                Lye Concentration (%)
              </label>
              <input
                id="lye-conc"
                type="number"
                min={20}
                max={45}
                step={1}
                value={lyeConcentration}
                onChange={(e) => setLyeConcentration(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
              />
            </div>

            <div>
              <label htmlFor="soap-fo-pct" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
                Fragrance Load (% of Oils)
              </label>
              <input
                id="soap-fo-pct"
                type="number"
                min={0}
                max={6}
                step={0.5}
                value={fragrancePct}
                onChange={(e) => setFragrancePct(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-brand-linen">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 font-semibold">
                Oils &amp; Butters (Grams)
              </span>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-orange hover:text-brand-terracotta"
              >
                <Plus className="w-3.5 h-3.5" /> Add Oil
              </button>
            </div>

            <div className="space-y-2.5">
              {rows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_105px_36px] gap-2 items-center">
                  <select
                    aria-label={`Oil ${idx + 1}`}
                    value={row.oilId}
                    onChange={(e) => updateRow(idx, { oilId: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-brand-linen rounded-xl bg-brand-bg text-brand-charcoal"
                  >
                    {SOAP_OILS.map((oil) => (
                      <option key={oil.id} value={oil.id}>
                        {oil.name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label={`Grams for oil ${idx + 1}`}
                    type="number"
                    min={0}
                    step={5}
                    value={row.grams}
                    onChange={(e) => updateRow(idx, { grams: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-brand-linen rounded-xl bg-brand-bg text-right"
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
                    aria-label={`Remove oil ${idx + 1}`}
                    className="p-2 rounded-lg text-stone-500 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Output Card */}
        <div className="bg-brand-charcoal text-white p-6 md:p-8 rounded-3xl space-y-6 self-start">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-amber-300 block">
                Batch Output
              </span>
              <h2 className="text-xl font-serif font-bold mt-0.5">Recipe Weights</h2>
            </div>
            <button
              type="button"
              onClick={() => typeof window !== "undefined" && window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3.5 rounded-2xl bg-white/8">
              <span className="text-xs text-stone-300 block">Total Oils</span>
              <strong className="text-xl font-bold">{results.totalOils} g</strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-brand-orange/25 border border-brand-orange/50">
              <span className="text-xs text-amber-200 block">{alkali} Needed</span>
              <strong className="text-xl font-bold">{results.lyeGrams} g</strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/8">
              <span className="text-xs text-stone-300 block">Distilled Water</span>
              <strong className="text-xl font-bold">{results.waterGrams} g</strong>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/8">
              <span className="text-xs text-stone-300 block">Fragrance ({fragrancePct}%)</span>
              <strong className="text-xl font-bold">{results.fragranceGrams} g</strong>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/10 flex items-center justify-between text-sm">
            <span className="text-stone-200">Total Wet Batch Weight</span>
            <strong className="text-lg font-bold text-amber-300">{results.totalBatch} g</strong>
          </div>

          {/* Quality Profile */}
          <div className="space-y-2 pt-2 border-t border-white/15">
            <span className="text-[11px] font-mono uppercase tracking-wider text-stone-300 block">
              Estimated Bar Profile (Typical Guideline Ranges)
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex justify-between p-2 rounded-lg bg-white/5">
                <span>Hardness (29–54)</span>
                <strong>{results.hardness}</strong>
              </div>
              <div className="flex justify-between p-2 rounded-lg bg-white/5">
                <span>Cleansing (12–22)</span>
                <strong>{results.cleansing}</strong>
              </div>
              <div className="flex justify-between p-2 rounded-lg bg-white/5">
                <span>Conditioning (44–69)</span>
                <strong>{results.conditioning}</strong>
              </div>
              <div className="flex justify-between p-2 rounded-lg bg-white/5">
                <span>Bubbly / Creamy</span>
                <strong>
                  {results.bubbly} / {results.creamy}
                </strong>
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-3 text-xs">
            <Link href="/wholesale/raw-butters-carrier-oils" className="text-amber-300 underline">
              Shop Carrier Oils &amp; Butters →
            </Link>
            <Link href="/wholesale/soap-making-fragrance-oils" className="text-amber-300 underline">
              Shop CP-Stable Fragrances →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
