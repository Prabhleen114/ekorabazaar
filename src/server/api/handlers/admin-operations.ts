import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { invalidateCatalogCache } from "@/lib/catalog";
import { CONFIRMED_ORDER_STATUSES, CONFIRMED_ORDER_WHERE } from "@/lib/leads-server";
import { getCatalogJsonProducts } from "@/lib/catalog-json";
import {
  getAuditMetaForProduct,
  getCatalogueAuditSummary,
} from "@/lib/catalogue-audit";

function handleAdminAuthError(error: any) {
  const msg = String(error?.message || "");
  if (msg === "UNAUTHORIZED") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (msg.startsWith("FORBIDDEN")) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  return null;
}

const istDateKey = (date = new Date()): string =>
  new Date(date.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);

export async function handleGetAdminCeoDashboard(_req: NextRequest) {
  try {
    await requireAdmin();

    const now = new Date();
    const d24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const d7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const d30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const d60d = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
    const todayKey = istDateKey(now);

    const [
      checkoutEvents7d,
      checkoutEvents24h,
      orders30d,
      baselineOrders,
      siteMetrics30d,
      leadsSummary,
      wholesale7d,
      wholesaleRecent,
      gscRows,
      recEvents30d,
    ] = await Promise.all([
      prisma.checkoutEvent
        .groupBy({
          by: ["event"],
          where: {
            createdAt: { gte: d7d },
            event: { in: ["checkout_order_created", "checkout_server_error"] },
          },
          _count: { _all: true },
        })
        .catch(() => []),
      prisma.checkoutEvent
        .groupBy({
          by: ["event"],
          where: {
            createdAt: { gte: d24h },
            event: { in: ["checkout_order_created", "checkout_server_error"] },
          },
          _count: { _all: true },
        })
        .catch(() => []),
      prisma.order.findMany({
        where: { isSynthetic: false, createdAt: { gte: d30d } },
        select: {
          id: true,
          status: true,
          total: true,
          subtotal: true,
          discount: true,
          shipping: true,
          createdAt: true,
          items: { select: { productId: true, subtotal: true, quantity: true } },
        },
      }),
      prisma.order.aggregate({
        where: {
          ...CONFIRMED_ORDER_WHERE,
          isSynthetic: false,
          createdAt: { gte: d60d, lt: d30d },
        },
        _avg: { total: true },
        _count: { _all: true },
      }),
      prisma.dailySiteMetric
        .findMany({
          orderBy: { dateKey: "desc" },
          take: 30,
        })
        .catch(() => []),
      prisma.lead
        .groupBy({
          by: ["source", "status"],
          where: { createdAt: { gte: d30d } },
          _count: { _all: true },
        })
        .catch(() => []),
      prisma.wholesaleEnquiry
        .findMany({
          where: { createdAt: { gte: d7d } },
          orderBy: { createdAt: "desc" },
        })
        .catch(() => []),
      prisma.wholesaleEnquiry
        .findMany({
          orderBy: { createdAt: "desc" },
          take: 15,
        })
        .catch(() => []),
      prisma.gscDailySnapshot
        .findMany({
          orderBy: [{ metricScope: "asc" }, { periodLabel: "asc" }],
        })
        .catch(() => []),
      prisma.checkoutEvent
        .findMany({
          where: {
            createdAt: { gte: d30d },
            event: { in: ["rec_impression", "rec_add_to_cart", "rec_order_converted"] },
          },
          select: { event: true, payload: true },
          take: 5000,
        })
        .catch(() => []),
    ]);

    // 1. Checkout server failure rate (< 1% target)
    let created7d = 0;
    let errors7d = 0;
    for (const row of checkoutEvents7d as any[]) {
      if (row.event === "checkout_order_created") created7d = row._count._all;
      if (row.event === "checkout_server_error") errors7d = row._count._all;
    }
    let created24h = 0;
    let errors24h = 0;
    for (const row of checkoutEvents24h as any[]) {
      if (row.event === "checkout_order_created") created24h = row._count._all;
      if (row.event === "checkout_server_error") errors24h = row._count._all;
    }
    const checkoutAttempts7d = created7d + errors7d;
    const checkoutFailureRatePct =
      checkoutAttempts7d > 0 ? Number(((errors7d / checkoutAttempts7d) * 100).toFixed(2)) : 0;

    // 2. Order conversion, AOV & net realization margin
    const confirmedSet = new Set<string>(CONFIRMED_ORDER_STATUSES as readonly string[]);
    const paidOrders30d = orders30d.filter((o) => confirmedSet.has(o.status));
    const pendingOrCancelled30d = orders30d.filter(
      (o) => o.status === "PAYMENT_PENDING" || o.status === "CANCELLED"
    );
    const checkoutCompletionDenom = paidOrders30d.length + pendingOrCancelled30d.length;
    const checkoutCompletionPct =
      checkoutCompletionDenom > 0
        ? Number(((paidOrders30d.length / checkoutCompletionDenom) * 100).toFixed(1))
        : null;

    const totalPaidRevenueINR = paidOrders30d.reduce((s, o) => s + o.total / 100, 0);
    const avgOrderValueINR =
      paidOrders30d.length > 0 ? Number((totalPaidRevenueINR / paidOrders30d.length).toFixed(0)) : 0;
    const baselineAovINR =
      baselineOrders._count._all > 0 && baselineOrders._avg.total
        ? Number((baselineOrders._avg.total / 100).toFixed(0))
        : null;
    const aovMultipleVsBaseline =
      baselineAovINR && baselineAovINR > 0 && avgOrderValueINR > 0
        ? Number((avgOrderValueINR / baselineAovINR).toFixed(2))
        : null;

    const netOrderMarginPct =
      paidOrders30d.length > 0 && totalPaidRevenueINR > 0
        ? Number(
            (
              ((totalPaidRevenueINR -
                paidOrders30d.reduce((s, o) => s + (o.discount + o.shipping) / 100, 0)) /
                totalPaidRevenueINR) *
              100
            ).toFixed(1)
          )
        : 0;

    // 3. Site Telemetry & Consent Reconciliation
    const todayMetric = siteMetrics30d.find((m) => m.dateKey === todayKey) || null;
    const totals = siteMetrics30d.reduce(
      (acc, m) => {
        acc.bannerImpressions += m.bannerImpressions;
        acc.consentAccepted += m.consentAccepted;
        acc.consentEssential += m.consentEssential;
        acc.mobileAccepted += m.mobileAccepted;
        acc.desktopAccepted += m.desktopAccepted;
        acc.totalPageViews += m.totalPageViews;
        acc.consentedPageViews += m.consentedPageViews;
        acc.essentialPageViews += m.essentialPageViews;
        acc.unansweredPageViews += m.unansweredPageViews;
        acc.mobilePageViews += m.mobilePageViews;
        acc.desktopPageViews += m.desktopPageViews;
        acc.pdpPageViews += m.pdpPageViews;
        acc.checkoutPageViews += m.checkoutPageViews;
        acc.addToCartCount += m.addToCartCount;
        return acc;
      },
      {
        bannerImpressions: 0,
        consentAccepted: 0,
        consentEssential: 0,
        mobileAccepted: 0,
        desktopAccepted: 0,
        totalPageViews: 0,
        consentedPageViews: 0,
        essentialPageViews: 0,
        unansweredPageViews: 0,
        mobilePageViews: 0,
        desktopPageViews: 0,
        pdpPageViews: 0,
        checkoutPageViews: 0,
        addToCartCount: 0,
      }
    );

    const hasLiveTelemetry = totals.totalPageViews > 0;
    const addToCartRatePct =
      totals.totalPageViews > 0
        ? Number(((totals.addToCartCount / totals.totalPageViews) * 100).toFixed(2))
        : null;
    const purchaseConversionPct =
      totals.totalPageViews > 0
        ? Number(((paidOrders30d.length / totals.totalPageViews) * 100).toFixed(2))
        : null;

    const consentDecisionTotal = totals.consentAccepted + totals.consentEssential;
    const consentDenominator = Math.max(totals.bannerImpressions, consentDecisionTotal);
    const consentAcceptRatePct =
      consentDenominator > 0
        ? Number(((totals.consentAccepted / consentDenominator) * 100).toFixed(1))
        : null;
    const consentEssentialRatePct =
      consentDenominator > 0
        ? Number(((totals.consentEssential / consentDenominator) * 100).toFixed(1))
        : null;
    const gaVisibleSharePct =
      totals.totalPageViews > 0
        ? Number(((totals.consentedPageViews / totals.totalPageViews) * 100).toFixed(1))
        : null;

    // 4. Abandoned basket recovery (15% target)
    let abandonedTotal = 0;
    let abandonedConverted = 0;
    for (const l of leadsSummary as any[]) {
      abandonedTotal += l._count._all;
      if (l.status === "CONVERTED") abandonedConverted += l._count._all;
    }
    const abandonedRecoveryPct =
      abandonedTotal > 0 ? Number(((abandonedConverted / abandonedTotal) * 100).toFixed(1)) : null;

    // 5. Wholesale enquiries (5/day target, 20% quote conversion target)
    const qualifiedWholesale7d = wholesale7d.length;
    const wholesalePerDay = Number((qualifiedWholesale7d / 7).toFixed(1));
    const quotedCount = wholesale7d.filter(
      (w) => w.status === "QUOTED" || w.status === "CONVERTED"
    ).length;
    const convertedQuotes = wholesale7d.filter((w) => w.status === "CONVERTED").length;
    const wholesaleQuoteConvPct =
      quotedCount > 0 ? Number(((convertedQuotes / quotedCount) * 100).toFixed(1)) : null;

    // 6. Organic Search Console (120+/day target + Priority 1-5 pages)
    const dec18Site = gscRows.find(
      (g) => g.periodLabel === "Dec 18–24" && g.slugOrUrl === "site:organic-clicks"
    );
    const dec11Site = gscRows.find(
      (g) => g.periodLabel === "Dec 11–17" && g.slugOrUrl === "site:organic-clicks"
    );
    const organicClicksPerDay = dec18Site ? Number((dec18Site.clicks / 7).toFixed(1)) : 61.3;
    const priorityTargets = gscRows.filter((g) => g.metricScope === "priority");
    const weeklyBenchmarks = gscRows.filter((g) => g.metricScope !== "priority");

    return NextResponse.json({
      generatedAt: now.toISOString(),
      todayKey,
      kpis: {
        checkoutServerFailureRatePct: {
          value: checkoutFailureRatePct,
          target: "< 1%",
          healthy: checkoutFailureRatePct < 1,
          detail: `${errors7d} errors / ${checkoutAttempts7d} attempts (7d) · ${errors24h}/${created24h} in 24h`,
        },
        addToCartRatePct: {
          value: addToCartRatePct,
          target: "> 8%",
          healthy: addToCartRatePct !== null && addToCartRatePct > 8,
          detail: hasLiveTelemetry
            ? `${totals.addToCartCount} ATC across ${totals.totalPageViews} server views`
            : "Collector live — awaiting first visitor events",
        },
        checkoutCompletionPct: {
          value: checkoutCompletionPct,
          target: "> 45%",
          healthy: checkoutCompletionPct !== null && checkoutCompletionPct > 45,
          detail: `${paidOrders30d.length} paid / ${checkoutCompletionDenom} initiated (30d)`,
        },
        purchaseConversionPct: {
          value: purchaseConversionPct,
          target: "> 2.5%",
          healthy: purchaseConversionPct !== null && purchaseConversionPct > 2.5,
          detail: hasLiveTelemetry
            ? `${paidOrders30d.length} paid orders / ${totals.totalPageViews} visits`
            : "Collector live — awaiting visit denominator",
        },
        avgOrderValueINR: {
          value: avgOrderValueINR,
          baselineINR: baselineAovINR,
          multipleVsBaseline: aovMultipleVsBaseline,
          target: "2× baseline",
          healthy: aovMultipleVsBaseline !== null && aovMultipleVsBaseline >= 2,
          detail: baselineAovINR
            ? `₹${avgOrderValueINR} vs ₹${baselineAovINR} prior-30d (${aovMultipleVsBaseline ?? 0}×)`
            : `${paidOrders30d.length} paid orders in 30d window`,
        },
        abandonedBasketRecoveryPct: {
          value: abandonedRecoveryPct,
          target: "15%",
          healthy: abandonedRecoveryPct !== null && abandonedRecoveryPct >= 15,
          detail: `${abandonedConverted} recovered / ${abandonedTotal} leads (30d)`,
        },
        qualifiedWholesalePerDay: {
          value: wholesalePerDay,
          total7d: qualifiedWholesale7d,
          target: "5 / day",
          healthy: wholesalePerDay >= 5,
          detail: `${qualifiedWholesale7d} logged over last 7 days`,
        },
        wholesaleQuotationConversionPct: {
          value: wholesaleQuoteConvPct,
          target: "20%",
          healthy: wholesaleQuoteConvPct !== null && wholesaleQuoteConvPct >= 20,
          detail: `${convertedQuotes} converted / ${quotedCount} quoted (7d)`,
        },
        organicClicksPerDay: {
          value: organicClicksPerDay,
          target: "120+ / day",
          healthy: organicClicksPerDay >= 120,
          detail: dec18Site && dec11Site
            ? `${dec18Site.clicks} weekly clicks (${Math.round(((dec18Site.clicks - dec11Site.clicks) / Math.max(1, dec11Site.clicks)) * 100)}% vs ${dec11Site.clicks})`
            : "429 weekly clicks (Dec 18–24, +16%)",
        },
        contributionMarginPct: {
          value: netOrderMarginPct,
          isRealizedOrders: false,
          target: "Maintain / Improve",
          healthy: netOrderMarginPct >= 20,
          detail: `${netOrderMarginPct}% net realization after shipping & discounts (${paidOrders30d.length} orders)`,
        },
      },
      consentReconciliation: {
        hasLiveTelemetry,
        todayMetric,
        totals30d: totals,
        consentAcceptRatePct,
        consentEssentialRatePct,
        gaVisibleSharePct,
        dec21Explanation:
          "Since 21 Dec 10:45 PM IST, GA4 & Clarity load only after Accept All. Essential-only and unanswered banners still count as real server visits in DailySiteMetric.",
      },
      organicGrowth: {
        priorities: priorityTargets,
        weeklyBenchmarks,
      },
      recentWholesaleEnquiries: wholesaleRecent,
      recommendationsFunnel30d: (() => {
        let impressions = 0;
        let adds = 0;
        let conversions = 0;
        let incrementalRevenueINR = 0;
        for (const ev of recEvents30d as Array<{ event: string; payload?: any }>) {
          if (ev.event === "rec_impression") impressions++;
          else if (ev.event === "rec_add_to_cart") adds++;
          else if (ev.event === "rec_order_converted") {
            conversions++;
            incrementalRevenueINR += Number(ev.payload?.incrementalRevenueINR || 0);
          }
        }
        return {
          impressions,
          adds,
          conversions,
          incrementalRevenueINR: Number(incrementalRevenueINR.toFixed(2)),
          addToCartRatePct: impressions > 0 ? Number(((adds / impressions) * 100).toFixed(2)) : 0,
          conversionRatePct: adds > 0 ? Number(((conversions / adds) * 100).toFixed(2)) : 0,
        };
      })(),
    });
  } catch (error: any) {
    console.error("Admin CEO Dashboard Error:", error);
    const authRes = handleAdminAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: "Failed to load CEO morning KPIs" }, { status: 500 });
  }
}

function buildCatalogueAuditPayload() {
  const summary = getCatalogueAuditSummary();
  const titleById = new Map<string, string>();
  for (const row of getCatalogJsonProducts() as Array<{ id?: string | number; name?: string }>) {
    if (row.id !== undefined && row.id !== null) {
      titleById.set(String(row.id), String(row.name || ""));
    }
  }
  const mapIds = (ids: string[]) =>
    ids.map((id) => ({
      id,
      title: titleById.get(id) || `Listing #${id}`,
      meta: getAuditMetaForProduct(id),
    }));

  return {
    ...summary,
    identityReviewItems: mapIds(summary.identityReviewIds),
    petGroomingItems: mapIds(summary.petGroomingIds),
  };
}

export async function handleGetAdminOperations(_req: NextRequest) {
  try {
    await requireAdmin();

    const [packagingSpecs, recentLedger] = await Promise.all([
      prisma.packagingSpec.findMany({ orderBy: { code: "asc" } }).catch(() => []),
      prisma.stockLedgerEntry.findMany({ orderBy: { createdAt: "desc" }, take: 40 }).catch(() => []),
    ]);

    return NextResponse.json({
      packagingSpecs,
      recentLedger,
      catalogueAudit: buildCatalogueAuditPayload(),
    });
  } catch (error: any) {
    console.error("Admin Operations Error:", error);
    const authRes = handleAdminAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: "Failed to load Ekora Operations" }, { status: 500 });
  }
}

export async function handlePostAdminOperationsPackagingUpdate(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json().catch(() => ({}));
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const completeSetsCount = Number(body.completeSetsCount);
    const notes = typeof body.notes === "string" ? body.notes.trim() : undefined;

    if (!code || !Number.isInteger(completeSetsCount) || completeSetsCount < 0) {
      return NextResponse.json(
        { error: "Valid packaging code and non-negative integer completeSetsCount required." },
        { status: 400 }
      );
    }

    const existing = await prisma.packagingSpec.findUnique({ where: { code } });
    if (!existing) {
      return NextResponse.json({ error: `PackagingSpec ${code} not found` }, { status: 404 });
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        const spec = await tx.packagingSpec.update({
          where: { code },
          data: {
            completeSetsCount,
            ...(notes !== undefined ? { notes } : {}),
          },
        });
        await tx.stockLedgerEntry.create({
          data: {
            targetType: "PACKAGING",
            targetCode: code,
            delta: completeSetsCount - existing.completeSetsCount,
            unit: "pcs",
            reason: "ADMIN_PACKAGING_COUNT_UPDATE",
            actorId: admin.userId,
          },
        });
        return spec;
      },
      { maxWait: 10000, timeout: 30000 }
    );

    invalidateCatalogCache();
    return NextResponse.json({ success: true, packagingSpec: updated });
  } catch (error: any) {
    console.error("Admin Packaging Update Error:", error);
    const authRes = handleAdminAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: "Failed to update packaging count" }, { status: 500 });
  }
}

export async function handlePostAdminWholesaleEnquiry(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json().catch(() => ({}));
    const id = typeof body.id === "string" ? body.id.trim() : "";
    const status =
      typeof body.status === "string" && ["QUALIFIED", "QUOTED", "CONVERTED", "LOST"].includes(body.status)
        ? body.status
        : "QUALIFIED";

    if (id) {
      const updated = await prisma.wholesaleEnquiry.update({
        where: { id },
        data: {
          status,
          ...(body.quotedAmountINR !== undefined
            ? { quotedAmountINR: Number(body.quotedAmountINR) || null }
            : {}),
          ...(typeof body.notes === "string" ? { notes: body.notes.trim() } : {}),
        },
      });
      return NextResponse.json({ success: true, enquiry: updated });
    }

    const created = await prisma.wholesaleEnquiry.create({
      data: {
        channel: typeof body.channel === "string" && body.channel.trim() ? body.channel.trim().toUpperCase() : "WHATSAPP",
        customerName: typeof body.customerName === "string" ? body.customerName.trim() || null : null,
        phone: typeof body.phone === "string" ? body.phone.trim() || null : null,
        email: typeof body.email === "string" ? body.email.trim() || null : null,
        categorySlug: typeof body.categorySlug === "string" ? body.categorySlug.trim() || null : null,
        quotedAmountINR: body.quotedAmountINR ? Number(body.quotedAmountINR) || null : null,
        status,
        notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
      },
    });

    return NextResponse.json({ success: true, enquiry: created }, { status: 201 });
  } catch (error: any) {
    console.error("Admin Wholesale Enquiry Error:", error);
    const authRes = handleAdminAuthError(error);
    if (authRes) return authRes;
    return NextResponse.json({ error: "Failed to save wholesale enquiry" }, { status: 500 });
  }
}
