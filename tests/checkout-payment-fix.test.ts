import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import crypto from 'crypto';

const mockState = vi.hoisted(() => ({
  session: null as { userId: string; role: string; sellerId: string | null } | null,
  products: new Map<string, any>(),
  addresses: new Map<string, any>(),
  orders: new Map<string, any>(),
  payments: new Map<string, any>(),
  users: new Map<string, any>(),
  razorpayOrdersCreate: vi.fn(),
  productFindManyError: null as any,
}));

vi.mock('@/lib/session', async (importOriginal) => {
  const orig = await importOriginal<typeof import('@/lib/session')>();
  return {
    ...orig,
    getSession: vi.fn(async () => mockState.session),
  };
});

vi.mock('@/lib/db', () => {
  const db: any = {
    $transaction: async (fn: any) => fn(db),
    user: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where?.id) return mockState.users.get(where.id) || null;
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const u = { ...data, createdAt: new Date() };
        mockState.users.set(u.id, u);
        return u;
      }),
    },
    address: {
      findUnique: vi.fn(async ({ where }: any) => mockState.addresses.get(where?.id) || null),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(mockState.addresses.values()).filter((a) => !where?.userId || a.userId === where.userId)
      ),
      count: vi.fn(async ({ where }: any) =>
        Array.from(mockState.addresses.values()).filter((a) => !where?.userId || a.userId === where.userId).length
      ),
      updateMany: vi.fn(async () => ({ count: 0 })),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: `addr_${mockState.addresses.size + 1}`, ...data };
        mockState.addresses.set(row.id, row);
        return row;
      }),
    },
    cart: {
      findUnique: vi.fn(async () => ({ id: 'cart_1', userId: mockState.session?.userId, items: [] })),
    },
    cartItem: {
      deleteMany: vi.fn(async () => ({ count: 0 })),
    },
    product: {
      findMany: vi.fn(async ({ where }: any = {}) => {
        if (mockState.productFindManyError) {
          throw mockState.productFindManyError;
        }
        return Array.from(mockState.products.values()).filter((p) =>
          where?.id?.in ? where.id.in.includes(p.id) : true
        );
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const p = mockState.products.get(where.id);
        if (!p || p.stock < (where.stock?.gte ?? 0)) return { count: 0 };
        const dec = data?.stock?.decrement ?? 0;
        mockState.products.set(where.id, { ...p, stock: p.stock - dec });
        return { count: 1 };
      }),
    },
    order: {
      findFirst: vi.fn(async ({ where }: any) => {
        const targetKey = where?.addressSnapshot?.equals;
        for (const o of mockState.orders.values()) {
          if (where?.customerId && o.customerId !== where.customerId) continue;
          if (where?.status && o.status !== where.status) continue;
          if (where?.paymentStatus && o.paymentStatus !== where.paymentStatus) continue;
          if (where?.total !== undefined && o.total !== where.total) continue;
          if (targetKey && o.addressSnapshot?.idempotencyKey !== targetKey) continue;
          const payments = Array.from(mockState.payments.values()).filter(
            (p) => p.orderId === o.id && p.status === 'PENDING'
          );
          return { ...o, payments };
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) =>
        Array.from(mockState.orders.values()).filter((o) => {
          if (where?.customerId && o.customerId !== where.customerId) return false;
          if (where?.status?.not && o.status === where.status.not) return false;
          return true;
        })
      ),
      create: vi.fn(async ({ data }: any) => {
        const row = {
          id: `ord_${mockState.orders.size + 1}`,
          ...data,
          items: data.items?.create || [],
          paymentStatus: data.paymentStatus || 'PENDING',
          currency: 'INR',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockState.orders.set(row.id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = mockState.orders.get(where.id);
        if (!existing) throw new Error('Order not found');
        const next = { ...existing, ...data };
        mockState.orders.set(where.id, next);
        return next;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const existing = mockState.orders.get(where.id);
        if (!existing) return { count: 0 };
        if (where.status?.in && !where.status.in.includes(existing.status)) return { count: 0 };
        mockState.orders.set(where.id, { ...existing, ...data });
        return { count: 1 };
      }),
    },
    orderStatusHistory: {
      create: vi.fn(async () => ({ id: 'hist_1' })),
    },
    orderAdjustment: {
      create: vi.fn(async () => ({})),
    },
    payment: {
      create: vi.fn(async ({ data }: any) => {
        const row = { id: `pay_${mockState.payments.size + 1}`, ...data, createdAt: new Date() };
        mockState.payments.set(row.id, row);
        return row;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        for (const p of mockState.payments.values()) {
          if (where?.razorpayOrderId && p.razorpayOrderId === where.razorpayOrderId) {
            const ord = p.orderId ? mockState.orders.get(p.orderId) : null;
            const customer = ord ? mockState.users.get(ord.customerId) : null;
            return {
              ...p,
              order: ord ? { ...ord, customer } : null,
            };
          }
        }
        return null;
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        for (const p of mockState.payments.values()) {
          if (where?.razorpayPaymentId && p.razorpayPaymentId === where.razorpayPaymentId && p.id !== where?.id?.not) {
            return { id: p.id };
          }
        }
        return null;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const p = mockState.payments.get(where.id);
        if (!p) return { count: 0 };
        if (where.status?.in && !where.status.in.includes(p.status)) return { count: 0 };
        mockState.payments.set(where.id, { ...p, ...data });
        return { count: 1 };
      }),
    },
    event: {
      create: vi.fn(async () => ({ id: BigInt(1) })),
    },
    ekoraPointsLedger: {
      findUnique: vi.fn(async () => null),
      findMany: vi.fn(async () => []),
      create: vi.fn(async () => ({ id: BigInt(1) })),
    },
    giftClaim: {
      findFirst: vi.fn(async () => null),
      create: vi.fn(async () => ({ id: BigInt(1) })),
    },
  };
  return { default: db };
});

vi.mock('@/lib/razorpay', async (importOriginal) => {
  const orig = await importOriginal<typeof import('@/lib/razorpay')>();
  return {
    ...orig,
    getRazorpayClient: vi.fn(() => ({
      orders: { create: mockState.razorpayOrdersCreate },
    })),
    razorpay: {
      orders: { create: mockState.razorpayOrdersCreate },
    },
  };
});

vi.mock('@/lib/checkout-config', async (importOriginal) => {
  const orig = await importOriginal<typeof import('@/lib/checkout-config')>();
  return {
    ...orig,
    getActiveCheckoutTiers: vi.fn(async () => orig.FALLBACK_TIERS),
    getCheckoutConfig: vi.fn(async () => orig.FALLBACK_CONFIG),
  };
});

vi.mock('@/lib/checkout-events', () => ({ logCheckoutEvent: vi.fn(async () => {}) }));
vi.mock('@/lib/server-ci', () => ({
  logPaymentAttempt: vi.fn(async () => {}),
  logApiError: vi.fn(async () => {}),
  logPurchase: vi.fn(async () => {}),
  logPaymentFail: vi.fn(async () => {}),
}));
vi.mock('@/lib/leads-server', () => ({
  upsertOrderLead: vi.fn(async () => {}),
  markCustomerLeadsConverted: vi.fn(async () => {}),
  captureAbandonedCheckoutLead: vi.fn(async () => {}),
}));
vi.mock('@/lib/email', () => ({
  ensureAdminNotification: vi.fn(async () => {}),
}));
vi.mock('@/lib/catalog', () => ({
  invalidateCatalogCache: vi.fn(() => {}),
  revalidateCatalogProductPaths: vi.fn(async () => {}),
}));
vi.mock('@/lib/inventory-ledger', () => ({
  InsufficientInventoryError: class InsufficientInventoryError extends Error {},
  reserveInventoryForOrderInTx: vi.fn(async () => 0),
}));

import { requireCustomer } from '@/lib/auth';
import { extractRazorpayErrorInfo, getRazorpayMode, verifyRazorpaySignature } from '@/lib/razorpay';
import { computePricingQuote } from '@/lib/pricing/pricing-engine';
import { FALLBACK_CONFIG, FALLBACK_TIERS } from '@/lib/checkout-config';
import { handlePostAddress, handleGetAccountOrders } from '@/server/api/handlers/account';
import { handleGetCart } from '@/server/api/handlers/cart';
import { handleCreateOrder, handleConfirmPayment } from '@/server/api/handlers/checkout';

const TEST_SECRET = 'rzp_test_secret_unit_test_only_12345';
const TEST_KEY_ID = 'rzp_test_AbCdEf123456';

function resetFixtures() {
  mockState.session = null;
  mockState.products.clear();
  mockState.addresses.clear();
  mockState.orders.clear();
  mockState.payments.clear();
  mockState.users.clear();
  mockState.razorpayOrdersCreate.mockReset();
  mockState.productFindManyError = null;

  process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long!';
  process.env.RAZORPAY_KEY_ID = TEST_KEY_ID;
  process.env.RAZORPAY_KEY_SECRET = TEST_SECRET;

  mockState.users.set('admin-1', {
    id: 'admin-1',
    name: 'Admin User',
    email: 'admin@ekorabazaar.in',
    phone: '9876500001',
    role: 'ADMIN',
  });
  mockState.users.set('seller-1', {
    id: 'seller-1',
    name: 'Seller User',
    email: 'seller@ekorabazaar.in',
    phone: '9876500002',
    role: 'SELLER',
  });
  mockState.users.set('cust-1', {
    id: 'cust-1',
    name: 'Buyer User',
    email: 'buyer@ekorabazaar.in',
    phone: '9876500003',
    role: 'CUSTOMER',
  });

  // Example 1 product: ₹421, 0.065 kg (0.5 kg slab -> Standard ₹90, Total ₹511)
  mockState.products.set('prod-ex1', {
    id: 'prod-ex1',
    title: 'Test Fragrance Sample',
    price: 42100,
    customerPrice: 42100,
    stock: 20,
    status: 'PUBLISHED',
    isActive: true,
    weightKg: 0.065,
    source: 'EKORA_OFFICIAL',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE' },
  });

  // Example 2 products totaling ₹1,658 and 1.735 kg (2 kg slab -> Standard ₹140, Total ₹1,798)
  mockState.products.set('prod-dpg', {
    id: 'prod-dpg',
    title: 'Dipropylene Glycol High Purity Solvent',
    price: 48000,
    customerPrice: 48000,
    stock: 50,
    status: 'PUBLISHED',
    isActive: true,
    weightKg: 0.5,
    source: 'EKORA_OFFICIAL',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE' },
  });
  mockState.products.set('prod-diffuser', {
    id: 'prod-diffuser',
    title: '10ml Frosted Hanging Diffuser Bottle',
    price: 4900,
    customerPrice: 4900,
    stock: 50,
    status: 'PUBLISHED',
    isActive: true,
    weightKg: 0.065,
    source: 'EKORA_OFFICIAL',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE' },
  });
  mockState.products.set('prod-extra', {
    id: 'prod-extra',
    title: 'Extra Fragrance Material',
    price: 64900,
    customerPrice: 64900,
    stock: 50,
    status: 'PUBLISHED',
    isActive: true,
    weightKg: 0.67,
    source: 'EKORA_OFFICIAL',
    seller: { id: 'EKO-OFFICIAL-01', accountStatus: 'ACTIVE' },
  });
}

describe('Checkout Payment & 403 Forbidden Root-Cause Fixes', () => {
  beforeEach(() => {
    resetFixtures();
  });

  describe('1. Role Authorization (Fix for HTTP 403 Forbidden on ADMIN/SELLER checkout)', () => {
    it.each(['CUSTOMER', 'SELLER', 'ADMIN'] as const)(
      'allows authenticated %s to access their own cart, addresses, and orders without 403',
      async (role) => {
        const userId = role === 'ADMIN' ? 'admin-1' : role === 'SELLER' ? 'seller-1' : 'cust-1';
        mockState.session = { userId, role, sellerId: role === 'SELLER' ? 'sel-1' : null };

        const sess = await requireCustomer();
        expect(sess.userId).toBe(userId);

        const cartRes = await handleGetCart(new NextRequest('http://localhost/api/cart'));
        expect(cartRes.status).toBe(200);

        const addrRes = await handlePostAddress(
          new NextRequest('http://localhost/api/addresses', {
            method: 'POST',
            body: JSON.stringify({
              name: 'Test Owner',
              phone: '9876543210',
              line1: '123 Studio Road',
              city: 'Chandigarh',
              state: 'Punjab',
              pincode: '160001',
              country: 'India',
            }),
          })
        );
        expect(addrRes.status).toBe(201);

        const ordersRes = await handleGetAccountOrders(new NextRequest('http://localhost/api/account/orders'));
        expect(ordersRes.status).toBe(200);
      }
    );

    it('rejects unauthenticated requests with 401 Unauthorized', async () => {
      mockState.session = null;
      const addrRes = await handlePostAddress(
        new NextRequest('http://localhost/api/addresses', {
          method: 'POST',
          body: JSON.stringify({
            name: 'Guest',
            phone: '9876543210',
            line1: '123 Road',
            city: 'Delhi',
            state: 'Delhi',
            pincode: '110001',
          }),
        })
      );
      expect(addrRes.status).toBe(401);
    });
  });

  describe('2. Exact Checkout Pricing & Shipping Slab Preservation', () => {
    it('computes Example 1 (₹421 + ₹90 = ₹511) and Express (₹100 -> ₹521) accurately', () => {
      const stdQuote = computePricingQuote({
        items: [{ productId: 'prod-ex1', title: 'Item 1', price: 421, quantity: 1, weightKg: 0.065 }],
        tiers: FALLBACK_TIERS,
        config: FALLBACK_CONFIG,
        shippingMethod: 'STANDARD',
        country: 'India',
      });
      expect(stdQuote.eligibleSubtotal).toBe(421);
      expect(stdQuote.shippingBreakdown.billableWeightKg).toBe(0.5);
      expect(stdQuote.shipping).toBe(90);
      expect(stdQuote.grandTotal).toBe(511);

      const expQuote = computePricingQuote({
        items: [{ productId: 'prod-ex1', title: 'Item 1', price: 421, quantity: 1, weightKg: 0.065 }],
        tiers: FALLBACK_TIERS,
        config: FALLBACK_CONFIG,
        shippingMethod: 'EXPRESS',
        country: 'India',
      });
      expect(expQuote.shipping).toBe(100);
      expect(expQuote.grandTotal).toBe(521);
    });

    it('computes Example 2 (₹1,658 + ₹140 = ₹1,798) and Express (₹400 -> ₹2,058) accurately', () => {
      const stdQuote = computePricingQuote({
        items: [
          { productId: 'prod-dpg', title: 'DPG', price: 480, quantity: 2, weightKg: 0.5 },
          { productId: 'prod-diffuser', title: 'Bottle', price: 49, quantity: 1, weightKg: 0.065 },
          { productId: 'prod-extra', title: 'Extra', price: 649, quantity: 1, weightKg: 0.67 },
        ],
        tiers: FALLBACK_TIERS,
        config: FALLBACK_CONFIG,
        shippingMethod: 'STANDARD',
        country: 'India',
      });
      expect(stdQuote.eligibleSubtotal).toBe(1658);
      expect(stdQuote.shippingBreakdown.totalWeightKg).toBeCloseTo(1.735, 3);
      expect(stdQuote.shippingBreakdown.billableWeightKg).toBe(2);
      expect(stdQuote.shipping).toBe(140);
      expect(stdQuote.grandTotal).toBe(1798);

      const expQuote = computePricingQuote({
        items: [
          { productId: 'prod-dpg', title: 'DPG', price: 480, quantity: 2, weightKg: 0.5 },
          { productId: 'prod-diffuser', title: 'Bottle', price: 49, quantity: 1, weightKg: 0.065 },
          { productId: 'prod-extra', title: 'Extra', price: 649, quantity: 1, weightKg: 0.67 },
        ],
        tiers: FALLBACK_TIERS,
        config: FALLBACK_CONFIG,
        shippingMethod: 'EXPRESS',
        country: 'India',
      });
      expect(expQuote.shipping).toBe(400);
      expect(expQuote.grandTotal).toBe(2058);
    });
  });

  describe('3. End-to-End Razorpay Test Mode Checkout, Idempotency & Error Handling', () => {
    it('creates Razorpay Test Mode order in INR paise, returns public Key ID only, verifies signature, and is idempotent', async () => {
      expect(getRazorpayMode()).toBe('test');
      mockState.session = { userId: 'admin-1', role: 'ADMIN', sellerId: null };
      mockState.addresses.set('addr-admin-1', {
        id: 'addr-admin-1',
        userId: 'admin-1',
        name: 'Admin Tester',
        phone: '9876543210',
        line1: '10 Test Street',
        city: 'Chandigarh',
        state: 'Punjab',
        pincode: '160001',
        country: 'India',
      });

      mockState.razorpayOrdersCreate.mockResolvedValueOnce({
        id: 'order_test_123',
        amount: 51100,
        currency: 'INR',
      });

      const payload = {
        items: [{ productId: 'prod-ex1', quantity: 1 }],
        addressId: 'addr-admin-1',
        customerEmail: 'admin@ekorabazaar.in',
        shippingMethod: 'STANDARD',
        checkoutSessionKey: 'chk_idem_test_1',
      };

      const createRes = await handleCreateOrder(
        new Request('http://localhost/api/checkout/create-order', {
          method: 'POST',
          headers: { 'x-real-ip': '203.0.113.10', 'x-request-id': 'req_test_001' },
          body: JSON.stringify(payload),
        })
      );
      expect(createRes.status).toBe(200);
      const createJson = await createRes.json();

      expect(createJson.success).toBe(true);
      expect(createJson.razorpayOrderId).toBe('order_test_123');
      expect(createJson.razorpayKeyId).toBe(TEST_KEY_ID);
      expect(createJson.currency).toBe('INR');
      expect(createJson.amount).toBe(51100);
      expect(createJson.requestId).toBe('req_test_001');
      // Never expose Key Secret in response
      expect(JSON.stringify(createJson)).not.toContain(TEST_SECRET);

      // Duplicate click with identical session key reuses pending order instead of calling Razorpay again
      const dupRes = await handleCreateOrder(
        new Request('http://localhost/api/checkout/create-order', {
          method: 'POST',
          headers: { 'x-real-ip': '203.0.113.11' },
          body: JSON.stringify(payload),
        })
      );
      expect(dupRes.status).toBe(200);
      const dupJson = await dupRes.json();
      expect(dupJson.reused).toBe(true);
      expect(dupJson.orderId).toBe(createJson.orderId);
      expect(mockState.razorpayOrdersCreate).toHaveBeenCalledTimes(1);

      // Invalid signature rejected; order remains PAYMENT_PENDING
      const badVerify = await handleConfirmPayment(
        new Request('http://localhost/api/checkout/confirm-payment', {
          method: 'POST',
          body: JSON.stringify({
            razorpayOrderId: 'order_test_123',
            razorpayPaymentId: 'pay_test_999',
            razorpaySignature: '0'.repeat(64),
          }),
        })
      );
      expect(badVerify.status).toBe(400);
      expect(mockState.orders.get(createJson.orderId).status).toBe('PAYMENT_PENDING');
      expect(mockState.orders.get(createJson.orderId).paymentStatus).toBe('PENDING');

      // Valid HMAC signature transitions order to PAID and payment to CAPTURED
      const validSig = crypto
        .createHmac('sha256', TEST_SECRET)
        .update('order_test_123|pay_test_999')
        .digest('hex');
      expect(verifyRazorpaySignature('order_test_123', 'pay_test_999', validSig)).toBe(true);

      const goodVerify = await handleConfirmPayment(
        new Request('http://localhost/api/checkout/confirm-payment', {
          method: 'POST',
          body: JSON.stringify({
            razorpayOrderId: 'order_test_123',
            razorpayPaymentId: 'pay_test_999',
            razorpaySignature: validSig,
          }),
        })
      );
      expect(goodVerify.status).toBe(200);
      expect(mockState.orders.get(createJson.orderId).status).toBe('PAID');
      expect(mockState.orders.get(createJson.orderId).paymentStatus).toBe('CAPTURED');

      // Repeated confirmation stays idempotent (200 OK, no duplicate mutation)
      const dupVerify = await handleConfirmPayment(
        new Request('http://localhost/api/checkout/confirm-payment', {
          method: 'POST',
          body: JSON.stringify({
            razorpayOrderId: 'order_test_123',
            razorpayPaymentId: 'pay_test_999',
            razorpaySignature: validSig,
          }),
        })
      );
      expect(dupVerify.status).toBe(200);
      expect(mockState.orders.size).toBe(1);
    });

    it('returns safe 503 for Prisma P2022 schema drift and logs correlation ID without secrets', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const p2022Err: any = new Error('The column `Product.displayAlias` does not exist in the current database.');
      p2022Err.code = 'P2022';
      mockState.productFindManyError = p2022Err;

      const res = await handleCreateOrder(
        new Request('http://localhost/api/checkout/create-order', {
          method: 'POST',
          headers: { 'x-real-ip': '203.0.113.20', 'x-request-id': 'req_p2022_01' },
          body: JSON.stringify({
            items: [{ productId: 'prod-ex1', quantity: 1 }],
            guestAddress: {
              name: 'Guest Buyer',
              email: 'guest@example.com',
              phone: '9876543210',
              line1: '55 Main St',
              city: 'Mumbai',
              state: 'Maharashtra',
              pincode: '400001',
              country: 'India',
            },
          }),
        })
      );
      expect(res.status).toBe(503);
      const json = await res.json();
      expect(json.requestId).toBe('req_p2022_01');
      expect(json.error).toContain('temporarily unavailable');
      expect(JSON.stringify(json)).not.toContain('displayAlias');

      const loggedLine = consoleSpy.mock.calls.map((c) => c.join(' ')).join('\n');
      expect(loggedLine).toContain('req_p2022_01');
      expect(loggedLine).toContain('P2022');
      expect(loggedLine).not.toContain(TEST_SECRET);
      expect(loggedLine).not.toContain('guest@example.com');
      consoleSpy.mockRestore();
    });

    it('returns safe 502 for Razorpay 401 authentication failure and extracts only safe error fields', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const authErr = {
        statusCode: 401,
        error: {
          code: 'BAD_REQUEST_ERROR',
          description: 'Authentication failed',
          reason: 'invalid_key',
        },
        headers: { authorization: 'Basic SECRET_SHOULD_NOT_APPEAR' },
      };
      expect(extractRazorpayErrorInfo(authErr)).toEqual({
        statusCode: 401,
        code: 'BAD_REQUEST_ERROR',
        description: 'Authentication failed',
        reason: 'invalid_key',
        step: null,
        field: null,
      });

      mockState.razorpayOrdersCreate.mockRejectedValueOnce(authErr);
      const res = await handleCreateOrder(
        new Request('http://localhost/api/checkout/create-order', {
          method: 'POST',
          headers: { 'x-real-ip': '203.0.113.21', 'x-request-id': 'req_rzp_401' },
          body: JSON.stringify({
            items: [{ productId: 'prod-ex1', quantity: 1 }],
            guestAddress: {
              name: 'Guest Buyer',
              email: 'private@example.com',
              phone: '9876543210',
              line1: '55 Main St',
              city: 'Mumbai',
              state: 'Maharashtra',
              pincode: '400001',
              country: 'India',
            },
          }),
        })
      );
      expect(res.status).toBe(502);
      const json = await res.json();
      expect(json.requestId).toBe('req_rzp_401');
      expect(json.error).toContain('authentication failed');

      const loggedLine = consoleSpy.mock.calls.map((c) => c.join(' ')).join('\n');
      expect(loggedLine).not.toContain('SECRET_SHOULD_NOT_APPEAR');
      expect(loggedLine).not.toContain('private@example.com');
      consoleSpy.mockRestore();
    });
  });
});
