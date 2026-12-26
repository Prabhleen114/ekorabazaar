import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getClientIp, rateLimit } from '@/lib/rate-limit';

export function getIstDateKey(now: Date = new Date()): string {
  // Format cleanly in Asia/Kolkata (IST, UTC+05:30)
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

const VALID_CONSENT_OUTCOMES = new Set(['banner_shown', 'accepted', 'essential_only']);
const VALID_CONSENT_STATES = new Set(['accepted', 'essential', 'unanswered']);
const VALID_PATH_GROUPS = new Set(['home', 'shop', 'wholesale', 'pdp', 'cart', 'checkout', 'other']);
const VALID_DEVICES = new Set(['mobile', 'desktop']);

async function incrementDailyMetricFields(
  dateKey: string,
  increments: Record<string, number>
): Promise<boolean> {
  const positiveFields = Object.entries(increments).filter(([, v]) => Number.isFinite(v) && v > 0);
  if (positiveFields.length === 0) return true;

  try {
    const model = (prisma as any).dailySiteMetric;
    if (!model?.upsert) return false;
    const createData: Record<string, any> = { dateKey };
    const updateData: Record<string, any> = {};
    for (const [k, v] of positiveFields) {
      createData[k] = v;
      updateData[k] = { increment: v };
    }
    await model.upsert({
      where: { dateKey },
      create: createData,
      update: updateData,
    });
    return true;
  } catch {
    return false;
  }
}

export async function handlePostTelemetryConsent(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitRes = rateLimit(`telemetry_consent:${ip}`, { limit: 60, windowMs: 60000 });
    if (!limitRes.success) {
      return NextResponse.json({ ok: true, throttled: true });
    }

    const body = await req.json().catch(() => ({}));
    const outcome = String(body?.outcome || '').trim();
    const deviceClass = VALID_DEVICES.has(body?.deviceClass) ? String(body.deviceClass) : 'desktop';

    if (!VALID_CONSENT_OUTCOMES.has(outcome)) {
      return NextResponse.json({ error: 'Invalid consent telemetry outcome' }, { status: 400 });
    }

    const dateKey = getIstDateKey();
    const inc: Record<string, number> = {};
    if (outcome === 'banner_shown') inc.bannerImpressions = 1;
    if (outcome === 'accepted') {
      inc.consentAccepted = 1;
      if (deviceClass === 'mobile') inc.mobileAccepted = 1;
      else inc.desktopAccepted = 1;
    }
    if (outcome === 'essential_only') inc.consentEssential = 1;

    const stored = await incrementDailyMetricFields(dateKey, inc);
    if (!stored) {
      // Safe fallback using non-CI aggregate Event log if migration is pending
      await (prisma as any).event?.create?.({
        data: {
          sessionId: `agg_${dateKey}`,
          eventName: `telemetry_consent_${outcome}`,
          metadata: { dateKey, outcome, deviceClass, cookieFree: true },
        },
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true, dateKey, outcome });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

export async function handlePostTelemetryVisit(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limitRes = rateLimit(`telemetry_visit:${ip}`, { limit: 180, windowMs: 60000 });
    if (!limitRes.success) {
      return NextResponse.json({ ok: true, throttled: true });
    }

    const body = await req.json().catch(() => ({}));
    const consentState = VALID_CONSENT_STATES.has(body?.consentState)
      ? String(body.consentState)
      : 'unanswered';
    const pathGroup = VALID_PATH_GROUPS.has(body?.pathGroup) ? String(body.pathGroup) : 'other';
    const deviceClass = VALID_DEVICES.has(body?.deviceClass) ? String(body.deviceClass) : 'desktop';

    const dateKey = getIstDateKey();
    const inc: Record<string, number> = { totalPageViews: 1 };
    if (consentState === 'accepted') inc.consentedPageViews = 1;
    else if (consentState === 'essential') inc.essentialPageViews = 1;
    else inc.unansweredPageViews = 1;

    if (deviceClass === 'mobile') inc.mobilePageViews = 1;
    else inc.desktopPageViews = 1;

    if (pathGroup === 'pdp') inc.pdpPageViews = 1;
    if (pathGroup === 'checkout') inc.checkoutPageViews = 1;

    const stored = await incrementDailyMetricFields(dateKey, inc);
    if (!stored) {
      await (prisma as any).event?.create?.({
        data: {
          sessionId: `agg_${dateKey}`,
          eventName: 'telemetry_page_visit',
          metadata: { dateKey, consentState, pathGroup, deviceClass, cookieFree: true },
        },
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true, dateKey });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
