import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const state = vi.hoisted(() => ({
  dailyMetrics: new Map<string, any>(),
  events: [] as any[],
}));

vi.mock('@/lib/db', () => ({
  default: {
    dailySiteMetric: {
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const cur = state.dailyMetrics.get(where.dateKey) || { ...create };
        if (state.dailyMetrics.has(where.dateKey)) {
          for (const [k, v] of Object.entries(update || {})) {
            const inc = (v as any)?.increment ?? 0;
            cur[k] = (cur[k] || 0) + inc;
          }
        }
        state.dailyMetrics.set(where.dateKey, cur);
        return cur;
      }),
    },
    event: {
      create: vi.fn(async ({ data }: any) => {
        state.events.push(data);
        return data;
      }),
    },
  },
}));

vi.mock('@/lib/rate-limit', () => ({
  getClientIp: vi.fn(() => '127.0.0.1'),
  rateLimit: vi.fn(() => ({ success: true })),
}));

import {
  safeSendGAEvent,
  flushPendingGAEvents,
  _resetGAQueueForTest,
  getClientDeviceClass,
} from '@/lib/tracking';
import {
  handlePostTelemetryConsent,
  handlePostTelemetryVisit,
  getIstDateKey,
} from '@/server/api/handlers/telemetry';

describe('Consent-preserving analytics, GA4 buffering & cookie-free aggregate telemetry', () => {
  beforeEach(() => {
    state.dailyMetrics.clear();
    state.events = [];
    _resetGAQueueForTest();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (globalThis as any).window;
  });

  function setupBrowserMock(opts: { consent: string | null; width: number; coarse?: boolean; gtagReady?: boolean }) {
    const gtagCalls: any[] = [];
    const dataLayer: any[] = [];
    const store = new Map<string, string>();
    if (opts.consent !== null) store.set('cookieConsent', opts.consent);
    const mockWin: any = {
      innerWidth: opts.width,
      matchMedia: vi.fn((q: string) => ({
        matches: q.includes('coarse') ? Boolean(opts.coarse) : false,
      })),
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      location: { pathname: '/products/8080', search: '', hostname: 'ekorabazaar.in' },
      dataLayer: opts.gtagReady ? dataLayer : undefined,
      gtag: opts.gtagReady
        ? (...args: any[]) => {
            gtagCalls.push(args);
          }
        : undefined,
    };
    (globalThis as any).window = mockWin;
    return { mockWin, gtagCalls, dataLayer, store };
  }

  it('blocks GA4 event dispatch completely when user has not accepted consent or chose essential only', () => {
    const { gtagCalls } = setupBrowserMock({ consent: null, width: 1280, gtagReady: true });
    expect(safeSendGAEvent('page_view', { page_path: '/' })).toBe(false);
    expect(gtagCalls).toHaveLength(0);

    const { gtagCalls: essCalls } = setupBrowserMock({ consent: 'essential', width: 390, coarse: true, gtagReady: true });
    expect(safeSendGAEvent('add_to_cart', { item_id: '8080' })).toBe(false);
    expect(essCalls).toHaveLength(0);
  });

  it('buffers GA4 events triggered right after Accept All until window.dataLayer + gtag initialize on desktop & mobile', () => {
    // 1. Desktop hydration window right after Accept All
    const desktop = setupBrowserMock({ consent: 'true', width: 1440, coarse: false, gtagReady: false });
    expect(getClientDeviceClass()).toBe('desktop');
    expect(safeSendGAEvent('page_view', { page_path: '/shop' })).toBe(false);
    expect(safeSendGAEvent('add_to_cart', { item_id: '8080' })).toBe(false);

    // Script initializes 150ms later
    desktop.mockWin.dataLayer = desktop.dataLayer;
    desktop.mockWin.gtag = (...args: any[]) => desktop.gtagCalls.push(args);
    const flushedDesktop = flushPendingGAEvents();
    expect(flushedDesktop).toBe(2);
    expect(desktop.gtagCalls[0][1]).toBe('page_view');
    expect(desktop.gtagCalls[0][2].device_category).toBe('desktop');
    expect(desktop.gtagCalls[1][1]).toBe('add_to_cart');

    // 2. Mobile direct dispatch after GA4 ready
    _resetGAQueueForTest();
    const mobile = setupBrowserMock({ consent: 'true', width: 390, coarse: true, gtagReady: true });
    expect(getClientDeviceClass()).toBe('mobile');
    expect(safeSendGAEvent('view_item', { item_id: '8102' })).toBe(true);
    expect(mobile.gtagCalls).toHaveLength(1);
    expect(mobile.gtagCalls[0][2].device_category).toBe('mobile');
  });

  it('mounts GA4Tracker and SiteTelemetryBeacon alongside CookieConsent & ProductionAnalytics in layout', () => {
    const prodSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/ProductionAnalytics.tsx'),
      'utf8'
    );
    const layoutSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/layout.tsx'), 'utf8');
    expect(prodSrc).toContain('<GA4Tracker />');
    expect(prodSrc).toContain('cookieConsent") === "true"');
    expect(layoutSrc).toContain('<SiteTelemetryBeacon />');
    expect(layoutSrc).toContain('<CookieConsent />');
    expect(layoutSrc).toContain('<ProductionAnalytics />');
  });

  it('records cookie-free aggregate consent & site visit metrics in IST buckets', async () => {
    const resShown = await handlePostTelemetryConsent(
      new NextRequest('https://ekorabazaar.in/api/telemetry/consent', {
        method: 'POST',
        body: JSON.stringify({ outcome: 'banner_shown', deviceClass: 'mobile' }),
      })
    );
    expect(resShown.status).toBe(200);

    await handlePostTelemetryConsent(
      new NextRequest('https://ekorabazaar.in/api/telemetry/consent', {
        method: 'POST',
        body: JSON.stringify({ outcome: 'accepted', deviceClass: 'mobile' }),
      })
    );
    await handlePostTelemetryConsent(
      new NextRequest('https://ekorabazaar.in/api/telemetry/consent', {
        method: 'POST',
        body: JSON.stringify({ outcome: 'essential_only', deviceClass: 'desktop' }),
      })
    );

    await handlePostTelemetryVisit(
      new NextRequest('https://ekorabazaar.in/api/telemetry/visit', {
        method: 'POST',
        body: JSON.stringify({ pathGroup: 'pdp', consentState: 'unanswered', deviceClass: 'mobile' }),
      })
    );

    const todayKey = getIstDateKey();
    const row = state.dailyMetrics.get(todayKey);
    expect(row.bannerImpressions).toBe(1);
    expect(row.consentAccepted).toBe(1);
    expect(row.mobileAccepted).toBe(1);
    expect(row.consentEssential).toBe(1);
    expect(row.totalPageViews).toBe(1);
    expect(row.unansweredPageViews).toBe(1);
    expect(row.mobilePageViews).toBe(1);
    expect(row.pdpPageViews).toBe(1);
  });
});
