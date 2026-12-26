"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type TabId = "lots" | "formulations" | "conversion" | "slip" | "pricing";

export default function AdminOperationsPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<TabId>("lots");
  const [lotFilter, setLotFilter] = useState<"sellable" | "quarantined" | "all">("sellable");
  const [seriesFilter, setSeriesFilter] = useState<string>("ALL");
  const [formulaSearch, setFormulaSearch] = useState("");
  const [simResult, setSimResult] = useState<any>(null);
  const [simBatches, setSimBatches] = useState<number>(2);
  const [simBusy, setSimBusy] = useState(false);
  const [lotBusyCode, setLotBusyCode] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState("");

  const fetchOperations = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/operations");
      if (res.status === 401) {
        router.push("/login?redirect=/admin/operations");
        return;
      }
      if (res.status === 403) {
        router.push("/");
        return;
      }
      if (!res.ok) throw new Error("Failed to load operations ledger");
      const json = await res.json();
      setData(json);
      setLoading(false);
    } catch (err: any) {
      setError(err.message || "Error loading operations ledger");
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let mounted = true;
    async function fetchInitial() {
      try {
        const res = await fetch("/api/admin/operations");
        if (res.status === 401) {
          router.push("/login?redirect=/admin/operations");
          return;
        }
        if (res.status === 403) {
          router.push("/");
          return;
        }
        if (!res.ok) throw new Error("Failed to load operations ledger");
        const json = await res.json();
        if (mounted) {
          setData(json);
          setLoading(false);
        }
      } catch (err: any) {
        if (mounted) {
          setError(err.message || "Error loading operations ledger");
          setLoading(false);
        }
      }
    }
    void fetchInitial();
    return () => {
      mounted = false;
    };
  }, [router]);

  const handleSimulateBatch = async (formulationCode: string, routeCode?: string, batches = simBatches) => {
    setSimBusy(true);
    setActionToast("");
    try {
      const res = await fetch("/api/admin/operations/batch-simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formulationCode,
          routeCode,
          targetBatches: batches,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Simulation failed");
      setSimResult(json);
    } catch (err: any) {
      setActionToast(err.message || "Could not simulate batch");
    } finally {
      setSimBusy(false);
    }
  };

  const handleLotToggle = async (lot: any, nextStatus: "RELEASED" | "HOLD" | "EXCLUDED") => {
    setLotBusyCode(lot.lotCode);
    setActionToast("");
    try {
      const res = await fetch("/api/admin/operations/lot-release", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lotCode: lot.lotCode,
          releaseStatus: nextStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not update lot");
      setActionToast(`Updated ${lot.lotCode} -> ${nextStatus}`);
      await fetchOperations();
    } catch (err: any) {
      setActionToast(err.message || "Lot update failed");
    } finally {
      setLotBusyCode(null);
    }
  };

  const visibleLots = useMemo(() => {
    if (!data?.lots) return [];
    return data.lots[lotFilter] || [];
  }, [data, lotFilter]);

  const visibleFormulations = useMemo(() => {
    const list: any[] = data?.formulations || [];
    const q = formulaSearch.trim().toLowerCase();
    return list.filter((f) => {
      if (seriesFilter !== "ALL" && f.series !== seriesFilter) return false;
      if (!q) return true;
      return (
        String(f.code).toLowerCase().includes(q) ||
        String(f.commercialName).toLowerCase().includes(q) ||
        String(f.originalName || "").toLowerCase().includes(q)
      );
    });
  }, [data, seriesFilter, formulaSearch]);

  const seriesOptions = useMemo(() => {
    const set = new Set<string>(["ALL"]);
    for (const f of data?.formulations || []) {
      if (f.series) set.add(f.series);
    }
    return Array.from(set);
  }, [data]);

  if (loading) {
    return (
      <div className="p-8 animate-pulse space-y-4">
        <div className="h-8 w-64 bg-gray-200 rounded" />
        <div className="h-64 bg-white rounded-xl border border-gray-200" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-200">{error}</div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            House of Ekora — Inventory, Formulations &amp; Capacity Ledger
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Physical stock truth (INV-001..INV-040), dynamic BOM capacity across {data?.formulations?.length || 167} formulations, and transfer margins.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-900">
            Sellable Lots: {data?.lots?.sellable?.length || 0}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900">
            Quarantined: {data?.lots?.quarantined?.length || 0}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-stone-200 text-stone-900">
            Formulations: {data?.formulations?.length || 0}
          </span>
        </div>
      </div>

      {actionToast && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-sm font-medium">
          {actionToast}
        </div>
      )}

      {/* Navigation Tabs */}
      <div role="tablist" aria-label="Operations ledger sections" className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {(
          [
            { id: "lots", label: "Physical Lots (INV-001..040)" },
            { id: "formulations", label: "Formulations & Capacity Simulator" },
            { id: "conversion", label: "Car → Reed v6 Conversion" },
            { id: "slip", label: "4-Order 50ml Batch Slip" },
            { id: "pricing", label: "House Transfer Pricing & Packaging" },
          ] as Array<{ id: TabId; label: string }>
        ).map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                selected
                  ? "bg-stone-900 text-white"
                  : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-100"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Physical Lots */}
      {activeTab === "lots" && (
        <section aria-label="Physical inventory lots" className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(
                [
                  { id: "sellable", label: `Sellable Released (${data?.lots?.sellable?.length || 0})` },
                  { id: "quarantined", label: `Quarantined Unknown/Sample (${data?.lots?.quarantined?.length || 0})` },
                  { id: "all", label: `All Lots (${data?.lots?.all?.length || 0})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={lotFilter === f.id}
                  onClick={() => setLotFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    lotFilter === f.id
                      ? "bg-amber-700 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-gray-500">
              Strict rule: Unknown &amp; Sample lots remain excluded from customer sellable pools.
            </span>
          </div>

          <div role="region" aria-label="Physical Lots Table" tabIndex={0} className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <th scope="col" className="py-2 pr-3">Lot</th>
                  <th scope="col" className="py-2 pr-3">Class</th>
                  <th scope="col" className="py-2 pr-3">Recorded Item</th>
                  <th scope="col" className="py-2 pr-3">Formula</th>
                  <th scope="col" className="py-2 pr-3 text-right">Logged ml</th>
                  <th scope="col" className="py-2 pr-3 text-right">Reserved</th>
                  <th scope="col" className="py-2 pr-3 text-right">Free Sellable</th>
                  <th scope="col" className="py-2 pr-3">Status</th>
                  <th scope="col" className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleLots.map((lot: any) => (
                  <tr key={lot.lotCode}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-xs text-gray-900">{lot.lotCode}</td>
                    <td className="py-2.5 pr-3 text-xs text-gray-700">{lot.lotClass}</td>
                    <td className="py-2.5 pr-3 font-medium text-gray-900">{lot.recordedItem}</td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-amber-800">{lot.formulaCode || "—"}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs">{lot.loggedMl ?? "Unmeasured"}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-xs text-amber-700">{lot.reservedMl}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold text-emerald-700">{lot.freeMl}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          lot.releaseStatus === "RELEASED"
                            ? "bg-emerald-100 text-emerald-800"
                            : lot.releaseStatus === "HOLD"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-red-100 text-red-800"
                        }`}
                      >
                        {lot.releaseStatus}
                      </span>
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                      {lot.lotClass !== "Unknown" && lot.lotClass !== "Sample" && (
                        lot.releaseStatus === "RELEASED" ? (
                          <button
                            type="button"
                            disabled={lotBusyCode === lot.lotCode}
                            onClick={() => handleLotToggle(lot, "HOLD")}
                            className="px-2.5 py-1 rounded border border-gray-300 text-xs font-semibold hover:bg-gray-100 cursor-pointer"
                          >
                            Put on Hold
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={lotBusyCode === lot.lotCode}
                            onClick={() => handleLotToggle(lot, "RELEASED")}
                            className="px-2.5 py-1 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                          >
                            Release
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: 167 Formulations & Batch Simulator */}
      {activeTab === "formulations" && (
        <section aria-label="Formulations and capacity simulator" className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {seriesOptions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={seriesFilter === s}
                    onClick={() => setSeriesFilter(s)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      seriesFilter === s
                        ? "bg-stone-900 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <label htmlFor="sim-batches-input" className="text-xs font-semibold text-gray-700">
                  Simulate Batches:
                </label>
                <input
                  id="sim-batches-input"
                  type="number"
                  min={1}
                  max={500}
                  value={simBatches}
                  onChange={(e) => setSimBatches(Math.max(1, Number(e.target.value) || 1))}
                  className="w-20 border border-gray-300 rounded-lg px-2.5 py-1 text-sm"
                />
                <label htmlFor="formula-search-input" className="sr-only">
                  Search formulations
                </label>
                <input
                  id="formula-search-input"
                  type="search"
                  value={formulaSearch}
                  onChange={(e) => setFormulaSearch(e.target.value)}
                  placeholder="Search code or commercial name..."
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-60"
                />
              </div>
            </div>

            {simResult && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-sm text-gray-900">
                      Simulation: {simResult.formulationCode} — {simResult.commercialName} ({simResult.targetBatches} × {simResult.batchSizeG}g)
                    </strong>
                    <p className="text-xs text-gray-700 mt-0.5">
                      Max buildable whole batches: <strong>{simResult.maxWholeBatches}</strong>
                      {simResult.bottleneckMaterial && (
                        <> · Limiting material: <strong>{simResult.bottleneckMaterial}</strong></>
                      )}
                      {" "}· Running carriers (DPG/FCO/Alcohol) do not constrain capacity.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSimResult(null)}
                    className="text-xs font-semibold text-gray-600 hover:text-black cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
                <div role="region" aria-label="Simulation Ingredients" tabIndex={0} className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse bg-white rounded-lg overflow-hidden">
                    <thead>
                      <tr className="border-b border-gray-200 text-gray-500 uppercase">
                        <th scope="col" className="py-2 px-3">Ingredient</th>
                        <th scope="col" className="py-2 px-3">Type</th>
                        <th scope="col" className="py-2 px-3 text-right">Per Batch (g)</th>
                        <th scope="col" className="py-2 px-3 text-right">Target Need (g)</th>
                        <th scope="col" className="py-2 px-3 text-right">Usable Free (g)</th>
                        <th scope="col" className="py-2 px-3 text-right">Shortage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {simResult.ingredients.map((ing: any) => (
                        <tr key={ing.materialName}>
                          <td className="py-1.5 px-3 font-medium">{ing.materialName}</td>
                          <td className="py-1.5 px-3">
                            {ing.isRunning ? (
                              <span className="text-indigo-700 font-semibold">Running Carrier</span>
                            ) : (
                              "Tracked Raw"
                            )}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono">{ing.requiredPerBatchG}</td>
                          <td className="py-1.5 px-3 text-right font-mono">{ing.requiredTotalG}</td>
                          <td className="py-1.5 px-3 text-right font-mono">
                            {ing.isRunning ? "Unlimited" : ing.usableFreeG}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono font-bold">
                            {ing.shortageG > 0 ? (
                              <span className="text-red-700">-{ing.shortageG}g</span>
                            ) : (
                              <span className="text-emerald-700">OK</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div role="region" aria-label="Formulations Table" tabIndex={0} className="overflow-x-auto max-h-[540px]">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="sticky top-0 bg-gray-50">
                  <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                    <th scope="col" className="py-2 pr-3">Code</th>
                    <th scope="col" className="py-2 pr-3">Series</th>
                    <th scope="col" className="py-2 pr-3">Commercial Name</th>
                    <th scope="col" className="py-2 pr-3">Format / Olfactory Notes</th>
                    <th scope="col" className="py-2 pr-3 text-right">Max Batches</th>
                    <th scope="col" className="py-2 pr-3">Limiting Material</th>
                    <th scope="col" className="py-2 text-right">Simulate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visibleFormulations.map((f: any) => (
                    <tr key={f.code}>
                      <td className="py-2.5 pr-3 font-mono text-xs font-bold text-amber-800">{f.code}</td>
                      <td className="py-2.5 pr-3 text-xs text-gray-600">{f.series}</td>
                      <td className="py-2.5 pr-3 font-medium text-gray-900">
                        <div>{f.commercialName}</div>
                        {f.originalName && (
                          <div className="text-[11px] text-gray-500">Ref: {f.originalName}</div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-gray-600 max-w-xs">
                        <div className="font-semibold text-gray-800">{f.applicationFormat}</div>
                        {(f.topNote || f.heartNote || f.baseNote) && (
                          <div className="truncate">
                            {[f.topNote && `Top: ${f.topNote}`, f.heartNote && `Heart: ${f.heartNote}`, f.baseNote && `Base: ${f.baseNote}`]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-bold text-gray-900">
                        {f.capacity?.maxWholeBatches ?? 0}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-gray-600">
                        {f.capacity?.bottleneckMaterial || "—"}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          disabled={simBusy}
                          onClick={() => handleSimulateBatch(f.code, f.preferredRoute, simBatches)}
                          className="px-3 py-1 rounded bg-stone-900 hover:bg-black text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Simulate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: Car -> Reed Conversion */}
      {activeTab === "conversion" && (
        <section aria-label="Car to Reed conversion schedule" className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Car Freshener (55% FO) &rarr; Reed Base (25% FO) v6 Conversion Plan
            </h2>
            <p className="text-xs text-gray-600 mt-0.5">
              Total Logged 880 ml &minus; 60 ml Cross Reserve = 820 ml Convert &rarr; 1,804 ml Finished 25% Reed Diffuser Base (zero negative carrier additions).
            </p>
          </div>
          <div role="region" aria-label="Car to Reed Conversion Table" tabIndex={0} className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <th scope="col" className="py-2 pr-3">Code</th>
                  <th scope="col" className="py-2 pr-3">Scent</th>
                  <th scope="col" className="py-2 pr-3 text-right">Logged ml</th>
                  <th scope="col" className="py-2 pr-3 text-right">Cross Reserve</th>
                  <th scope="col" className="py-2 pr-3 text-right">Convert ml</th>
                  <th scope="col" className="py-2 pr-3 text-right">Add DPG (ml)</th>
                  <th scope="col" className="py-2 pr-3 text-right">Add Ethanol (ml)</th>
                  <th scope="col" className="py-2 pr-3 text-right">Reed Output ml</th>
                  <th scope="col" className="py-2 text-right">100ml Fills</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(data?.conversionPlan || []).map((row: any) => (
                  <tr key={row.sourceCode}>
                    <td className="py-2.5 pr-3 font-mono text-xs font-bold text-amber-800">{row.sourceCode}</td>
                    <td className="py-2.5 pr-3 font-medium text-gray-900">{row.scent}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{row.loggedMl}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-amber-700">{row.crossReserveMl}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold">{row.convertMl}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{row.addDpgMl}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{row.addEthanolMl}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold text-emerald-700">{row.reedMl}</td>
                    <td className="py-2.5 text-right font-mono">{row.fills100Ml}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: 4-Order Batch Slip */}
      {activeTab === "slip" && (
        <section aria-label="Four order 50 ml batch slip" className="bg-white p-6 rounded-xl border border-gray-200 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Four-Order 50 ml Lab Batch Slip</h2>
            <p className="text-xs text-gray-600 mt-0.5">
              Strict 50.0 g scaling per chosen formulation route (8076 Route A; 8078, 8081, 8091 Route B).
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(data?.batchSlipOrders || []).map((ord: any) => {
              const lines = (data?.batchSlipLines || []).filter(
                (l: any) => l.productId === ord.productId && l.chosen && l.route === ord.chosenRoute
              );
              return (
                <div key={ord.productId} className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">
                      #{ord.productId} — {ord.scent}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-xs font-bold">
                      Route {ord.chosenRoute} · {ord.fillMl} ml
                    </span>
                  </div>
                  <div role="region" aria-label={`Batch slip ${ord.productId}`} tabIndex={0} className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse bg-white rounded">
                      <thead>
                        <tr className="border-b border-gray-200 text-gray-500">
                          <th scope="col" className="py-1.5 px-2.5">Material</th>
                          <th scope="col" className="py-1.5 px-2.5 text-right">Scaled (g)</th>
                          <th scope="col" className="py-1.5 px-2.5">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {lines.map((line: any) => (
                          <tr key={line.material}>
                            <td className="py-1.5 px-2.5 font-medium">{line.material}</td>
                            <td className="py-1.5 px-2.5 text-right font-mono font-bold">{line.scaledG}g</td>
                            <td className="py-1.5 px-2.5 text-gray-500">{line.routeStatus}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 5: Transfer Pricing & Packaging */}
      {activeTab === "pricing" && (
        <section aria-label="House of Ekora transfer pricing and packaging ceilings" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-3">
            <h2 className="text-lg font-bold text-gray-900">
              House of Ekora Transfer vs Ekora Bazaar Price &amp; Spread
            </h2>
            <div role="region" aria-label="House Transfer Pricing Schedule" tabIndex={0} className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 uppercase">
                    <th scope="col" className="py-2 pr-2">Line</th>
                    <th scope="col" className="py-2 pr-2 text-right">Size</th>
                    <th scope="col" className="py-2 pr-2 text-right">Bazaar ₹</th>
                    <th scope="col" className="py-2 pr-2 text-right">House ₹</th>
                    <th scope="col" className="py-2 text-right">Spread</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(data?.pricingSchedule || []).map((row: any, idx: number) => (
                    <tr key={idx}>
                      <td className="py-2 pr-2 font-medium text-gray-900">{row.item}</td>
                      <td className="py-2 pr-2 text-right font-mono">{row.ml} ml</td>
                      <td className="py-2 pr-2 text-right font-mono font-bold">₹{row.bazaarINR}</td>
                      <td className="py-2 pr-2 text-right font-mono text-gray-600">₹{row.houseTransferINR}</td>
                      <td className="py-2 text-right font-mono text-emerald-700 font-semibold">
                        ₹{row.spreadINR} ({row.spreadPct}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-3">
            <h2 className="text-lg font-bold text-gray-900">Packaging Caps &amp; Recent Ledger Audits</h2>
            <div role="region" aria-label="Packaging Bottle Ceilings" tabIndex={0} className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 uppercase">
                    <th scope="col" className="py-2 pr-2">Code</th>
                    <th scope="col" className="py-2 pr-2">Vessel</th>
                    <th scope="col" className="py-2 pr-2 text-right">Pack ml</th>
                    <th scope="col" className="py-2 text-right">Complete Sets</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(data?.packagingSpecs || []).map((pkg: any) => (
                    <tr key={pkg.code}>
                      <td className="py-2 pr-2 font-mono font-bold text-amber-800">{pkg.code}</td>
                      <td className="py-2 pr-2 text-gray-900">{pkg.name}</td>
                      <td className="py-2 pr-2 text-right font-mono">{pkg.packMl}</td>
                      <td className="py-2 text-right font-mono font-bold text-indigo-700">
                        {pkg.completeSetsCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {Array.isArray(data?.recentLedger) && data.recentLedger.length > 0 && (
              <div className="pt-4 border-t border-gray-100">
                <h3 className="text-xs font-bold uppercase text-gray-500 mb-2">
                  Recent Stock Ledger Movements
                </h3>
                <ul className="space-y-1 text-xs text-gray-700 max-h-40 overflow-y-auto">
                  {data.recentLedger.slice(0, 12).map((entry: any) => (
                    <li key={entry.id} className="flex justify-between font-mono">
                      <span>
                        {entry.targetType}:{entry.targetCode} ({entry.reason})
                      </span>
                      <span className={entry.delta >= 0 ? "text-emerald-700" : "text-red-700"}>
                        {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} {entry.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
