import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { generateProductMetadata } from '@/lib/seo';

describe('Reports #09–#19 — Hygiene, DPDP Consent, UI/UX, Perf & SEO Fixes', () => {
  it('Report #09: .gitignore covers backups/ and mcp/shiprocket_config.json', () => {
    const gi = fs.readFileSync(path.join(process.cwd(), '.gitignore'), 'utf8');
    expect(gi).toContain('backups/');
    expect(gi).toContain('mcp/shiprocket_config.json');
  });

  it('Report #11: CookieConsent supports reopening via footer Cookie Preferences trigger', () => {
    const cc = fs.readFileSync(path.join(process.cwd(), 'src/components/CookieConsent.tsx'), 'utf8');
    const footer = fs.readFileSync(path.join(process.cwd(), 'src/components/BuyerFooter.tsx'), 'utf8');
    expect(cc).toContain('ekora:open-consent');
    expect(footer).toContain('Cookie Preferences');
    expect(footer).toContain('ekora:open-consent');
  });

  it('Report #12: policy pages share pt-28 top padding and /classes has a <main> landmark', () => {
    for (const rel of [
      'src/app/privacy/page.tsx',
      'src/app/terms/page.tsx',
      'src/app/refund-policy/page.tsx',
      'src/app/shipping-policy/page.tsx',
    ]) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
      expect(src).toContain('pt-28');
    }
    const classesSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/classes/page.tsx'), 'utf8');
    expect(classesSrc).toContain('<main className="min-h-screen');
  });

  it('Report #14: next.config.ts narrows htmlLimitedBots away from /.*/', () => {
    const cfg = fs.readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf8');
    expect(cfg).not.toContain('htmlLimitedBots: /.*/');
    expect(cfg).toContain('facebookexternalhit');
  });

  it('Report #15: robots.txt blocks /cart, /checkout, and /account without trailing slash only', () => {
    const robots = fs.readFileSync(path.join(process.cwd(), 'public/robots.txt'), 'utf8');
    expect(robots).not.toContain('Disallow: /cart/');
    expect(robots).toContain('Disallow: /cart');
    expect(robots).toContain('Disallow: /checkout');
    expect(robots).toContain('Disallow: /account');
  });

  it('Report #17: generateProductMetadata drops synthetic meta keywords stuffing', () => {
    const meta = generateProductMetadata({
      id: '375',
      title: 'Mango Butter',
      category: 'Raw Butters & Carrier Oils',
      price: 110,
      stock: 10,
      tags: ['wholesale', 'diy craft', 'mango butter'],
    });
    expect(meta.keywords).toBeUndefined();
  });
});
