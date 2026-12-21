import crypto from "node:crypto";
import {
  ingestEventsToCI,
  sendOrderWebhookToCI,
} from "@/lib/ci-client";
import { scheduleCINonBlocking } from "@/lib/ci-sync";

export interface ServerEventData {
  eventName: string;
  sessionId?: string;
  anonymousId?: string;
  customerId?: string | null;
  productId?: string | null;
  orderId?: string | null;
  pagePath?: string;
  device?: "mobile" | "desktop" | "tablet";
  props?: Record<string, any>;
  utm?: Record<string, any>;
  isSynthetic?: boolean;
  consentGranted?: boolean;
}

export {
  scheduleCINonBlocking,
  syncOrderLifecycleToCI,
  syncCustomerToCI,
  syncCatalogProductToCI,
  requestCustomerDeletionInCI,
} from "@/lib/ci-sync";

export async function logServerCI(data: ServerEventData): Promise<void> {
  const eventId = crypto.randomUUID();
  const ts = new Date().toISOString();
  const sessionId = data.sessionId || "ses_srv_" + (data.customerId || "guest");
  const anonymousId = data.anonymousId || "anon_srv_" + (data.customerId || "guest");

  await scheduleCINonBlocking(() =>
    ingestEventsToCI([
      {
        event_id: eventId,
        ts,
        anonymous_id: anonymousId,
        session_id: sessionId,
        customer_id: data.customerId || null,
        event_name: data.eventName,
        product_id: data.productId || null,
        order_id: data.orderId || null,
        page_path: data.pagePath || "/api",
        device: data.device || "desktop",
        utm: data.utm,
        props: data.props,
        is_synthetic: Boolean(data.isSynthetic),
        consent_granted: Boolean(data.consentGranted),
      },
    ])
  );
}

export async function logPaymentAttempt(params: {
  orderId: string;
  amount: number;
  customerId?: string | null;
  sessionId?: string;
  gateway?: string;
}) {
  return logServerCI({
    eventName: "payment_attempt",
    customerId: params.customerId,
    sessionId: params.sessionId,
    orderId: params.orderId,
    pagePath: "/api/checkout/create-order",
    props: {
      orderId: params.orderId,
      amount: params.amount,
      gateway: params.gateway || "RAZORPAY",
    },
  });
}

export async function logPaymentFail(params: {
  orderId?: string;
  errorCode?: string;
  errorDescription?: string;
  amount?: number;
  customerId?: string | null;
  sessionId?: string;
}) {
  return logServerCI({
    eventName: "payment_fail",
    customerId: params.customerId,
    sessionId: params.sessionId,
    orderId: params.orderId || null,
    pagePath: "/api/checkout/payment-fail",
    props: {
      orderId: params.orderId,
      errorCode: params.errorCode || "UNKNOWN_ERROR",
      errorDescription: params.errorDescription,
      amount: params.amount,
    },
  });
}

export async function logPurchase(params: {
  orderId: string;
  amount: number;
  itemCount: number;
  customerId?: string | null;
  sessionId?: string;
  source?: string;
}) {
  const nowIso = new Date().toISOString();
  await scheduleCINonBlocking(() =>
    Promise.allSettled([
      ingestEventsToCI([
        {
          event_id: crypto.randomUUID(),
          ts: nowIso,
          anonymous_id: "anon_srv_" + (params.customerId || "guest"),
          session_id: params.sessionId || "ses_srv_" + (params.customerId || "guest"),
          customer_id: params.customerId || null,
          event_name: "purchase",
          order_id: params.orderId,
          page_path: "/api/checkout/confirm-payment",
          device: "desktop",
          props: {
            orderId: params.orderId,
            amount: params.amount,
            net_revenue: params.amount,
            itemCount: params.itemCount,
            source: params.source || "website",
          },
          is_synthetic: false,
          consent_granted: true,
        },
      ]),
      sendOrderWebhookToCI({
        idempotency_key: `order.paid:${params.orderId}`,
        event_type: "order.paid",
        occurred_at: nowIso,
        order: {
          external_order_id: params.orderId,
          external_customer_id: params.customerId || null,
          status: "PAID",
          total_inr: Number(params.amount || 0),
          order_source: params.source || "website",
          created_at: nowIso,
        },
      }),
    ])
  );
}

export async function logApiError(params: {
  route: string;
  status: number;
  latencyMs: number;
  errorMessage?: string;
  customerId?: string | null;
  sessionId?: string;
}) {
  return logServerCI({
    eventName: "api_error",
    customerId: params.customerId,
    sessionId: params.sessionId,
    pagePath: params.route,
    props: {
      status: params.status,
      latencyMs: params.latencyMs,
      errorMessage: params.errorMessage,
    },
  });
}

export async function logOutOfStockView(params: {
  productId: string;
  customerId?: string | null;
  sessionId?: string;
}) {
  return logServerCI({
    eventName: "out_of_stock_view",
    productId: params.productId,
    customerId: params.customerId,
    sessionId: params.sessionId,
    pagePath: `/products/${params.productId}`,
  });
}
