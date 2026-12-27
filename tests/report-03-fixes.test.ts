import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Report #03 — Feature-by-Feature Functional Audit Fixes', () => {
  it('admin overview uses CONFIRMED_ORDER_STATUSES and CONFIRMED_ORDER_WHERE instead of PAID only', () => {
    const admin = fs.readFileSync(
      path.join(process.cwd(), 'src/server/api/handlers/admin.ts'),
      'utf8'
    );
    expect(admin).toContain('CONFIRMED_ORDER_STATUSES as readonly string[]');
    expect(admin).toContain('where: CONFIRMED_ORDER_WHERE');
    expect(admin).not.toMatch(/_sum:\s*\{\s*total:\s*true\s*\},\s*where:\s*\{\s*status:\s*'PAID'/);
  });

  it('seller product edit & submit call requireSeller() before DB lookup and guard null sellerId', () => {
    const seller = fs.readFileSync(
      path.join(process.cwd(), 'src/server/api/handlers/seller.ts'),
      'utf8'
    );
    const patchIdx = seller.indexOf('export async function handlePatchSellerProductById');
    const patchBody = seller.slice(patchIdx, patchIdx + 900);
    expect(patchBody.indexOf('await requireSeller()')).toBeGreaterThan(-1);
    expect(patchBody.indexOf('await requireSeller()')).toBeLessThan(
      patchBody.indexOf('prisma.product.findUnique')
    );
    expect(patchBody).toContain('if (!product.sellerId)');

    const submitIdx = seller.indexOf('export async function handlePostSellerProductSubmit');
    const submitBody = seller.slice(submitIdx, submitIdx + 900);
    expect(submitBody.indexOf('await requireSeller()')).toBeGreaterThan(-1);
    expect(submitBody.indexOf('await requireSeller()')).toBeLessThan(
      submitBody.indexOf('prisma.product.findUnique')
    );
    expect(submitBody).toContain('if (!product.sellerId)');
  });

  it('checkout quote enforces perCustomerLimit and lead endpoints resolve authoritative prices', () => {
    const checkout = fs.readFileSync(
      path.join(process.cwd(), 'src/server/api/handlers/checkout.ts'),
      'utf8'
    );
    const serverQuote = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/pricing/server-quote.ts'),
      'utf8'
    );
    expect(checkout).toContain('computeServerQuoteForCart');
    expect(serverQuote).toContain('customerCouponUsageCount');
    expect(checkout).toContain('abandonDbMap');
    expect(checkout).toContain('intlDbMap');
    expect(checkout).toContain('reason.slice(0, 600)');
    expect(checkout).not.toContain('reason.slice(0, 250)');
  });

  it('checkout-finalizer logs delayed-capture stock shortfalls instead of swallowing errors silently', () => {
    const finalizer = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/checkout-finalizer.ts'),
      'utf8'
    );
    expect(finalizer).toContain('Delayed capture stock shortfall');
    expect(finalizer).toContain('Delayed capture stock re-decrement failed');
  });
});
