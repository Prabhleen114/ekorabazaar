import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const state = vi.hoisted(() => ({
  users: new Map<string, any>(),
  products: new Map<string, any>(),
  orders: new Map<string, any>(),
  payments: new Map<string, any>(),
  razorpayOrderCreate: vi.fn(),
  sessionUser: null as { userId: string; role: string } | null,
}));

function resetDb() {
  state.users.clear();
  state.products.clear();
  state.orders.clear();
  state.payments.clear();
  state.razorpayOrderCreate.mockReset();
  state.sessionUser = null;

  // Registered user who ALREADY owns the phone number +91 9876543210
  state.users.set('registered-user-1', {
    id: 'registered-user-1',
    name: 'Existing Buyer',
    email: 'existing@ekora-test.in',
    phone: '9876543210',
    role: 'CUSTOMER',
    createdAt: new Date(),
  });

  state.products.set('8080', {
    id: '8080',
    title: 'Canopy Emerald — Car Diffuser Base',
    price: 45000,
    customerPrice: 45000,
    stock: 20,
    status: 'PUBLISHED',
    isActive: true,
    source: 'EKORA_OFFICIAL',
    sellerId: 'EKO-OFFICIAL-01',
    weightKg: 0.1,
    wholesaleTiers: {
      tiers: [],
      variants: [
        { size: '100 ml', price: 45000, inStock: true, stock: 20, weightKg: 0.1 },
      ],
    },
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE', brandName: 'House of Ekora' },
  });
}

vi.mock('@/lib/db', () => {
  const prismaMock: any = {
    $transaction: async (fn: any) => fn(prismaMock),
    user: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where?.id) return state.users.get(where.id) || null;
        if (where?.phone) {
          for (const u of state.users.values()) {
            if (u.phone === where.phone) return u;
          }
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        // Strictly enforce PostgreSQL User_phone_key unique constraint on non-null phones
        if (data.phone) {
          for (const u of state.users.values()) {
            if (u.phone === data.phone) {
              const err: any = new Error('Unique constraint failed on the fields: (`phone`)');
              err.code = 'P2002';
              err.meta = { target: ['phone'] };
              throw err;
            }
          }
        }
        const row = { ...data, createdAt: new Date() };
        state.users.set(row.id, row);
        return row;
      }),
    },
    product: {
      findMany: vi.fn(async ({ where }: any = {}) => {
        return Array.from(state.products.values()).filter((p) =>
          where?.id?.in ? where.id.in.includes(p.id) : true
        );
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const p = state.products.get(where.id);
        if (!p) return { count: 0 };
        if (where.stock?.gte !== undefined && p.stock < where.stock.gte) return { count: 0 };
        const dec = data?.stock?.decrement ?? 0;
        state.products.set(where.id, { ...p, stock: p.stock - dec });
        return { count: 1 };
      }),
    },
    order: {
      create: vi.fn(async ({ data }: any) => {
        const id = data.id || `ord-${state.orders.size + 1}`;
        const row = {
          id,
          ...data,
          items: data.items?.create || [],
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.orders.set(id, row);
        return row;
      }),
      findMany: vi.fn(async ({ where }: any = {}) => {
        let rows = Array.from(state.orders.values());
        const jsonShippingFilter = where?.AND?.find?.(
          (x: any) => Array.isArray(x?.pricingSnapshot?.path)
        )?.pricingSnapshot?.equals;
        if (jsonShippingFilter) {
          rows = rows.filter(
            (r) =>
              r?.pricingSnapshot?.shippingBreakdown?.method === jsonShippingFilter
          );
        }
        return rows.map((r) => ({
          ...r,
          customer: state.users.get(r.customerId) || null,
          _count: { shipments: 0, adminNotes: 0 },
          payments: Array.from(state.payments.values()).filter((p) => p.orderId === r.id),
        }));
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        const r = state.orders.get(where.id);
        if (!r) return null;
        return {
          ...r,
          customer: state.users.get(r.customerId) || null,
          payments: Array.from(state.payments.values()).filter((p) => p.orderId === r.id),
          statusHistory: [],
          shipments: [],
          adminNotes: [],
          items: r.items || [],
        };
      }),
      count: vi.fn(async ({ where }: any = {}) => {
        let rows = Array.from(state.orders.values());
        const jsonShippingFilter = where?.AND?.find?.(
          (x: any) => Array.isArray(x?.pricingSnapshot?.path)
        )?.pricingSnapshot?.equals;
        if (jsonShippingFilter) {
          rows = rows.filter(
            (r) =>
              r?.pricingSnapshot?.shippingBreakdown?.method === jsonShippingFilter
          );
        }
        return rows.length;
      }),
      groupBy: vi.fn(async () => {
        const counts = new Map<string, number>();
        for (const o of state.orders.values()) {
          counts.set(o.status, (counts.get(o.status) || 0) + 1);
        }
        return Array.from(counts.entries()).map(([status, c]) => ({
          status,
          _count: { _all: c },
        }));
      }),
    },
    orderStatusHistory: { create: vi.fn(async () => ({})) },
    orderAdjustment: { create: vi.fn(async () => ({})) },
    payment: {
      create: vi.fn(async ({ data }: any) => {
        const id = `pay-${state.payments.size + 1}`;
        const row = { id, ...data, createdAt: new Date() };
        state.payments.set(id, row);
        return row;
      }),
    },
    coupon: { findUnique: vi.fn(async () => null) },
    checkoutTier: { findMany: vi.fn(async () => []) },
    siteConfig: { findMany: vi.fn(async () => []) },
    ekoraPointsLedger: { findMany: vi.fn(async () => []) },
    cart: { findUnique: vi.fn(async () => null) },
    address: { findFirst: vi.fn(async () => null) },
  };
  return { default: prismaMock };
});

vi.mock('@/lib/session', () => ({
  getSession: vi.fn(async () => state.sessionUser),
  signOrderAccessToken: vi.fn(async () => 'guest-order-tok'),
}));

vi.mock('@/lib/auth', () => ({
  requireAdmin: vi.fn(async () => {
    if (!state.sessionUser || state.sessionUser.role !== 'ADMIN') {
      throw new Error('UNAUTHORIZED');
    }
    return state.sessionUser;
  }),
  handleAuthError: vi.fn(() => null),
}));

vi.mock('@/lib/razorpay', () => ({
  razorpay: {
    orders: {
      create: (args: any) => state.razorpayOrderCreate(args),
    },
  },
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
vi.mock('@/lib/razorpay-reconcile', () => ({
  reconcileRazorpayOrderById: vi.fn(),
  reconcilePendingOrdersWithRazorpay: vi.fn(),
}));
vi.mock('@/lib/leads-server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/leads-server')>();
  return {
    ...actual,
    syncLeadsFromExistingData: vi.fn(),
  };
});

import { handleCreateOrder } from '@/server/api/handlers/checkout';
import {
  handleGetAdminOrders,
  handleGetAdminOrderById,
} from '@/server/api/handlers/admin';

function makeCreateOrderRequest(shippingMethod: 'STANDARD' | 'EXPRESS' = 'STANDARD') {
  return new NextRequest('https://ekorabazaar.in/api/checkout/create-order', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      items: [{ productId: '8080', quantity: 1, variantLabel: '100 ml' }],
      customerEmail: 'buyer@ekora-test.in',
      shippingMethod,
      guestAddress: {
        name: 'Repeat Guest Buyer',
        phone: '9876543210',
        email: 'buyer@ekora-test.in',
        line1: '12 Fragrance Street',
        city: 'Chandigarh',
        state: 'Chandigarh',
        pincode: '160017',
        country: 'India',
      },
    }),
  });
}

describe('Guest checkout phone uniqueness & Express shipping visibility in admin/orders', () => {
  beforeEach(() => {
    resetDb();
    process.env.JWT_SECRET = 'test-secret-key-at-least-32-characters-long';
    let counter = 1;
    state.razorpayOrderCreate.mockImplementation(async ({ amount }: any) => ({
      id: `order_rzp_${counter++}`,
      amount,
      currency: 'INR',
    }));
  });

  it('allows repeated guest checkouts using a phone number already registered on another User without P2002', async () => {
    const res1 = await handleCreateOrder(makeCreateOrderRequest('EXPRESS'));
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.customer?.phone).toBe('9876543210');

    const res2 = await handleCreateOrder(makeCreateOrderRequest('STANDARD'));
    expect(res2.status).toBe(200);
    const data2 = await res2.json();
    expect(data2.customer?.phone).toBe('9876543210');

    const guestUsers = Array.from(state.users.values()).filter((u) =>
      String(u.id).startsWith('guest_')
    );
    expect(guestUsers).toHaveLength(2);
    for (const g of guestUsers) {
      expect(g.phone).toBeNull();
    }

    const order1 = state.orders.get(data1.orderId);
    expect(order1).toBeDefined();
    expect(order1.addressSnapshot.phone).toBe('9876543210');
    expect(order1.addressSnapshot.shippingMethod).toBe('EXPRESS');
    expect(order1.pricingSnapshot.shippingBreakdown.method).toBe('EXPRESS');
  });

  it('surfaces Express Shipping tier cleanly in /api/admin/orders and /api/admin/orders/:id', async () => {
    await handleCreateOrder(makeCreateOrderRequest('EXPRESS'));
    await handleCreateOrder(makeCreateOrderRequest('STANDARD'));

    // Mark both orders as PAID so confirmed-order admin view includes them
    for (const o of state.orders.values()) {
      o.status = 'PAID';
      o.paymentStatus = 'CAPTURED';
    }

    state.sessionUser = { userId: 'admin-1', role: 'ADMIN' };

    const listRes = await handleGetAdminOrders(
      new NextRequest('https://ekorabazaar.in/api/admin/orders?page=1&limit=20')
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.expressCount).toBe(1);
    const methods = (listJson.orders as Array<any>).map((o) => o.shippingMethod);
    expect(methods).toContain('EXPRESS');
    expect(methods).toContain('STANDARD');

    const expressOnlyRes = await handleGetAdminOrders(
      new NextRequest(
        'https://ekorabazaar.in/api/admin/orders?page=1&limit=20&shippingMethod=EXPRESS'
      )
    );
    const expressOnlyJson = await expressOnlyRes.json();
    expect(expressOnlyJson.orders).toHaveLength(1);
    expect(expressOnlyJson.orders[0].shippingMethod).toBe('EXPRESS');

    const expressOrderId = expressOnlyJson.orders[0].id;
    const detailRes = await handleGetAdminOrderById(
      new NextRequest(`https://ekorabazaar.in/api/admin/orders/${expressOrderId}`),
      { params: Promise.resolve({ id: expressOrderId }) }
    );
    expect(detailRes.status).toBe(200);
    const detailJson = await detailRes.json();
    expect(detailJson.order.shippingMethod).toBe('EXPRESS');
  });
});
