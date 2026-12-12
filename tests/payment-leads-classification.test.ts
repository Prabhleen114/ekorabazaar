import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import crypto from 'crypto';

const state = vi.hoisted(() => ({
  orders: new Map<string, any>(),
  payments: new Map<string, any>(),
  leads: new Map<string, any>(),
  webhookEvents: new Map<string, any>(),
  orderStatusHistory: [] as any[],
  products: new Map<string, any>(),
  users: new Map<string, any>(),
  carts: new Map<string, any>(),
  razorpayFetchPayments: vi.fn(),
  razorpayOrderCreate: vi.fn(),
  sendAdminEmail: vi.fn(async (_orderId: string) => true),
}));

function resetState() {
  state.orders.clear();
  state.payments.clear();
  state.leads.clear();
  state.webhookEvents.clear();
  state.orderStatusHistory = [];
  state.products.clear();
  state.users.clear();
  state.carts.clear();
  state.razorpayFetchPayments.mockReset();
  state.razorpayOrderCreate.mockReset();
  state.sendAdminEmail.mockClear();

  state.products.set('prod-bottle-1', {
    id: 'prod-bottle-1',
    title: '10ml Roll on Bottle Plastic BPA Free',
    price: 500,
    customerPrice: 500,
    stock: 200,
    status: 'PUBLISHED',
    isActive: true,
    source: 'EKORA_OFFICIAL',
    sellerId: 'EKO-OFFICIAL-01',
    wholesaleTiers: null,
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'Ekora Official' },
  });
}

function matchesStringFilter(val: string | null | undefined, cond: any): boolean {
  if (cond === undefined) return true;
  if (cond === null) return val === null || val === undefined;
  if (typeof cond === 'string') return val === cond;
  if (typeof cond === 'object') {
    if (cond.not !== undefined) {
      if (typeof cond.not === 'string') return val !== cond.not;
    }
    if (Array.isArray(cond.in)) return Boolean(val && cond.in.includes(val));
    if (Array.isArray(cond.notIn)) return !val || !cond.notIn.includes(val);
    if (typeof cond.equals === 'string') {
      if (cond.mode === 'insensitive') {
        return String(val || '').toLowerCase() === cond.equals.toLowerCase();
      }
      return val === cond.equals;
    }
    if (typeof cond.contains === 'string') {
      return String(val || '').toLowerCase().includes(cond.contains.toLowerCase());
    }
  }
  return true;
}

function enrichOrder(o: any) {
  const payments = Array.from(state.payments.values()).filter((p) => p.orderId === o.id);
  const customer = state.users.get(o.customerId) || o.customer || null;
  return {
    ...o,
    payments,
    customer,
    items: o.items || [],
    shipments: [],
    adminNotes: [],
    _count: { shipments: 0, adminNotes: 0 },
  };
}

function matchesOrderWhere(order: any, where: any): boolean {
  if (!where) return true;
  const enriched = enrichOrder(order);
  if (where.id !== undefined && !matchesStringFilter(enriched.id, where.id)) return false;
  if (where.customerId !== undefined && !matchesStringFilter(enriched.customerId, where.customerId)) return false;
  if (where.isSynthetic !== undefined && enriched.isSynthetic !== where.isSynthetic) return false;
  if (where.status !== undefined && !matchesStringFilter(enriched.status, where.status)) return false;
  if (where.paymentStatus !== undefined && !matchesStringFilter(enriched.paymentStatus, where.paymentStatus)) return false;
  if (where.cancellationReason !== undefined && !matchesStringFilter(enriched.cancellationReason, where.cancellationReason)) return false;
  if (where.razorpayOrderId !== undefined) {
    if (where.razorpayOrderId?.not === null && !enriched.razorpayOrderId) return false;
    else if (typeof where.razorpayOrderId === 'string' && enriched.razorpayOrderId !== where.razorpayOrderId) return false;
  }
  if (where.createdAt?.gte && new Date(enriched.createdAt) < new Date(where.createdAt.gte)) return false;
  if (where.createdAt?.lt && new Date(enriched.createdAt) >= new Date(where.createdAt.lt)) return false;
  if (where.payments?.some) {
    const ok = enriched.payments.some((p: any) =>
      matchesStringFilter(p.status, where.payments.some.status)
    );
    if (!ok) return false;
  }
  if (where.payments?.none) {
    const hasMatch = enriched.payments.some((p: any) =>
      matchesStringFilter(p.status, where.payments.none.status)
    );
    if (hasMatch) return false;
  }
  if (where.customer) {
    const c = enriched.customer;
    if (!c) return false;
    if (where.customer.email && !matchesStringFilter(c.email, where.customer.email)) return false;
    if (where.customer.phone && !matchesStringFilter(c.phone, where.customer.phone)) return false;
  }
  if (Array.isArray(where.AND)) {
    if (!where.AND.every((sub: any) => matchesOrderWhere(enriched, sub))) return false;
  }
  if (Array.isArray(where.OR)) {
    if (!where.OR.some((sub: any) => matchesOrderWhere(enriched, sub))) return false;
  }
  if (where.NOT) {
    if (matchesOrderWhere(enriched, where.NOT)) return false;
  }
  return true;
}

function matchesLeadWhere(lead: any, where: any): boolean {
  if (!where) return true;
  if (where.id !== undefined && !matchesStringFilter(lead.id, where.id)) return false;
  if (where.dedupeKey !== undefined && !matchesStringFilter(lead.dedupeKey, where.dedupeKey)) return false;
  if (where.source !== undefined && !matchesStringFilter(lead.source, where.source)) return false;
  if (where.status !== undefined && !matchesStringFilter(lead.status, where.status)) return false;
  if (where.orderId !== undefined) {
    if (where.orderId === null && lead.orderId != null) return false;
    if (where.orderId?.not === null && lead.orderId == null) return false;
    if (typeof where.orderId === 'string' && lead.orderId !== where.orderId) return false;
  }
  if (where.convertedOrderId !== undefined) {
    if (where.convertedOrderId === null && lead.convertedOrderId != null) return false;
    if (typeof where.convertedOrderId === 'string' && lead.convertedOrderId !== where.convertedOrderId) return false;
  }
  if (where.customerId !== undefined && !matchesStringFilter(lead.customerId, where.customerId)) return false;
  if (where.customerEmail !== undefined && !matchesStringFilter(lead.customerEmail, where.customerEmail)) return false;
  if (where.customerPhone !== undefined && !matchesStringFilter(lead.customerPhone, where.customerPhone)) return false;
  if (where.orderValue !== undefined && lead.orderValue !== where.orderValue) return false;
  if (where.createdAt?.gte && new Date(lead.createdAt) < new Date(where.createdAt.gte)) return false;
  if (where.order) {
    const ord = lead.orderId ? state.orders.get(lead.orderId) : null;
    if (!ord || !matchesOrderWhere(ord, where.order)) return false;
  }
  if (where.convertedOrder) {
    const cord = lead.convertedOrderId ? state.orders.get(lead.convertedOrderId) : null;
    if (!cord || !matchesOrderWhere(cord, where.convertedOrder)) return false;
  }
  if (Array.isArray(where.AND)) {
    if (!where.AND.every((sub: any) => matchesLeadWhere(lead, sub))) return false;
  }
  if (Array.isArray(where.OR)) {
    if (!where.OR.some((sub: any) => matchesLeadWhere(lead, sub))) return false;
  }
  if (where.NOT) {
    if (matchesLeadWhere(lead, where.NOT)) return false;
  }
  return true;
}

vi.mock('@/lib/db', () => {
  const prismaMock: any = {
    $transaction: async (fn: any) => fn(prismaMock),
    order: {
      findMany: vi.fn(async ({ where, take }: any = {}) => {
        const list = Array.from(state.orders.values())
          .filter((o) => matchesOrderWhere(o, where))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map(enrichOrder);
        return typeof take === 'number' ? list.slice(0, take) : list;
      }),
      findFirst: vi.fn(async ({ where }: any = {}) => {
        const list = Array.from(state.orders.values())
          .filter((o) => matchesOrderWhere(o, where))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return list[0] ? enrichOrder(list[0]) : null;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        const o = state.orders.get(where.id);
        return o ? enrichOrder(o) : null;
      }),
      count: vi.fn(async ({ where }: any = {}) => {
        return Array.from(state.orders.values()).filter((o) => matchesOrderWhere(o, where)).length;
      }),
      groupBy: vi.fn(async ({ where }: any = {}) => {
        const counts = new Map<string, number>();
        for (const o of state.orders.values()) {
          if (matchesOrderWhere(o, where)) {
            counts.set(o.status, (counts.get(o.status) || 0) + 1);
          }
        }
        return Array.from(counts.entries()).map(([status, c]) => ({
          status,
          _count: { _all: c },
        }));
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = data.id || `ord-${state.orders.size + 1}`;
        const row = {
          id,
          ...data,
          items: data.items?.create || [],
          createdAt: data.createdAt || new Date(),
          updatedAt: new Date(),
        };
        state.orders.set(id, row);
        return enrichOrder(row);
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const o = state.orders.get(where.id);
        if (!o) throw new Error('Order not found');
        const updated = { ...o, ...data, updatedAt: new Date() };
        state.orders.set(where.id, updated);
        return enrichOrder(updated);
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const [id, o] of state.orders.entries()) {
          if (matchesOrderWhere(o, where)) {
            state.orders.set(id, { ...o, ...data, updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      }),
    },
    orderStatusHistory: {
      create: vi.fn(async ({ data }: any) => {
        const entry = { id: `hist-${state.orderStatusHistory.length + 1}`, ...data, createdAt: new Date() };
        state.orderStatusHistory.push(entry);
        return entry;
      }),
    },
    orderAdjustment: {
      create: vi.fn(async () => ({})),
    },
    payment: {
      findUnique: vi.fn(async ({ where }: any) => {
        for (const p of state.payments.values()) {
          if (where.id && p.id === where.id) {
            return { ...p, order: p.orderId ? enrichOrder(state.orders.get(p.orderId)) : null };
          }
          if (where.razorpayOrderId && p.razorpayOrderId === where.razorpayOrderId) {
            return { ...p, order: p.orderId ? enrichOrder(state.orders.get(p.orderId)) : null };
          }
        }
        return null;
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        for (const p of state.payments.values()) {
          if (where.id?.not && p.id === where.id.not) continue;
          if (where.razorpayPaymentId && p.razorpayPaymentId === where.razorpayPaymentId) {
            return { ...p, order: p.orderId ? enrichOrder(state.orders.get(p.orderId)) : null };
          }
          if (where.razorpayOrderId && p.razorpayOrderId === where.razorpayOrderId) {
            return { ...p, order: p.orderId ? enrichOrder(state.orders.get(p.orderId)) : null };
          }
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = data.id || `pay-${state.payments.size + 1}`;
        const row = { id, ...data, createdAt: new Date(), updatedAt: new Date() };
        state.payments.set(id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const p = state.payments.get(where.id);
        const updated = { ...p, ...data, updatedAt: new Date() };
        state.payments.set(where.id, updated);
        return updated;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const [id, p] of state.payments.entries()) {
          const matchId = !where.id || p.id === where.id;
          const matchRzpOrder = !where.razorpayOrderId || p.razorpayOrderId === where.razorpayOrderId;
          const matchStatus = !where.status || matchesStringFilter(p.status, where.status);
          if (matchId && matchRzpOrder && matchStatus) {
            state.payments.set(id, { ...p, ...data, updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      }),
    },
    lead: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.dedupeKey) {
          for (const l of state.leads.values()) {
            if (l.dedupeKey === where.dedupeKey) return l;
          }
          return null;
        }
        return state.leads.get(where.id) || null;
      }),
      findFirst: vi.fn(async ({ where }: any = {}) => {
        const list = Array.from(state.leads.values())
          .filter((l) => matchesLeadWhere(l, where))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return list[0] || null;
      }),
      findMany: vi.fn(async ({ where, skip = 0, take }: any = {}) => {
        const list = Array.from(state.leads.values())
          .filter((l) => matchesLeadWhere(l, where))
          .sort((a, b) => new Date(b.lastActivityAt || b.createdAt).getTime() - new Date(a.lastActivityAt || a.createdAt).getTime())
          .map((l) => ({
            ...l,
            order: l.orderId ? enrichOrder(state.orders.get(l.orderId)) : null,
            convertedOrder: l.convertedOrderId ? state.orders.get(l.convertedOrderId) || null : null,
          }));
        const sliced = typeof take === 'number' ? list.slice(skip, skip + take) : list;
        return sliced;
      }),
      count: vi.fn(async ({ where }: any = {}) => {
        return Array.from(state.leads.values()).filter((l) => matchesLeadWhere(l, where)).length;
      }),
      groupBy: vi.fn(async ({ by, where }: any) => {
        const field = by[0];
        const counts = new Map<string, number>();
        for (const l of state.leads.values()) {
          if (matchesLeadWhere(l, where)) {
            counts.set(l[field], (counts.get(l[field]) || 0) + 1);
          }
        }
        return Array.from(counts.entries()).map(([val, c]) => ({
          [field]: val,
          _count: { _all: c },
        }));
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = data.id || `lead-${state.leads.size + 1}`;
        const row = {
          id,
          ...data,
          createdAt: data.createdAt || new Date(),
          updatedAt: new Date(),
        };
        state.leads.set(id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        let existing = where.id ? state.leads.get(where.id) : null;
        if (!existing && where.dedupeKey) {
          for (const l of state.leads.values()) {
            if (l.dedupeKey === where.dedupeKey) existing = l;
          }
        }
        if (!existing) throw new Error('Lead not found');
        const updated = { ...existing, ...data, updatedAt: new Date() };
        state.leads.set(existing.id, updated);
        return updated;
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        let existing: any = null;
        for (const l of state.leads.values()) {
          if (l.dedupeKey === where.dedupeKey) existing = l;
        }
        if (existing) {
          const updated = { ...existing, ...update, updatedAt: new Date() };
          state.leads.set(existing.id, updated);
          return updated;
        }
        const id = `lead-${state.leads.size + 1}`;
        const row = {
          id,
          ...create,
          createdAt: create.createdAt || new Date(),
          updatedAt: new Date(),
        };
        state.leads.set(id, row);
        return row;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const [id, l] of state.leads.entries()) {
          if (matchesLeadWhere(l, where)) {
            state.leads.set(id, { ...l, ...data, updatedAt: new Date() });
            count++;
          }
        }
        return { count };
      }),
    },
    webhookEvent: {
      findUnique: vi.fn(async ({ where }: any) => {
        return state.webhookEvents.get(where.eventId) || null;
      }),
      create: vi.fn(async ({ data }: any) => {
        if (state.webhookEvents.has(data.eventId)) {
          const err: any = new Error('Unique constraint failed');
          err.code = 'P2002';
          throw err;
        }
        const row = { id: `we-${state.webhookEvents.size + 1}`, ...data, createdAt: new Date() };
        state.webhookEvents.set(data.eventId, row);
        return row;
      }),
      update: vi.fn(async () => ({})),
      delete: vi.fn(async () => ({})),
    },
    product: {
      findMany: vi.fn(async ({ where }: any = {}) => {
        return Array.from(state.products.values()).filter((p) => {
          if (where?.id?.in) return where.id.in.includes(p.id);
          return true;
        });
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const p = state.products.get(where.id);
        if (!p) throw new Error('Product not found');
        const nextStock =
          data.stock?.increment !== undefined
            ? p.stock + data.stock.increment
            : data.stock?.decrement !== undefined
            ? p.stock - data.stock.decrement
            : p.stock;
        const updated = { ...p, stock: nextStock };
        state.products.set(where.id, updated);
        return updated;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const p = state.products.get(where.id);
        if (!p) return { count: 0 };
        if (where.stock?.gte !== undefined && p.stock < where.stock.gte) return { count: 0 };
        const nextStock =
          data.stock?.decrement !== undefined
            ? p.stock - data.stock.decrement
            : data.stock?.increment !== undefined
            ? p.stock + data.stock.increment
            : p.stock;
        state.products.set(where.id, { ...p, stock: nextStock });
        return { count: 1 };
      }),
    },
    user: {
      findUnique: vi.fn(async ({ where }: any) => state.users.get(where.id) || null),
      create: vi.fn(async ({ data }: any) => {
        const row = { ...data, createdAt: new Date() };
        state.users.set(row.id, row);
        return row;
      }),
    },
    cart: {
      findUnique: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
    },
    cartItem: { deleteMany: vi.fn(async () => ({ count: 0 })) },
    couponUsage: { findUnique: vi.fn(async () => null), create: vi.fn(async () => ({})) },
    coupon: { update: vi.fn(async () => ({})) },
    ekoraPointsLedger: { findMany: vi.fn(async () => []), findUnique: vi.fn(async () => null), create: vi.fn(async () => ({})) },
    giftClaim: { findFirst: vi.fn(async () => null), create: vi.fn(async () => ({})) },
    event: { create: vi.fn(async () => ({})) },
  };
  return { default: prismaMock };
});

vi.mock('@/lib/session', () => ({
  getSession: vi.fn(async () => ({ userId: 'admin-1', role: 'ADMIN' })),
  signOrderAccessToken: vi.fn(async () => 'tok_1'),
  verifyOrderAccessToken: vi.fn(async () => null),
}));

vi.mock('@/lib/razorpay', () => ({
  razorpay: {
    orders: {
      create: (args: any) => state.razorpayOrderCreate(args),
      fetchPayments: (id: string) => state.razorpayFetchPayments(id),
    },
  },
  verifyRazorpaySignature: vi.fn(() => true),
  verifyWebhookSignature: vi.fn(() => true),
}));

vi.mock('@/lib/email', () => ({
  ensureAdminNotification: (orderId: string) => state.sendAdminEmail(orderId),
}));

vi.mock('@/lib/catalog', () => ({
  invalidateCatalogCache: vi.fn(),
  revalidateCatalogProductPaths: vi.fn(),
}));

vi.mock('@/lib/catalog-json', () => ({
  findCatalogJsonProductById: vi.fn(() => null),
}));

vi.mock('@/lib/server-ci', () => ({
  logPaymentAttempt: vi.fn(async () => {}),
  logApiError: vi.fn(async () => {}),
  logPurchase: vi.fn(async () => {}),
  logPaymentFail: vi.fn(async () => {}),
}));

vi.mock('@/lib/checkout-events', () => ({
  logCheckoutEvent: vi.fn(async () => {}),
}));

vi.mock('@/lib/audit', () => ({
  logAudit: vi.fn(async () => {}),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

import { handleCreateOrder, handleConfirmPayment, handleCheckoutAbandon, handleGetOrderSummary } from '@/server/api/handlers/checkout';
import { handleRazorpayWebhook, handleCronRestoreExpired } from '@/server/api/handlers/webhooks-cron';
import { handleApiRequest, registerRoutes } from '@/server/api/router';
import { allRoutes } from '@/server/api/routes';
import {
  handleGetAdminLeads,
  handleGetAdminOrders,
  handleGetAdminOrderById,
  handlePatchAdminOrderById,
  handlePostAdminOrdersReconcile,
  handlePostAdminLeadsSync,
} from '@/server/api/handlers/admin';
import { getSession } from '@/lib/session';
import { restoreExpiredOrders } from '@/lib/orders-server';
import { reconcileRazorpayOrderById } from '@/lib/razorpay-reconcile';
import { syncLeadsFromExistingData, captureAbandonedCheckoutLead } from '@/lib/leads-server';

function makeReq(url: string, method = 'GET', body?: unknown, headers?: Record<string, string>) {
  return new NextRequest('https://ekorabazaar.in' + url, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(headers || {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe('Payment & Leads Classification Regression Suite', () => {
  beforeEach(() => {
    resetState();
    (globalThis as any).__ekoraRzpReconcile = undefined;
    process.env.JWT_SECRET = 'test-secret-key-at-least-32-characters-long';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'wh_test_secret';
  });

  it('₹590 guest UPI-intent paid order recovered via Razorpay reconciliation appears in Orders and NEVER in Incomplete or Abandoned Checkouts', async () => {
    // 1. Pre-order abandon stub created with guest phone (like entering address at 12:40 AM)
    await captureAbandonedCheckoutLead({
      sessionKey: 'phone_9998700110',
      customerId: null,
      customerName: 'Shree Veda Herbals',
      customerPhone: '9998700110',
      items: [{ productId: 'prod-bottle-1', productName: '10ml Roll on Bottle', quantity: 100, unitPricePaise: 500, subtotalPaise: 50000 }],
      orderValuePaise: 59000,
    });

    // 2. Order created as guest at 12:42 AM with PAYMENT_PENDING
    const guestId = 'guest_shree_1';
    state.users.set(guestId, {
      id: guestId,
      email: `${guestId}@guest.ekorabazaar.local`,
      name: 'Shree Veda Herbals',
      phone: '9998700110',
    });
    const orderId = 'ord-590-1';
    state.orders.set(orderId, {
      id: orderId,
      customerId: guestId,
      status: 'PAYMENT_PENDING',
      paymentStatus: 'PENDING',
      total: 59000,
      currency: 'INR',
      razorpayOrderId: 'order_U7gWakx8Eh0FYW',
      isSynthetic: false,
      addressSnapshot: { name: 'Shree Veda Herbals', phone: '9998700110', city: 'Ankleshwar' },
      items: [{ id: 'oi-1', productId: 'prod-bottle-1', productNameSnapshot: '10ml Roll on Bottle', priceSnapshot: 500, quantity: 100, subtotal: 50000 }],
      createdAt: new Date(Date.now() - 60_000),
      updatedAt: new Date(Date.now() - 60_000),
    });
    state.payments.set('pay-590-1', {
      id: 'pay-590-1',
      userId: guestId,
      orderId,
      type: 'CUSTOMER_ORDER',
      provider: 'RAZORPAY',
      amount: 59000,
      currency: 'INR',
      status: 'PENDING',
      razorpayOrderId: 'order_U7gWakx8Eh0FYW',
      razorpayPaymentId: null,
      createdAt: new Date(),
    });
    state.leads.set('lead-inc-590', {
      id: 'lead-inc-590',
      dedupeKey: `order:${orderId}`,
      source: 'INCOMPLETE_CHECKOUT',
      status: 'NEW',
      customerId: guestId,
      orderId,
      convertedOrderId: null,
      customerName: 'Shree Veda Herbals',
      customerEmail: `${guestId}@guest.ekorabazaar.local`,
      customerPhone: '9998700110',
      orderValue: 59000,
      createdAt: new Date(Date.now() - 50_000),
      lastActivityAt: new Date(Date.now() - 50_000),
    });

    // 3. Razorpay reports payment was captured (missed webhook / browser closed mid-UPI intent)
    state.razorpayFetchPayments.mockResolvedValue({
      items: [
        {
          id: 'pay_U7gXul3LRI1TQP',
          order_id: 'order_U7gWakx8Eh0FYW',
          amount: 59000,
          currency: 'INR',
          status: 'captured',
          captured: true,
        },
      ],
    });

    await syncLeadsFromExistingData(true);

    // Order is now PAID + CAPTURED with Razorpay Payment ID linked
    const updatedOrder = state.orders.get(orderId);
    expect(updatedOrder.status).toBe('PAID');
    expect(updatedOrder.paymentStatus).toBe('CAPTURED');
    expect(state.payments.get('pay-590-1').status).toBe('CAPTURED');
    expect(state.payments.get('pay-590-1').razorpayPaymentId).toBe('pay_U7gXul3LRI1TQP');

    // Confirmed order appears exactly once in Orders
    const ordersRes = await handleGetAdminOrders(makeReq('/api/admin/orders'));
    const ordersJson = await ordersRes.json();
    expect(ordersJson.orders.map((o: any) => o.id)).toEqual([orderId]);

    // Must NOT appear in All active leads, Incomplete Checkouts, or Abandoned Checkouts
    const allLeadsRes = await handleGetAdminLeads(makeReq('/api/admin/leads'));
    const allLeadsJson = await allLeadsRes.json();
    expect(allLeadsJson.leads).toHaveLength(0);

    const incRes = await handleGetAdminLeads(makeReq('/api/admin/leads?source=INCOMPLETE_CHECKOUT'));
    expect((await incRes.json()).leads).toHaveLength(0);

    const abRes = await handleGetAdminLeads(makeReq('/api/admin/leads?source=ABANDONED_CHECKOUT'));
    expect((await abRes.json()).leads).toHaveLength(0);

    // Historical converted lead records are preserved (not deleted)
    const convRes = await handleGetAdminLeads(makeReq('/api/admin/leads?status=CONVERTED'));
    const convJson = await convRes.json();
    expect(convJson.leads.length).toBeGreaterThanOrEqual(1);
    expect(convJson.leads.every((l: any) => l.convertedOrderId === orderId)).toBe(true);
  });

  it('same checkout sessionKey transitioning from abandon to create-order and then paid never leaves duplicate leads', async () => {
    state.razorpayOrderCreate.mockResolvedValue({ id: 'order_rzp_sess_1' });

    // Customer saves address -> abandon fires with sessionKey
    const abandonRes = await handleCheckoutAbandon(
      makeReq('/api/checkout/abandon', 'POST', {
        sessionKey: 'chk_sess_abc',
        customerName: 'Test Maker',
        customerPhone: '+91 9876501234',
        items: [{ productId: 'prod-bottle-1', title: 'Bottle', price: 5, quantity: 100 }],
        totalINR: 590,
      }, { 'x-forwarded-for': '203.0.113.10' })
    );
    expect(abandonRes.status).toBe(200);
    expect(state.leads.size).toBe(1);

    // Same checkout session proceeds to create-order
    const createRes = await handleCreateOrder(
      makeReq('/api/checkout/create-order', 'POST', {
        items: [{ productId: 'prod-bottle-1', quantity: 100 }],
        guestAddress: {
          name: 'Test Maker',
          phone: '9876501234',
          line1: 'MG Road',
          city: 'Surat',
          state: 'GJ',
          pincode: '395001',
        },
        checkoutSessionKey: 'chk_sess_abc',
      }, { 'x-forwarded-for': '203.0.113.11' })
    );
    expect(createRes.status).toBe(200);
    const createData = await createRes.json();
    // Wait for async upsertOrderLead microtask
    await new Promise((r) => setTimeout(r, 20));
    // Reconciled into a single lead (no duplicate Abandoned + Incomplete!)
    expect(state.leads.size).toBe(1);
    const singleLead = Array.from(state.leads.values())[0];
    expect(singleLead.source).toBe('INCOMPLETE_CHECKOUT');
    expect(singleLead.orderId).toBe(createData.orderId);

    // Now confirm payment
    const confirmRes = await handleConfirmPayment(
      makeReq('/api/checkout/confirm-payment', 'POST', {
        razorpayOrderId: 'order_rzp_sess_1',
        razorpayPaymentId: 'pay_rzp_sess_1',
        razorpaySignature: 'sig_valid',
      })
    );
    expect(confirmRes.status).toBe(200);

    const incRes = await handleGetAdminLeads(makeReq('/api/admin/leads?source=INCOMPLETE_CHECKOUT'));
    expect((await incRes.json()).leads).toHaveLength(0);
    const abRes = await handleGetAdminLeads(makeReq('/api/admin/leads?source=ABANDONED_CHECKOUT'));
    expect((await abRes.json()).leads).toHaveLength(0);
  });

  it('failed payment remains eligible for Incomplete Checkout and never appears in Confirmed Orders', async () => {
    const orderId = 'ord-failed-1';
    state.orders.set(orderId, {
      id: orderId,
      customerId: 'guest_fail_1',
      status: 'PAYMENT_PENDING',
      paymentStatus: 'PENDING',
      total: 59000,
      currency: 'INR',
      razorpayOrderId: 'order_rzp_fail_1',
      isSynthetic: false,
      addressSnapshot: { name: 'Fail Buyer', phone: '9111222333' },
      items: [{ id: 'oi-f1', productId: 'prod-bottle-1', productNameSnapshot: 'Bottle', priceSnapshot: 500, quantity: 100, subtotal: 50000 }],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    state.payments.set('pay-fail-1', {
      id: 'pay-fail-1',
      userId: 'guest_fail_1',
      orderId,
      type: 'CUSTOMER_ORDER',
      provider: 'RAZORPAY',
      amount: 59000,
      currency: 'INR',
      status: 'PENDING',
      razorpayOrderId: 'order_rzp_fail_1',
      createdAt: new Date(),
    });

    const failWebhook = makeReq(
      '/api/webhooks/razorpay',
      'POST',
      {
        id: 'evt_fail_1',
        event: 'payment.failed',
        payload: {
          payment: {
            entity: {
              id: 'pay_rzp_fail_1',
              order_id: 'order_rzp_fail_1',
              amount: 59000,
              error_code: 'BAD_REQUEST_ERROR',
              error_description: 'UPI pin incorrect',
            },
          },
        },
      },
      { 'x-razorpay-signature': 'sig', 'x-razorpay-event-id': 'evt_fail_1' }
    );
    const res = await handleRazorpayWebhook(failWebhook);
    expect(res.status).toBe(200);

    const leadsRes = await handleGetAdminLeads(makeReq('/api/admin/leads?source=INCOMPLETE_CHECKOUT'));
    const leadsJson = await leadsRes.json();
    expect(leadsJson.leads).toHaveLength(1);
    expect(leadsJson.leads[0].reason).toContain('UPI pin incorrect');

    const ordersRes = await handleGetAdminOrders(makeReq('/api/admin/orders'));
    expect((await ordersRes.json()).orders).toHaveLength(0);
  });

  it('multiple separate genuine abandoned checkout attempts are preserved without merging', async () => {
    await captureAbandonedCheckoutLead({
      sessionKey: 'chk_attempt_day1',
      customerName: 'Asha Craft',
      customerPhone: '9888777666',
      items: [{ productId: 'prod-bottle-1', productName: 'Bottle', quantity: 50, unitPricePaise: 500, subtotalPaise: 25000 }],
      orderValuePaise: 34000,
    });
    await captureAbandonedCheckoutLead({
      sessionKey: 'chk_attempt_day2',
      customerName: 'Asha Craft',
      customerPhone: '9888777666',
      items: [{ productId: 'prod-bottle-1', productName: 'Bottle', quantity: 100, unitPricePaise: 500, subtotalPaise: 50000 }],
      orderValuePaise: 59000,
    });

    const abRes = await handleGetAdminLeads(makeReq('/api/admin/leads?source=ABANDONED_CHECKOUT'));
    const abJson = await abRes.json();
    expect(abJson.leads).toHaveLength(2);
  });

  it('cancelled order with successful payment appears in Cancelled Orders with payment/refund preserved and NEVER in Incomplete/Abandoned', async () => {
    const orderId = 'ord-paid-cancelled-1';
    state.orders.set(orderId, {
      id: orderId,
      customerId: 'cust-paid-cancel',
      status: 'PAID',
      paymentStatus: 'CAPTURED',
      total: 59000,
      currency: 'INR',
      razorpayOrderId: 'order_rzp_pc_1',
      isSynthetic: false,
      addressSnapshot: { name: 'Paid Cancel Buyer', phone: '9777666555' },
      items: [{ id: 'oi-pc1', productId: 'prod-bottle-1', productNameSnapshot: 'Bottle', priceSnapshot: 500, quantity: 100, subtotal: 50000 }],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    state.payments.set('pay-pc-1', {
      id: 'pay-pc-1',
      userId: 'cust-paid-cancel',
      orderId,
      type: 'CUSTOMER_ORDER',
      provider: 'RAZORPAY',
      amount: 59000,
      currency: 'INR',
      status: 'CAPTURED',
      razorpayOrderId: 'order_rzp_pc_1',
      razorpayPaymentId: 'pay_rzp_pc_1',
      createdAt: new Date(),
    });

    // Admin cancels the paid order
    const patchRes = await handlePatchAdminOrderById(
      makeReq(`/api/admin/orders/${orderId}`, 'PATCH', { status: 'CANCELLED' }),
      { params: Promise.resolve({ id: orderId }) }
    );
    expect(patchRes.status).toBe(200);

    // Refund webhook arrives for that cancelled order
    const refundRes = await handleRazorpayWebhook(
      makeReq(
        '/api/webhooks/razorpay',
        'POST',
        {
          id: 'evt_refund_pc_1',
          event: 'refund.processed',
          payload: {
            refund: { entity: { id: 'rfnd_pc_1', payment_id: 'pay_rzp_pc_1', amount: 59000 } },
          },
        },
        { 'x-razorpay-signature': 'sig', 'x-razorpay-event-id': 'evt_refund_pc_1' }
      )
    );
    expect(refundRes.status).toBe(200);

    // Cancelled order keeps status=CANCELLED, paymentStatus=REFUNDED, razorpayPaymentId preserved
    expect(state.orders.get(orderId).status).toBe('CANCELLED');
    expect(state.orders.get(orderId).paymentStatus).toBe('REFUNDED');
    expect(state.payments.get('pay-pc-1').razorpayPaymentId).toBe('pay_rzp_pc_1');

    // Appears in Cancelled Orders, NEVER in Incomplete or Abandoned Checkouts
    const cancelledRes = await handleGetAdminLeads(makeReq('/api/admin/leads?source=CANCELLED_ORDER'));
    const cancelledJson = await cancelledRes.json();
    expect(cancelledJson.leads).toHaveLength(1);
    expect(cancelledJson.leads[0].order.paymentStatus).toBe('REFUNDED');
    expect(cancelledJson.leads[0].reason).toContain('Payment refunded');

    expect((await (await handleGetAdminLeads(makeReq('/api/admin/leads?source=INCOMPLETE_CHECKOUT'))).json()).leads).toHaveLength(0);
    expect((await (await handleGetAdminLeads(makeReq('/api/admin/leads?source=ABANDONED_CHECKOUT'))).json()).leads).toHaveLength(0);
  });

  it('duplicate webhook is idempotent and does not create duplicate orders or leads', async () => {
    const orderId = 'ord-dup-wh-1';
    state.orders.set(orderId, {
      id: orderId,
      customerId: 'guest_dup_1',
      status: 'PAYMENT_PENDING',
      paymentStatus: 'PENDING',
      total: 59000,
      currency: 'INR',
      razorpayOrderId: 'order_rzp_dup_1',
      isSynthetic: false,
      addressSnapshot: { name: 'Dup Buyer', phone: '9666555444' },
      items: [{ id: 'oi-d1', productId: 'prod-bottle-1', productNameSnapshot: 'Bottle', priceSnapshot: 500, quantity: 100, subtotal: 50000 }],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    state.payments.set('pay-dup-1', {
      id: 'pay-dup-1',
      userId: 'guest_dup_1',
      orderId,
      type: 'CUSTOMER_ORDER',
      provider: 'RAZORPAY',
      amount: 59000,
      currency: 'INR',
      status: 'PENDING',
      razorpayOrderId: 'order_rzp_dup_1',
      createdAt: new Date(),
    });

    const payload = {
      id: 'evt_dup_1',
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_rzp_dup_1',
            order_id: 'order_rzp_dup_1',
            amount: 59000,
            currency: 'INR',
            status: 'captured',
            captured: true,
          },
        },
      },
    };

    const res1 = await handleRazorpayWebhook(
      makeReq('/api/webhooks/razorpay', 'POST', payload, {
        'x-razorpay-signature': 'sig',
        'x-razorpay-event-id': 'evt_dup_1',
      })
    );
    const res2 = await handleRazorpayWebhook(
      makeReq('/api/webhooks/razorpay', 'POST', payload, {
        'x-razorpay-signature': 'sig',
        'x-razorpay-event-id': 'evt_dup_1',
      })
    );

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(state.orders.size).toBe(1);
    expect(state.orders.get(orderId).status).toBe('PAID');
    expect(state.orderStatusHistory.filter((h) => h.orderId === orderId && h.status === 'PAID')).toHaveLength(1);
  });

  it('delayed payment.failed does not downgrade paid order, and payment retry / delayed capture recovers FAILED/expired order cleanly', async () => {
    // Part A: delayed payment.failed after order is already PAID
    const paidOrderId = 'ord-already-paid-1';
    state.orders.set(paidOrderId, {
      id: paidOrderId,
      customerId: 'cust-ap-1',
      status: 'PAID',
      paymentStatus: 'CAPTURED',
      total: 59000,
      currency: 'INR',
      razorpayOrderId: 'order_rzp_ap_1',
      isSynthetic: false,
      items: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    state.payments.set('pay-ap-1', {
      id: 'pay-ap-1',
      userId: 'cust-ap-1',
      orderId: paidOrderId,
      type: 'CUSTOMER_ORDER',
      provider: 'RAZORPAY',
      amount: 59000,
      currency: 'INR',
      status: 'CAPTURED',
      razorpayOrderId: 'order_rzp_ap_1',
      razorpayPaymentId: 'pay_rzp_ap_1',
      createdAt: new Date(),
    });

    const delayedFailRes = await handleRazorpayWebhook(
      makeReq(
        '/api/webhooks/razorpay',
        'POST',
        {
          id: 'evt_delayed_fail_1',
          event: 'payment.failed',
          payload: { payment: { entity: { id: 'pay_attempt_old', order_id: 'order_rzp_ap_1', error_description: 'Old attempt failed' } } },
        },
        { 'x-razorpay-signature': 'sig', 'x-razorpay-event-id': 'evt_delayed_fail_1' }
      )
    );
    expect(delayedFailRes.status).toBe(200);
    expect(state.orders.get(paidOrderId).status).toBe('PAID');
    expect(state.orders.get(paidOrderId).paymentStatus).toBe('CAPTURED');

    // Part B: Payment retry (attempt 1 failed -> payment FAILED -> attempt 2 captured on same Razorpay order)
    const retryOrderId = 'ord-retry-1';
    state.orders.set(retryOrderId, {
      id: retryOrderId,
      customerId: 'guest_retry_1',
      status: 'PAYMENT_PENDING',
      paymentStatus: 'FAILED',
      total: 59000,
      currency: 'INR',
      razorpayOrderId: 'order_rzp_retry_1',
      isSynthetic: false,
      addressSnapshot: { name: 'Retry Buyer', phone: '9555444333' },
      items: [{ id: 'oi-r1', productId: 'prod-bottle-1', productNameSnapshot: 'Bottle', priceSnapshot: 500, quantity: 100, subtotal: 50000 }],
      createdAt: new Date(Date.now() - 40 * 60_000),
      updatedAt: new Date(),
    });
    state.payments.set('pay-retry-1', {
      id: 'pay-retry-1',
      userId: 'guest_retry_1',
      orderId: retryOrderId,
      type: 'CUSTOMER_ORDER',
      provider: 'RAZORPAY',
      amount: 59000,
      currency: 'INR',
      status: 'FAILED',
      failureReason: 'First attempt timed out',
      razorpayOrderId: 'order_rzp_retry_1',
      createdAt: new Date(),
    });

    // Even if restoreExpiredOrders runs after 30 mins, it reconciles with Razorpay first and captures instead of cancelling!
    state.razorpayFetchPayments.mockResolvedValue({
      items: [
        { id: 'pay_attempt_1', order_id: 'order_rzp_retry_1', amount: 59000, currency: 'INR', status: 'failed' },
        { id: 'pay_attempt_2', order_id: 'order_rzp_retry_1', amount: 59000, currency: 'INR', status: 'captured', captured: true },
      ],
    });

    const restoredCount = await restoreExpiredOrders(30);
    expect(restoredCount).toBe(0);
    expect(state.orders.get(retryOrderId).status).toBe('PAID');
    expect(state.orders.get(retryOrderId).paymentStatus).toBe('CAPTURED');
    expect(state.payments.get('pay-retry-1').status).toBe('CAPTURED');
    expect(state.payments.get('pay-retry-1').razorpayPaymentId).toBe('pay_attempt_2');
  });

  it('GET endpoints never mutate financial records; reconciliation requires explicit authenticated POST action', async () => {
    const orderId = 'ord-get-safe-1';
    state.orders.set(orderId, {
      id: orderId,
      customerId: 'guest_get_safe',
      status: 'PAYMENT_PENDING',
      paymentStatus: 'PENDING',
      total: 59000,
      currency: 'INR',
      razorpayOrderId: 'order_rzp_getsafe_1',
      isSynthetic: false,
      addressSnapshot: { name: 'ReadOnly Check', phone: '9444333222' },
      items: [{ id: 'oi-gs1', productId: 'prod-bottle-1', productNameSnapshot: 'Bottle', priceSnapshot: 500, quantity: 100, subtotal: 50000 }],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    state.payments.set('pay-get-safe-1', {
      id: 'pay-get-safe-1',
      userId: 'guest_get_safe',
      orderId,
      type: 'CUSTOMER_ORDER',
      provider: 'RAZORPAY',
      amount: 59000,
      currency: 'INR',
      status: 'PENDING',
      razorpayOrderId: 'order_rzp_getsafe_1',
      createdAt: new Date(),
    });
    state.leads.set('lead-get-safe-1', {
      id: 'lead-get-safe-1',
      dedupeKey: `order:${orderId}`,
      source: 'INCOMPLETE_CHECKOUT',
      status: 'NEW',
      customerId: 'guest_get_safe',
      orderId,
      convertedOrderId: null,
      customerName: 'ReadOnly Check',
      customerPhone: '9444333222',
      orderValue: 59000,
      createdAt: new Date(),
      lastActivityAt: new Date(),
    });

    state.razorpayFetchPayments.mockResolvedValue({
      items: [
        {
          id: 'pay_get_safe_captured',
          order_id: 'order_rzp_getsafe_1',
          amount: 59000,
          currency: 'INR',
          status: 'captured',
          captured: true,
        },
      ],
    });

    // Normal GET refreshes must NEVER call Razorpay or mutate DB
    await handleGetAdminLeads(makeReq('/api/admin/leads'));
    await handleGetAdminOrders(makeReq('/api/admin/orders'));
    await handleGetAdminOrderById(makeReq(`/api/admin/orders/${orderId}`), {
      params: Promise.resolve({ id: orderId }),
    });
    await handleGetOrderSummary(makeReq(`/api/checkout/order-summary?orderId=${orderId}`));

    expect(state.razorpayFetchPayments).not.toHaveBeenCalled();
    expect(state.orders.get(orderId).status).toBe('PAYMENT_PENDING');
    expect(state.payments.get('pay-get-safe-1').status).toBe('PENDING');
    expect(state.leads.get('lead-get-safe-1').status).toBe('NEW');

    // Non-admin caller cannot run POST reconcile or POST leads sync
    (getSession as any).mockResolvedValueOnce({ userId: 'cust-1', role: 'CUSTOMER' });
    const forbiddenReconcile = await handlePostAdminOrdersReconcile(
      makeReq('/api/admin/orders/reconcile', 'POST', { orderId })
    );
    expect(forbiddenReconcile.status).toBe(403);

    (getSession as any).mockResolvedValueOnce(null);
    const unauthSync = await handlePostAdminLeadsSync(
      makeReq('/api/admin/leads/sync', 'POST', {})
    );
    expect(unauthSync.status).toBe(401);

    // Explicit authenticated admin POST reconcile cleanly promotes the order & converts lead
    (getSession as any).mockResolvedValue({ userId: 'admin-1', role: 'ADMIN' });
    const postReconcileRes = await handlePostAdminOrdersReconcile(
      makeReq('/api/admin/orders/reconcile', 'POST', { orderId })
    );
    expect(postReconcileRes.status).toBe(200);
    expect(state.razorpayFetchPayments).toHaveBeenCalledTimes(1);
    expect(state.orders.get(orderId).status).toBe('PAID');
    expect(state.orders.get(orderId).paymentStatus).toBe('CAPTURED');
    expect(state.payments.get('pay-get-safe-1').razorpayPaymentId).toBe('pay_get_safe_captured');
    expect(state.leads.get('lead-get-safe-1').status).toBe('CONVERTED');
  });

  it('rejects mismatched amount/currency/order_id and never double-decrements stock on delayed cancellation recovery', async () => {
    const orderId = 'ord-mismatch-and-stock-1';
    state.orders.set(orderId, {
      id: orderId,
      customerId: 'guest_stock_1',
      status: 'CANCELLED',
      cancellationReason: 'Payment timeout (auto-expired)',
      paymentStatus: 'PENDING',
      total: 59000,
      currency: 'INR',
      razorpayOrderId: 'order_rzp_match_1',
      isSynthetic: false,
      addressSnapshot: { name: 'Stock Buyer', phone: '9333222111' },
      items: [{ id: 'oi-s1', productId: 'prod-bottle-1', productNameSnapshot: 'Bottle', priceSnapshot: 500, quantity: 50, subtotal: 25000 }],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    state.payments.set('pay-match-1', {
      id: 'pay-match-1',
      userId: 'guest_stock_1',
      orderId,
      type: 'CUSTOMER_ORDER',
      provider: 'RAZORPAY',
      amount: 59000,
      currency: 'INR',
      status: 'PENDING',
      razorpayOrderId: 'order_rzp_match_1',
      createdAt: new Date(),
    });

    // Webhook with mismatched amount is rejected safely without marking PAID
    const badAmountWh = await handleRazorpayWebhook(
      makeReq(
        '/api/webhooks/razorpay',
        'POST',
        {
          id: 'evt_bad_amt_1',
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: 'pay_bad_amt_1',
                order_id: 'order_rzp_match_1',
                amount: 100, // Wrong amount!
                currency: 'INR',
                status: 'captured',
                captured: true,
              },
            },
          },
        },
        { 'x-razorpay-signature': 'sig', 'x-razorpay-event-id': 'evt_bad_amt_1' }
      )
    );
    expect(badAmountWh.status).toBe(200);
    expect(state.orders.get(orderId).status).toBe('CANCELLED');
    expect(state.payments.get('pay-match-1').status).toBe('PENDING');

    // Razorpay fetchPayments containing wrong order_id & wrong currency items alongside one valid captured payment
    state.razorpayFetchPayments.mockResolvedValue({
      items: [
        { id: 'pay_wrong_order', order_id: 'order_OTHER', amount: 59000, currency: 'INR', status: 'captured', captured: true },
        { id: 'pay_wrong_curr', order_id: 'order_rzp_match_1', amount: 59000, currency: 'USD', status: 'captured', captured: true },
        { id: 'pay_valid_final', order_id: 'order_rzp_match_1', amount: 59000, currency: 'INR', status: 'captured', captured: true },
      ],
    });

    // Concurrent reconciliation calls must decrement stock AT MOST ONCE (200 -> 150)
    await Promise.all([
      reconcileRazorpayOrderById(orderId, { force: true }),
      reconcileRazorpayOrderById(orderId, { force: true }),
    ]);

    expect(state.orders.get(orderId).status).toBe('PAID');
    expect(state.orders.get(orderId).paymentStatus).toBe('CAPTURED');
    expect(state.payments.get('pay-match-1').razorpayPaymentId).toBe('pay_valid_final');
    expect(state.products.get('prod-bottle-1').stock).toBe(150);
  });

  it('cron restore-expired requires POST + CRON_SECRET and safely handles concurrent retries', async () => {
    registerRoutes(allRoutes);
    const registered = allRoutes.filter((r) => r.pattern === '/cron/restore-expired');
    expect(registered).toHaveLength(1);
    expect(registered[0].method).toBe('POST');

    process.env.CRON_SECRET = 'cron_regression_secret_123';

    // Router rejects GET with 405 Method Not Allowed
    const getViaRouter = await handleApiRequest(
      'GET',
      ['cron', 'restore-expired'],
      makeReq('/api/cron/restore-expired', 'GET', undefined, {
        authorization: 'Bearer cron_regression_secret_123',
      })
    );
    expect(getViaRouter.status).toBe(405);

    // Direct handler rejects GET with 405
    const getDirect = await handleCronRestoreExpired(
      makeReq('/api/cron/restore-expired', 'GET', undefined, {
        authorization: 'Bearer cron_regression_secret_123',
      })
    );
    expect(getDirect.status).toBe(405);

    // Unauthenticated or wrong-token POST rejected with 401
    expect(
      (await handleCronRestoreExpired(makeReq('/api/cron/restore-expired', 'POST'))).status
    ).toBe(401);
    expect(
      (
        await handleCronRestoreExpired(
          makeReq('/api/cron/restore-expired', 'POST', undefined, {
            authorization: 'Bearer wrong_token',
          })
        )
      ).status
    ).toBe(401);

    // Expired unpaid order (should cancel and restore 10 units ONCE)
    state.orders.set('ord-cron-exp-1', {
      id: 'ord-cron-exp-1',
      customerId: 'guest_cron_exp',
      status: 'PAYMENT_PENDING',
      paymentStatus: 'PENDING',
      total: 5000,
      currency: 'INR',
      razorpayOrderId: 'order_cron_exp_1',
      isSynthetic: false,
      addressSnapshot: { name: 'Expired Buyer', phone: '9222111000' },
      items: [{ id: 'oi-ce1', productId: 'prod-bottle-1', productNameSnapshot: 'Bottle', priceSnapshot: 500, quantity: 10, subtotal: 5000 }],
      createdAt: new Date(Date.now() - 45 * 60_000),
      updatedAt: new Date(Date.now() - 45 * 60_000),
    });
    state.payments.set('pay-cron-exp-1', {
      id: 'pay-cron-exp-1',
      userId: 'guest_cron_exp',
      orderId: 'ord-cron-exp-1',
      type: 'CUSTOMER_ORDER',
      provider: 'RAZORPAY',
      amount: 5000,
      currency: 'INR',
      status: 'PENDING',
      razorpayOrderId: 'order_cron_exp_1',
      createdAt: new Date(Date.now() - 45 * 60_000),
    });

    state.razorpayFetchPayments.mockResolvedValue({ items: [] });

    // Trigger concurrent POST cron retries -> stock restored ONCE (200 -> 210), lead created once
    const [resA, resB] = await Promise.all([
      handleCronRestoreExpired(
        makeReq('/api/cron/restore-expired', 'POST', undefined, {
          authorization: 'Bearer cron_regression_secret_123',
        })
      ),
      handleCronRestoreExpired(
        makeReq('/api/cron/restore-expired', 'POST', undefined, {
          authorization: 'Bearer cron_regression_secret_123',
        })
      ),
    ]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(state.orders.get('ord-cron-exp-1').status).toBe('CANCELLED');
    expect(state.products.get('prod-bottle-1').stock).toBe(210);
    expect(state.leads.size).toBe(1);
  });
});
