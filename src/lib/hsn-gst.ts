/**
 * Reference HSN codes & GST rates for Ekora Bazaar craft & raw-material SKUs (India).
 * Always verify final statutory invoice filings & LUT details with a Chartered Accountant.
 */

export interface HsnGstMatch {
  hsn: string;
  gstRatePct: number;
  label: string;
}

const HSN_RULES: Array<{ match: RegExp; hsn: string; gstRatePct: number; label: string }> = [
  { match: /\b(bees\s*wax)\b/i, hsn: '1521', gstRatePct: 5, label: 'Natural beeswax' },
  {
    match: /\b(sweet\s+almond|almond\s+oil|jojoba|carrier\s+oil|castor\s+oil|coconut\s+oil|olive\s+oil|argan|rosehip)\b/i,
    hsn: '1515',
    gstRatePct: 5,
    label: 'Fixed vegetable/carrier oil',
  },
  {
    match: /\b(gypsum|plaster\s+of\s+paris|jesmonite|calcium\s+sulphate)\b/i,
    hsn: '2520',
    gstRatePct: 5,
    label: 'Calcined gypsum / plaster',
  },
  {
    match: /\b(essential\s+oil)\b/i,
    hsn: '3301',
    gstRatePct: 18,
    label: 'Essential oil',
  },
  {
    match: /\b(fragrance\s+oil|perfume|attar|aroma\s+compound)\b/i,
    hsn: '3302',
    gstRatePct: 18,
    label: 'Fragrance / perfumery compound',
  },
  {
    match: /\b(soy\s*wax|gel\s*wax|palm\s*wax|rapeseed\s*wax|coconut\s*wax|butter\s*wax)\b/i,
    hsn: '3404',
    gstRatePct: 18,
    label: 'Prepared / vegetable wax',
  },
  { match: /\b(paraffin\s*wax)\b/i, hsn: '2712', gstRatePct: 18, label: 'Paraffin wax' },
  { match: /\b(soap\s*base|glycerin\s*soap|melt\s*(?:and|&)\s*pour)\b/i, hsn: '3401', gstRatePct: 18, label: 'Soap base' },
  {
    match: /\b(mould|mold|silicone\s+form|cavity|cavities)\b/i,
    hsn: '3926',
    gstRatePct: 18,
    label: 'Silicone mould',
  },
  {
    match: /\b(glass\s+(?:candle\s+)?jar|glass\s+bottle|dropper\s+bottle|attar\s+bottle)\b/i,
    hsn: '7013',
    gstRatePct: 18,
    label: 'Glass jar / bottle',
  },
  { match: /\b(epoxy\s*resin|uv\s*resin|resin\s+hardener)\b/i, hsn: '3907', gstRatePct: 18, label: 'Epoxy resin' },
  {
    match: /\b(mica|pearlescent|pigment|oxide)\b/i,
    hsn: '3206',
    gstRatePct: 18,
    label: 'Mica-based / pearlescent pigment',
  },
  {
    match: /\b(phenoxyethanol|preservative|iscaguard|geogard|sodium\s+benzoate|potassium\s+sorbate)\b/i,
    hsn: '2909',
    gstRatePct: 18,
    label: 'Cosmetic preservative',
  },
  { match: /\b(live\s+studio\s+class(?:es)?|candle[- ]making\s+class(?:es)?|workshop|masterclass)\b/i, hsn: '999293', gstRatePct: 18, label: 'Training / workshop service (SAC)' },
  { match: /\b(sample\s+set|fragrance\s+sample)\b/i, hsn: '3302', gstRatePct: 18, label: 'Fragrance sample set' },
  { match: /\b(scented\s+candle|jar\s+candle|pillar\s+candle)\b/i, hsn: '3406', gstRatePct: 5, label: 'Finished candle' },
];

export function resolveItemHsnAndGst(title?: string | null, category?: string | null): HsnGstMatch {
  const hay = `${String(title || '')} ${String(category || '')}`;
  for (const rule of HSN_RULES) {
    if (rule.match.test(hay)) {
      return { hsn: rule.hsn, gstRatePct: rule.gstRatePct, label: rule.label };
    }
  }
  return { hsn: '3926', gstRatePct: 18, label: 'General craft supply (verify HSN)' };
}

export interface InvoiceLineInput {
  name: string;
  productId?: string;
  quantity: number;
  unitPricePaise: number;
  subtotalPaise: number;
  category?: string | null;
}

export interface ComputedInvoiceLine {
  name: string;
  productId: string;
  hsn: string;
  gstRatePct: number;
  quantity: number;
  unitPricePaise: number;
  grossPaise: number;
  taxablePaise: number;
  taxPaise: number;
}

export interface ComputedInvoiceTaxSummary {
  lines: ComputedInvoiceLine[];
  principalGstRatePct: number;
  isExport: boolean;
  isIntraState: boolean;
  placeOfSupply: string;
  shippingTaxablePaise: number;
  shippingTaxPaise: number;
  totalTaxablePaise: number;
  totalTaxPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

const SELLER_HOME_STATE = 'bihar';

/**
 * Computes GST-inclusive invoice breakdown applying CGST Act Section 8 / Section 15(2)(c):
 * - Shipping takes the principal supply's GST rate (highest-value line item's rate).
 * - International exports are zero-rated (0% IGST under IGST Act Sec 16).
 * - Domestic Bihar = CGST + SGST (50/50); other Indian states = IGST.
 */
export function computeInvoiceTaxBreakdown(params: {
  items: InvoiceLineInput[];
  discountPaise: number;
  shippingPaise: number;
  state?: string | null;
  country?: string | null;
}): ComputedInvoiceTaxSummary {
  const countryStr = String(params.country || 'India').trim();
  const isExport = countryStr.toLowerCase() !== 'india';
  const stateStr = String(params.state || '').trim();
  const isIntraState = !isExport && stateStr.toLowerCase() === SELLER_HOME_STATE;
  const placeOfSupply = isExport ? `${countryStr} (Export)` : stateStr || 'India';

  const grossSubtotal = params.items.reduce(
    (sum, it) => sum + Math.max(0, Number(it.subtotalPaise || 0)),
    0
  );
  const totalDiscount = Math.min(grossSubtotal, Math.max(0, Number(params.discountPaise || 0)));

  // Determine principal supply GST rate (highest-gross item line)
  let principalGross = -1;
  let principalGstRatePct = 18;
  const lines: ComputedInvoiceLine[] = params.items.map((it) => {
    const hsnInfo = resolveItemHsnAndGst(it.name, it.category);
    const gross = Math.max(0, Math.round(Number(it.subtotalPaise || 0)));
    if (gross > principalGross) {
      principalGross = gross;
      principalGstRatePct = hsnInfo.gstRatePct;
    }
    const discountShare =
      grossSubtotal > 0 ? Math.round((gross / grossSubtotal) * totalDiscount) : 0;
    const netInclusive = Math.max(0, gross - discountShare);
    const ratePct = isExport ? 0 : hsnInfo.gstRatePct;
    const taxable =
      ratePct > 0 ? Math.round(netInclusive / (1 + ratePct / 100)) : netInclusive;
    const tax = netInclusive - taxable;

    return {
      name: it.name,
      productId: String(it.productId || '-'),
      hsn: hsnInfo.hsn,
      gstRatePct: ratePct,
      quantity: Math.max(1, Number(it.quantity || 1)),
      unitPricePaise: Math.max(0, Math.round(Number(it.unitPricePaise || 0))),
      grossPaise: gross,
      taxablePaise: taxable,
      taxPaise: tax,
    };
  });

  if (isExport) principalGstRatePct = 0;

  const shippingGross = Math.max(0, Math.round(Number(params.shippingPaise || 0)));
  const shippingTaxablePaise =
    !isExport && principalGstRatePct > 0
      ? Math.round(shippingGross / (1 + principalGstRatePct / 100))
      : shippingGross;
  const shippingTaxPaise = shippingGross - shippingTaxablePaise;

  const totalTaxablePaise =
    lines.reduce((s, l) => s + l.taxablePaise, 0) + shippingTaxablePaise;
  const totalTaxPaise =
    lines.reduce((s, l) => s + l.taxPaise, 0) + shippingTaxPaise;

  const cgstPaise = isIntraState ? Math.round(totalTaxPaise / 2) : 0;
  const sgstPaise = isIntraState ? totalTaxPaise - cgstPaise : 0;
  const igstPaise = !isExport && !isIntraState ? totalTaxPaise : 0;

  return {
    lines,
    principalGstRatePct,
    isExport,
    isIntraState,
    placeOfSupply,
    shippingTaxablePaise,
    shippingTaxPaise,
    totalTaxablePaise,
    totalTaxPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
  };
}
