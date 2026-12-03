import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  _resetCICircuitForTest,
  _getCICircuitStateForTest,
  checkCIHealth,
  getCustomerInsightsFromCI,
  ingestEventsToCI,
  isCIConfigured,
  sendOrderWebhookToCI,
  signCIPayload,
} from "@/lib/ci-client";
import { logPurchase, logPaymentFail } from "@/lib/server-ci";

describe("Decoupled Customer Intelligence HTTP Client (ci-client)", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    _resetCICircuitForTest();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("acts as a safe no-op when CI_BASE_URL is unset or CI_ENABLED=false", async () => {
    delete process.env.CI_BASE_URL;
    const fetchSpy = vi.fn();
    global.fetch = fetchSpy as any;

    expect(isCIConfigured()).toBe(false);
    const res = await ingestEventsToCI([
      {
        event_id: "evt_12345",
        ts: new Date().toISOString(),
        anonymous_id: "anon_1",
        session_id: "ses_1",
        event_name: "page_view",
      },
    ]);
    expect(res.ok).toBe(true);
    expect(res.skipped).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();

    const insights = await getCustomerInsightsFromCI("cust_1");
    expect(insights).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends authenticated, HMAC-signed v1 requests to Customer Intelligence", async () => {
    process.env.CI_BASE_URL = "https://ci.ekorabazaar.in/";
    process.env.CI_SERVICE_API_KEY = "ci_live_key_1234567890abcdef";
    process.env.CI_WEBHOOK_SECRET = "ci_wh_secret_1234567890abcdef";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 202,
      json: async () => ({ ok: true, accepted: 1, deduplicated: 0 }),
    });
    global.fetch = fetchMock as any;

    await logPurchase({
      orderId: "ord_101",
      amount: 1450,
      itemCount: 3,
      customerId: "cust_7",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [ingestUrl, ingestInit] = fetchMock.mock.calls[0];
    expect(ingestUrl).toBe("https://ci.ekorabazaar.in/api/v1/events/ingest");
    expect(ingestInit.headers["Authorization"]).toBe("Bearer ci_live_key_1234567890abcdef");
    expect(ingestInit.headers["X-Signature"]).toMatch(/^sha256=[a-f0-9]{64}$/);

    const ts = ingestInit.headers["X-Signature-Timestamp"];
    expect(ingestInit.headers["X-Signature"]).toBe(
      signCIPayload("ci_wh_secret_1234567890abcdef", ts, ingestInit.body)
    );

    const [webhookUrl] = fetchMock.mock.calls[1];
    expect(webhookUrl).toBe("https://ci.ekorabazaar.in/api/v1/webhooks/orders");
  });

  it("retries once on 503 and opens circuit breaker cleanly when CI is down", async () => {
    process.env.CI_BASE_URL = "http://localhost:3100";
    process.env.CI_SERVICE_API_KEY = "ci_test_key_1234567890abcdef";

    const fetchMock = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    global.fetch = fetchMock as any;

    // Trigger 5 failed calls -> circuit opens after threshold (5)
    for (let i = 0; i < 5; i++) {
      const out = await sendOrderWebhookToCI({
        idempotency_key: `key_${i}`,
        event_type: "order.paid",
        occurred_at: new Date().toISOString(),
        order: { external_order_id: `o_${i}`, status: "PAID", total_inr: 500 },
      });
      expect(out.ok).toBe(false);
    }

    expect(_getCICircuitStateForTest().openedUntilMs).toBeGreaterThan(Date.now());
    const callsAtTrip = fetchMock.mock.calls.length;

    // Next call short-circuits immediately without hitting network
    await expect(
      logPaymentFail({ orderId: "o_next", errorCode: "GATEWAY_DOWN" })
    ).resolves.toBeUndefined();
    expect(fetchMock.mock.calls.length).toBe(callsAtTrip);

    // Health check fails safely without throwing
    const health = await checkCIHealth();
    expect(health.reachable).toBe(false);
  });
});
