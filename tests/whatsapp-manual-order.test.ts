import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const state = vi.hoisted(() => ({
  orders: new Map<string, Record<string, unknown>>(),
  users: new Map<string, { id: string; email: string; name?: string | null; role: string; googleId?: string | null }>(),
  payments: [] as Array<Record<string, unknown>>,
  sessionUserId: 'ajay-user-1',
  sessionRole: 'CUSTOMER',
  rawQueryResults: [] as Array<{ id: string; customerId: string }>,
}));

const mockPrisma = vi.hoisted(() => ({
  $queryRaw: vi.fn(async () => state.rawQueryResults),
  $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(mockPrisma)),
  user: {
    findUnique: vi.fn(async ({ where }: { where: { id?: string; email?: string; googleId?: string } }) => {
      for (const u of state.users.values()) {
        if (where.id && u.id === where.id) return { ...u, seller: null };
        if (where.email && u.email === where.email) return { ...u, seller: null };
        if (where.googleId && u.googleId === where.googleId) return { ...u, seller: null };
      }
      return null;
    }),
    create: vi.fn(async ({ data }: { data: { email: string; name?: string | null; googleId?: string | null; role: string } }) => {
      const u = { id: `user-${state.users.size + 1}`, ...data };
      state.users.set(u.id, u);
      return { ...u, seller: null };
    }),
    update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
      const existing = state.users.get(where.id);
      if (!existing) throw new Error('User not found');
      const next = { ...existing, ...data } as typeof existing;
      state.users.set(where.id, next);
      return { ...next, seller: null };
    }),
  },
  order: {
    findMany: vi.fn(async ({ where }: { where?: { customerId?: string; status?: { not?: string } } }) => {
      return Array.from(state.orders.values()).filter((o) => {
        if (where?.customerId && o.customerId !== where.customerId) return false;
        if (where?.status?.not && o.status === where.status.not) return false;
        return true;
      });
    }),
    count: vi.fn(async () => state.orders.size),
    groupBy: vi.fn(async () => [{ status: 'PAID', _count: { _all: state.orders.size } }]),
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) => state.orders.get(where.id) || null),
    updateMany: vi.fn(async ({ where, data }: { where: { id: string; customerId: string }; data: Record<string, unknown> }) => {
      const existing = state.orders.get(where.id);
      if (!existing || existing.customerId !== where.customerId) return { count: 0 };
      state.orders.set(where.id, { ...existing, ...data });
      return { count: 1 };
    }),
  },
  payment: {
    updateMany: vi.fn(async ({ where, data }: { where: { orderId: string; userId: string }; data: Record<string, unknown> }) => {
      let count = 0;
      for (const p of state.payments) {
        if (p.orderId === where.orderId && p.userId === where.userId) {
          Object.assign(p, data);
          count++;
        }
      }
      return { count };
    }),
  },
}));

vi.mock('@/lib/db', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({
  requireCustomer: vi.fn(async () => ({ userId: state.sessionUserId, role: state.sessionRole })),
  requireAdmin: vi.fn(async () => ({ userId: 'admin-1', role: 'ADMIN' })),
}));
vi.mock('@/lib/leads-server', () => ({
  CONFIRMED_ORDER_STATUSES: ['PAID', 'PROCESSING', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED', 'REFUND_INITIATED', 'REFUNDED'],
  CONFIRMED_ORDER_WHERE: {},
  PAID_PAYMENT_STATUSES: ['CAPTURED', 'REFUNDED'],
  hasSuccessfulPayment: vi.fn(() => true),
  isConfirmedOrder: vi.fn(() => true),
  syncLeadsFromExistingData: vi.fn(async () => {}),
  upsertOrderLead: vi.fn(async () => {}),
  markCustomerLeadsConverted: vi.fn(async () => {}),
}));
vi.mock('@/lib/ci-sync', () => ({ syncCustomerToCI: vi.fn(async () => {}), syncOrderLifecycleToCI: vi.fn(async () => {}) }));
vi.mock('@/lib/audit', () => ({ logAudit: vi.fn(async () => {}) }));

import {
  getOrderSourceLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  getPaymentTypeLabel,
  isManualPaymentProvider,
} from '@/lib/orders';
import { computeInvoiceTaxBreakdown } from '@/lib/hsn-gst';
import { buildOrderInvoicePdf } from '@/lib/pdf-export';
import { linkUnclaimedOrdersForVerifiedEmail } from '@/lib/orders-server';
import { handleGetAccountOrders } from '@/server/api/handlers/account';
import { handleGetAdminOrders } from '@/server/api/handlers/admin';

describe('WhatsApp manual order display, tax math, and verified-email linking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.orders.clear();
    state.users.clear();
    state.payments = [];
    state.rawQueryResults = [];
    state.sessionUserId = 'ajay-user-1';
    state.sessionRole = 'CUSTOMER';
  });

  it('formats manual Smart Hub HDFC payment & WhatsApp source accurately without breaking Razorpay orders', () => {
    expect(isManualPaymentProvider('SMART_HUB_HDFC')).toBe(true);
    expect(isManualPaymentProvider('RAZORPAY')).toBe(false);
    expect(getOrderSourceLabel('whatsapp')).toBe('WhatsApp Manual Order');
    expect(getOrderSourceLabel('website')).toBe('Website');
    expect(getPaymentMethodLabel('SMART_HUB_HDFC')).toBe('Smart Hub HDFC');
    expect(getPaymentMethodLabel('RAZORPAY')).toBe('Razorpay');
    expect(getPaymentTypeLabel('SMART_HUB_HDFC')).toBe('Manual Payment');
    expect(getPaymentStatusLabel('CAPTURED', 'SMART_HUB_HDFC')).toBe('Paid');
    expect(getPaymentStatusLabel('CAPTURED', 'RAZORPAY')).toBe('CAPTURED');
  });

  it('computes exact GST-inclusive invoice breakdown for the 5 Fine Fragrance Oils (INR 3,950)', () => {
    const summary = computeInvoiceTaxBreakdown({
      items: [
        { name: 'Grey Vetiver — Fine Fragrance Oil (Inspired by Grey Vetiver) — 100 g / Standard Bottle', productId: '8262', quantity: 1, unitPricePaise: 90000, subtotalPaise: 90000 },
        { name: 'Green Tea — Fine Fragrance Oil — 100 g / Standard Bottle', productId: '8269', quantity: 1, unitPricePaise: 70000, subtotalPaise: 70000 },
        { name: 'Good Girl — Fine Fragrance Oil (Inspired by Good Girl) — 100 g / Standard Bottle', productId: '8264', quantity: 1, unitPricePaise: 70000, subtotalPaise: 70000 },
        { name: 'Oud for Greatness — Fine Fragrance Oil (Inspired by Oud for Greatness) — 100 g / Standard Bottle', productId: '8294', quantity: 1, unitPricePaise: 90000, subtotalPaise: 90000 },
        { name: 'Santal 33 — Fine Fragrance Oil (Inspired by Santal 33) — 100 g / Standard Bottle', productId: '8335', quantity: 1, unitPricePaise: 75000, subtotalPaise: 75000 },
      ],
      discountPaise: 0,
      shippingPaise: 0,
      state: 'Karnataka',
      country: 'India',
    });

    expect(summary.isIntraState).toBe(false);
    expect(summary.principalGstRatePct).toBe(18);
    expect(summary.lines.every((l) => l.hsn === '3302')).toBe(true);
    expect(summary.totalTaxablePaise + summary.totalTaxPaise).toBe(395000);
    expect(summary.igstPaise).toBe(summary.totalTaxPaise);
    expect(summary.totalTaxPaise).toBe(60255);

    const pdfBytes = buildOrderInvoicePdf({
      orderId: 'wa-ajay-order-1234',
      invoiceDate: '29 Dec 2026',
      status: 'PAID',
      paymentMethod: 'Smart Hub HDFC',
      paymentType: 'Manual Payment',
      orderSource: 'WhatsApp Manual Order',
      buyerName: 'Ajay Monga',
      buyerEmail: 'interidajay@gmail.com',
      buyerPhone: '+91 99923 73117',
      shippingAddress: '001, MV PRIDE, BAGMANE CONSTELLATION BUSINESS PARK, Goshala Rd, Ferns City, Doddanekkundi, Bengaluru, Karnataka, 560048, India',
      placeOfSupply: summary.placeOfSupply,
      isExport: summary.isExport,
      isIntraState: summary.isIntraState,
      principalGstRatePct: summary.principalGstRatePct,
      items: summary.lines,
      subtotalPaise: 395000,
      discountPaise: 0,
      shippingPaise: 0,
      shippingTaxablePaise: 0,
      shippingTaxPaise: 0,
      totalTaxablePaise: summary.totalTaxablePaise,
      cgstPaise: summary.cgstPaise,
      sgstPaise: summary.sgstPaise,
      igstPaise: summary.igstPaise,
      totalTaxPaise: summary.totalTaxPaise,
      totalPaise: 395000,
    });
    const pdfText = new TextDecoder('latin1').decode(pdfBytes);
    expect(pdfText).toContain('Smart Hub HDFC');
    expect(pdfText).toContain('Manual Payment');
    expect(pdfText).toContain('WhatsApp Manual Order');
    expect(pdfText).not.toContain('Razorpay Payment ID');
  });

  it('links unclaimed guest orders matching verified email and never moves another customer order', async () => {
    state.orders.set('ord-wa-1', { id: 'ord-wa-1', customerId: 'guest-placeholder-1', status: 'PAID' });
    state.payments.push({ id: 'pay-1', orderId: 'ord-wa-1', userId: 'guest-placeholder-1', provider: 'SMART_HUB_HDFC' });
    state.rawQueryResults = [{ id: 'ord-wa-1', customerId: 'guest-placeholder-1' }];

    const linked = await linkUnclaimedOrdersForVerifiedEmail('ajay-user-1', 'InterIdAjay@Gmail.com');
    expect(linked).toBe(1);
    expect(state.orders.get('ord-wa-1')?.customerId).toBe('ajay-user-1');
    expect(state.payments[0].userId).toBe('ajay-user-1');

    // Guest placeholder email or invalid email never triggers link queries
    mockPrisma.$queryRaw.mockClear();
    expect(await linkUnclaimedOrdersForVerifiedEmail('ajay-user-1', 'guest_123@guest.ekorabazaar.local')).toBe(0);
    expect(await linkUnclaimedOrdersForVerifiedEmail('ajay-user-1', 'not-an-email')).toBe(0);
    expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('returns Ajay order only to his verified session in /api/account/orders and surfaces source/provider in /api/admin/orders', async () => {
    state.orders.set('ord-wa-ajay', {
      id: 'ord-wa-ajay',
      customerId: 'ajay-user-1',
      status: 'PAID',
      paymentStatus: 'CAPTURED',
      source: 'whatsapp',
      total: 395000,
      subtotal: 395000,
      shipping: 0,
      items: [
        { id: 'i1', productId: '8262', productNameSnapshot: 'Grey Vetiver — Fine Fragrance Oil (Inspired by Grey Vetiver) — 100 g / Standard Bottle', quantity: 1, priceSnapshot: 90000, subtotal: 90000 },
      ],
      payments: [{ status: 'CAPTURED', type: 'CUSTOMER_ORDER', amount: 395000, provider: 'SMART_HUB_HDFC', createdAt: new Date('2026-12-29T00:04:00+05:30') }],
      shipments: [],
    });

    // Authorized owner sees the order with provider & source
    const ownerRes = await handleGetAccountOrders(new NextRequest('https://ekorabazaar.in/api/account/orders'));
    const ownerJson = await ownerRes.json();
    expect(ownerJson.orders).toHaveLength(1);
    expect(ownerJson.orders[0].source).toBe('whatsapp');
    expect(ownerJson.orders[0].payments[0].provider).toBe('SMART_HUB_HDFC');

    // Different customer CANNOT see Ajay's order
    state.sessionUserId = 'other-customer-99';
    const otherRes = await handleGetAccountOrders(new NextRequest('https://ekorabazaar.in/api/account/orders'));
    const otherJson = await otherRes.json();
    expect(otherJson.orders).toHaveLength(0);

    // Admin orders query explicitly selects `source` and `payments.provider`
    await handleGetAdminOrders(new NextRequest('https://ekorabazaar.in/api/admin/orders?page=1&limit=20'));
    const findManyArg = mockPrisma.order.findMany.mock.calls.at(-1)?.[0] as {
      select?: { source?: boolean; payments?: { select?: { provider?: boolean } } };
    };
    expect(findManyArg?.select?.source).toBe(true);
    expect(findManyArg?.select?.payments?.select?.provider).toBe(true);
  });
});
