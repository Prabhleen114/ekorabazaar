import { Resend } from 'resend';
import prisma from '@/lib/db';

export async function ensureAdminNotification(orderId: string) {
  const emailEventId = `admin_email_order_${orderId}`;

  // 1. Check if email was already sent successfully
  const existing = await prisma.webhookEvent.findUnique({ where: { eventId: emailEventId } });
  if (existing && existing.processed) {
    return true; // Already safely sent
  }

  // 2. Try to acquire lock
  if (!existing) {
    try {
      await prisma.webhookEvent.create({
        data: {
          eventId: emailEventId,
          eventType: 'admin_notification_pending',
          payload: { orderId },
          processed: false
        }
      });
    } catch (e: any) {
      // If unique constraint failed, another instance is already handling it
      if (e.code === 'P2002') return false;
      console.error("Failed to acquire email lock:", e);
      return false;
    }
  }

  // 3. We have the lock. Fetch data and send.
  try {
    const fullOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        customer: { select: { email: true } },
        payments: { where: { status: 'CAPTURED' }, take: 1 }
      }
    });

    if (!fullOrder || fullOrder.payments.length === 0) {
      return false; // Cannot send without valid order/payment
    }

    const success = await sendAdminOrderNotification(fullOrder, (fullOrder as any).payments[0]);

    if (success) {
      // 4. Mark lock as successfully processed
      await prisma.webhookEvent.update({
        where: { eventId: emailEventId },
        data: { processed: true, processedAt: new Date(), eventType: 'admin_notification_sent' }
      });
      return true;
    } else {
      // 5. Release lock so next retry can attempt
      await prisma.webhookEvent.delete({ where: { eventId: emailEventId } });
      return false;
    }
  } catch (error) {
    // Release lock on unexpected failure
    await prisma.webhookEvent.delete({ where: { eventId: emailEventId } }).catch(() => {});
    return false;
  }
}


const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const ADMIN_ORDER_EMAIL = process.env.ADMIN_ORDER_EMAIL || 'salesekora@gmail.com';
const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'Ekora Bazaar Orders <orders@ekorabazaar.in>';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendAdminOrderNotification(order: any, payment: any) {
  if (!resend) {
    console.warn("RESEND_API_KEY is not defined. Admin order notification email was not sent.");
    return false;
  }

  const subject = `New Paid Order — #${order.id}`;

  const itemsHtml = (order.items || []).map((item: any) => {
    const title = item.productNameSnapshot || item.productName || item.productId || 'Product';
    const unitPricePaise = Number(item.priceSnapshot ?? item.price ?? 0);
    const lineSubtotalPaise = Number(item.subtotal ?? unitPricePaise * (item.quantity || 1));
    return `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(title)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">${Number(item.quantity || 1)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">₹${(unitPricePaise / 100).toFixed(2)}</td>
      <td style="padding: 8px; border-bottom: 1px solid #eee;">₹${(lineSubtotalPaise / 100).toFixed(2)}</td>
    </tr>
  `;
  }).join('');

  const customerNameRaw = order.addressSnapshot?.name || order.customer?.name || 'Guest';
  const customerPhoneRaw = order.addressSnapshot?.phone || 'N/A';
  const snapshotEmail = order.addressSnapshot?.email;
  const accountEmail =
    order.customer?.email && !order.customer.email.endsWith('@guest.ekorabazaar.local')
      ? order.customer.email
      : '';
  const customerName = escapeHtml(customerNameRaw);
  const customerEmail = escapeHtml(snapshotEmail || accountEmail || order.customer?.email || 'N/A');
  const customerPhone = escapeHtml(customerPhoneRaw);
  const gstinRaw = typeof order.addressSnapshot?.gstin === 'string' ? order.addressSnapshot.gstin.trim() : '';
  const businessNameRaw = typeof order.addressSnapshot?.businessName === 'string' ? order.addressSnapshot.businessName.trim() : '';
  const billingGstinHtml = gstinRaw ? `<p><strong>GSTIN:</strong> ${escapeHtml(gstinRaw)}</p>` : '';
  const billingBusinessHtml = businessNameRaw ? `<p><strong>Business Name:</strong> ${escapeHtml(businessNameRaw)}</p>` : '';

  const address = order.addressSnapshot ? `
    <p>
      ${escapeHtml(order.addressSnapshot.name || customerNameRaw)}<br/>
      ${escapeHtml(order.addressSnapshot.line1 || order.addressSnapshot.addressLine1 || '')} ${order.addressSnapshot.line2 ? '<br/>' + escapeHtml(order.addressSnapshot.line2) : ''}<br/>
      ${escapeHtml(order.addressSnapshot.city || '')}, ${escapeHtml(order.addressSnapshot.state || '')} ${escapeHtml(order.addressSnapshot.pincode || '')}<br/>
      ${escapeHtml(order.addressSnapshot.country || 'India')}<br/>
      Phone: ${escapeHtml(order.addressSnapshot.phone || customerPhoneRaw)}
    </p>
  ` : '<p>No delivery address provided.</p>';

  const safeOrderId = escapeHtml(order.id);
  const safeCouponCode = order.couponCode ? escapeHtml(order.couponCode) : '';
  const safeRzpOrderId = escapeHtml(payment?.razorpayOrderId || 'N/A');
  const safeRzpPaymentId = escapeHtml(payment?.razorpayPaymentId || 'N/A');
  const safeCurrency = escapeHtml(payment?.currency || 'INR');

  const htmlContent = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
      <h2 style="color: #4a5568;">New Paid Order</h2>
      <p><strong>Order ID:</strong> ${safeOrderId}</p>
      <p><strong>Date:</strong> ${new Date(order.createdAt).toLocaleString()}</p>
      <p><strong>Status:</strong> <span style="color: green; font-weight: bold;">PAID</span></p>

      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />

      <h3>Customer Information</h3>
      <p><strong>Name:</strong> ${customerName}</p>
      <p><strong>Email:</strong> ${customerEmail}</p>
      <p><strong>Phone:</strong> ${customerPhone}</p>
      ${billingBusinessHtml}
      ${billingGstinHtml}

      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />

      <h3>Order Summary</h3>
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="background-color: #f7fafc; text-align: left;">
            <th style="padding: 8px; border-bottom: 2px solid #cbd5e0;">Product</th>
            <th style="padding: 8px; border-bottom: 2px solid #cbd5e0;">Qty</th>
            <th style="padding: 8px; border-bottom: 2px solid #cbd5e0;">Price</th>
            <th style="padding: 8px; border-bottom: 2px solid #cbd5e0;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
        <tfoot>
          ${order.subtotal > 0 ? `
          <tr>
            <td colspan="3" style="text-align: right; padding: 8px;">Subtotal:</td>
            <td style="padding: 8px;">₹${(order.subtotal / 100).toFixed(2)}</td>
          </tr>
          ` : ''}
          ${order.discount > 0 ? `
          <tr>
            <td colspan="3" style="text-align: right; padding: 8px; color: green; font-weight: bold;">${safeCouponCode ? `Total Discount (incl. ${safeCouponCode})` : 'Total Discount'}:</td>
            <td style="padding: 8px; color: green; font-weight: bold;">-₹${(order.discount / 100).toFixed(2)}</td>
          </tr>
          ` : ''}
          ${Number(order.shipping || 0) > 0 ? `
          <tr>
            <td colspan="3" style="text-align: right; padding: 8px;">Shipping:</td>
            <td style="padding: 8px;">₹${(Number(order.shipping) / 100).toFixed(2)}</td>
          </tr>
          ` : ''}
          ${order.tax != null ? `
          <tr>
            <td colspan="3" style="text-align: right; padding: 8px; color: #555;">GST (incl.):</td>
            <td style="padding: 8px; color: #555;">₹${(Number(order.tax) / 100).toFixed(2)}</td>
          </tr>
          ` : ''}
          <tr>
            <td colspan="3" style="text-align: right; padding: 8px; font-weight: bold;">Total Amount:</td>
            <td style="padding: 8px; font-weight: bold;">₹${(order.total / 100).toFixed(2)}</td>
          </tr>
        </tfoot>
      </table>

      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />

      <h3>Payment Details</h3>
      <p><strong>Razorpay Order ID:</strong> ${safeRzpOrderId}</p>
      <p><strong>Razorpay Payment ID:</strong> ${safeRzpPaymentId}</p>
      <p><strong>Currency:</strong> ${safeCurrency}</p>
      
      <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />

      <h3>Delivery Address</h3>
      ${address}
    </div>
  `;

  try {
    const { data, error } = await resend.emails.send({
      from: RESEND_FROM_EMAIL,
      to: [ADMIN_ORDER_EMAIL],
      subject: subject,
      html: htmlContent,
    });
    if (error || !data?.id) {
      console.error('Resend rejected admin order notification:', error);
      return false;
    }
    return data;
  } catch (error) {
    console.error("Failed to send admin order notification:", error);
    return false;
  }
}
