import { describe, it, expect } from 'vitest';
import { computeInvoiceTaxBreakdown, resolveItemHsnAndGst } from '@/lib/hsn-gst';
import { buildOrderInvoicePdf } from '@/lib/pdf-export';

describe('Order Export Bill (PDF) & HSN/GST composite-supply calculation', () => {
  it('resolves research-verified HSN codes and GST rates by category/title', () => {
    expect(resolveItemHsnAndGst('Lavender Essential Oil', 'Essential Oils')).toMatchObject({
      hsn: '3301',
      gstRatePct: 18,
    });
    expect(resolveItemHsnAndGst('Natural Beeswax White Pellets', 'Candle Waxes')).toMatchObject({
      hsn: '1521',
      gstRatePct: 5,
    });
    expect(resolveItemHsnAndGst('Soy Wax 464 Flakes', 'Candle Waxes')).toMatchObject({
      hsn: '3404',
      gstRatePct: 18,
    });
    expect(resolveItemHsnAndGst('Sweet Almond Carrier Oil', 'Raw Butters & Carrier Oils')).toMatchObject({
      hsn: '1515',
      gstRatePct: 5,
    });
    expect(resolveItemHsnAndGst('Calcined Gypsum Powder', 'Dry Flowers and Clays')).toMatchObject({
      hsn: '2520',
      gstRatePct: 5,
    });
    expect(resolveItemHsnAndGst('Rose Pillar Silicone Mould', 'Candle & Pillar Moulds')).toMatchObject({
      hsn: '3926',
      gstRatePct: 18,
    });
    expect(resolveItemHsnAndGst('300ml Amber Glass Candle Jar', 'Candle Jars & Containers')).toMatchObject({
      hsn: '7013',
      gstRatePct: 18,
    });
  });

  it('applies CGST+SGST for Bihar intra-state orders and inherits principal supply rate on shipping', () => {
    const summary = computeInvoiceTaxBreakdown({
      items: [
        { name: 'Natural Beeswax White', quantity: 1, unitPricePaise: 10500, subtotalPaise: 10500 }, // 5% principal
      ],
      discountPaise: 0,
      shippingPaise: 10500, // shipping inherits 5% -> taxable 10000, tax 500
      state: 'Bihar',
      country: 'India',
    });
    expect(summary.isIntraState).toBe(true);
    expect(summary.principalGstRatePct).toBe(5);
    expect(summary.shippingTaxablePaise).toBe(10000);
    expect(summary.shippingTaxPaise).toBe(500);
    expect(summary.cgstPaise + summary.sgstPaise).toBe(summary.totalTaxPaise);
    expect(summary.igstPaise).toBe(0);
  });

  it('applies IGST for inter-state domestic orders and 0% zero-rated IGST for international exports', () => {
    const interState = computeInvoiceTaxBreakdown({
      items: [{ name: 'Soy Wax 464', quantity: 1, unitPricePaise: 11800, subtotalPaise: 11800 }],
      discountPaise: 0,
      shippingPaise: 0,
      state: 'Maharashtra',
      country: 'India',
    });
    expect(interState.isIntraState).toBe(false);
    expect(interState.igstPaise).toBe(1800);
    expect(interState.cgstPaise).toBe(0);

    const exportOrder = computeInvoiceTaxBreakdown({
      items: [{ name: 'Soy Wax 464', quantity: 1, unitPricePaise: 10000, subtotalPaise: 10000 }],
      discountPaise: 0,
      shippingPaise: 200000,
      state: 'NY',
      country: 'United States',
    });
    expect(exportOrder.isExport).toBe(true);
    expect(exportOrder.totalTaxPaise).toBe(0);
    expect(exportOrder.igstPaise).toBe(0);
  });

  it('buildOrderInvoicePdf emits valid PDF 1.4 bytes with invoice header', () => {
    const bytes = buildOrderInvoicePdf({
      orderId: '7e61f3b0-435d-4609-af2f-e6a723ed65fe',
      invoiceDate: '21 Dec 2026',
      status: 'PAID',
      paymentId: 'pay_test123',
      buyerName: 'Acme Candles Pvt Ltd',
      buyerBusinessName: 'Acme Candles Pvt Ltd',
      buyerGstin: '10ABCDE1234F1Z5',
      buyerEmail: 'accounts@acme.example',
      buyerPhone: '9876543210',
      shippingAddress: '123 Main Rd, Patna, Bihar 800001, India',
      placeOfSupply: 'Bihar',
      isExport: false,
      isIntraState: true,
      principalGstRatePct: 18,
      items: [
        {
          name: 'Soy Wax 464 Flakes',
          hsn: '3404',
          gstRatePct: 18,
          quantity: 1,
          unitPricePaise: 11800,
          taxablePaise: 10000,
          taxPaise: 1800,
          grossPaise: 11800,
        },
      ],
      subtotalPaise: 11800,
      discountPaise: 0,
      shippingPaise: 9000,
      shippingTaxablePaise: 7627,
      shippingTaxPaise: 1373,
      totalTaxablePaise: 17627,
      cgstPaise: 1587,
      sgstPaise: 1586,
      igstPaise: 0,
      totalTaxPaise: 3173,
      totalPaise: 20800,
    });
    const header = new TextDecoder().decode(bytes.slice(0, 8));
    expect(header).toBe('%PDF-1.4');
    expect(bytes.byteLength).toBeGreaterThan(1000);
  });
});
