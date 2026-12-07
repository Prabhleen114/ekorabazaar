import {
  CICatalogWebhookPayload,
  CICustomerWebhookPayload,
  CIOrderWebhookPayload,
  deleteCustomerFromCI,
  sendCatalogWebhookToCI,
  sendCustomerWebhookToCI,
  sendOrderWebhookToCI,
} from "@/lib/ci-client";

/**
 * Schedules a CI HTTP call after the Next.js response finishes using `after()`.
 * Outside a Next.js request scope (e.g., CLI scripts, Vitest unit tests), executes
 * immediately in a settled promise so deterministic assertions and cron scripts work.
 */
export async function scheduleCINonBlocking(task: () => Promise<unknown>): Promise<void> {
  let scheduled = false;
  try {
    const nextServer = await import("next/server");
    if (typeof nextServer.after === "function") {
      nextServer.after(() => Promise.resolve().then(task).catch(() => {}));
      scheduled = true;
    }
  } catch {
    // Expected when invoked outside Next.js request lifecycle
  }

  if (!scheduled) {
    await Promise.resolve().then(task).catch(() => {});
  }
}

export async function syncOrderLifecycleToCI(
  payload: Omit<CIOrderWebhookPayload, "idempotency_key"> & { idempotency_key?: string }
): Promise<void> {
  const key =
    payload.idempotency_key ||
    `${payload.event_type}:${payload.order.external_order_id}:${new Date(payload.occurred_at).getTime()}`;
  await scheduleCINonBlocking(() =>
    sendOrderWebhookToCI({
      ...payload,
      idempotency_key: key,
    })
  );
}

export async function syncCustomerToCI(
  payload: Omit<CICustomerWebhookPayload, "idempotency_key"> & { idempotency_key?: string }
): Promise<void> {
  const key =
    payload.idempotency_key ||
    `${payload.event_type}:${payload.customer.external_customer_id}:${new Date(payload.occurred_at).getTime()}`;
  await scheduleCINonBlocking(() =>
    sendCustomerWebhookToCI({
      ...payload,
      idempotency_key: key,
    })
  );
}

export async function syncCatalogProductToCI(
  payload: Omit<CICatalogWebhookPayload, "idempotency_key"> & { idempotency_key?: string }
): Promise<void> {
  const key =
    payload.idempotency_key ||
    `${payload.event_type}:${payload.product.external_product_id}:${new Date(payload.occurred_at).getTime()}`;
  await scheduleCINonBlocking(() =>
    sendCatalogWebhookToCI({
      ...payload,
      idempotency_key: key,
    })
  );
}

export async function requestCustomerDeletionInCI(externalCustomerId: string): Promise<void> {
  await scheduleCINonBlocking(() => deleteCustomerFromCI(externalCustomerId));
}
