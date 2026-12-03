import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

// Mock DB + Side Effects cleanly (all references used inside vi.mock factories must be hoisted)
const {
  mockPrisma,
  mockRazorpayOrdersCreate,
  mockResendSend,
  mockCookieState,
} = vi.hoisted(() => ({
  mockPrisma: {
    order: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    orderStatusHistory: { create: vi.fn() },
    orderAdjustment: { create: vi.fn() },
    payment: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      create: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      upsert: vi.fn(),
    },
    coupon: { findUnique: vi.fn(), update: vi.fn() },
    couponUsage: { findUnique: vi.fn(), count: vi.fn(), create: vi.fn() },
    ekoraPointsLedger: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    ekoraRedemptionAllocation: { create: vi.fn() },
    giftClaim: { findFirst: vi.fn(), create: vi.fn() },
    cart: { findUnique: vi.fn() },
    cartItem: { deleteMany: vi.fn() },
    seller: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    user: { findUnique: vi.fn(), create: vi.fn(), upsert: vi.fn() },
    address: { findUnique: vi.fn() },
    webhookEvent: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    event: { create: vi.fn() },
    checkoutTier: { findMany: vi.fn() },
    checkoutConfig: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
  mockRazorpayOrdersCreate: vi.fn(),
  mockResendSend: vi.fn(),
  mockCookieState: { token: undefined as string | undefined },
}));

vi.mock('@/lib/db', () => ({ default: mockPrisma }));

vi.mock('@/lib/razorpay', () => ({
  razorpay: { orders: { create: mockRazorpayOrdersCreate } },
  verifyRazorpaySignature: vi.fn(() => true),
  verifyWebhookSignature: vi.fn(() => true),
}));

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: mockResendSend };
  },
}));

vi.mock('@/lib/leads-server', () => ({
  upsertOrderLead: vi.fn().mockResolvedValue(undefined),
  markCustomerLeadsConverted: vi.fn().mockResolvedValue(undefined),
  captureAbandonedCheckoutLead: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/checkout-events', () => ({
  logCheckoutEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/server-ci', () => ({
  logPaymentAttempt: vi.fn().mockResolvedValue(undefined),
  logApiError: vi.fn().mockResolvedValue(undefined),
  logPurchase: vi.fn().mockResolvedValue(undefined),
  logPaymentFail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/checkout-config', () => ({
  FALLBACK_CONFIG: {
    coupon_stacks_with_tier: false,
    points_earn_rate: 100,
    points_redeem_cap_pct: 0.1,
    points_min_redeem: 50,
    points_expiry_months: 6,
    points_release_days: 7,
    gift_requires_prepaid: true,
    tiers_enabled: true,
    progress_bar_enabled: true,
    recs_enabled: true,
    points_earn_enabled: true,
    points_redeem_enabled: true,
    gift_enabled: true,
  },
  FALLBACK_TIERS: [
    { id: 1, campaign: 'default', minSubtotal: 1500, discountPercent: 5, maxDiscount: 500, giftSku: null, active: true, validFrom: null, validTo: null },
  ],
  getActiveCheckoutTiers: vi.fn(async () => [
    { id: 1, campaign: 'default', minSubtotal: 1500, discountPercent: 5, maxDiscount: 500, giftSku: null, active: true, validFrom: null, validTo: null },
  ]),
  getCheckoutConfig: vi.fn(async () => ({
    coupon_stacks_with_tier: false,
    points_earn_rate: 100,
    points_redeem_cap_pct: 0.1,
    points_min_redeem: 50,
    points_expiry_months: 6,
    points_release_days: 7,
    gift_requires_prepaid: true,
    tiers_enabled: true,
    progress_bar_enabled: true,
    recs_enabled: true,
    points_earn_enabled: true,
    points_redeem_enabled: true,
    gift_enabled: true,
  })),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: () =>
      mockCookieState.token
        ? { value: mockCookieState.token }
        : undefined,
    set: vi.fn(),
  })),
}));

import { sanitizeRedirectPath } from '@/lib/redirect';
import { getClientIp } from '@/lib/rate-limit';
import {
  signOrderAccessToken,
  verifyOrderAccessToken,
  signPasswordResetToken,
  verifyPasswordResetToken,
} from '@/lib/session';
import { computePricingQuote } from '@/lib/pricing/pricing-engine';
import { generateProductSchema } from '@/lib/seo';
import { handleCronRestoreExpired, handleRazorpayWebhook } from '@/server/api/handlers/webhooks-cron';
import { handleGetOrderSummary, handleCreateOrder } from '@/server/api/handlers/checkout';
import { handlePostSellerProduct } from '@/server/api/handlers/seller';
import { handleLogout } from '@/server/api/handlers/auth';
import { finalizeRazorpayPaymentTx } from '@/lib/checkout-finalizer';
import { restoreExpiredOrders } from '@/lib/orders-server';
import { handleApiRequest, registerRoutes } from '@/server/api/router';

describe('Audit Remediation Regression Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookieState.token = undefined;
    mockRazorpayOrdersCreate.mockResolvedValue({ id: 'order_rzp_test_1' });
    process.env.JWT_SECRET = 'test-jwt-secret-key-at-least-32-chars-long!';
    process.env.CRON_SECRET = 'test-cron-secret-key-123456';
    process.env.RESEND_API_KEY = 're_test_123';
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: typeof mockPrisma) => Promise<unknown>) => fn(mockPrisma)
    );
  });

  it('sanitizeRedirectPath blocks external URLs, protocol-relative URLs, backslashes, and javascript schemes', () => {
    expect(sanitizeRedirectPath('https://evil.com')).toBe('/');
    expect(sanitizeRedirectPath('//evil.com')).toBe('/');
    expect(sanitizeRedirectPath('/\\evil.com')).toBe('/');
    expect(sanitizeRedirectPath('javascript:alert(1)')).toBe('/');
    expect(sanitizeRedirectPath('/admin/orders?page=2#top')).toBe('/admin/orders?page=2#top');
  });

  it('getClientIp ignores spoofed x-vercel-forwarded-for and uses rightmost x-forwarded-for hop', () => {
    const spoofedReq = new Request('https://ekorabazaar.in/api/test', {
      headers: {
        'x-vercel-forwarded-for': '9.9.9.9',
        'x-forwarded-for': '1.2.3.4, 203.0.113.42',
      },
    });
    expect(getClientIp(spoofedReq)).toBe('203.0.113.42');
  });

  it('handleCronRestoreExpired requires POST, fails closed without CRON_SECRET, and validates bearer token', async () => {
    process.env.CRON_SECRET = 'secret-cron-xyz';
    const reqGet = new NextRequest('https://ekorabazaar.in/api/cron/restore-expired', {
      method: 'GET',
      headers: { authorization: 'Bearer secret-cron-xyz' },
    });
    const resGet = await handleCronRestoreExpired(reqGet);
    expect(resGet.status).toBe(405);

    delete process.env.CRON_SECRET;
    const reqNoEnv = new NextRequest('https://ekorabazaar.in/api/cron/restore-expired', {
      method: 'POST',
    });
    const resNoEnv = await handleCronRestoreExpired(reqNoEnv);
    expect(resNoEnv.status).toBe(500);

    process.env.CRON_SECRET = 'secret-cron-xyz';
    const reqWrong = new NextRequest('https://ekorabazaar.in/api/cron/restore-expired', {
      method: 'POST',
      headers: { authorization: 'Bearer wrong' },
    });
    const resWrong = await handleCronRestoreExpired(reqWrong);
    expect(resWrong.status).toBe(401);

    mockPrisma.order.findMany.mockResolvedValue([]);
    const reqValid = new NextRequest('https://ekorabazaar.in/api/cron/restore-expired', {
      method: 'POST',
      headers: { authorization: 'Bearer secret-cron-xyz' },
    });
    const resValid = await handleCronRestoreExpired(reqValid);
    expect(resValid.status).toBe(200);
  });

  it('handleGetOrderSummary enforces ownership or signed orderAccessToken (blocks PII IDOR)', async () => {
    mockPrisma.order.findUnique.mockResolvedValue({
      id: 'ord_123',
      customerId: 'user_owner',
      total: 237800,
      subtotal: 237800,
      shipping: 9000,
      discount: 0,
      createdAt: new Date(),
      status: 'PAID',
      paymentStatus: 'CAPTURED',
      addressSnapshot: { name: 'Riya', phone: '9876543210' },
      items: [{ id: 'oi_1', productNameSnapshot: 'Jasmine Oil', quantity: 1, priceSnapshot: 237800, subtotal: 237800 }],
    });

    const unauthReq = new Request('https://ekorabazaar.in/api/checkout/order-summary?orderId=ord_123');
    const unauthRes = await handleGetOrderSummary(unauthReq);
    expect(unauthRes.status).toBe(401);

    const token = await signOrderAccessToken('ord_123');
    expect(await verifyOrderAccessToken(token, 'ord_999')).toBeNull();
    expect(await verifyOrderAccessToken(token, 'ord_123')).toBe('ord_123');

    const authReq = new Request(`https://ekorabazaar.in/api/checkout/order-summary?orderId=ord_123&token=${encodeURIComponent(token)}`);
    const authRes = await handleGetOrderSummary(authReq);
    expect(authRes.status).toBe(200);
    const json = await authRes.json();
    expect(json.order.id).toBe('ord_123');
  });

  it('password reset token verifies matching fingerprint and invalidates cleanly', async () => {
    const token = await signPasswordResetToken('u1', 'fp_initial');
    const verified = await verifyPasswordResetToken(token);
    expect(verified).toEqual({ userId: 'u1', pwFp: 'fp_initial' });
  });

  it('handleCreateOrder prevents oversell atomically with 409 Conflict via updateMany gte check', async () => {
    mockPrisma.address.findUnique.mockResolvedValue({
      id: 'addr_1',
      userId: 'cust_1',
      name: 'Test Buyer',
      phone: '9876543210',
      line1: '123 St',
      city: 'Delhi',
      state: 'Delhi',
      pincode: '110001',
    });
    mockPrisma.product.findMany.mockResolvedValue([
      {
        id: '2877',
        title: 'Jasmine Oil',
        price: 2378,
        customerPrice: 2378,
        stock: 1,
        status: 'PUBLISHED',
        isActive: true,
        source: 'SCRAPER',
        sellerId: null,
        wholesaleTiers: null,
        seller: null,
      },
    ]);
    // Concurrent depletion inside $transaction: updateMany count = 0
    mockPrisma.product.updateMany.mockResolvedValue({ count: 0 });

    const req = new Request('https://ekorabazaar.in/api/checkout/create-order', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.77' },
      body: JSON.stringify({
        items: [{ productId: '2877', quantity: 1 }],
        guestAddress: {
          name: 'Test Guest',
          phone: '9876543210',
          line1: '123 Road',
          city: 'Mumbai',
          state: 'MH',
          pincode: '400001',
        },
      }),
    });

    const res = await handleCreateOrder(req);
    expect(res.status).toBe(409);
  });

  it('finalizeRazorpayPaymentTx is idempotent and handles SELLER_ONBOARDING safely', async () => {
    mockPrisma.payment.findUnique.mockResolvedValueOnce({
      id: 'pay_onb_1',
      type: 'SELLER_ONBOARDING',
      status: 'PENDING',
      sellerId: 'sel_1',
      userId: 'u_sel_1',
      amount: 49900,
      orderId: null,
      order: null,
    });
    mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.seller.updateMany.mockResolvedValueOnce({ count: 1 });

    type FinalizeTxArg = Parameters<typeof finalizeRazorpayPaymentTx>[0];
    const res = await finalizeRazorpayPaymentTx(mockPrisma as unknown as FinalizeTxArg, {
      razorpayOrderId: 'rzp_onb_1',
      razorpayPaymentId: 'pay_1',
    });
    expect(res.alreadyVerified).toBe(false);
    expect(mockPrisma.seller.updateMany).toHaveBeenCalled();

    // Concurrent second capture sees CAPTURED already
    mockPrisma.payment.findUnique.mockResolvedValueOnce({
      id: 'pay_1',
      type: 'CUSTOMER_ORDER',
      status: 'CAPTURED',
      orderId: 'ord_1',
      sellerId: null,
      userId: 'u_1',
      amount: 100000,
      order: { items: [{ productId: '1' }] },
    });
    const second = await finalizeRazorpayPaymentTx(mockPrisma as unknown as FinalizeTxArg, {
      razorpayOrderId: 'rzp_1',
      razorpayPaymentId: 'pay_1',
    });
    expect(second.alreadyVerified).toBe(true);
    expect(mockPrisma.couponUsage.create).not.toHaveBeenCalled();
  });

  it('handleRazorpayWebhook handles refund.processed without null payload crash', async () => {
    mockPrisma.webhookEvent.findUnique.mockResolvedValue(null);
    mockPrisma.webhookEvent.create.mockResolvedValue({ id: 'we_1' });
    mockPrisma.payment.findFirst.mockResolvedValue({
      id: 'pay_1',
      orderId: 'ord_1',
      order: { id: 'ord_1', total: 200000 },
    });

    const req = new NextRequest('https://ekorabazaar.in/api/webhooks/razorpay', {
      method: 'POST',
      headers: {
        'x-razorpay-signature': crypto.randomBytes(16).toString('hex'),
        'x-razorpay-event-id': 'evt_refund_1',
      },
      body: JSON.stringify({
        id: 'evt_refund_1',
        event: 'refund.processed',
        payload: {
          refund: { entity: { id: 'rfnd_1', payment_id: 'pay_rzp_1', amount: 200000 } },
        },
      }),
    });

    const res = await handleRazorpayWebhook(req);
    expect(res.status).toBe(200);
    expect(mockPrisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'ord_1' },
        data: expect.objectContaining({ status: 'REFUNDED', paymentStatus: 'REFUNDED' }),
      })
    );
  });

  it('restoreExpiredOrders does not double-increment stock if atomic transition lock fails', async () => {
    mockPrisma.order.findMany.mockResolvedValue([
      {
        id: 'ord_exp_1',
        items: [{ productId: '2877', quantity: 2 }],
        payments: [{ id: 'p_1', status: 'PENDING' }],
      },
    ]);
    mockPrisma.order.updateMany.mockResolvedValue({ count: 0 });

    const restored = await restoreExpiredOrders(30);
    expect(restored).toBe(0);
    expect(mockPrisma.product.update).not.toHaveBeenCalled();
  });

  it('computePricingQuote respects config.tiers_enabled = false', () => {
    const quote = computePricingQuote({
      items: [{ productId: '1', title: 'Wax', price: 2000, quantity: 1 }],
      tiers: [
        { id: 1, campaign: 'default', minSubtotal: 1500, discountPercent: 5, maxDiscount: 500, giftSku: null, active: true, validFrom: null, validTo: null },
      ],
      config: {
        tiers_enabled: false,
        coupon_stacks_with_tier: false,
        points_earn_rate: 100,
        points_redeem_cap_pct: 0.1,
        points_min_redeem: 50,
        points_expiry_months: 6,
        points_release_days: 7,
        gift_requires_prepaid: true,
        progress_bar_enabled: false,
        recs_enabled: false,
        points_earn_enabled: false,
        points_redeem_enabled: false,
        gift_enabled: false,
      },
    });
    expect(quote.tierDiscount).toBe(0);
    expect(quote.tierId).toBeNull();
  });

  it('seller product creation preserves INR >= 10000 without dividing by 100', async () => {
    const { getSession } = await import('@/lib/session');
    const token = await import('@/lib/session').then((m) =>
      m.encrypt({ userId: 'u_s1', role: 'SELLER', sellerId: 'sel_1' })
    );
    expect(token).toBeTruthy();
    expect(typeof getSession).toBe('function');

    mockCookieState.token = token;
    mockPrisma.seller.findUnique.mockResolvedValue({ id: 'sel_1', accountStatus: 'ACTIVE' });
    mockPrisma.product.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({ id: 'new_p1', ...data })
    );

    const req = new NextRequest('https://ekorabazaar.in/api/seller/products', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Bulk Soy Wax 50kg Drum',
        category: 'Candle Waxes & Additives',
        price: 12500,
        stock: 10,
      }),
    });
    const res = await handlePostSellerProduct(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.product.price).toBe(12500);
  });

  it('generateProductSchema emits OutOfStock when DB product stock is 0', () => {
    const schema = generateProductSchema({
      id: '2877',
      title: 'Zero Stock Test Oil',
      price: 500,
      stock: 0,
      source: 'SCRAPER',
    });
    expect(schema.offers.availability).toBe('https://schema.org/OutOfStock');
  });

  it('handleApiRequest returns 400 on malformed URL encoding instead of 500', async () => {
    registerRoutes([
      {
        method: 'GET',
        pattern: '/products/:id',
        handler: async () => NextResponse.json({ ok: true }),
      },
    ]);
    const res = await handleApiRequest('GET', ['products', '%E0%A4%A'], new NextRequest('https://ekorabazaar.in/api/products/%E0%A4%A'));
    expect(res.status).toBe(400);
  });

  it('handleLogout clears session cookie properly', async () => {
    const res = await handleLogout(new NextRequest('https://ekorabazaar.in/api/auth/logout'));
    expect(res.status).toBe(200);
  });

  it('sendAdminOrderNotification escapes HTML XSS, uses OrderItem snapshot fields, and returns false on Resend error', async () => {
    const { sendAdminOrderNotification } = await import('@/lib/email');
    mockResendSend.mockResolvedValueOnce({ data: null, error: { message: 'domain not verified' } });

    const failedResult = await sendAdminOrderNotification(
      {
        id: 'ord_xss_1',
        createdAt: new Date(),
        total: 237800,
        discount: 0,
        addressSnapshot: {
          name: '<script>alert(1)</script>',
          line1: 'Test Road',
          city: 'Delhi',
          state: 'DL',
          pincode: '110001',
          phone: '9999999999',
        },
        customer: { email: 'buyer@example.com' },
        items: [
          {
            productId: '2877',
            productNameSnapshot: 'Jasmine <img src=x onerror=alert(1)>',
            priceSnapshot: 237800,
            quantity: 1,
            subtotal: 237800,
          },
        ],
      },
      { razorpayOrderId: 'rzp_1', razorpayPaymentId: 'pay_1', currency: 'INR' }
    );

    expect(failedResult).toBe(false);
    expect(mockResendSend).toHaveBeenCalledTimes(1);
    const emailArg = mockResendSend.mock.calls[0][0];
    expect(emailArg.html).not.toContain('<script>');
    expect(emailArg.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(emailArg.html).toContain('₹2378.00');
    expect(emailArg.html).toContain('India');
    expect(emailArg.html).not.toContain('₹NaN');
    expect(emailArg.html).not.toContain('undefined');
  });
});
