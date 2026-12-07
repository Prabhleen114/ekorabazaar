"use client";

import { useMemo, useState } from "react";
import { Calculator, Download, FileSpreadsheet, Printer } from "lucide-react";

const WICK_LOG_HEADERS = [
  "Batch ID",
  "Date",
  "Jar Diameter (mm)",
  "Wax / Blend",
  "Fragrance Oil & %",
  "Wick Size / Strand",
  "Cure Days",
  "Hr 1 Pool (mm)",
  "Hr 2 Pool (mm)",
  "Hr 3 Pool (mm)",
  "Hr 4 Pool (mm)",
  "Pool Depth (mm)",
  "Flame Height (cm)",
  "Soot / Mushrooming",
  "Outer Glass Temp (C)",
  "Pass / Fail",
];

const WICK_LOG_SAMPLE_ROWS = [
  ["EB-001", "2026-12-06", "60", "464 Soy Wax 100%", "Clean Ocean 8%", "40-Strand Cotton 80mm", "7", "42", "56", "60", "60", "9", "2.0", "None", "52", "PASS"],
  ["EB-002", "2026-12-06", "60", "85% Soy / 15% Paraffin", "Vanilla Straight 8%", "40-Strand Cotton 80mm", "7", "40", "55", "60", "60", "10", "2.1", "Minor mushroom", "55", "PASS (trim 5mm)"],
];

const BATCH_SHEET_HEADERS = [
  "Lot Code",
  "Product Name",
  "Units Planned",
  "Base Weight (g)",
  "Base Lot #",
  "Fragrance Weight (g)",
  "Fragrance %",
  "Add Temp (C)",
  "Pour Temp (C)",
  "Ambient Temp (C)",
  "pH / Cure Start Date",
  "Total Cost (INR)",
  "Cost Per Unit (INR)",
  "QC Pass?",
];

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const escape = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function BatchCostAndTestLogClient() {
  const [units, setUnits] = useState<number>(10);
  const [basePerUnitG, setBasePerUnitG] = useState<number>(150);
  const [baseCostPerKg, setBaseCostPerKg] = useState<number>(320);
  const [fragrancePct, setFragrancePct] = useState<number>(8);
  const [fragranceCostPer100Ml, setFragranceCostPer100Ml] = useState<number>(360);
  const [vesselAndHardwarePerUnit, setVesselAndHardwarePerUnit] = useState<number>(64);
  const [labelAndBoxPerUnit, setLabelAndBoxPerUnit] = useState<number>(22);
  const [wastagePct, setWastagePct] = useState<number>(4);
  const [targetRetailInr, setTargetRetailInr] = useState<number>(499);

  const calc = useMemo(() => {
    const safeUnits = Math.max(1, units);
    const totalBaseG = safeUnits * Math.max(0, basePerUnitG);
    const totalFragranceG = totalBaseG * (Math.max(0, fragrancePct) / 100);
    const baseCost = (totalBaseG / 1000) * Math.max(0, baseCostPerKg);
    // Approx ~0.92 g/ml conversion for fragrance cost estimate
    const fragranceCost = (totalFragranceG / 92) * Math.max(0, fragranceCostPer100Ml);
    const packagingCost = safeUnits * (Math.max(0, vesselAndHardwarePerUnit) + Math.max(0, labelAndBoxPerUnit));
    const subtotal = baseCost + fragranceCost + packagingCost;
    const wastageCost = subtotal * (Math.max(0, wastagePct) / 100);
    const totalBatchCost = subtotal + wastageCost;
    const costPerUnit = totalBatchCost / safeUnits;
    const wholesaleSuggested = costPerUnit * 2.2;
    const retailSuggested = costPerUnit * 3.5;
    const marginAtTarget =
      targetRetailInr > 0 ? ((targetRetailInr - costPerUnit) / targetRetailInr) * 100 : 0;

    return {
      totalBaseG: Math.round(totalBaseG),
      totalFragranceG: Math.round(totalFragranceG * 10) / 10,
      baseCost: Math.round(baseCost),
      fragranceCost: Math.round(fragranceCost),
      packagingCost: Math.round(packagingCost),
      wastageCost: Math.round(wastageCost),
      totalBatchCost: Math.round(totalBatchCost),
      costPerUnit: Math.round(costPerUnit * 10) / 10,
      wholesaleSuggested: Math.round(wholesaleSuggested),
      retailSuggested: Math.round(retailSuggested),
      marginAtTarget: Math.round(marginAtTarget * 10) / 10,
    };
  }, [
    units,
    basePerUnitG,
    baseCostPerKg,
    fragrancePct,
    fragranceCostPer100Ml,
    vesselAndHardwarePerUnit,
    labelAndBoxPerUnit,
    wastagePct,
    targetRetailInr,
  ]);

  return (
    <div className="space-y-10">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-orange/10 text-brand-orange text-xs font-mono font-semibold uppercase tracking-wider mb-3">
          <Calculator className="w-3.5 h-3.5" />
          Maker Costing &amp; QA Templates
        </div>
        <h1 className="text-3xl md:text-5xl font-bold font-serif text-brand-charcoal mb-3">
          Batch Cost Calculator &amp; Wick Test Logs (INR)
        </h1>
        <p className="text-brand-charcoal/75 text-base md:text-lg max-w-3xl leading-relaxed">
          Calculate true per-unit raw material cost in Indian Rupees—including 3%–5% pour wastage—and download printable Wick Burn Test Logs and Studio Batch Sheets.
        </p>
      </div>

      {/* Costing Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-8">
        <div className="bg-white p-6 md:p-8 rounded-3xl border border-brand-linen shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bc-units" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
              Batch Size (Units)
            </label>
            <input
              id="bc-units"
              type="number"
              min={1}
              value={units}
              onChange={(e) => setUnits(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
            />
          </div>
          <div>
            <label htmlFor="bc-base-g" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
              Wax / Soap Base per Unit (g)
            </label>
            <input
              id="bc-base-g"
              type="number"
              min={1}
              value={basePerUnitG}
              onChange={(e) => setBasePerUnitG(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
            />
          </div>
          <div>
            <label htmlFor="bc-base-inr" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
              Base Cost (₹ / kg)
            </label>
            <input
              id="bc-base-inr"
              type="number"
              min={0}
              value={baseCostPerKg}
              onChange={(e) => setBaseCostPerKg(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
            />
          </div>
          <div>
            <label htmlFor="bc-fo-pct" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
              Fragrance Load (%)
            </label>
            <input
              id="bc-fo-pct"
              type="number"
              min={0}
              step={0.5}
              value={fragrancePct}
              onChange={(e) => setFragrancePct(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
            />
          </div>
          <div>
            <label htmlFor="bc-fo-inr" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
              Fragrance Cost (₹ / 100 ml)
            </label>
            <input
              id="bc-fo-inr"
              type="number"
              min={0}
              value={fragranceCostPer100Ml}
              onChange={(e) => setFragranceCostPer100Ml(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
            />
          </div>
          <div>
            <label htmlFor="bc-vessel" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
              Jar / Mould + Wick / Unit (₹)
            </label>
            <input
              id="bc-vessel"
              type="number"
              min={0}
              value={vesselAndHardwarePerUnit}
              onChange={(e) => setVesselAndHardwarePerUnit(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
            />
          </div>
          <div>
            <label htmlFor="bc-box" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
              Label + Box / Wrap per Unit (₹)
            </label>
            <input
              id="bc-box"
              type="number"
              min={0}
              value={labelAndBoxPerUnit}
              onChange={(e) => setLabelAndBoxPerUnit(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
            />
          </div>
          <div>
            <label htmlFor="bc-waste" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
              Wastage Buffer (%)
            </label>
            <input
              id="bc-waste"
              type="number"
              min={0}
              max={20}
              step={0.5}
              value={wastagePct}
              onChange={(e) => setWastagePct(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="bc-mrp" className="block text-xs font-mono uppercase tracking-wider text-brand-charcoal/70 mb-1.5">
              Your Planned Selling MRP (₹ / Unit)
            </label>
            <input
              id="bc-mrp"
              type="number"
              min={0}
              value={targetRetailInr}
              onChange={(e) => setTargetRetailInr(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm border border-brand-linen rounded-xl bg-brand-bg"
            />
          </div>
        </div>

        <div className="bg-brand-charcoal text-white p-6 md:p-8 rounded-3xl space-y-5 self-start">
          <div className="border-b border-white/15 pb-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-amber-300 block">
              Unit Economics (INR)
            </span>
            <h2 className="text-3xl font-serif font-bold mt-1">₹{calc.costPerUnit} / unit</h2>
            <p className="text-xs text-stone-300 mt-1">
              Total batch cost: ₹{calc.totalBatchCost} for {units} units ({calc.totalBaseG} g base + {calc.totalFragranceG} g oil)
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-stone-300">Base material cost</span>
              <strong>₹{calc.baseCost}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-300">Fragrance oil cost (~0.92 g/ml)</span>
              <strong>₹{calc.fragranceCost}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-300">Vessels, wicks &amp; boxes</span>
              <strong>₹{calc.packagingCost}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-300">Pour wastage ({wastagePct}%)</span>
              <strong>₹{calc.wastageCost}</strong>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/15 text-xs">
            <div className="p-3 rounded-xl bg-white/8">
              <span className="text-stone-300 block">Wholesale Target (2.2×)</span>
              <strong className="text-base">₹{calc.wholesaleSuggested}</strong>
            </div>
            <div className="p-3 rounded-xl bg-white/8">
              <span className="text-stone-300 block">Retail Target (3.5×)</span>
              <strong className="text-base">₹{calc.retailSuggested}</strong>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-brand-orange/25 border border-brand-orange/50 flex items-center justify-between text-xs">
            <span>Gross Margin at ₹{targetRetailInr} MRP</span>
            <strong className="text-base text-amber-200">{calc.marginAtTarget}%</strong>
          </div>
        </div>
      </div>

      {/* Downloadable Templates */}
      <section className="bg-white p-6 md:p-8 rounded-3xl border border-brand-linen space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-brand-orange font-semibold mb-1">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Free Studio Templates
            </div>
            <h2 className="text-2xl font-serif font-bold text-brand-charcoal">
              Downloadable Wick Burn Test Log &amp; Batch Record Sheet
            </h2>
            <p className="text-sm text-brand-charcoal/70 mt-1">
              Open in Excel or Google Sheets, or print directly for your studio binder to keep lot traceability and burn test records.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => downloadCsv("ekora-wick-burn-test-log.csv", WICK_LOG_HEADERS, WICK_LOG_SAMPLE_ROWS)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-orange text-white text-xs font-semibold hover:bg-brand-terracotta transition-colors"
            >
              <Download className="w-4 h-4" /> Wick Test Log (.csv)
            </button>
            <button
              type="button"
              onClick={() => downloadCsv("ekora-studio-batch-sheet.csv", BATCH_SHEET_HEADERS, [])}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-charcoal text-white text-xs font-semibold hover:bg-black transition-colors"
            >
              <Download className="w-4 h-4" /> Batch Sheet (.csv)
            </button>
            <button
              type="button"
              onClick={() => typeof window !== "undefined" && window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-100 text-brand-charcoal text-xs font-semibold hover:bg-stone-200 transition-colors"
            >
              <Printer className="w-4 h-4" /> Print Log
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-brand-linen rounded-2xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-stone-100 text-brand-charcoal">
                {WICK_LOG_HEADERS.slice(0, 10).map((h) => (
                  <th key={h} className="px-3 py-2.5 font-semibold border-b border-brand-linen whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {WICK_LOG_SAMPLE_ROWS.map((row, rIdx) => (
                <tr key={rIdx} className="border-b border-brand-linen/70 last:border-0">
                  {row.slice(0, 10).map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-brand-charcoal/80 whitespace-nowrap">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
