import prisma from '@/lib/db';
import { calculateItemPricePaise } from '@/lib/pricing';
import { LeadSource, LeadStatus, OrderStatus, PaymentStatus, Prisma } from '@prisma/client';

export const CONFIRMED_ORDER_STATUSES: OrderStatus[] = [
  OrderStatus.PAID,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.IN_TRANSIT,
  OrderStatus.DELIVERED,
  OrderStatus.REFUND_INITIATED,
  OrderStatus.REFUNDED,
];

export const PAID_PAYMENT_STATUSES: PaymentStatus[] = [
  PaymentStatus.CAPTURED,
  PaymentStatus.REFUNDED,
];

export const CONFIRMED_ORDER_WHERE: Prisma.OrderWhereInput = {
  status: { in: CONFIRMED_ORDER_STATUSES },
  OR: [
    { paymentStatus: { in: PAID_PAYMENT_STATUSES } },
    { payments: { some: { status: { in: PAID_PAYMENT_STATUSES } } } },
  ],
};

export function normalizePhoneDigits(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

export function phoneMatchVariants(phone: string | null | undefined): string[] {
  if (!phone || !String(phone).trim()) return [];
  const trimmed = String(phone).trim();
  const digits = trimmed.replace(/\D/g, '');
  const variants = new Set<string>([trimmed]);
  if (digits) {
    variants.add(digits);
    if (digits.length >= 10) {
      const last10 = digits.slice(-10);
      variants.add(last10);
      variants.add(`+91${last10}`);
      variants.add(`91${last10}`);
      variants.add(`0${last10}`);
    }
  }
  return Array.from(variants);
}

export function isRealCustomerEmail(email: string | null | undefined): email is string {
  if (!email) return false;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return false;
  if (trimmed.startsWith('guest_') && trimmed.endsWith('@guest.ekorabazaar.local')) return false;
  if (trimmed.startsWith('guest_') && trimmed.endsWith('@ekorabazaar.in')) return false;
  return true;
}

export function hasSuccessfulPayment(order: {
  status?: OrderStatus | string | null;
  paymentStatus?: PaymentStatus | string | null;
  payments?: Array<{ status?: PaymentStatus | string | null; razorpayPaymentId?: string | null }> | null;
}): boolean {
  if (
    order.paymentStatus === PaymentStatus.CAPTURED ||
    order.paymentStatus === PaymentStatus.REFUNDED
  ) {
    return true;
  }
  if (Array.isArray(order.payments)) {
    if (
      order.payments.some(
        (p) => p.status === PaymentStatus.CAPTURED || p.status === PaymentStatus.REFUNDED
      )
    ) {
      return true;
    }
  }
  if (order.status && CONFIRMED_ORDER_STATUSES.includes(order.status as OrderStatus)) {
    return true;
  }
  return false;
}

export function isConfirmedOrder(order: {
  status: OrderStatus | string;
  paymentStatus: PaymentStatus | string;
  payments?: Array<{ status: PaymentStatus | string }>;
}): boolean {
  if (!CONFIRMED_ORDER_STATUSES.includes(order.status as OrderStatus)) {
    return false;
  }
  if (
    order.paymentStatus === PaymentStatus.CAPTURED ||
    order.paymentStatus === PaymentStatus.REFUNDED
  ) {
    return true;
  }
  if (Array.isArray(order.payments)) {
    return order.payments.some(
      (p) => p.status === PaymentStatus.CAPTURED || p.status === PaymentStatus.REFUNDED
    );
  }
  return false;
}

export function buildOrderLeadReason(order: {
  status: OrderStatus | string;
  paymentStatus?: PaymentStatus | string | null;
  cancellationReason?: string | null;
  payments?: Array<{ status?: PaymentStatus | string | null; failureReason?: string | null }> | null;
}): string {
  const latestPayment = order.payments?.[0];
  const isRefunded =
    order.paymentStatus === PaymentStatus.REFUNDED ||
    latestPayment?.status === PaymentStatus.REFUNDED;
  const isCaptured =
    order.paymentStatus === PaymentStatus.CAPTURED ||
    latestPayment?.status === PaymentStatus.CAPTURED;

  if (order.status === OrderStatus.CANCELLED) {
    const baseReason = order.cancellationReason?.trim() || 'Order cancelled';
    if (isRefunded) {
      return `${baseReason} (Payment refunded)`;
    }
    if (isCaptured) {
      return `${baseReason} (Payment captured — refund/review preserved)`;
    }
    return order.cancellationReason || latestPayment?.failureReason || 'Order cancelled';
  }

  return (
    order.cancellationReason ||
    latestPayment?.failureReason ||
    (latestPayment?.status === PaymentStatus.FAILED
      ? 'Payment failed'
      : 'Incomplete checkout (payment pending)')
  );
}

function extractOrderContactInfo(order: {
  customerId?: string | null;
  addressSnapshot?: unknown;
  customer?: { email?: string | null; name?: string | null; phone?: string | null } | null;
}) {
  const snap = (order.addressSnapshot as Record<string, string | undefined> | null) || null;
  const rawEmail = order.customer?.email || snap?.email || null;
  const customerEmail =
    rawEmail && rawEmail.startsWith('guest_') && snap?.email
      ? String(snap.email)
      : isRealCustomerEmail(rawEmail)
      ? rawEmail
      : null;
  const customerName = snap?.name || snap?.fullName || order.customer?.name || null;
  const customerPhone = snap?.phone || order.customer?.phone || null;
  return { customerEmail, customerName, customerPhone, snap };
}

export async function markCustomerLeadsConverted(params: {
  orderId: string;
  customerId?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  checkoutSessionKey?: string | null;
}) {
  const { orderId, checkoutSessionKey } = params;
  let { customerId, customerEmail, customerPhone } = params;
  const now = new Date();

  try {
    // Resolve authoritative order contact details if missing (critical for guest orders!)
    if (orderId && (!customerEmail || !customerPhone || !customerId)) {
      const orderRecord = await prisma.order
        .findUnique({
          where: { id: orderId },
          select: {
            customerId: true,
            addressSnapshot: true,
            customer: { select: { email: true, phone: true } },
          },
        })
        .catch(() => null);
      if (orderRecord) {
        customerId = customerId || orderRecord.customerId;
        const extracted = extractOrderContactInfo(orderRecord);
        customerEmail = customerEmail || extracted.customerEmail;
        customerPhone = customerPhone || extracted.customerPhone;
      }
    }

    // 1. Mark the lead directly associated with this order as CONVERTED (regardless of NEW/CONTACTED)
    await prisma.lead.updateMany({
      where: {
        status: { in: [LeadStatus.NEW, LeadStatus.CONTACTED] },
        OR: [{ orderId }, { dedupeKey: `order:${orderId}` }],
      },
      data: {
        status: LeadStatus.CONVERTED,
        convertedOrderId: orderId,
        convertedAt: now,
        lastActivityAt: now,
      },
    });

    // 2. Mark any other open leads for the same customer (cart abandon, checkout abandon, previous incomplete checkout) as CONVERTED
    const orClauses: Prisma.LeadWhereInput[] = [];
    if (customerId && !customerId.startsWith('guest_')) {
      orClauses.push({ customerId });
      orClauses.push({ dedupeKey: `checkout:user_${customerId}` });
    }
    if (isRealCustomerEmail(customerEmail)) {
      const trimmedEmail = customerEmail.trim();
      orClauses.push({ customerEmail: trimmedEmail });
      orClauses.push({ customerEmail: { equals: trimmedEmail, mode: 'insensitive' } });
    }
    const phoneVariants = phoneMatchVariants(customerPhone);
    if (phoneVariants.length > 0) {
      orClauses.push({ customerPhone: { in: phoneVariants } });
      for (const variant of phoneVariants) {
        orClauses.push({ customerPhone: variant });
        orClauses.push({ dedupeKey: `checkout:phone_${variant}` });
      }
    }
    if (checkoutSessionKey && checkoutSessionKey.trim()) {
      const trimmedKey = checkoutSessionKey.trim();
      orClauses.push({ dedupeKey: `checkout:${trimmedKey}` });
      if (!trimmedKey.startsWith('anon_')) {
        orClauses.push({ dedupeKey: `checkout:anon_${trimmedKey}` });
      }
    }

    if (orClauses.length > 0) {
      await prisma.lead.updateMany({
        where: {
          status: { in: [LeadStatus.NEW, LeadStatus.CONTACTED] },
          OR: orClauses,
        },
        data: {
          status: LeadStatus.CONVERTED,
          convertedOrderId: orderId,
          convertedAt: now,
          lastActivityAt: now,
        },
      });
    }
  } catch (err) {
    console.error('Failed to mark customer leads converted:', err);
  }
}

export async function upsertOrderLead(
  orderId: string,
  options?: { checkoutSessionKey?: string | null }
) {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        customer: { select: { id: true, name: true, email: true, phone: true } },
        payments: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!order || order.isSynthetic) return null;

    const { customerEmail, customerName, customerPhone } = extractOrderContactInfo(order);

    // Successfully paid / confirmed non-cancelled orders must NEVER become Incomplete/Abandoned leads
    if (
      isConfirmedOrder(order) ||
      (order.status !== OrderStatus.CANCELLED && hasSuccessfulPayment(order))
    ) {
      await markCustomerLeadsConverted({
        orderId: order.id,
        customerId: order.customerId,
        customerEmail,
        customerPhone,
        checkoutSessionKey: options?.checkoutSessionKey,
      });
      return null;
    }

    const source =
      order.status === OrderStatus.CANCELLED
        ? LeadSource.CANCELLED_ORDER
        : LeadSource.INCOMPLETE_CHECKOUT;

    const reason = buildOrderLeadReason(order);

    const itemsSnapshot = order.items.map((item) => ({
      productId: item.productId,
      productName: item.productNameSnapshot,
      quantity: item.quantity,
      unitPricePaise: item.priceSnapshot,
      subtotalPaise: item.subtotal,
    }));

    const dedupeKey = `order:${order.id}`;

    const existing = await prisma.lead.findUnique({
      where: { dedupeKey },
      select: { id: true, status: true, convertedOrderId: true },
    });

    if (existing) {
      const shouldReopenCancelled =
        order.status === OrderStatus.CANCELLED &&
        existing.status === LeadStatus.CONVERTED &&
        existing.convertedOrderId === order.id;

      return await prisma.lead.update({
        where: { dedupeKey },
        data: {
          source,
          ...(shouldReopenCancelled
            ? {
                status: LeadStatus.NEW,
                convertedOrderId: null,
                convertedAt: null,
              }
            : {}),
          customerId: order.customerId,
          orderId: order.id,
          customerName,
          customerEmail,
          customerPhone,
          itemsSnapshot,
          orderValue: order.total,
          currency: order.currency,
          reason,
          lastActivityAt: order.updatedAt,
        },
      });
    }

    // If a pre-order ABANDONED_CHECKOUT lead was captured from the SAME checkout session
    // (or within 15 min for the same customer/phone & exact orderValue before clicking Pay),
    // promote that single checkout attempt into `order:<order.id>` so we do not create duplicate leads.
    const sameAttemptOrClauses: Prisma.LeadWhereInput[] = [];
    const sessionKeyDedupeMatches: Prisma.LeadWhereInput[] = [];
    if (options?.checkoutSessionKey && options.checkoutSessionKey.trim()) {
      const trimmedKey = options.checkoutSessionKey.trim();
      sessionKeyDedupeMatches.push({ dedupeKey: `checkout:${trimmedKey}` });
      if (!trimmedKey.startsWith('anon_')) {
        sessionKeyDedupeMatches.push({ dedupeKey: `checkout:anon_${trimmedKey}` });
      }
      sameAttemptOrClauses.push(...sessionKeyDedupeMatches);
    }
    const phoneVariants = phoneMatchVariants(customerPhone);
    if (phoneVariants.length > 0) {
      sameAttemptOrClauses.push({ customerPhone: { in: phoneVariants } });
    }
    if (order.customerId && !order.customerId.startsWith('guest_')) {
      sameAttemptOrClauses.push({ customerId: order.customerId });
      sessionKeyDedupeMatches.push({ dedupeKey: `checkout:user_${order.customerId}` });
    }

    if (sameAttemptOrClauses.length > 0) {
      const recentWindowStart = new Date(order.createdAt.getTime() - 15 * 60 * 1000);
      const sameAttemptAbandon = await prisma.lead
        .findFirst({
          where: {
            source: LeadSource.ABANDONED_CHECKOUT,
            status: LeadStatus.NEW,
            orderId: null,
            convertedOrderId: null,
            createdAt: { gte: recentWindowStart },
            ...(sessionKeyDedupeMatches.length > 0
              ? {
                  OR: [
                    ...sessionKeyDedupeMatches,
                    { orderValue: order.total, OR: sameAttemptOrClauses },
                  ],
                }
              : {
                  orderValue: order.total,
                  OR: sameAttemptOrClauses,
                }),
          },
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        })
        .catch(() => null);

      if (sameAttemptAbandon) {
        return await prisma.lead.update({
          where: { id: sameAttemptAbandon.id },
          data: {
            dedupeKey,
            source,
            customerId: order.customerId,
            orderId: order.id,
            customerName,
            customerEmail,
            customerPhone,
            itemsSnapshot,
            orderValue: order.total,
            currency: order.currency,
            reason,
            lastActivityAt: order.updatedAt,
          },
        });
      }
    }

    return await prisma.lead.create({
      data: {
        dedupeKey,
        source,
        status: LeadStatus.NEW,
        customerId: order.customerId,
        orderId: order.id,
        convertedOrderId: null,
        customerName,
        customerEmail,
        customerPhone,
        itemsSnapshot,
        orderValue: order.total,
        currency: order.currency,
        reason,
        lastActivityAt: order.updatedAt,
        createdAt: order.createdAt,
      },
    });
  } catch (err) {
    console.error('upsertOrderLead error:', err);
    return null;
  }
}

export async function captureAbandonedCheckoutLead(params: {
  sessionKey: string;
  customerId?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    unitPricePaise: number;
    subtotalPaise: number;
  }>;
  orderValuePaise: number;
  reason?: string;
}) {
  try {
    const cleanEmail = isRealCustomerEmail(params.customerEmail) ? params.customerEmail.trim() : null;
    const phoneVariants = phoneMatchVariants(params.customerPhone);
    const normalizedPhone = normalizePhoneDigits(params.customerPhone);
    const normalizedSessionKey =
      params.sessionKey.startsWith('phone_') && normalizedPhone
        ? `phone_${normalizedPhone}`
        : params.sessionKey;

    // 1. Do not create an abandoned lead if this customer already completed a confirmed/paid order recently
    //    or already has an active checkout order created in the last 15 minutes for this attempt.
    const recentOrderCheckClauses: Prisma.OrderWhereInput[] = [];
    if (params.customerId && !params.customerId.startsWith('guest_')) {
      recentOrderCheckClauses.push({ customerId: params.customerId });
    }
    if (cleanEmail) {
      recentOrderCheckClauses.push({
        customer: { email: { equals: cleanEmail, mode: 'insensitive' } },
      });
    }
    if (phoneVariants.length > 0) {
      recentOrderCheckClauses.push({
        customer: { phone: { in: phoneVariants } },
      });
    }

    if (recentOrderCheckClauses.length > 0) {
      const recentWindow = new Date(Date.now() - 30 * 60 * 1000);
      const targetOrderValue = Math.max(0, Math.round(params.orderValuePaise));
      const matchingRecentOrders = await prisma.order
        .findMany({
          where: {
            isSynthetic: false,
            createdAt: { gte: recentWindow },
            OR: recentOrderCheckClauses,
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            customerId: true,
            status: true,
            paymentStatus: true,
            total: true,
            addressSnapshot: true,
            customer: { select: { email: true, phone: true } },
          },
        })
        .catch(() => []);

      const hasMatchingOrder = (matchingRecentOrders || []).some((ord) => {
        const contact = extractOrderContactInfo(ord);
        const matchesCustomer =
          (params.customerId && !params.customerId.startsWith('guest_') && ord.customerId === params.customerId) ||
          (cleanEmail && contact.customerEmail?.trim().toLowerCase() === cleanEmail.toLowerCase()) ||
          (normalizedPhone && normalizePhoneDigits(contact.customerPhone) === normalizedPhone);
        if (!matchesCustomer) return false;

        if (
          ord.status !== OrderStatus.CANCELLED &&
          (CONFIRMED_ORDER_STATUSES.includes(ord.status) ||
            ord.paymentStatus === PaymentStatus.CAPTURED ||
            ord.paymentStatus === PaymentStatus.REFUNDED)
        ) {
          return true;
        }
        return ord.status === OrderStatus.PAYMENT_PENDING && ord.total === targetOrderValue;
      });

      if (hasMatchingOrder) {
        return null;
      }
    }

    let dedupeKey = `checkout:${normalizedSessionKey}`;
    const existing = await prisma.lead.findUnique({
      where: { dedupeKey },
      select: { id: true, status: true, orderId: true, createdAt: true, orderValue: true },
    });

    if (existing) {
      if (existing.status === LeadStatus.CONVERTED || existing.orderId) {
        // Previous attempt converted or progressed to an order; preserve historical lead and record new genuine attempt separately
        dedupeKey = `checkout:${normalizedSessionKey}:${Date.now()}`;
      } else {
        const ageMs = Date.now() - new Date(existing.createdAt).getTime();
        if (ageMs > 60 * 60 * 1000 && existing.orderValue !== Math.max(0, Math.round(params.orderValuePaise))) {
          dedupeKey = `checkout:${normalizedSessionKey}:${Date.now()}`;
        }
      }
    }

    return await prisma.lead.upsert({
      where: { dedupeKey },
      create: {
        dedupeKey,
        source: LeadSource.ABANDONED_CHECKOUT,
        status: LeadStatus.NEW,
        customerId: params.customerId || null,
        orderId: null,
        convertedOrderId: null,
        customerName: params.customerName || null,
        customerEmail: cleanEmail,
        customerPhone: params.customerPhone || null,
        itemsSnapshot: params.items,
        orderValue: Math.max(0, Math.round(params.orderValuePaise)),
        currency: 'INR',
        reason: params.reason || 'Abandoned checkout before payment initiation',
        lastActivityAt: new Date(),
      },
      update: {
        customerId: params.customerId || undefined,
        customerName: params.customerName || undefined,
        customerEmail: cleanEmail || undefined,
        customerPhone: params.customerPhone || undefined,
        itemsSnapshot: params.items,
        orderValue: Math.max(0, Math.round(params.orderValuePaise)),
        reason: params.reason || 'Abandoned checkout before payment initiation',
        lastActivityAt: new Date(),
      },
    });
  } catch (err) {
    console.error('captureAbandonedCheckoutLead error:', err);
    return null;
  }
}

let lastLeadSyncAt = 0;
let inflightLeadSync: Promise<void> | null = null;

export async function syncLeadsFromExistingData(
  options?: boolean | { force?: boolean; reconcileWithRazorpay?: boolean }
): Promise<void> {
  const force = typeof options === 'boolean' ? options : Boolean(options?.force);
  const reconcileWithRazorpay =
    typeof options === 'boolean' ? options : Boolean(options?.reconcileWithRazorpay);

  const now = Date.now();
  if (!force && now - lastLeadSyncAt < 30_000) {
    return;
  }
  if (inflightLeadSync) {
    return inflightLeadSync;
  }
  lastLeadSyncAt = now;

  inflightLeadSync = (async () => {
    try {
      // 0. Optionally reconcile pending Razorpay orders first so missed webhooks / UPI-intent completions
      //    are marked PAID/CAPTURED before syncing leads (explicit POST/cron sync only).
      if (reconcileWithRazorpay) {
        try {
          const { reconcilePendingOrdersWithRazorpay } = await import('@/lib/razorpay-reconcile');
          await reconcilePendingOrdersWithRazorpay({ limit: 15, force });
        } catch (reconcileErr) {
          console.warn('syncLeadsFromExistingData reconcile skipped:', reconcileErr);
        }
      }

    // 1. Sync unconfirmed/cancelled orders into Lead
    const unconfirmedOrders = await prisma.order.findMany({
      where: {
        isSynthetic: false,
        NOT: CONFIRMED_ORDER_WHERE,
      },
      include: {
        items: true,
        customer: { select: { id: true, name: true, email: true, phone: true } },
        payments: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 250,
    });

    for (const order of unconfirmedOrders) {
      const { customerEmail, customerName, customerPhone } = extractOrderContactInfo(order);

      // Heal out-of-sync orders that already have a CAPTURED/REFUNDED payment in DB
      if (order.status !== OrderStatus.CANCELLED && hasSuccessfulPayment(order)) {
        const latestPaid = order.payments?.find(
          (p) => p.status === PaymentStatus.CAPTURED || p.status === PaymentStatus.REFUNDED
        );
        const healedStatus =
          latestPaid?.status === PaymentStatus.REFUNDED ||
          order.paymentStatus === PaymentStatus.REFUNDED
            ? OrderStatus.REFUNDED
            : OrderStatus.PAID;
        await prisma.order
          .update({
            where: { id: order.id },
            data: {
              status: healedStatus,
              paymentStatus:
                healedStatus === OrderStatus.REFUNDED
                  ? PaymentStatus.REFUNDED
                  : PaymentStatus.CAPTURED,
            },
          })
          .catch(() => {});
        await markCustomerLeadsConverted({
          orderId: order.id,
          customerId: order.customerId,
          customerEmail,
          customerPhone,
        });
        continue;
      }

      const source =
        order.status === OrderStatus.CANCELLED
          ? LeadSource.CANCELLED_ORDER
          : LeadSource.INCOMPLETE_CHECKOUT;
      const reason = buildOrderLeadReason(order);
      const itemsSnapshot = order.items.map((item) => ({
        productId: item.productId,
        productName: item.productNameSnapshot,
        quantity: item.quantity,
        unitPricePaise: item.priceSnapshot,
        subtotalPaise: item.subtotal,
      }));
      const dedupeKey = `order:${order.id}`;

      const existingLead = await prisma.lead
        .findUnique({
          where: { dedupeKey },
          select: { id: true, status: true, convertedOrderId: true },
        })
        .catch(() => null);

      const shouldReopenCancelled =
        order.status === OrderStatus.CANCELLED &&
        existingLead?.status === LeadStatus.CONVERTED &&
        existingLead?.convertedOrderId === order.id;

      await prisma.lead.upsert({
        where: { dedupeKey },
        create: {
          dedupeKey,
          source,
          status: LeadStatus.NEW,
          customerId: order.customerId,
          orderId: order.id,
          customerName,
          customerEmail,
          customerPhone,
          itemsSnapshot,
          orderValue: order.total,
          currency: order.currency,
          reason,
          lastActivityAt: order.updatedAt,
          createdAt: order.createdAt,
        },
        update: {
          source,
          ...(shouldReopenCancelled
            ? {
                status: LeadStatus.NEW,
                convertedOrderId: null,
                convertedAt: null,
              }
            : {}),
          customerName,
          customerEmail,
          customerPhone,
          itemsSnapshot,
          orderValue: order.total,
          reason,
          lastActivityAt: order.updatedAt,
        },
      });
    }

    // 2. Reconcile any existing open INCOMPLETE_CHECKOUT / ABANDONED_CHECKOUT leads
    //    that belong to customers who already have a confirmed/paid order (including guest phone matches!)
    const openLeads = await prisma.lead
      .findMany({
        where: {
          source: { in: [LeadSource.INCOMPLETE_CHECKOUT, LeadSource.ABANDONED_CHECKOUT] },
          status: { in: [LeadStatus.NEW, LeadStatus.CONTACTED] },
        },
        orderBy: { createdAt: 'desc' },
        take: 250,
      })
      .catch(() => []);

    if (openLeads.length > 0) {
      const confirmedOrders = await prisma.order
        .findMany({
          where: {
            isSynthetic: false,
            OR: [
              CONFIRMED_ORDER_WHERE,
              {
                status: { not: OrderStatus.CANCELLED },
                paymentStatus: { in: PAID_PAYMENT_STATUSES },
              },
            ],
          },
          select: {
            id: true,
            customerId: true,
            createdAt: true,
            addressSnapshot: true,
            customer: { select: { email: true, phone: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 250,
        })
        .catch(() => []);

      for (const lead of openLeads) {
        if (lead.source !== LeadSource.INCOMPLETE_CHECKOUT && lead.source !== LeadSource.ABANDONED_CHECKOUT) {
          continue;
        }
        if (lead.status !== LeadStatus.NEW && lead.status !== LeadStatus.CONTACTED) {
          continue;
        }

        const leadPhoneDigits = normalizePhoneDigits(lead.customerPhone);
        const leadEmailLower = isRealCustomerEmail(lead.customerEmail)
          ? lead.customerEmail.trim().toLowerCase()
          : '';
        const leadWindowCutoff = new Date(
          new Date(lead.createdAt || Date.now()).getTime() - 5 * 60 * 1000
        );

        const matchedOrder = confirmedOrders.find((ord) => {
          if (lead.orderId && ord.id === lead.orderId) return true;
          if (new Date(ord.createdAt) < leadWindowCutoff) return false;
          if (
            lead.customerId &&
            !lead.customerId.startsWith('guest_') &&
            ord.customerId === lead.customerId
          ) {
            return true;
          }
          const ordContact = extractOrderContactInfo(ord);
          if (
            leadEmailLower &&
            ordContact.customerEmail &&
            ordContact.customerEmail.trim().toLowerCase() === leadEmailLower
          ) {
            return true;
          }
          const ordPhoneDigits = normalizePhoneDigits(ordContact.customerPhone);
          if (leadPhoneDigits && ordPhoneDigits && leadPhoneDigits === ordPhoneDigits) {
            return true;
          }
          return false;
        });

        if (matchedOrder) {
          await prisma.lead
            .update({
              where: { id: lead.id },
              data: {
                status: LeadStatus.CONVERTED,
                convertedOrderId: matchedOrder.id,
                convertedAt: matchedOrder.createdAt,
                lastActivityAt: new Date(),
              },
            })
            .catch(() => {});
        }
      }
    }

    // 3. Sync non-empty Carts (stale >= 15 mins) as ABANDONED_CHECKOUT leads if user has no newer confirmed order
    const staleCutoff = new Date(Date.now() - 15 * 60 * 1000);
    const activeCarts = await prisma.cart.findMany({
      where: {
        updatedAt: { lt: staleCutoff },
        items: { some: {} },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            addresses: {
              orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
              take: 1,
            },
            orders: {
              where: CONFIRMED_ORDER_WHERE,
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { id: true, createdAt: true },
            },
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                price: true,
                customerPrice: true,
                source: true,
                wholesaleTiers: true,
              },
            },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 150,
    });

    for (const cart of activeCarts) {
      if (!cart.items || cart.items.length === 0 || !cart.user) continue;
      if (cart.user.email.startsWith('guest_')) continue;

      const latestConfirmed = cart.user.orders?.[0];
      if (latestConfirmed && latestConfirmed.createdAt > cart.updatedAt) {
        // Customer already completed an order after this cart update
        await prisma.lead.updateMany({
          where: {
            dedupeKey: `cart:${cart.id}`,
            status: { in: [LeadStatus.NEW, LeadStatus.CONTACTED] },
          },
          data: {
            status: LeadStatus.CONVERTED,
            convertedOrderId: latestConfirmed.id,
            convertedAt: latestConfirmed.createdAt,
          },
        });
        continue;
      }

      // Avoid duplicating if the same user already has an order-based lead created around/after cart update
      const existingOrderLead = await prisma.lead.findFirst({
        where: {
          customerId: cart.userId,
          orderId: { not: null },
          createdAt: { gte: new Date(cart.updatedAt.getTime() - 60 * 60 * 1000) },
        },
        select: { id: true },
      });
      if (existingOrderLead) continue;

      const itemsSnapshot = cart.items.map((ci) => {
        const unitPaise = calculateItemPricePaise(ci.product, ci.quantity);
        return {
          productId: ci.productId,
          productName: ci.product?.title || 'Product',
          quantity: ci.quantity,
          unitPricePaise: unitPaise,
          subtotalPaise: unitPaise * ci.quantity,
        };
      });
      const totalPaise = itemsSnapshot.reduce((sum, i) => sum + i.subtotalPaise, 0);
      if (totalPaise <= 0) continue;

      const defaultAddr = cart.user.addresses?.[0];
      const customerName = cart.user.name || defaultAddr?.name || null;
      const customerPhone = cart.user.phone || defaultAddr?.phone || null;

      const dedupeKey = `cart:${cart.id}`;
      const existingCartLead = await prisma.lead.findUnique({
        where: { dedupeKey },
        select: { id: true, status: true },
      });

      if (existingCartLead) {
        await prisma.lead.update({
          where: { dedupeKey },
          data: {
            customerName,
            customerEmail: cart.user.email,
            customerPhone,
            itemsSnapshot,
            orderValue: totalPaise,
            lastActivityAt: cart.updatedAt,
          },
        });
      } else {
        await prisma.lead.create({
          data: {
            dedupeKey,
            source: LeadSource.ABANDONED_CHECKOUT,
            status: LeadStatus.NEW,
            customerId: cart.userId,
            customerName,
            customerEmail: cart.user.email,
            customerPhone,
            itemsSnapshot,
            orderValue: totalPaise,
            currency: 'INR',
            reason: 'Abandoned cart / checkout with unpurchased items',
            lastActivityAt: cart.updatedAt,
            createdAt: cart.createdAt,
          },
        });
      }
    }
    } catch (err) {
      console.error('syncLeadsFromExistingData error:', err);
    }
  })();

  try {
    await inflightLeadSync;
  } finally {
    inflightLeadSync = null;
  }
}
