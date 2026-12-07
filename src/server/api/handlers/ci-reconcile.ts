import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import {
  CIOrderWebhookPayload,
  isCIConfigured,
  sendCustomerWebhookToCI,
  sendOrderWebhookToCI,
} from "@/lib/ci-client";

function sha256Equal(a: string, b: string): boolean {
  const da = crypto.createHash("sha256").update(a).digest();
  const db = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(da, db);
}

function mapStatusToOrderEvent(status: string): CIOrderWebhookPayload["event_type"] {
  switch (status.toUpperCase()) {
    case "DELIVERED":
      return "order.delivered";
    case "SHIPPED":
    case "IN_TRANSIT":
      return "order.dispatched";
    case "CANCELLED":
      return "order.cancelled";
    case "REFUNDED":
      return "order.refunded";
    case "PAID":
    case "PROCESSING":
      return "order.paid";
    default:
      return "order.created";
  }
}

export async function reconcileOrdersAndCustomersToCI(options?: {
  sinceHours?: number;
  limit?: number;
}) {
  if (!isCIConfigured()) {
    return { ok: true, skipped: true, reason: "ci_not_configured", customersSent: 0, ordersSent: 0 };
  }

  const sinceHours = Math.min(720, Math.max(1, options?.sinceHours ?? 36));
  const limit = Math.min(500, Math.max(1, options?.limit ?? 200));
  const since = new Date(Date.now() - sinceHours * 3600 * 1000);

  const [customers, orders] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: "CUSTOMER",
        OR: [{ updatedAt: { gte: since } }, { createdAt: { gte: since } }],
      },
      select: {
        id: true,
        email: true,
        phone: true,
        name: true,
        businessName: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        addresses: {
          take: 1,
          orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
          select: { city: true, state: true, phone: true },
        },
      },
      orderBy: { updatedAt: "asc" },
      take: limit,
    }),
    prisma.order.findMany({
      where: {
        OR: [{ updatedAt: { gte: since } }, { createdAt: { gte: since } }],
      },
      include: {
        items: {
          select: { productId: true, quantity: true, priceSnapshot: true },
        },
      },
      orderBy: { updatedAt: "asc" },
      take: limit,
    }),
  ]);

  let customersSent = 0;
  let ordersSent = 0;
  let stoppedEarly = false;

  for (const c of customers) {
    const occurredAt = (c.updatedAt || c.createdAt || new Date()).toISOString();
    const res = await sendCustomerWebhookToCI({
      idempotency_key: `reconcile:customer:${c.id}:${new Date(occurredAt).getTime()}`,
      event_type: "customer.updated",
      occurred_at: occurredAt,
      customer: {
        external_customer_id: c.id,
        email: c.email,
        phone: c.phone || c.addresses?.[0]?.phone || null,
        name: c.name,
        business_name: c.businessName,
        city: c.addresses?.[0]?.city || null,
        state: c.addresses?.[0]?.state || null,
        role: c.role,
        created_at: c.createdAt.toISOString(),
      },
    });
    if (res.reason === "circuit_open") {
      stoppedEarly = true;
      break;
    }
    if (res.ok) customersSent++;
  }

  if (!stoppedEarly) {
    for (const o of orders) {
      const occurredAt = (o.updatedAt || o.createdAt || new Date()).toISOString();
      const eventType = mapStatusToOrderEvent(String(o.status));
      const res = await sendOrderWebhookToCI({
        idempotency_key: `reconcile:${eventType}:${o.id}:${new Date(occurredAt).getTime()}`,
        event_type: eventType,
        occurred_at: occurredAt,
        order: {
          external_order_id: o.id,
          external_customer_id: o.customerId,
          status: String(o.status),
          total_inr: Math.round(Number(o.total || 0)) / 100,
          gst_inr: Math.round(Number(o.tax || 0)) / 100,
          order_source: o.source || "website",
          dispatched_at: o.dispatchedAt ? o.dispatchedAt.toISOString() : null,
          cancel_reason: o.cancellationReason ?? null,
          is_synthetic: Boolean(o.isSynthetic),
          created_at: o.createdAt.toISOString(),
          items: Array.isArray(o.items)
            ? o.items.map((item) => ({
                external_product_id: item.productId,
                quantity: item.quantity,
                unit_price_inr: Math.round(Number(item.priceSnapshot || 0)) / 100,
              }))
            : undefined,
        },
      });
      if (res.reason === "circuit_open") {
        stoppedEarly = true;
        break;
      }
      if (res.ok) ordersSent++;
    }
  }

  return {
    ok: true,
    skipped: false,
    sinceHours,
    customersScanned: customers.length,
    ordersScanned: orders.length,
    customersSent,
    ordersSent,
    stoppedEarly,
  };
}

export async function handleCronCIReconcile(req: NextRequest) {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  const authHeader = req.headers.get("authorization") || "";
  if (!cronSecret || !authHeader.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const token = authHeader.slice(7).trim();
  if (!sha256Equal(token, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rawHours = req.nextUrl?.searchParams?.get("sinceHours");
    const sinceHours = rawHours ? Number.parseInt(rawHours, 10) : 36;
    const summary = await reconcileOrdersAndCustomersToCI({
      sinceHours: Number.isFinite(sinceHours) ? sinceHours : 36,
    });
    return NextResponse.json(summary, { status: 200 });
  } catch (err) {
    console.error("[CI Reconcile Cron Error]:", err);
    return NextResponse.json({ error: "Reconcile failed" }, { status: 500 });
  }
}
