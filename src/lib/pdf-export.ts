/**
 * Dependency-free PDF 1.4 report builder for client/lead exports.
 * Uses built-in Helvetica & Helvetica-Bold (Type1) fonts so no external
 * binaries or font files are needed in Next.js client or Node bundles.
 */

export interface PdfTableColumn {
  header: string;
  width: number;
  align?: 'left' | 'right';
}

export interface PdfKeyValue {
  label: string;
  value: string;
}

export interface PdfLeadReportData {
  title: string;
  subtitle?: string;
  generatedAt?: string;
  leadId: string;
  sourceLabel: string;
  status: string;
  reason?: string | null;
  currency?: string;
  orderValueINR?: string;
  customer: PdfKeyValue[];
  addresses?: string[];
  cartSnapshotItems: Array<{
    name: string;
    productId?: string;
    qty: string;
    unitPrice: string;
    subtotal: string;
  }>;
  liveCartItems?: Array<{
    name: string;
    productId?: string;
    qty: string;
    unitPrice: string;
    subtotal: string;
  }>;
  payments?: Array<{
    orderRef: string;
    paymentRef: string;
    status: string;
    amount: string;
    date: string;
    note: string;
  }>;
  adminNotes?: Array<{
    author: string;
    date: string;
    content: string;
  }>;
  relatedLeads?: Array<{
    id: string;
    source: string;
    status: string;
    value: string;
    date: string;
    itemCount: string;
  }>;
}

const PAGE_WIDTH = 595.28; // A4 width in pt
const PAGE_HEIGHT = 841.89; // A4 height in pt
const MARGIN_X = 40;
const MARGIN_TOP = 42;
const MARGIN_BOTTOM = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

function sanitizePdfText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/\u20B9/g, 'Rs. ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/\r?\n/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfString(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * Rough average Helvetica glyph width ratio for wrapping without font metrics files.
 */
function estimateTextWidth(text: string, fontSize: number, bold = false): number {
  const ratio = bold ? 0.54 : 0.5;
  let units = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if ('ilI.,:;\'|! '.includes(ch)) units += 0.55;
    else if ('mwMW@'.includes(ch)) units += 1.5;
    else if (ch >= 'A' && ch <= 'Z') units += 1.2;
    else units += 1;
  }
  return units * fontSize * ratio;
}

function wrapText(text: string, maxWidth: number, fontSize: number, bold = false): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushLongWord = (word: string) => {
    let chunk = '';
    for (let i = 0; i < word.length; i++) {
      const next = chunk + word[i];
      if (chunk && estimateTextWidth(next, fontSize, bold) > maxWidth) {
        lines.push(chunk);
        chunk = word[i];
      } else {
        chunk = next;
      }
    }
    current = chunk;
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidth(candidate, fontSize, bold) <= maxWidth) {
      current = candidate;
    } else if (!current) {
      pushLongWord(word);
    } else {
      lines.push(current);
      if (estimateTextWidth(word, fontSize, bold) <= maxWidth) {
        current = word;
      } else {
        pushLongWord(word);
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

class PdfDocBuilder {
  private pages: string[][] = [];
  private current: string[] = [];
  private y = PAGE_HEIGHT - MARGIN_TOP;

  constructor() {
    this.newPage();
  }

  newPage() {
    this.current = [];
    this.pages.push(this.current);
    this.y = PAGE_HEIGHT - MARGIN_TOP;
  }

  ensureSpace(height: number) {
    if (this.y - height < MARGIN_BOTTOM) {
      this.newPage();
    }
  }

  getY() {
    return this.y;
  }

  moveDown(dy: number) {
    this.y -= dy;
  }

  drawRect(x: number, y: number, w: number, h: number, fillRgb?: [number, number, number], strokeRgb?: [number, number, number]) {
    if (fillRgb && strokeRgb) {
      this.current.push(
        `${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG 0.5 w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B`
      );
    } else if (fillRgb) {
      this.current.push(
        `${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`
      );
    } else if (strokeRgb) {
      this.current.push(
        `${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG 0.5 w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`
      );
    }
  }

  drawLine(x1: number, y1: number, x2: number, y2: number, rgb: [number, number, number] = [0.85, 0.85, 0.87], width = 0.6) {
    this.current.push(
      `${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`
    );
  }

  drawText(
    text: string,
    x: number,
    y: number,
    opts?: { size?: number; bold?: boolean; color?: [number, number, number]; align?: 'left' | 'right'; maxWidth?: number }
  ) {
    const size = opts?.size ?? 10;
    const bold = opts?.bold ?? false;
    const color = opts?.color ?? [0.12, 0.12, 0.14];
    const clean = sanitizePdfText(text);
    const fontKey = bold ? 'F2' : 'F1';
    let drawX = x;
    if (opts?.align === 'right' && opts.maxWidth !== undefined) {
      const est = estimateTextWidth(clean, size, bold);
      drawX = Math.max(x, x + opts.maxWidth - est);
    }
    this.current.push(
      `BT /${fontKey} ${size} Tf ${color[0]} ${color[1]} ${color[2]} rg 1 0 0 1 ${drawX.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfString(clean)}) Tj ET`
    );
  }

  drawHeaderBanner(title: string, subtitle?: string, metaRight?: string) {
    const bannerH = 58;
    this.drawRect(MARGIN_X, this.y - bannerH, CONTENT_WIDTH, bannerH, [0.11, 0.11, 0.13]);
    this.drawRect(MARGIN_X, this.y - bannerH, CONTENT_WIDTH, 3, [0.77, 0.42, 0.18]);
    this.drawText('EKORA BAZAAR', MARGIN_X + 14, this.y - 19, {
      size: 8.5,
      bold: true,
      color: [0.95, 0.65, 0.38],
    });
    this.drawText(title, MARGIN_X + 14, this.y - 36, {
      size: 14,
      bold: true,
      color: [1, 1, 1],
    });
    if (subtitle) {
      this.drawText(subtitle, MARGIN_X + 14, this.y - 49, {
        size: 8.5,
        color: [0.78, 0.78, 0.82],
      });
    }
    if (metaRight) {
      this.drawText(metaRight, MARGIN_X + CONTENT_WIDTH - 200, this.y - 20, {
        size: 8,
        color: [0.82, 0.82, 0.85],
        align: 'right',
        maxWidth: 186,
      });
    }
    this.y -= bannerH + 14;
  }

  drawSectionTitle(title: string) {
    this.ensureSpace(28);
    this.drawText(title.toUpperCase(), MARGIN_X, this.y - 11, {
      size: 9,
      bold: true,
      color: [0.64, 0.32, 0.11],
    });
    this.drawLine(MARGIN_X, this.y - 15, MARGIN_X + CONTENT_WIDTH, this.y - 15, [0.88, 0.82, 0.76], 0.8);
    this.y -= 22;
  }

  drawKeyValueGrid(pairs: PdfKeyValue[], columns = 2) {
    const colWidth = (CONTENT_WIDTH - (columns - 1) * 14) / columns;
    for (let i = 0; i < pairs.length; i += columns) {
      const slice = pairs.slice(i, i + columns);
      const wrappedVals = slice.map((p) => wrapText(p.value || 'N/A', colWidth - 4, 9.5, false));
      const maxLines = Math.max(1, ...wrappedVals.map((l) => l.length));
      const rowH = 12 + maxLines * 11.5 + 5;
      this.ensureSpace(rowH);
      slice.forEach((pair, idx) => {
        const cx = MARGIN_X + idx * (colWidth + 14);
        this.drawText(pair.label.toUpperCase(), cx, this.y - 8, {
          size: 7,
          bold: true,
          color: [0.46, 0.46, 0.5],
        });
        wrappedVals[idx].forEach((line, lIdx) => {
          this.drawText(line, cx, this.y - 19 - lIdx * 11.5, {
            size: 9.5,
            color: [0.12, 0.12, 0.14],
          });
        });
      });
      this.y -= rowH;
    }
    this.y -= 6;
  }

  drawParagraph(text: string, opts?: { size?: number; color?: [number, number, number]; indent?: number }) {
    const size = opts?.size ?? 9;
    const indent = opts?.indent ?? 0;
    const lines = wrapText(text, CONTENT_WIDTH - indent, size, false);
    for (const line of lines) {
      this.ensureSpace(13);
      this.drawText(line, MARGIN_X + indent, this.y - 9, {
        size,
        color: opts?.color ?? [0.22, 0.22, 0.25],
      });
      this.y -= 12;
    }
    this.y -= 4;
  }

  drawTable(columns: PdfTableColumn[], rows: string[][], emptyText = 'No records available.') {
    if (rows.length === 0) {
      this.drawParagraph(emptyText, { color: [0.45, 0.45, 0.49] });
      return;
    }

    const totalDeclared = columns.reduce((s, c) => s + c.width, 0) || 1;
    const widths = columns.map((c) => (c.width / totalDeclared) * CONTENT_WIDTH);

    const drawHeader = () => {
      const h = 19;
      this.drawRect(MARGIN_X, this.y - h, CONTENT_WIDTH, h, [0.95, 0.94, 0.92], [0.86, 0.85, 0.83]);
      let cx = MARGIN_X;
      columns.forEach((col, i) => {
        this.drawText(col.header.toUpperCase(), cx + 5, this.y - 12.5, {
          size: 7.2,
          bold: true,
          color: [0.28, 0.28, 0.3],
          align: col.align,
          maxWidth: widths[i] - 10,
        });
        cx += widths[i];
      });
      this.y -= h;
    };

    this.ensureSpace(36);
    drawHeader();

    rows.forEach((row, rIdx) => {
      const cellLines = row.map((val, i) => wrapText(val ?? '', widths[i] - 10, 8.2, false));
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const rowH = Math.max(18, maxLines * 10.5 + 8);
      if (this.y - rowH < MARGIN_BOTTOM) {
        this.newPage();
        drawHeader();
      }
      const bg: [number, number, number] = rIdx % 2 === 1 ? [0.985, 0.985, 0.988] : [1, 1, 1];
      this.drawRect(MARGIN_X, this.y - rowH, CONTENT_WIDTH, rowH, bg, [0.91, 0.91, 0.92]);

      let cx = MARGIN_X;
      columns.forEach((col, i) => {
        cellLines[i].forEach((line, lIdx) => {
          this.drawText(line, cx + 5, this.y - 11.5 - lIdx * 10.5, {
            size: 8.2,
            color: [0.15, 0.15, 0.18],
            align: col.align,
            maxWidth: widths[i] - 10,
          });
        });
        cx += widths[i];
      });
      this.y -= rowH;
    });
    this.y -= 8;
  }

  toPdfBytes(): Uint8Array {
    const pageCount = this.pages.length;
    const footerStamp = `Generated on ${new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`;
    this.pages.forEach((commands, idx) => {
      commands.push(`0.85 0.85 0.87 RG 0.5 w ${MARGIN_X} 32 m ${MARGIN_X + CONTENT_WIDTH} 32 l S`);
      commands.push(
        `BT /F1 7.5 Tf 0.48 0.48 0.52 rg 1 0 0 1 ${MARGIN_X} 21 Tm (${escapePdfString(sanitizePdfText(footerStamp))}) Tj ET`
      );
      const pageLabel = `Page ${idx + 1} of ${pageCount}`;
      const labelW = estimateTextWidth(pageLabel, 7.5, false);
      commands.push(
        `BT /F1 7.5 Tf 0.48 0.48 0.52 rg 1 0 0 1 ${(MARGIN_X + CONTENT_WIDTH - labelW).toFixed(2)} 21 Tm (${escapePdfString(pageLabel)}) Tj ET`
      );
    });

    const objects: string[] = [];
    const addObj = (body: string) => {
      objects.push(body);
      return objects.length;
    };

    const catalogId = addObj(''); // placeholder 1
    const pagesId = addObj(''); // placeholder 2
    const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    const pageIds: number[] = [];
    for (const commands of this.pages) {
      const stream = commands.join('\n');
      const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    }

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [0];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    }
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i <= objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) {
      bytes[i] = pdf.charCodeAt(i) & 0xff;
    }
    return bytes;
  }
}

export function buildLeadClientPdf(report: PdfLeadReportData): Uint8Array {
  const doc = new PdfDocBuilder();
  doc.drawHeaderBanner(
    report.title,
    report.subtitle || `Lead ID: ${report.leadId}`,
    report.generatedAt || new Date().toLocaleDateString('en-IN')
  );

  doc.drawSectionTitle('Client & Lead Profile');
  doc.drawKeyValueGrid([
    { label: 'Lead Type', value: report.sourceLabel },
    { label: 'Status', value: report.status },
    { label: 'Order / Cart Value', value: report.orderValueINR || 'N/A' },
    { label: 'Currency', value: report.currency || 'INR' },
    ...report.customer,
  ]);

  if (report.reason) {
    doc.drawParagraph(`Reason / Stage: ${report.reason}`, { color: [0.68, 0.15, 0.15] });
  }

  if (report.addresses && report.addresses.length > 0) {
    doc.drawSectionTitle('Addresses');
    for (const addr of report.addresses) {
      doc.drawParagraph(addr);
    }
  }

  doc.drawSectionTitle('Items in Cart / Checkout When Left');
  doc.drawTable(
    [
      { header: 'Product', width: 230 },
      { header: 'Product ID', width: 100 },
      { header: 'Qty', width: 42, align: 'right' },
      { header: 'Unit Price', width: 70, align: 'right' },
      { header: 'Subtotal', width: 73, align: 'right' },
    ],
    report.cartSnapshotItems.map((i) => [
      i.name,
      i.productId || '-',
      i.qty,
      i.unitPrice,
      i.subtotal,
    ]),
    'No checkout/cart snapshot items were captured for this lead.'
  );

  if (report.liveCartItems && report.liveCartItems.length > 0) {
    doc.drawSectionTitle('Current Saved Account Cart');
    doc.drawTable(
      [
        { header: 'Product', width: 230 },
        { header: 'Product ID', width: 100 },
        { header: 'Qty', width: 42, align: 'right' },
        { header: 'Unit Price', width: 70, align: 'right' },
        { header: 'Subtotal', width: 73, align: 'right' },
      ],
      report.liveCartItems.map((i) => [
        i.name,
        i.productId || '-',
        i.qty,
        i.unitPrice,
        i.subtotal,
      ])
    );
  }

  if (report.payments && report.payments.length > 0) {
    doc.drawSectionTitle('Payment Attempts');
    doc.drawTable(
      [
        { header: 'PG Order ID', width: 115 },
        { header: 'Payment ID', width: 115 },
        { header: 'Status', width: 65 },
        { header: 'Amount', width: 68, align: 'right' },
        { header: 'Date', width: 72 },
        { header: 'Failure / Note', width: 80 },
      ],
      report.payments.map((p) => [p.orderRef, p.paymentRef, p.status, p.amount, p.date, p.note])
    );
  }

  if (report.adminNotes && report.adminNotes.length > 0) {
    doc.drawSectionTitle('Internal Admin Notes');
    for (const note of report.adminNotes) {
      doc.drawParagraph(`[${note.date}] ${note.author}: ${note.content}`);
    }
  }

  if (report.relatedLeads && report.relatedLeads.length > 0) {
    doc.drawSectionTitle('Other Lead Activity for This Client');
    doc.drawTable(
      [
        { header: 'Lead ID', width: 110 },
        { header: 'Type', width: 115 },
        { header: 'Status', width: 75 },
        { header: 'Items', width: 45, align: 'right' },
        { header: 'Value', width: 80, align: 'right' },
        { header: 'Last Activity', width: 90 },
      ],
      report.relatedLeads.map((r) => [r.id, r.source, r.status, r.itemCount, r.value, r.date])
    );
  }

  return doc.toPdfBytes();
}

export function buildAllLeadsSummaryPdf(params: {
  filterSummary: string;
  leads: Array<{
    customer: string;
    contact: string;
    source: string;
    status: string;
    itemsSummary: string;
    value: string;
    date: string;
  }>;
}): Uint8Array {
  const doc = new PdfDocBuilder();
  doc.drawHeaderBanner('All Leads & Cart Report', params.filterSummary, `${params.leads.length} lead(s)`);
  doc.drawSectionTitle('Client Leads & Abandoned Carts');
  doc.drawTable(
    [
      { header: 'Customer', width: 95 },
      { header: 'Contact', width: 105 },
      { header: 'Type / Status', width: 78 },
      { header: 'Cart Items Left', width: 120 },
      { header: 'Value', width: 57, align: 'right' },
      { header: 'Date', width: 60 },
    ],
    params.leads.map((l) => [
      l.customer,
      l.contact,
      `${l.source} / ${l.status}`,
      l.itemsSummary,
      l.value,
      l.date,
    ]),
    'No leads found matching current filters.'
  );
  return doc.toPdfBytes();
}

export interface PdfOrderInvoiceData {
  orderId: string;
  invoiceDate: string;
  status: string;
  paymentId?: string | null;
  razorpayOrderId?: string | null;
  paymentMethod?: string | null;
  paymentType?: string | null;
  orderSource?: string | null;
  sellerName?: string;
  sellerAddress?: string;
  sellerGstin?: string;
  buyerName: string;
  buyerBusinessName?: string | null;
  buyerGstin?: string | null;
  buyerEmail?: string | null;
  buyerPhone?: string | null;
  shippingAddress: string;
  placeOfSupply: string;
  isExport: boolean;
  isIntraState: boolean;
  principalGstRatePct: number;
  items: Array<{
    name: string;
    hsn: string;
    gstRatePct: number;
    quantity: number;
    unitPricePaise: number;
    taxablePaise: number;
    taxPaise: number;
    grossPaise: number;
  }>;
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  shippingTaxablePaise: number;
  shippingTaxPaise: number;
  totalTaxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  totalPaise: number;
}

function fmtInrPdf(paise: number): string {
  const num = Number(paise || 0) / 100;
  return `Rs. ${num.toFixed(2)}`;
}

/**
 * Generates a dependency-free A4 Tax Invoice / Bill PDF for an admin order.
 */
export function buildOrderInvoicePdf(inv: PdfOrderInvoiceData): Uint8Array {
  const doc = new PdfDocBuilder();
  const shortId = inv.orderId.slice(0, 8).toUpperCase();
  doc.drawHeaderBanner(
    inv.isExport ? 'EXPORT INVOICE (ZERO-RATED)' : 'TAX INVOICE / BILL OF SUPPLY',
    `Invoice Ref: INV-${shortId} | Order: ${inv.orderId}`,
    inv.invoiceDate
  );

  doc.drawSectionTitle('Seller & Buyer Details');
  doc.drawKeyValueGrid([
    { label: 'Supplier', value: inv.sellerName || 'Ekora Technologies (Ekora Bazaar)' },
    { label: 'Buyer Name', value: inv.buyerName },
    {
      label: 'Supplier Address',
      value: inv.sellerAddress || 'Near Shyam Mandir Marg, Sutapatti, Muzaffarpur, Bihar - 842001',
    },
    { label: 'Business Name', value: inv.buyerBusinessName || '-' },
    { label: 'Supplier GSTIN', value: inv.sellerGstin || 'Verify / Configure NEXT_PUBLIC_SELLER_GSTIN' },
    { label: 'Buyer GSTIN', value: inv.buyerGstin || 'Unregistered / B2C' },
    { label: 'Place of Supply', value: inv.placeOfSupply },
    { label: 'Contact', value: [inv.buyerPhone, inv.buyerEmail].filter(Boolean).join(' | ') || '-' },
  ]);

  doc.drawParagraph(`Ship To: ${inv.shippingAddress}`, { color: [0.22, 0.24, 0.27] });

  doc.drawSectionTitle('Line Items (HSN & GST Inclusive Breakdown)');
  doc.drawTable(
    [
      { header: 'Item Description', width: 175 },
      { header: 'HSN', width: 42 },
      { header: 'Qty', width: 30, align: 'right' },
      { header: 'Unit Rate', width: 58, align: 'right' },
      { header: 'Taxable', width: 62, align: 'right' },
      { header: 'GST %', width: 36, align: 'right' },
      { header: 'GST Amt', width: 54, align: 'right' },
      { header: 'Gross', width: 58, align: 'right' },
    ],
    inv.items.map((it) => [
      it.name,
      it.hsn,
      String(it.quantity),
      fmtInrPdf(it.unitPricePaise),
      fmtInrPdf(it.taxablePaise),
      `${it.gstRatePct}%`,
      fmtInrPdf(it.taxPaise),
      fmtInrPdf(it.grossPaise),
    ]),
    'No order items found.'
  );

  doc.drawSectionTitle('Composite Supply Tax & Total Summary');
  const summaryRows: PdfKeyValue[] = [
    { label: 'Items Subtotal (incl. GST)', value: fmtInrPdf(inv.subtotalPaise) },
    { label: 'Total Discount', value: inv.discountPaise > 0 ? `-${fmtInrPdf(inv.discountPaise)}` : 'Rs. 0.00' },
    {
      label: `Shipping (Sec 8 @ ${inv.principalGstRatePct}%)`,
      value: `${fmtInrPdf(inv.shippingPaise)} (Tax: ${fmtInrPdf(inv.shippingTaxPaise)})`,
    },
    { label: 'Total Taxable Value', value: fmtInrPdf(inv.totalTaxablePaise) },
  ];
  if (inv.isExport) {
    summaryRows.push({ label: 'IGST (Zero-Rated Export)', value: 'Rs. 0.00 (LUT - Verify)' });
  } else if (inv.isIntraState) {
    summaryRows.push({ label: 'CGST', value: fmtInrPdf(inv.cgstPaise) });
    summaryRows.push({ label: 'SGST', value: fmtInrPdf(inv.sgstPaise) });
  } else {
    summaryRows.push({ label: 'IGST', value: fmtInrPdf(inv.igstPaise) });
  }
  summaryRows.push({ label: 'Total GST Included', value: fmtInrPdf(inv.totalTaxPaise) });
  summaryRows.push({ label: 'Grand Total Paid', value: fmtInrPdf(inv.totalPaise) });
  summaryRows.push({ label: 'Order Status', value: inv.status });
  if (inv.orderSource) {
    summaryRows.push({ label: 'Order Source', value: inv.orderSource });
  }
  if (inv.paymentMethod) {
    summaryRows.push({ label: 'Payment Method', value: inv.paymentMethod });
  }
  if (inv.paymentType) {
    summaryRows.push({ label: 'Payment Type', value: inv.paymentType });
  }
  if (inv.paymentId || !inv.paymentType) {
    summaryRows.push({ label: 'Razorpay Payment ID', value: inv.paymentId || 'N/A' });
  }

  doc.drawKeyValueGrid(summaryRows);

  doc.drawParagraph(
    'Note: Auto-generated bill using reference HSN codes & CGST Act Sec 8/15(2)(c) composite supply rules (shipping follows principal supply GST rate). Confirm final HSN, GSTIN, LUT & filing details with your CA.',
    { size: 8, color: [0.45, 0.45, 0.48] }
  );

  return doc.toPdfBytes();
}

export function downloadPdfBytes(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
