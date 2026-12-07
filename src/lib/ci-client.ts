import crypto from "node:crypto";

export interface CITelemetryEventPayload {
  event_id: string;
  ts: string;
  anonymous_id: string;
  session_id: string;
  customer_id?: string | null;
  account_id?: string | null;
  customer_type?: "b2b" | "b2c" | "unknown";
  event_name: string;
  product_id?: string | null;
  order_id?: string | null;
  page_path?: string;
  device?: "mobile" | "desktop" | "tablet" | "unknown";
  utm?: Record<string, any>;
  props?: Record<string, any>;
  is_synthetic?: boolean;
  consent_granted?: boolean;
}

export interface CIOrderWebhookPayload {
  idempotency_key: string;
  event_type:
    | "order.created"
    | "order.paid"
    | "order.dispatched"
    | "order.delivered"
    | "order.cancelled"
    | "order.refunded";
  occurred_at: string;
  order: {
    external_order_id: string;
    external_customer_id?: string | null;
    external_seller_id?: string | null;
    status: string;
    customer_type?: "b2b" | "b2c" | "unknown";
    currency?: string;
    total_inr: number;
    gst_inr?: number;
    refund_inr?: number;
    gross_margin_inr?: number | null;
    order_source?: string;
    dispatched_at?: string | null;
    cancel_reason?: string | null;
    is_synthetic?: boolean;
    created_at?: string;
    items?: Array<{
      external_product_id: string;
      external_seller_id?: string | null;
      quantity: number;
      unit_price_inr: number;
    }>;
  };
}

export interface CICustomerWebhookPayload {
  idempotency_key: string;
  event_type: "customer.created" | "customer.updated";
  occurred_at: string;
  customer: {
    external_customer_id: string;
    email?: string | null;
    phone?: string | null;
    name?: string | null;
    business_name?: string | null;
    city?: string | null;
    state?: string | null;
    role?: string;
    is_internal?: boolean;
    created_at?: string;
  };
}

export interface CICatalogWebhookPayload {
  idempotency_key: string;
  event_type: "catalog.product_upserted" | "catalog.product_deleted";
  occurred_at: string;
  product: {
    external_product_id: string;
    external_seller_id?: string | null;
    seller_name?: string | null;
    title?: string | null;
    category?: string | null;
    price_inr?: number | null;
    stock?: number | null;
    has_coa_doc?: boolean;
    has_photos?: boolean;
    is_active?: boolean;
  };
}

export interface CICustomerInsights {
  external_customer_id: string;
  segment: string;
  flags: Array<{ flag: string; confidence: string; suggested_action: string }>;
  metrics: {
    orders_total: number;
    lifetime_net_revenue_inr: number;
    avg_order_value_inr: number;
    last_order_at: string | null;
  };
}

export interface CIClientCallResult {
  ok: boolean;
  skipped?: boolean;
  stale?: boolean;
  status?: number;
  accepted?: number;
  deduplicated?: number;
  reason?: string;
}

interface CircuitState {
  consecutiveFailures: number;
  openedUntilMs: number;
}

const FAILURE_THRESHOLD = 5;
const OPEN_DURATION_MS = 60_000;
const DEFAULT_WRITE_TIMEOUT_MS = 1_500;
const DEFAULT_READ_TIMEOUT_MS = 800;

const circuit: CircuitState = {
  consecutiveFailures: 0,
  openedUntilMs: 0,
};

export function _resetCICircuitForTest() {
  circuit.consecutiveFailures = 0;
  circuit.openedUntilMs = 0;
}

export function _getCICircuitStateForTest() {
  return { ...circuit };
}

export function isCIConfigured(): boolean {
  if (process.env.CI_ENABLED === "false") return false;
  const baseUrl = (process.env.CI_BASE_URL || "").trim();
  return Boolean(baseUrl && /^https?:\/\//i.test(baseUrl));
}

function getBaseUrl(): string {
  return (process.env.CI_BASE_URL || "").trim().replace(/\/+$/, "");
}

function getServiceKey(): string {
  return (process.env.CI_SERVICE_API_KEY || process.env.CI_API_KEY || "").trim();
}

function getWebhookSecret(): string {
  return (process.env.CI_WEBHOOK_SECRET || "").trim();
}

export function signCIPayload(secret: string, timestampSec: string, rawBody: string): string {
  return (
    "sha256=" +
    crypto.createHmac("sha256", secret).update(`${timestampSec}.${rawBody}`).digest("hex")
  );
}

function buildAuthHeaders(rawBody: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const key = getServiceKey();
  if (key) {
    headers["Authorization"] = `Bearer ${key}`;
    headers["X-CI-Api-Key"] = key;
  }
  const secret = getWebhookSecret();
  if (secret) {
    const ts = String(Math.floor(Date.now() / 1000));
    headers["X-Signature-Timestamp"] = ts;
    headers["X-Signature"] = signCIPayload(secret, ts, rawBody);
  }
  return headers;
}

function isCircuitOpen(nowMs = Date.now()): boolean {
  return circuit.openedUntilMs > nowMs;
}

function recordSuccess() {
  circuit.consecutiveFailures = 0;
  circuit.openedUntilMs = 0;
}

function recordFailure(nowMs = Date.now()) {
  circuit.consecutiveFailures += 1;
  if (circuit.consecutiveFailures >= FAILURE_THRESHOLD) {
    circuit.openedUntilMs = nowMs + OPEN_DURATION_MS;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const signal =
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(timeoutMs)
      : undefined;
  return fetch(url, { ...init, signal });
}

async function requestSigned(
  method: "POST" | "DELETE",
  path: string,
  bodyObj?: unknown,
  timeoutMs = Number(process.env.CI_TIMEOUT_MS || DEFAULT_WRITE_TIMEOUT_MS)
): Promise<CIClientCallResult> {
  if (!isCIConfigured()) {
    return { ok: true, skipped: true, reason: "ci_not_configured" };
  }
  if (isCircuitOpen()) {
    return { ok: false, skipped: true, reason: "circuit_open" };
  }

  const rawBody = bodyObj !== undefined ? JSON.stringify(bodyObj) : "";
  const url = `${getBaseUrl()}${path}`;
  const maxAttempts = 2; // 1 initial + 1 transient retry

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          method,
          headers: buildAuthHeaders(rawBody),
          ...(method === "POST" ? { body: rawBody } : {}),
        },
        timeoutMs
      );

      if (res.ok) {
        recordSuccess();
        const json = await res.json().catch(() => ({}));
        return {
          ok: true,
          status: res.status,
          accepted: json.accepted,
          deduplicated: json.deduplicated,
          stale: Boolean(json.stale),
          reason: json.reason,
        };
      }

      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 75 + Math.floor(Math.random() * 75)));
        continue;
      }

      recordFailure();
      return { ok: false, status: res.status, reason: `http_${res.status}` };
    } catch (err: any) {
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 75 + Math.floor(Math.random() * 75)));
        continue;
      }
      recordFailure();
      return { ok: false, reason: err?.name === "TimeoutError" ? "timeout" : "network_error" };
    }
  }

  return { ok: false, reason: "unreachable" };
}

export async function ingestEventsToCI(
  events: CITelemetryEventPayload[],
  consentGranted = true
): Promise<CIClientCallResult> {
  if (!events || events.length === 0) {
    return { ok: true, skipped: true, reason: "empty_batch" };
  }
  return requestSigned("POST", "/api/v1/events/ingest", {
    events,
    consent_granted: consentGranted,
  });
}

export async function sendOrderWebhookToCI(
  payload: CIOrderWebhookPayload
): Promise<CIClientCallResult> {
  return requestSigned("POST", "/api/v1/webhooks/orders", payload);
}

export async function sendCustomerWebhookToCI(
  payload: CICustomerWebhookPayload
): Promise<CIClientCallResult> {
  return requestSigned("POST", "/api/v1/webhooks/customers", payload);
}

export async function sendCatalogWebhookToCI(
  payload: CICatalogWebhookPayload
): Promise<CIClientCallResult> {
  return requestSigned("POST", "/api/v1/webhooks/catalog", payload);
}

export async function deleteCustomerFromCI(
  externalCustomerId: string
): Promise<CIClientCallResult> {
  if (!externalCustomerId) {
    return { ok: true, skipped: true, reason: "missing_customer_id" };
  }
  return requestSigned(
    "DELETE",
    `/api/v1/customers/${encodeURIComponent(externalCustomerId)}`
  );
}

export async function getCustomerInsightsFromCI(
  externalCustomerId: string
): Promise<CICustomerInsights | null> {
  if (!externalCustomerId || !isCIConfigured() || isCircuitOpen()) {
    return null;
  }

  const url = `${getBaseUrl()}/api/v1/customers/${encodeURIComponent(externalCustomerId)}/insights`;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: "GET",
        headers: buildAuthHeaders(""),
      },
      DEFAULT_READ_TIMEOUT_MS
    );

    if (!res.ok) {
      if (res.status >= 500) recordFailure();
      return null;
    }

    recordSuccess();
    return (await res.json()) as CICustomerInsights;
  } catch {
    recordFailure();
    return null;
  }
}

export async function checkCIHealth(): Promise<{ reachable: boolean; status?: string }> {
  if (!isCIConfigured()) return { reachable: false, status: "unconfigured" };
  try {
    const res = await fetchWithTimeout(`${getBaseUrl()}/api/v1/health`, { method: "GET" }, 1000);
    if (!res.ok) return { reachable: false, status: `http_${res.status}` };
    const data = await res.json().catch(() => ({}));
    return { reachable: true, status: data.status || "ok" };
  } catch {
    return { reachable: false, status: "unreachable" };
  }
}
