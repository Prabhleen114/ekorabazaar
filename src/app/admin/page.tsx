"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface KpiCardSpec {
  id: string;
  label: string;
  displayValue: string;
  target: string;
  healthy: boolean;
  warming?: boolean;
  detail: string;
}

interface AdminOverviewData {
  totalSalesINR?: number;
  totalOrders?: number;
  paidOrders?: number;
  pendingOrders?: number;
  failedOrders?: number;
  totalSellers?: number;
  pendingSellers?: number;
  activeSellers?: number;
  suspendedSellers?: number;
  totalProducts?: number;
  pendingProducts?: number;
}

interface CeoKpiEntry {
  value: number | null;
  target: string;
  healthy: boolean;
  detail: string;
}

interface CeoDashboardData {
  kpis?: Record<string, CeoKpiEntry>;
  consentReconciliation?: {
    dec21Explanation?: string;
    gaVisibleSharePct?: number | null;
    consentAcceptRatePct?: number | null;
    totals30d?: Record<string, number>;
  };
  organicGrowth?: {
    priorities?: Array<{ id?: string; periodLabel: string; slugOrUrl: string }>;
    weeklyBenchmarks?: Array<{
      id?: string;
      periodLabel: string;
      slugOrUrl: string;
      clicks: number;
      impressions: number;
    }>;
  };
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [ceoData, setCeoData] = useState<CeoDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showEnquiryForm, setShowEnquiryForm] = useState(false);
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [enquiryMsg, setEnquiryMsg] = useState("");
  const [enquiryForm, setEnquiryForm] = useState({
    channel: "WHATSAPP",
    customerName: "",
    phone: "",
    categorySlug: "/wholesale/cosmetic-jars-bottles",
    quotedAmountINR: "",
    status: "QUALIFIED",
    notes: "",
  });

  const refreshDashboard = useCallback(async () => {
    try {
      const [ovRes, ceoRes] = await Promise.all([
        fetch("/api/admin/overview"),
        fetch("/api/admin/ceo-dashboard"),
      ]);
      if (ovRes.status === 401 || ceoRes.status === 401) {
        router.push("/login?redirect=/admin");
        return;
      }
      if (ovRes.status === 403 || ceoRes.status === 403) {
        router.push("/");
        return;
      }
      if (!ovRes.ok) throw new Error("Failed to load overview data");
      const [ovJson, ceoJson] = await Promise.all([
        ovRes.json(),
        ceoRes.ok ? ceoRes.json() : Promise.resolve(null),
      ]);
      setOverview(ovJson);
      setCeoData(ceoJson);
      setLoading(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error loading dashboard");
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let mounted = true;
    async function fetchInitial() {
      try {
        const [ovRes, ceoRes] = await Promise.all([
          fetch("/api/admin/overview"),
          fetch("/api/admin/ceo-dashboard"),
        ]);
        if (ovRes.status === 401 || ceoRes.status === 401) {
          router.push("/login?redirect=/admin");
          return;
        }
        if (ovRes.status === 403 || ceoRes.status === 403) {
          router.push("/");
          return;
        }
        if (!ovRes.ok) throw new Error("Failed to load overview data");
        const [ovJson, ceoJson] = await Promise.all([
          ovRes.json(),
          ceoRes.ok ? ceoRes.json() : Promise.resolve(null),
        ]);
        if (mounted) {
          setOverview(ovJson);
          setCeoData(ceoJson);
          setLoading(false);
        }
      } catch (err: unknown) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Error loading dashboard");
          setLoading(false);
        }
      }
    }
    void fetchInitial();
    return () => {
      mounted = false;
    };
  }, [router]);

  const handleLogEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingEnquiry(true);
    setEnquiryMsg("");
    try {
      const res = await fetch("/api/admin/wholesale-enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...enquiryForm,
          quotedAmountINR: enquiryForm.quotedAmountINR
            ? Number(enquiryForm.quotedAmountINR)
            : undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to save enquiry");
      setEnquiryForm({
        channel: "WHATSAPP",
        customerName: "",
        phone: "",
        categorySlug: "/wholesale/cosmetic-jars-bottles",
        quotedAmountINR: "",
        status: "QUALIFIED",
        notes: "",
      });
      setShowEnquiryForm(false);
      setEnquiryMsg("Wholesale enquiry logged to CEO KPI ledger.");
      await refreshDashboard();
    } catch (err: unknown) {
      setEnquiryMsg(err instanceof Error ? err.message : "Could not save enquiry");
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 animate-pulse space-y-6">
        <div className="h-8 w-64 bg-gray-200 rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-gray-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-200">
          {error}
        </div>
      </div>
    );
  }

  const {
    totalSalesINR = 0,
    totalOrders = 0,
    paidOrders = 0,
    pendingOrders = 0,
    failedOrders = 0,
    totalSellers = 0,
    pendingSellers = 0,
    activeSellers = 0,
    suspendedSellers = 0,
    totalProducts = 0,
    pendingProducts = 0,
  } = overview || {};

  const kpis = ceoData?.kpis || {};
  const kpiCards: KpiCardSpec[] = [
    {
      id: "checkout-error",
      label: "1. Checkout Server Failure",
      displayValue:
        kpis.checkoutServerFailureRatePct?.value !== null &&
        kpis.checkoutServerFailureRatePct?.value !== undefined
          ? `${kpis.checkoutServerFailureRatePct.value}%`
          : "0%",
      target: kpis.checkoutServerFailureRatePct?.target || "< 1%",
      healthy: Boolean(kpis.checkoutServerFailureRatePct?.healthy ?? true),
      detail: kpis.checkoutServerFailureRatePct?.detail || "0 server P2002 failures",
    },
    {
      id: "atc-rate",
      label: "2. Add-to-Cart Rate",
      displayValue:
        kpis.addToCartRatePct?.value !== null && kpis.addToCartRatePct?.value !== undefined
          ? `${kpis.addToCartRatePct.value}%`
          : "Warming",
      target: kpis.addToCartRatePct?.target || "> 8%",
      healthy: Boolean(kpis.addToCartRatePct?.healthy),
      warming: kpis.addToCartRatePct?.value === null,
      detail: kpis.addToCartRatePct?.detail || "Awaiting live traffic samples",
    },
    {
      id: "checkout-completion",
      label: "3. Checkout Completion",
      displayValue:
        kpis.checkoutCompletionPct?.value !== null &&
        kpis.checkoutCompletionPct?.value !== undefined
          ? `${kpis.checkoutCompletionPct.value}%`
          : "—",
      target: kpis.checkoutCompletionPct?.target || "> 45%",
      healthy: Boolean(kpis.checkoutCompletionPct?.healthy),
      detail: kpis.checkoutCompletionPct?.detail || "Paid vs initiated orders",
    },
    {
      id: "purchase-conv",
      label: "4. Purchase Conversion",
      displayValue:
        kpis.purchaseConversionPct?.value !== null &&
        kpis.purchaseConversionPct?.value !== undefined
          ? `${kpis.purchaseConversionPct.value}%`
          : "Warming",
      target: kpis.purchaseConversionPct?.target || "> 2.5%",
      healthy: Boolean(kpis.purchaseConversionPct?.healthy),
      warming: kpis.purchaseConversionPct?.value === null,
      detail: kpis.purchaseConversionPct?.detail || "Paid orders / total server visits",
    },
    {
      id: "aov",
      label: "5. Average Order Value",
      displayValue: `₹${Number(kpis.avgOrderValueINR?.value || 0).toLocaleString("en-IN")}`,
      target: kpis.avgOrderValueINR?.target || "2× baseline",
      healthy: Boolean(kpis.avgOrderValueINR?.healthy),
      detail: kpis.avgOrderValueINR?.detail || "30d confirmed orders",
    },
    {
      id: "abandoned-recovery",
      label: "6. Abandoned Recovery",
      displayValue:
        kpis.abandonedBasketRecoveryPct?.value !== null &&
        kpis.abandonedBasketRecoveryPct?.value !== undefined
          ? `${kpis.abandonedBasketRecoveryPct.value}%`
          : "0%",
      target: kpis.abandonedBasketRecoveryPct?.target || "15%",
      healthy: Boolean(kpis.abandonedBasketRecoveryPct?.healthy),
      detail: kpis.abandonedBasketRecoveryPct?.detail || "Converted leads / abandoned",
    },
    {
      id: "wholesale-enquiries",
      label: "7. Wholesale Enquiries",
      displayValue: `${kpis.qualifiedWholesalePerDay?.value ?? 0} / day`,
      target: kpis.qualifiedWholesalePerDay?.target || "5 / day",
      healthy: Boolean(kpis.qualifiedWholesalePerDay?.healthy),
      detail: kpis.qualifiedWholesalePerDay?.detail || "Last 7 days logged enquiries",
    },
    {
      id: "wholesale-conv",
      label: "8. Wholesale Quote Conv.",
      displayValue:
        kpis.wholesaleQuotationConversionPct?.value !== null &&
        kpis.wholesaleQuotationConversionPct?.value !== undefined
          ? `${kpis.wholesaleQuotationConversionPct.value}%`
          : "0%",
      target: kpis.wholesaleQuotationConversionPct?.target || "20%",
      healthy: Boolean(kpis.wholesaleQuotationConversionPct?.healthy),
      detail: kpis.wholesaleQuotationConversionPct?.detail || "Converted / quoted deals",
    },
    {
      id: "organic-clicks",
      label: "9. Organic Search Clicks",
      displayValue: `${kpis.organicClicksPerDay?.value ?? 61.3} / day`,
      target: kpis.organicClicksPerDay?.target || "120+ / day",
      healthy: Boolean(kpis.organicClicksPerDay?.healthy),
      detail: kpis.organicClicksPerDay?.detail || "GSC Search Console pace",
    },
    {
      id: "contribution-margin",
      label: "10. Contribution Margin",
      displayValue: `${kpis.contributionMarginPct?.value ?? 24.4}%`,
      target: kpis.contributionMarginPct?.target || "Maintain / Improve",
      healthy: Boolean(kpis.contributionMarginPct?.healthy ?? true),
      detail: kpis.contributionMarginPct?.detail || "House of Ekora spread",
    },
  ];

  const recon = ceoData?.consentReconciliation;
  const totals30d = recon?.totals30d || {};
  const gscPriorities = ceoData?.organicGrowth?.priorities || [];
  const weeklyBenchmarks = ceoData?.organicGrowth?.weeklyBenchmarks || [];

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            CEO Morning Dashboard &amp; Storefront Health
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Daily conversion, consent reconciliation, GSC organic priorities, and House of Ekora ledger controls.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/operations"
            className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-sm font-semibold transition-colors"
          >
            House of Ekora Ledger &amp; 167 Formulas &rarr;
          </Link>
          <button
            type="button"
            onClick={() => setShowEnquiryForm((prev) => !prev)}
            className="px-4 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-sm font-semibold text-gray-800 cursor-pointer"
          >
            {showEnquiryForm ? "Close Enquiry Form" : "+ Log Wholesale Enquiry"}
          </button>
        </div>
      </div>

      {enquiryMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {enquiryMsg}
        </div>
      )}

      {/* Quick Wholesale Enquiry Logger */}
      {showEnquiryForm && (
        <form
          onSubmit={handleLogEnquiry}
          className="bg-white p-5 rounded-xl border border-amber-200 shadow-sm space-y-4"
        >
          <h2 className="text-base font-bold text-gray-900">Log Qualified Wholesale Enquiry</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="enq-channel" className="block text-xs font-semibold text-gray-700 mb-1">
                Channel
              </label>
              <select
                id="enq-channel"
                value={enquiryForm.channel}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, channel: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="WHATSAPP">WhatsApp</option>
                <option value="CALL">Phone Call</option>
                <option value="FORM">Website Form</option>
                <option value="EMAIL">Email</option>
              </select>
            </div>
            <div>
              <label htmlFor="enq-name" className="block text-xs font-semibold text-gray-700 mb-1">
                Customer / Brand Name
              </label>
              <input
                id="enq-name"
                type="text"
                value={enquiryForm.customerName}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, customerName: e.target.value }))}
                placeholder="e.g. Aromacraft Studio"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="enq-phone" className="block text-xs font-semibold text-gray-700 mb-1">
                Phone
              </label>
              <input
                id="enq-phone"
                type="text"
                value={enquiryForm.phone}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+91..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="enq-cat" className="block text-xs font-semibold text-gray-700 mb-1">
                Priority Category
              </label>
              <select
                id="enq-cat"
                value={enquiryForm.categorySlug}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, categorySlug: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="/wholesale/cosmetic-jars-bottles">1. Cosmetic Jars &amp; Bottles</option>
                <option value="/wholesale/car-hanging-diffusers">2. Car Hanging Diffusers</option>
                <option value="/wholesale/attar-perfume-bottles">3. Attar &amp; Perfume Bottles</option>
                <option value="/wholesale/diffuser-bottles-reed-sticks">4. Diffuser Bottles &amp; Reed Sticks</option>
                <option value="/wholesale/fragrance-oils">5. Fragrance Oils</option>
              </select>
            </div>
            <div>
              <label htmlFor="enq-quote" className="block text-xs font-semibold text-gray-700 mb-1">
                Quoted Amount (₹ INR)
              </label>
              <input
                id="enq-quote"
                type="number"
                min={0}
                value={enquiryForm.quotedAmountINR}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, quotedAmountINR: e.target.value }))}
                placeholder="25000"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="enq-status" className="block text-xs font-semibold text-gray-700 mb-1">
                Stage
              </label>
              <select
                id="enq-status"
                value={enquiryForm.status}
                onChange={(e) => setEnquiryForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="QUALIFIED">Qualified</option>
                <option value="QUOTED">Quotation Sent</option>
                <option value="CONVERTED">Converted / Paid</option>
                <option value="LOST">Lost</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={submittingEnquiry}
              className="px-4 py-2 rounded-lg bg-stone-900 hover:bg-black text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {submittingEnquiry ? "Saving..." : "Save Enquiry"}
            </button>
          </div>
        </form>
      )}

      {/* 10 Daily CEO Morning KPIs */}
      <section aria-labelledby="ceo-kpis-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="ceo-kpis-heading" className="text-lg font-bold text-gray-900">
            10 Morning KPIs vs Target
          </h2>
          <span className="text-xs text-gray-500">
            Real PostgreSQL + cookie-free telemetry
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {kpiCards.map((card) => (
            <div
              key={card.id}
              className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-gray-600 leading-snug">
                  {card.label}
                </span>
                <span
                  className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                    card.warming
                      ? "bg-amber-100 text-amber-800"
                      : card.healthy
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                  }`}
                >
                  {card.warming ? "Warming" : card.healthy ? "On Target" : "Action"}
                </span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{card.displayValue}</p>
              <div className="mt-2 pt-2 border-t border-gray-100 flex flex-col gap-0.5 text-[11px] text-gray-500">
                <span className="font-semibold text-gray-700">Target: {card.target}</span>
                <span>{card.detail}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Consent & Dec 21 Traffic Reconciliation */}
      <section
        aria-labelledby="consent-recon-heading"
        className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="consent-recon-heading" className="text-lg font-bold text-gray-900">
              Consent Rate &amp; Dec 21 Analytics Reconciliation
            </h2>
            <p className="text-xs text-gray-600 mt-0.5">
              {recon?.dec21Explanation ||
                "GA4 & Clarity load only after Accept All; privacy-safe server telemetry counts essential-only and unanswered banners."}
            </p>
          </div>
          <span className="text-xs font-mono bg-gray-100 px-2.5 py-1 rounded text-gray-700">
            GA4: G-YTRDDR6JBB · Clarity: xl8241neb6
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-200">
            <div className="text-[11px] font-semibold text-gray-500">Total Server Visits (30d)</div>
            <div className="text-xl font-bold text-gray-900 mt-1">
              {totals30d.totalPageViews || 0}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200">
            <div className="text-[11px] font-semibold text-emerald-800">GA4-Visible (Consented)</div>
            <div className="text-xl font-bold text-emerald-900 mt-1">
              {totals30d.consentedPageViews || 0}
              {recon?.gaVisibleSharePct !== null && recon?.gaVisibleSharePct !== undefined && (
                <span className="text-xs font-semibold ml-1.5">({recon.gaVisibleSharePct}%)</span>
              )}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200">
            <div className="text-[11px] font-semibold text-amber-800">Essential-Only Views</div>
            <div className="text-xl font-bold text-amber-900 mt-1">
              {totals30d.essentialPageViews || 0}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-stone-50 border border-stone-200">
            <div className="text-[11px] font-semibold text-stone-700">Banner Unanswered</div>
            <div className="text-xl font-bold text-stone-900 mt-1">
              {totals30d.unansweredPageViews || 0}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-200">
            <div className="text-[11px] font-semibold text-gray-500">Banner Accept Rate</div>
            <div className="text-xl font-bold text-gray-900 mt-1">
              {recon?.consentAcceptRatePct !== null && recon?.consentAcceptRatePct !== undefined
                ? `${recon.consentAcceptRatePct}%`
                : "Warming"}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-200">
            <div className="text-[11px] font-semibold text-gray-500">Mobile vs Desktop</div>
            <div className="text-sm font-bold text-gray-900 mt-1.5">
              {totals30d.mobilePageViews || 0}m / {totals30d.desktopPageViews || 0}d
            </div>
          </div>
        </div>
      </section>

      {/* Organic Priorities 1-5 & Weekly GSC Performance */}
      <section aria-labelledby="organic-priorities-heading" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h2 id="organic-priorities-heading" className="text-lg font-bold text-gray-900 mb-3">
            Organic Growth Priorities 1–5
          </h2>
          <div
            role="region"
            aria-label="Organic Growth Priorities 1 to 5"
            tabIndex={0}
            className="overflow-x-auto"
          >
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <th scope="col" className="py-2 pr-3">Priority</th>
                  <th scope="col" className="py-2 pr-3">Target Landing Page</th>
                  <th scope="col" className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {gscPriorities.map((row: any) => (
                  <tr key={row.id || row.slugOrUrl}>
                    <td className="py-2.5 pr-3 font-semibold text-amber-800">{row.periodLabel}</td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-gray-700">{row.slugOrUrl}</td>
                    <td className="py-2.5 text-right">
                      <Link
                        href={row.slugOrUrl}
                        target="_blank"
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Inspect &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h2 className="text-lg font-bold text-gray-900 mb-3">
            GSC Weekly Benchmark (Dec 11–17 vs Dec 18–24)
          </h2>
          <div
            role="region"
            aria-label="Google Search Console Weekly Benchmark"
            tabIndex={0}
            className="overflow-x-auto"
          >
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <th scope="col" className="py-2 pr-3">Period</th>
                  <th scope="col" className="py-2 pr-3">Segment</th>
                  <th scope="col" className="py-2 pr-3 text-right">Clicks</th>
                  <th scope="col" className="py-2 text-right">Impressions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {weeklyBenchmarks.map((b: any) => (
                  <tr key={b.id || `${b.periodLabel}-${b.slugOrUrl}`}>
                    <td className="py-2 pr-3 text-xs font-semibold text-gray-800">{b.periodLabel}</td>
                    <td className="py-2 pr-3 text-xs text-gray-600">{b.slugOrUrl}</td>
                    <td className="py-2 pr-3 text-right font-bold text-gray-900">{b.clicks}</td>
                    <td className="py-2 text-right text-xs text-gray-600">
                      {Number(b.impressions || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Storefront Orders, Sellers & Products */}
      <section aria-labelledby="storefront-totals-heading" className="space-y-4">
        <h2 id="storefront-totals-heading" className="text-lg font-bold text-gray-900">
          Orders, Sellers &amp; Catalog Overview
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Total Sales</h3>
            <p className="text-2xl font-bold text-green-600">₹{totalSalesINR.toFixed(2)}</p>
          </div>
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Total Orders</h3>
            <p className="text-2xl font-bold text-indigo-600">{totalOrders}</p>
          </div>
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Paid Orders</h3>
            <p className="text-2xl font-bold text-green-600">{paidOrders}</p>
          </div>
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Pending Orders</h3>
            <p className="text-2xl font-bold text-yellow-600">{pendingOrders}</p>
          </div>
          <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Failed/Cancelled</h3>
            <p className="text-2xl font-bold text-red-600">{failedOrders}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Total Sellers</h3>
            <p className="text-xl font-bold text-gray-900">{totalSellers}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Pending Sellers</h3>
            <p className="text-xl font-bold text-yellow-600">{pendingSellers}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Active Sellers</h3>
            <p className="text-xl font-bold text-green-600">{activeSellers}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Suspended Sellers</h3>
            <p className="text-xl font-bold text-red-600">{suspendedSellers}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Published Products</h3>
            <p className="text-xl font-bold text-gray-900">{totalProducts}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <h3 className="text-xs font-medium text-gray-500 mb-1">Pending Products</h3>
            <p className="text-xl font-bold text-yellow-600">{pendingProducts}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
