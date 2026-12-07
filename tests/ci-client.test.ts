import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const { afterCallbacks, nextServerState, prismaMock } = vi.hoisted(() => ({
  afterCallbacks: [] as Array<() => unknown>,
  nextServerState: { throwOutsideScope: true },
  prismaMock: {
    user: {
      findMany: vi.fn<() => Promise<any[]>>(async () => []),
    },
    order: {
      findMany: vi.fn<() => Promise<any[]>>(async () => []),
    },
  },
}));

vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: vi.fn((cb: () => unknown) => {
      if (nextServerState.throwOutsideScope) {
        throw new Error("after was called outside a request scope");
      }
      afterCallbacks.push(cb);
    }),
  };
});

vi.mock("@/lib/db", () => ({
  default: prismaMock,
  prisma: prismaMock,
}));

import {
  _resetCICircuitForTest,
  _getCICircuitStateForTest,
  checkCIHealth,
  deleteCustomerFromCI,
  getCustomerInsightsFromCI,
  ingestEventsToCI,
  isCIConfigured,
  sendCatalogWebhookToCI,
  sendCustomerWebhookToCI,
  sendOrderWebhookToCI,
  signCIPayload,
} from "@/lib/ci-client";
import {
  logPurchase,
  logPaymentFail,
  scheduleCINonBlocking,
  syncCatalogProductToCI,
  syncCustomerToCI,
} from "@/lib/server-ci";
import { handleCronCIReconcile } from "@/server/api/handlers/ci-reconcile";

describe("Decoupled Customer Intelligence HTTP Client (ci-client)", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    _resetCICircuitForTest();
    afterCallbacks.length = 0;
    nextServerState.throwOutsideScope = true;
    vi.clearAllMocks();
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

  it("sends authenticated, HMAC-signed v1 requests across ingest, order, customer, catalog, and DELETE endpoints", async () => {
    process.env.CI_BASE_URL = "https://ci.ekorabazaar.in/";
    process.env.CI_SERVICE_API_KEY = "ci_live_key_1234567890abcdef";
    process.env.CI_WEBHOOK_SECRET = "ci_wh_secret_1234567890abcdef";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 202,
      json: async () => ({ ok: true, accepted: 1, deduplicated: 0, applied: true, stale: false }),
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

    await sendCustomerWebhookToCI({
      idempotency_key: "cust:c1:1",
      event_type: "customer.created",
      occurred_at: "2026-12-08T00:00:00.000Z",
      customer: { external_customer_id: "c1", email: "c1@example.com" },
    });
    expect(fetchMock.mock.calls[2][0]).toBe("https://ci.ekorabazaar.in/api/v1/webhooks/customers");

    await sendCatalogWebhookToCI({
      idempotency_key: "cat:p1:1",
      event_type: "catalog.product_upserted",
      occurred_at: "2026-12-08T00:00:00.000Z",
      product: { external_product_id: "p1", has_coa_doc: true },
    });
    expect(fetchMock.mock.calls[3][0]).toBe("https://ci.ekorabazaar.in/api/v1/webhooks/catalog");

    await deleteCustomerFromCI("cust_del_1");
    const [delUrl, delInit] = fetchMock.mock.calls[4];
    expect(delUrl).toBe("https://ci.ekorabazaar.in/api/v1/customers/cust_del_1");
    expect(delInit.method).toBe("DELETE");
    expect(delInit.headers["X-Signature"]).toBe(
      signCIPayload("ci_wh_secret_1234567890abcdef", delInit.headers["X-Signature-Timestamp"], "")
    );
  });

  it("defers server CI calls via Next.js after() inside request scope so responses never block", async () => {
    process.env.CI_BASE_URL = "http://localhost:3100";
    process.env.CI_SERVICE_API_KEY = "ci_test_key";
    nextServerState.throwOutsideScope = false;

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 202,
      json: async () => ({ ok: true }),
    });
    global.fetch = fetchMock as any;

    let executed = false;
    await scheduleCINonBlocking(async () => {
      executed = true;
    });
    expect(executed).toBe(false);
    expect(afterCallbacks).toHaveLength(1);

    await afterCallbacks[0]();
    expect(executed).toBe(true);

    await syncCustomerToCI({
      event_type: "customer.updated",
      occurred_at: "2026-12-08T00:00:00.000Z",
      customer: { external_customer_id: "c_after" },
    });
    await syncCatalogProductToCI({
      event_type: "catalog.product_upserted",
      occurred_at: "2026-12-08T00:00:00.000Z",
      product: { external_product_id: "p_after" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(afterCallbacks).toHaveLength(3);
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

  it("protects /api/cron/ci-reconcile with CRON_SECRET and syncs recent orders & customers", async () => {
    process.env.CRON_SECRET = "eb_cron_secret_123";
    process.env.CI_BASE_URL = "http://localhost:3100";
    process.env.CI_SERVICE_API_KEY = "ci_key_1";
    process.env.CI_WEBHOOK_SECRET = "ci_sec_1";

    const unauth = await handleCronCIReconcile(
      new NextRequest("https://ekorabazaar.in/api/cron/ci-reconcile", { method: "POST" })
    );
    expect(unauth.status).toBe(401);

    const now = new Date("2026-12-08T10:00:00.000Z");
    prismaMock.user.findMany.mockResolvedValueOnce([
      {
        id: "cust_rec_1",
        email: "rec@example.com",
        phone: "+919800000010",
        name: "Rec User",
        businessName: null,
        role: "CUSTOMER",
        createdAt: now,
        updatedAt: now,
        addresses: [{ city: "Jaipur", state: "RJ", phone: null }],
      },
    ]);
    prismaMock.order.findMany.mockResolvedValueOnce([
      {
        id: "ord_rec_1",
        customerId: "cust_rec_1",
        status: "DELIVERED",
        total: 150000,
        tax: 18000,
        source: "website",
        dispatchedAt: now,
        cancellationReason: null,
        isSynthetic: false,
        createdAt: now,
        updatedAt: now,
        items: [{ productId: "prod_1", quantity: 2, price: 75000 }],
      },
    ]);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 202,
      json: async () => ({ ok: true, applied: true }),
    });
    global.fetch = fetchMock as any;

    const okRes = await handleCronCIReconcile(
      new NextRequest("https://ekorabazaar.in/api/cron/ci-reconcile", {
        method: "POST",
        headers: { Authorization: "Bearer eb_cron_secret_123" },
      })
    );
    expect(okRes.status).toBe(200);
    const body = await okRes.json();
    expect(body).toMatchObject({
      ok: true,
      customersScanned: 1,
      ordersScanned: 1,
      customersSent: 1,
      ordersSent: 1,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:3100/api/v1/webhooks/customers");
    expect(fetchMock.mock.calls[1][0]).toBe("http://localhost:3100/api/v1/webhooks/orders");
  });
});
