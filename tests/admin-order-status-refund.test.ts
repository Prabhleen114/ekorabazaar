import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockState = vi.hoisted(() => ({
  orders: new Map<string, any>(),
  history: [] as any[],
  products: new Map<string, any>(),
  reservations: [] as any[],
  lots: [] as any[],
  ledger: [] as any[],
  hasInventoryReservationTable: false,
  isAdmin: true,
  adminRoleError: null as Error | null,
}));

const makeTx = () => ({
  $queryRaw: vi.fn(async () => [{ reg: mockState.hasInventoryReservationTable ? '"InventoryReservation"' : null }]),
  order: {
    update: vi.fn(async ({ where, data }: any) => {
      const existing = mockState.orders.get(where.id);
      if (!existing) throw new Error('Order not found');
      const next = { ...existing, ...data, updatedAt: new Date() };
      mockState.orders.set(where.id, next);
      return next;
    }),
    updateMany: vi.fn(async ({ where, data }: any) => {
      const existing = mockState.orders.get(where.id);
      if (!existing) return { count: 0 };
      if (where.status?.not && existing.status === where.status.not) return { count: 0 };
      const next = { ...existing, ...data, updatedAt: new Date() };
      mockState.orders.set(where.id, next);
      return { count: 1 };
    }),
    findUnique: vi.fn(async ({ where }: any) => mockState.orders.get(where.id) || null),
  },
  orderStatusHistory: {
    create: vi.fn(async ({ data }: any) => {
      const row = { id: `hist-${mockState.history.length + 1}`, createdAt: new Date(), ...data };
      mockState.history.push(row);
      return row;
    }),
  },
  product: {
    update: vi.fn(async ({ where, data }: any) => {
      const existing = mockState.products.get(where.id);
      if (!existing) throw new Error('Product missing');
      const stock = data.stock?.increment ? existing.stock + data.stock.increment : existing.stock;
      const next = { ...existing, stock };
      mockState.products.set(where.id, next);
      return next;
    }),
  },
  inventoryReservation: {
    findMany: vi.fn(async ({ where }: any) => {
      if (!mockState.hasInventoryReservationTable) {
        throw Object.assign(new Error('The table `public.InventoryReservation` does not exist in the current database.'), {
          code: 'P2021',
        });
      }
      return mockState.reservations.filter((r) => r.orderId === where.orderId && r.status === where.status);
    }),
    updateMany: vi.fn(async ({ where, data }: any) => {
      let count = 0;
      for (const r of mockState.reservations) {
        if (r.id === where.id && r.status === where.status) {
          Object.assign(r, data);
          count++;
        }
      }
      return { count };
    }),
  },
  physicalLot: {
    updateMany: vi.fn(async ({ where, data }: any) => {
      let count = 0;
      for (const l of mockState.lots) {
        if (l.lotCode === where.lotCode) {
          if (data.freeMl?.increment) l.freeMl += data.freeMl.increment;
          if (data.reservedMl?.decrement) l.reservedMl -= data.reservedMl.decrement;
          count++;
        }
      }
      return { count };
    }),
  },
  stockLedgerEntry: {
    create: vi.fn(async ({ data }: any) => {
      mockState.ledger.push(data);
      return data;
    }),
  },
  variantFormulaLink: {
    findFirst: vi.fn(async () => null),
    findMany: vi.fn(async () => []),
  },
});

const mockTx = vi.hoisted(() => ({ current: null as any }));

vi.mock('@/lib/db', () => ({
  default: {
    order: {
      findUnique: vi.fn(async ({ where }: any) => mockState.orders.get(where.id) || null),
    },
    $transaction: vi.fn(async (fn: any) => fn(mockTx.current)),
  },
}));

vi.mock('@/lib/auth', () => ({
  requireAdmin: vi.fn(async () => {
    if (mockState.adminRoleError) throw mockState.adminRoleError;
    if (!mockState.isAdmin) throw new Error('Forbidden');
    return { userId: 'admin-1', role: 'ADMIN' };
  }),
}));

vi.mock('@/lib/audit', () => ({
  logAudit: vi.fn(async () => {}),
}));

vi.mock('@/lib/catalog', () => ({
  invalidateCatalogCache: vi.fn(),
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

vi.mock('@/lib/ci-sync', () => ({
  syncOrderLifecycleToCI: vi.fn(async () => {}),
}));

import { handlePatchAdminOrderById } from '@/server/api/handlers/admin';
import { logAudit } from '@/lib/audit';
import { releaseInventoryForOrderInTx } from '@/lib/inventory-ledger';

function makePatchReq(orderId: string, rawBody: unknown) {
  return new NextRequest(`https://ekorabazaar.in/api/admin/orders/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody),
  });
}

function seedOrder(overrides: Partial<any> = {}) {
  const order = {
    id: 'a886a7f1-ce60-4eb0-98d6-cadffb061bb6',
    customerId: 'cust-1',
    status: 'PAID',
    paymentStatus: 'CAPTURED',
    shippingStatus: 'NOT_CREATED',
    shippedAt: null,
    deliveredAt: null,
    dispatchedAt: null,
    cancellationReason: null,
    source: 'website',
    isSynthetic: false,
    total: 65900,
    createdAt: new Date('2026-12-26T04:22:07.767Z'),
    updatedAt: new Date('2026-12-26T04:23:00.744Z'),
    items: [
      { id: 'item-1', productId: 'prod-mold-1', quantity: 1 },
      { id: 'item-2', productId: 'prod-mold-2', quantity: 1 },
    ],
    payments: [{ status: 'CAPTURED' }],
    ...overrides,
  };
  mockState.orders.set(order.id, order);
  return order;
}

describe('Admin order status update & Refunded fix', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.orders.clear();
    mockState.history = [];
    mockState.products.clear();
    mockState.products.set('prod-mold-1', { id: 'prod-mold-1', stock: 10 });
    mockState.products.set('prod-mold-2', { id: 'prod-mold-2', stock: 10 });
    mockState.reservations = [];
    mockState.lots = [];
    mockState.ledger = [];
    mockState.hasInventoryReservationTable = false;
    mockState.isAdmin = true;
    mockState.adminRoleError = null;
    mockTx.current = makeTx();
  });

  it('updates a PAID order to REFUNDED cleanly when InventoryReservation table is missing without falsely marking payment refunded', async () => {
    const order = seedOrder();

    const res = await handlePatchAdminOrderById(
      makePatchReq(order.id, { status: 'REFUNDED' }),
      { params: Promise.resolve({ id: order.id }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.order.status).toBe('REFUNDED');
    // Crucial truthfulness guarantee: no Razorpay refund was confirmed, so paymentStatus remains CAPTURED
    expect(json.order.paymentStatus).toBe('CAPTURED');
    expect(json.paymentRefundConfirmed).toBe(false);
    expect(json.message).toMatch(/No Razorpay refund was initiated/i);
    // Must not touch missing InventoryReservation table (would abort PostgreSQL transaction with P2021)
    expect(mockTx.current.inventoryReservation.findMany).not.toHaveBeenCalled();
    expect(mockState.history).toHaveLength(1);
    expect(mockState.history[0].status).toBe('REFUNDED');
    expect(mockState.history[0].notes).toMatch(/no Razorpay refund initiated or confirmed/i);
    expect(logAudit).toHaveBeenCalledWith(
      'admin-1',
      'ADMIN_UPDATE_ORDER_STATUS',
      order.id,
      expect.objectContaining({
        previousStatus: 'PAID',
        newStatus: 'REFUNDED',
        previousPaymentStatus: 'CAPTURED',
        newPaymentStatus: 'CAPTURED',
        paymentRefundConfirmed: false,
        inventoryReleased: 0,
      })
    );
  });

  it('marks order.paymentStatus REFUNDED when a gateway Payment row is already REFUNDED', async () => {
    const order = seedOrder({
      paymentStatus: 'CAPTURED',
      payments: [{ status: 'REFUNDED' }],
    });

    const res = await handlePatchAdminOrderById(
      makePatchReq(order.id, { status: 'REFUNDED' }),
      { params: Promise.resolve({ id: order.id }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.order.status).toBe('REFUNDED');
    expect(json.order.paymentStatus).toBe('REFUNDED');
    expect(json.paymentRefundConfirmed).toBe(true);
    expect(mockState.history[0].notes).toMatch(/Razorpay refund confirmed/i);
  });

  it('releases active InventoryReservation rows exactly once when the table exists', async () => {
    mockState.hasInventoryReservationTable = true;
    mockState.lots.push({ lotCode: 'INV-001', freeMl: 100, reservedMl: 100 });
    mockState.reservations.push({
      id: 'res-1',
      orderId: 'a886a7f1-ce60-4eb0-98d6-cadffb061bb6',
      productId: 'prod-mold-1',
      variantSize: '100 ml',
      quantity: 1,
      allocationKind: 'CUSTOMER_ORDER',
      lotCode: 'INV-001',
      amountReserved: 100,
      unit: 'ml',
      status: 'ACTIVE',
      createdAt: new Date(),
    });
    const order = seedOrder();

    const first = await handlePatchAdminOrderById(
      makePatchReq(order.id, { status: 'REFUNDED' }),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(first.status).toBe(200);
    expect(mockTx.current.inventoryReservation.findMany).toHaveBeenCalledTimes(1);
    expect(mockState.lots[0].freeMl).toBe(200);
    expect(mockState.lots[0].reservedMl).toBe(0);
    expect(mockState.reservations[0].status).toBe('RELEASED');

    // Second submission is an idempotent no-op with no duplicate history or release
    const second = await handlePatchAdminOrderById(
      makePatchReq(order.id, { status: 'REFUNDED' }),
      { params: Promise.resolve({ id: order.id }) }
    );
    const secondJson = await second.json();
    expect(second.status).toBe(200);
    expect(secondJson.unchanged).toBe(true);
    expect(mockState.history).toHaveLength(1);
    expect(mockState.lots[0].freeMl).toBe(200);
  });

  it('supports existing order statuses including CANCELLED even when InventoryReservation table is missing', async () => {
    const order = seedOrder({ status: 'PAYMENT_PENDING', paymentStatus: 'PENDING', payments: [{ status: 'PENDING' }] });

    for (const nextStatus of ['PAID', 'PROCESSING', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED', 'REFUND_INITIATED', 'REFUNDED']) {
      if (nextStatus === 'PAID') {
        const current = mockState.orders.get(order.id);
        mockState.orders.set(order.id, { ...current, paymentStatus: 'CAPTURED', payments: [{ status: 'CAPTURED' }] });
      }
      const res = await handlePatchAdminOrderById(
        makePatchReq(order.id, { status: nextStatus }),
        { params: Promise.resolve({ id: order.id }) }
      );
      expect(res.status, `status transition to ${nextStatus}`).toBe(200);
      expect(mockState.orders.get(order.id).status).toBe(nextStatus);
    }

    const cancelOrder = seedOrder({ id: 'ord-cancel-missing-tbl' });
    const cancelRes = await handlePatchAdminOrderById(
      makePatchReq(cancelOrder.id, { status: 'CANCELLED' }),
      { params: Promise.resolve({ id: cancelOrder.id }) }
    );
    expect(cancelRes.status).toBe(200);
    expect(mockState.orders.get(cancelOrder.id).status).toBe('CANCELLED');
    expect(mockState.products.get('prod-mold-1').stock).toBe(11);
    expect(mockState.products.get('prod-mold-2').stock).toBe(11);
    expect(mockTx.current.inventoryReservation.findMany).not.toHaveBeenCalled();

    // Paid cancelled order can still be marked REFUNDED
    const refundAfterCancel = await handlePatchAdminOrderById(
      makePatchReq(cancelOrder.id, { status: 'REFUNDED' }),
      { params: Promise.resolve({ id: cancelOrder.id }) }
    );
    expect(refundAfterCancel.status).toBe(200);
    expect(mockState.orders.get(cancelOrder.id).status).toBe('REFUNDED');
  });

  it('rejects invalid transitions, malformed payloads, unpaid refunds, and missing orders', async () => {
    const unpaid = seedOrder({
      id: 'ord-unpaid',
      status: 'PAYMENT_PENDING',
      paymentStatus: 'PENDING',
      payments: [{ status: 'PENDING' }],
    });

    expect(
      (await handlePatchAdminOrderById(makePatchReq(unpaid.id, { status: 'REFUNDED' }), { params: Promise.resolve({ id: unpaid.id }) })).status
    ).toBe(400);
    expect(
      (await handlePatchAdminOrderById(makePatchReq(unpaid.id, { status: 'REFUND_INITIATED' }), { params: Promise.resolve({ id: unpaid.id }) })).status
    ).toBe(400);

    const refundedGateway = seedOrder({
      id: 'ord-gw-refunded',
      status: 'REFUNDED',
      paymentStatus: 'REFUNDED',
      payments: [{ status: 'REFUNDED' }],
    });
    for (const badTarget of ['PAYMENT_PENDING', 'PAID', 'PROCESSING', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED']) {
      const r = await handlePatchAdminOrderById(
        makePatchReq(refundedGateway.id, { status: badTarget }),
        { params: Promise.resolve({ id: refundedGateway.id }) }
      );
      expect(r.status, `REFUNDED -> ${badTarget}`).toBe(400);
    }

    expect(
      (await handlePatchAdminOrderById(makePatchReq(unpaid.id, '{bad json'), { params: Promise.resolve({ id: unpaid.id }) })).status
    ).toBe(400);
    expect(
      (await handlePatchAdminOrderById(makePatchReq(unpaid.id, { status: 'BOGUS' }), { params: Promise.resolve({ id: unpaid.id }) })).status
    ).toBe(400);
    expect(
      (await handlePatchAdminOrderById(makePatchReq(unpaid.id, {}), { params: Promise.resolve({ id: unpaid.id }) })).status
    ).toBe(400);
    expect(
      (await handlePatchAdminOrderById(makePatchReq('missing-id', { status: 'PAID' }), { params: Promise.resolve({ id: 'missing-id' }) })).status
    ).toBe(404);
  });

  it('prevents duplicate release/history under concurrent REFUNDED submissions', async () => {
    const order = seedOrder();
    const [r1, r2] = await Promise.all([
      handlePatchAdminOrderById(makePatchReq(order.id, { status: 'REFUNDED' }), { params: Promise.resolve({ id: order.id }) }),
      handlePatchAdminOrderById(makePatchReq(order.id, { status: 'REFUNDED' }), { params: Promise.resolve({ id: order.id }) }),
    ]);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(mockState.history).toHaveLength(1);
    const json1 = await r1.json();
    const json2 = await r2.json();
    const unchangedCount = [json1.unchanged, json2.unchanged].filter(Boolean).length;
    expect(unchangedCount).toBe(1);
  });

  it('releaseInventoryForOrderInTx returns 0 cleanly without querying missing table', async () => {
    mockState.hasInventoryReservationTable = false;
    const released = await releaseInventoryForOrderInTx(mockTx.current, { orderId: 'ord-x', reason: 'TEST' });
    expect(released).toBe(0);
    expect(mockTx.current.inventoryReservation.findMany).not.toHaveBeenCalled();
  });
});
