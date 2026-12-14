import {
  buildLeadClientPdf,
  buildAllLeadsSummaryPdf,
  downloadPdfBytes,
} from '@/lib/pdf-export';
import { normalizeProductBasePriceToINR } from '@/lib/pricing';

export interface ExportableLeadItemSnapshot {
  productId?: string;
  productName?: string;
  quantity?: number;
  unitPricePaise?: number;
  subtotalPaise?: number;
}

export interface ExportableLeadDetail {
  id: string;
  source: string;
  status: string;
  orderId?: string | null;
  convertedOrderId?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  reason?: string | null;
  currency?: string;
  orderValue?: number;
  createdAt: string;
  lastActivityAt?: string | null;
  itemsSnapshot?: ExportableLeadItemSnapshot[] | null;
  customer?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    businessName?: string | null;
    addresses?: Array<{
      name?: string;
      phone?: string;
      line1?: string;
      line2?: string | null;
      city?: string;
      state?: string;
      pincode?: string;
      country?: string;
      isDefault?: boolean;
    }>;
    cart?: {
      items?: Array<{
        productId: string;
        quantity: number;
        product?: {
          id?: string;
          title?: string;
          price?: number;
          customerPrice?: number | null;
          source?: string | null;
          wholesaleTiers?: unknown;
        } | null;
      }>;
    } | null;
  } | null;
  order?: {
    addressSnapshot?: Record<string, string> | null;
    items?: Array<{
      productId: string;
      productNameSnapshot?: string;
      quantity: number;
      priceSnapshot: number;
      subtotal: number;
    }>;
    payments?: Array<{
      id: string;
      razorpayOrderId?: string | null;
      razorpayPaymentId?: string | null;
      status: string;
      failureReason?: string | null;
      amount: number;
      createdAt: string;
    }>;
    adminNotes?: Array<{
      id: string;
      content: string;
      createdAt: string;
      author?: { name?: string | null; email?: string | null } | null;
    }>;
  } | null;
  relatedLeads?: Array<{
    id: string;
    source: string;
    status: string;
    orderValue?: number;
    currency?: string;
    itemsSnapshot?: ExportableLeadItemSnapshot[] | null;
    lastActivityAt?: string | null;
    createdAt: string;
  }>;
}

function formatPaiseRs(n: number | null | undefined): string {
  if (n == null || isNaN(Number(n))) return 'N/A';
  return 'Rs. ' + (Number(n) / 100).toFixed(2);
}

function formatLeadSourceLabel(source: string): string {
  if (source === 'CANCELLED_ORDER') return 'Cancelled Order';
  if (source === 'INCOMPLETE_CHECKOUT') return 'Incomplete Checkout';
  if (source === 'ABANDONED_CHECKOUT') return 'Abandoned Checkout';
  return source;
}

function formatDateTime(raw?: string | null): string {
  if (!raw) return 'N/A';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return 'N/A';
  return d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function safeFileSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'client';
}

export function exportSingleLeadPdf(lead: ExportableLeadDetail) {
  const addrSnap = lead.order?.addressSnapshot || null;
  const displayName =
    lead.customerName ||
    lead.customer?.name ||
    addrSnap?.name ||
    lead.customerEmail ||
    'Guest Customer';

  const snapshotSource =
    Array.isArray(lead.itemsSnapshot) && lead.itemsSnapshot.length > 0
      ? lead.itemsSnapshot.map((i) => ({
          name: i.productName || 'Unknown Product',
          productId: i.productId || '-',
          qty: String(Number(i.quantity) || 1),
          unitPrice: formatPaiseRs(i.unitPricePaise),
          subtotal: formatPaiseRs(i.subtotalPaise),
        }))
      : (lead.order?.items || []).map((i) => ({
          name: i.productNameSnapshot || 'Unknown Product',
          productId: i.productId || '-',
          qty: String(Number(i.quantity) || 1),
          unitPrice: formatPaiseRs(i.priceSnapshot),
          subtotal: formatPaiseRs(i.subtotal),
        }));

  const liveCartItems = (lead.customer?.cart?.items || []).map((ci) => {
    const qty = Number(ci.quantity) || 1;
    const unitINR = ci.product ? normalizeProductBasePriceToINR(ci.product) : 0;
    return {
      name: ci.product?.title || 'Unknown Product',
      productId: ci.productId || '-',
      qty: String(qty),
      unitPrice: unitINR > 0 ? `Rs. ${unitINR.toFixed(2)}` : 'N/A',
      subtotal: unitINR > 0 ? `Rs. ${(unitINR * qty).toFixed(2)}` : 'N/A',
    };
  });

  const addresses: string[] = [];
  if (addrSnap) {
    const line = [
      addrSnap.name,
      addrSnap.phone,
      addrSnap.line1,
      addrSnap.line2,
      addrSnap.city,
      addrSnap.state,
      addrSnap.pincode,
      addrSnap.country,
    ]
      .filter(Boolean)
      .join(', ');
    if (line) addresses.push(`Checkout Address: ${line}`);
  }
  for (const a of lead.customer?.addresses || []) {
    const line = [a.name, a.phone, a.line1, a.line2, a.city, a.state, a.pincode, a.country]
      .filter(Boolean)
      .join(', ');
    if (line) {
      addresses.push(`${a.isDefault ? 'Default Saved Address' : 'Saved Address'}: ${line}`);
    }
  }

  const bytes = buildLeadClientPdf({
    title: `Client Report: ${displayName}`,
    subtitle: `Lead ID: ${lead.id}${lead.orderId ? `  |  Order ID: ${lead.orderId}` : ''}`,
    generatedAt: formatDateTime(new Date().toISOString()),
    leadId: lead.id,
    sourceLabel: formatLeadSourceLabel(lead.source),
    status: lead.status,
    reason: lead.reason || null,
    currency: lead.currency || 'INR',
    orderValueINR: formatPaiseRs(lead.orderValue),
    customer: [
      { label: 'Client Name', value: displayName },
      { label: 'Email', value: lead.customerEmail || lead.customer?.email || 'N/A' },
      { label: 'Phone', value: lead.customerPhone || lead.customer?.phone || addrSnap?.phone || 'N/A' },
      { label: 'Business Name', value: lead.customer?.businessName || 'N/A' },
      { label: 'Created At', value: formatDateTime(lead.createdAt) },
      { label: 'Last Activity', value: formatDateTime(lead.lastActivityAt || lead.createdAt) },
      ...(lead.convertedOrderId ? [{ label: 'Converted Order ID', value: lead.convertedOrderId }] : []),
    ],
    addresses,
    cartSnapshotItems: snapshotSource,
    liveCartItems,
    payments: (lead.order?.payments || []).map((p) => ({
      orderRef: p.razorpayOrderId || '-',
      paymentRef: p.razorpayPaymentId || '-',
      status: p.status,
      amount: formatPaiseRs(p.amount),
      date: formatDateTime(p.createdAt),
      note: p.failureReason || '-',
    })),
    adminNotes: (lead.order?.adminNotes || []).map((n) => ({
      author: n.author?.name || n.author?.email || 'Admin',
      date: formatDateTime(n.createdAt),
      content: n.content,
    })),
    relatedLeads: (lead.relatedLeads || []).map((r) => ({
      id: r.id.slice(0, 12),
      source: formatLeadSourceLabel(r.source),
      status: r.status,
      itemCount: String(Array.isArray(r.itemsSnapshot) ? r.itemsSnapshot.length : 0),
      value: formatPaiseRs(r.orderValue),
      date: formatDateTime(r.lastActivityAt || r.createdAt),
    })),
  });

  downloadPdfBytes(bytes, `ekora-lead-${safeFileSlug(displayName)}-${lead.id.slice(0, 8)}.pdf`);
}

export async function fetchAndExportLeadPdf(leadId: string): Promise<void> {
  const res = await fetch(`/api/admin/leads/${encodeURIComponent(leadId)}`, {
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.lead) {
    throw new Error(data.error || 'Failed to load client data for PDF export.');
  }
  exportSingleLeadPdf(data.lead as ExportableLeadDetail);
}

export function exportAllLeadsPdf(
  leads: ExportableLeadDetail[],
  filterSummary: string
) {
  const bytes = buildAllLeadsSummaryPdf({
    filterSummary,
    leads: leads.map((lead) => {
      const items = Array.isArray(lead.itemsSnapshot) ? lead.itemsSnapshot : [];
      const itemsSummary =
        items.length > 0
          ? items
              .map((i) => `${i.productName || 'Item'} (x${Number(i.quantity) || 1})`)
              .join('; ')
          : 'No items captured';
      const contact = [lead.customerEmail, lead.customerPhone].filter(Boolean).join(' | ') || 'N/A';
      return {
        customer: lead.customerName || lead.customerEmail || 'Guest Customer',
        contact,
        source: formatLeadSourceLabel(lead.source),
        status: lead.status,
        itemsSummary,
        value: formatPaiseRs(lead.orderValue),
        date: formatDateTime(lead.lastActivityAt || lead.createdAt),
      };
    }),
  });
  downloadPdfBytes(bytes, `ekora-all-leads-${new Date().toISOString().slice(0, 10)}.pdf`);
}
