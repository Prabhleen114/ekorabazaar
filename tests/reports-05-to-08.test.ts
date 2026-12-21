import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { computePricingQuote } from '@/lib/pricing/pricing-engine';
import { FALLBACK_CONFIG, FALLBACK_TIERS } from '@/lib/checkout-config';

describe('Reports #05–#08 — Financial, Consistency & Security Fixes', () => {
  it('Report #05: international export orders compute 0% GST (zero-rated)', () => {
    const intlQuote = computePricingQuote({
      items: [{ productId: '1', title: 'Essential Oil', price: 1000, quantity: 1, weightKg: 1 }],
      tiers: FALLBACK_TIERS,
      config: FALLBACK_CONFIG,
      shippingMethod: 'INTERNATIONAL',
      country: 'United States',
    });
    expect(intlQuote.tax).toBe(0);

    const domQuote = computePricingQuote({
      items: [{ productId: '1', title: 'Essential Oil', price: 1000, quantity: 1, weightKg: 1 }],
      tiers: FALLBACK_TIERS,
      config: FALLBACK_CONFIG,
      shippingMethod: 'STANDARD',
      country: 'India',
    });
    expect(domQuote.tax).toBeGreaterThan(0);
  });

  it('Report #05: admin order email displays Subtotal, Total Discount, Shipping, and GST (incl.)', () => {
    const emailSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/email.ts'), 'utf8');
    expect(emailSrc).toContain('Subtotal:');
    expect(emailSrc).toContain('Total Discount');
    expect(emailSrc).toContain('Shipping:');
    expect(emailSrc).toContain('GST (incl.):');
  });

  it('Report #07 & #08: storefront hides raw seller address, drops tiered claim, unifies apply email, logs audit failures', () => {
    const storeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/app/store/[sellerId]/page.tsx'),
      'utf8'
    );
    expect(storeSrc).not.toContain('streetAddress: seller.businessDetails.address');
    expect(storeSrc).not.toContain('Tiered B2B pricing');

    const miscSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/server/api/handlers/misc.ts'),
      'utf8'
    );
    expect(miscSrc).not.toContain("to: 'ekoratech@gmail.com'");
    expect(miscSrc).toContain('CONTACT_INQUIRY_EMAIL');

    const auditSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/audit.ts'), 'utf8');
    expect(auditSrc).toContain("console.error('[AUDIT] DB persistence failed:'");
  });
});
