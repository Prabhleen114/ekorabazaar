"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type TabId = "audit" | "packaging";

export default function AdminOperationsPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<TabId>("audit");
  const [pkgDraftCounts, setPkgDraftCounts] = useState<Record<string, number>>({});
  const [pkgBusyCode, setPkgBusyCode] = useState<string | null>(null);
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
      if (!res.ok) throw new Error("Failed to load operations dashboard");
      const json = await res.json();
      setData(json);
      setLoading(false);
    } catch (err: any) {
      setError(err.message || "Error loading operations dashboard");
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
        if (!res.ok) throw new Error("Failed to load operations dashboard");
        const json = await res.json();
        if (mounted) {
          setData(json);
          setLoading(false);
        }
      } catch (err: any) {
        if (mounted) {
          setError(err.message || "Error loading operations dashboard");
          setLoading(false);
        }
      }
    }
    void fetchInitial();
    return () => {
      mounted = false;
    };
  }, [router]);

  const handlePackagingSave = async (pkg: any) => {
    const nextVal = pkgDraftCounts[pkg.code] ?? pkg.completeSetsCount;
    setPkgBusyCode(pkg.code);
    setActionToast("");
    try {
      const res = await fetch("/api/admin/operations/packaging-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: pkg.code,
          completeSetsCount: Math.max(0, Math.floor(Number(nextVal) || 0)),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not update packaging count");
      setActionToast(`Updated ${pkg.code} -> ${json.packagingSpec.completeSetsCount} sets`);
      await fetchOperations();
    } catch (err: any) {
      setActionToast(err.message || "Packaging update failed");
    } finally {
      setPkgBusyCode(null);
    }
  };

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
            Operations — Catalogue Audit &amp; Packaging
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Review held catalogue listings and manage packaging bottle/cap set counts.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="px-3 py-1.5 rounded-lg bg-stone-200 text-stone-900">
            Packaging Specs: {data?.packagingSpecs?.length || 0}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900">
            Audited Products: {data?.catalogueAudit?.totalAudited?.toLocaleString() || 0}
          </span>
        </div>
      </div>

      {actionToast && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-sm font-medium">
          {actionToast}
        </div>
      )}

      {/* Navigation Tabs */}
      <div role="tablist" aria-label="Operations sections" className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        {(
          [
            { id: "audit", label: "Catalogue Audit & Review Queue" },
            { id: "packaging", label: "Packaging Caps & Ledger" },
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

      {/* TAB 1: PACKAGING CAPS & RECENT LEDGER */}
      {activeTab === "packaging" && (
        <section aria-label="Packaging bottle ceilings and recent ledger movements" className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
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
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <input
                          type="number"
                          min={0}
                          aria-label={`Complete sets for ${pkg.code}`}
                          value={pkgDraftCounts[pkg.code] ?? pkg.completeSetsCount}
                          onChange={(e) =>
                            setPkgDraftCounts((prev) => ({
                              ...prev,
                              [pkg.code]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-16 border border-gray-300 rounded px-1.5 py-0.5 text-right text-xs font-mono text-gray-900"
                        />
                        <button
                          type="button"
                          disabled={pkgBusyCode === pkg.code}
                          onClick={() => handlePackagingSave(pkg)}
                          className="px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-sans font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Save
                        </button>
                      </div>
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
        </section>
      )}

      {/* TAB 2: CATALOGUE AUDIT & REVIEW QUEUE */}
      {activeTab === "audit" && data?.catalogueAudit && (
        <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Catalogue Audit &amp; Review Queue ({data.catalogueAudit.totalAudited.toLocaleString()} Mapped Products)
              </h2>
              <p className="text-xs text-gray-500">
                Snapshot: {data.catalogueAudit.snapshot} · Internal holds (&ldquo;Pet grooming&rdquo; &amp; &ldquo;Identity review&rdquo;) stay hidden from public nav &amp; facets while keeping legacy URLs intact.
              </p>
            </div>
            <span className="text-xs font-mono px-3 py-1.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
              Legacy sitemap-only URLs: {data.catalogueAudit.sitemapOnlyCount}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(data.catalogueAudit.reviewCounts || {}).map(([flag, count]: [string, any]) => (
              <div key={flag} className="p-3.5 rounded-lg border border-gray-200 bg-gray-50">
                <div className="text-[11px] font-bold uppercase text-gray-500">{flag}</div>
                <div className="text-2xl font-bold text-gray-900 mt-1">{Number(count)}</div>
              </div>
            ))}
          </div>

          {Array.isArray(data.catalogueAudit.petGroomingItems) && data.catalogueAudit.petGroomingItems.length > 0 && (
            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/60 space-y-2">
              <h3 className="text-sm font-bold text-amber-950">
                Internal Hold — Pet Grooming ({data.catalogueAudit.petGroomingItems.length})
              </h3>
              <p className="text-xs text-amber-800">
                Held from public Shop navigation/facets until catalogue verification completes.
              </p>
              <ul className="space-y-1 text-xs">
                {data.catalogueAudit.petGroomingItems.map((item: any) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 font-mono">
                    <span>
                      #{item.id} — <span className="font-sans font-semibold text-gray-900">{item.title}</span>
                    </span>
                    <a
                      href={`/products/${item.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-amber-900 underline font-sans font-semibold"
                    >
                      Inspect listing &rarr;
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-gray-900">
              Identity Review Hold Queue ({(data.catalogueAudit.identityReviewItems || []).length})
            </h3>
            <div role="region" aria-label="Identity Review Queue" tabIndex={0} className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 uppercase text-gray-500">
                    <th scope="col" className="py-2 pr-3">ID</th>
                    <th scope="col" className="py-2 pr-3">Listing Title</th>
                    <th scope="col" className="py-2 pr-3">Subdomain</th>
                    <th scope="col" className="py-2 pr-3">Flags</th>
                    <th scope="col" className="py-2 text-right">URL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(data.catalogueAudit.identityReviewItems || []).map((item: any) => (
                    <tr key={item.id}>
                      <td className="py-2 pr-3 font-mono font-bold text-gray-900">{item.id}</td>
                      <td className="py-2 pr-3 font-medium text-gray-900">{item.title}</td>
                      <td className="py-2 pr-3 text-gray-600">{item.meta?.subdomain || "—"}</td>
                      <td className="py-2 pr-3 text-amber-800">
                        {Array.isArray(item.meta?.reviewFlags) && item.meta.reviewFlags.length > 0
                          ? item.meta.reviewFlags.join(", ")
                          : "Manual check"}
                      </td>
                      <td className="py-2 text-right">
                        <a
                          href={`/products/${item.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-amber-800 hover:underline font-semibold"
                        >
                          View &rarr;
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-100">
            <div>
              <h3 className="text-xs font-bold uppercase text-gray-500 mb-2">
                Public Supply Domains ({Object.keys(data.catalogueAudit.domainCounts || {}).length})
              </h3>
              <ul className="space-y-1 text-xs text-gray-700 max-h-60 overflow-y-auto">
                {Object.entries(data.catalogueAudit.domainCounts || {}).map(([dom, cnt]: [string, any]) => (
                  <li key={dom} className="flex justify-between py-0.5 border-b border-gray-50">
                    <span className={dom === "Pet grooming" || dom === "Identity review" ? "text-amber-700 font-semibold" : ""}>
                      {dom}
                    </span>
                    <span className="font-mono font-semibold">{Number(cnt)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase text-gray-500 mb-2">
                Project Discovery Cues ({Object.keys(data.catalogueAudit.cueCounts || {}).length})
              </h3>
              <ul className="space-y-1 text-xs text-gray-700 max-h-60 overflow-y-auto">
                {Object.entries(data.catalogueAudit.cueCounts || {}).map(([cue, cnt]: [string, any]) => (
                  <li key={cue} className="flex justify-between py-0.5 border-b border-gray-50">
                    <span>{cue}</span>
                    <span className="font-mono font-semibold">{Number(cnt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
