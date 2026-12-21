# Ekora Bazaar â€” Complete Forensic Audit Index (22 Deliverables)

> **Status:** Read-only forensic investigation completed `2026-12-21`. **Zero repository files, database records, or production settings were modified.**
> **Evidence Base:** `ekorabazaar` repo (HEAD `4dafc49` + uncommitted diff), `ekorabazaar/stock-verification` Vault pipeline, legacy `stock-verification`, `variant-price-add`, `customer-intelligence`, live Railway PG 18.7 read-only queries (`133 MB`, 47 tables), live HTTP/HTML/XML probes, and 7 headless Chrome screenshots (`1440Ã—900` & `390Ã—844`).

## Urgent P0 Findings Discovered Live Today

1. **LIVE 1/100th underpricing on `/wholesale/*`:** All 36 Fragrance Oils & Skin Safe Fragrances display **`From â‚¹1.09`**, Essential Oils `From â‚¹1.32â€“â‚¹4.44`, Candle Waxes `From â‚¹0.70â€“â‚¹7.50`, Soap Bases mixed `â‚¹2.40` beside `â‚¹240` (`src/app/wholesale/[category]/page.tsx:187` â†’ `ProductCard.tsx:46` double-division bug).
2. **LIVE 100Ã— overpricing on `#1` trending product `/products/790`:** `Perfume Base Liquid` (label reads `400 Rs/kg`) shows **`100 ml â†’ â‚¹12,000`**, **`500 ml â†’ â‚¹25,000`**, **`1 Litre â†’ â‚¹35,000`** (`src/lib/variants.ts:273-274` `* 50` heuristic bug).
3. **Split-brain PostgreSQL databases + active Supabase uploads:** Local `.env` DB (`junction.proxy.rlwy.net`) stopped receiving Orders/Events/Users/Leads on **`2026-12-06T06:55Z`**, has `0` Supabase images, and marks `877bd063` `PUBLISHED` â€” while live `ekorabazaar.in` returns `404` for `877bd063`, `â‚¹109` for `3074`, and **3 Supabase Storage screenshots uploaded Dec 8 & Dec 16, 2026**.
4. **Shipping margin hemorrhage:** **`93.4%` (`7,417/7,943`)** of published DB products (`100%` of `products.json`) lack `weightKg`; **22/22 consecutive orders since Oct 1 paid flat `â‚¹90`** (including ~10+ kg shipped order `35704093`, ~â‚¹475â€“â‚¹550 undercollection). `0/35` orders created via Shiprocket API.
5. **Security & DPDP Act failures:** Plaintext seller passwords, bank accounts, IFSC, UPI, PAN, Aadhaar stored in `localStorage` + unauthenticated Firebase Storage KYC uploads + unconditional GA4/Microsoft Clarity ignoring `"Essential Only"` cookie banner.
6. **Global 390px mobile overflow + `/shop` #1 item is a `â‚¹3` surgical mask:** Announcement bar, `ACCOUNT`, cart, menu, and cookie `"Accept All"` button are clipped off-screen on 390px mobile; `/shop` slot #1 is a blue surgical face mask categorized under `Silicone & Baking Molds`.

## All 22 Separate Reports

1. [01 â€” Executive Business & Technical Audit](./01-executive-business-and-technical-audit.md)
2. [02 â€” System Architecture & Dependency Map](./02-system-architecture-and-dependency-map.md)
3. [03 â€” Feature-by-Feature Functional Audit](./03-feature-by-feature-functional-audit.md)
4. [04 â€” Shipping & Delivery Forensic Audit](./04-shipping-and-delivery-forensic-audit.md)
5. [05 â€” Financial Calculation & Profitability Audit](./05-financial-calculation-and-profitability-audit.md)
6. [06 â€” Database & Scraper Data-Flow Audit](./06-database-and-scraper-data-flow-audit.md)
7. [07 â€” Code Consistency & Architectural Discrepancies](./07-code-consistency-and-architectural-discrepancies.md)
8. [08 â€” Security Vulnerability Assessment](./08-security-vulnerability-assessment.md)
9. [09 â€” Historical Data Exposure & Incident Assessment](./09-historical-data-exposure-and-incident-assessment.md)
10. [10 â€” Verified Personal Data Inventory](./10-verified-personal-data-inventory.md)
11. [11 â€” Privacy Policy & Compliance Gap Analysis (+ Rewrite)](./11-privacy-policy-and-compliance-gap-analysis.md)
12. [12 â€” UI/UX & Design Audit (With Live Screenshots)](./12-ui-ux-and-design-audit-with-screenshots.md)
13. [13 â€” Technology Stack & Scalability Assessment](./13-technology-stack-and-scalability-assessment.md)
14. [14 â€” Performance & Core Web Vitals Report](./14-performance-and-core-web-vitals-report.md)
15. [15 â€” Existing Google Indexing Intelligence Report](./15-existing-google-indexing-intelligence-report.md)
16. [16 â€” Indexed vs. Non-Indexed Product Comparison](./16-indexed-vs-non-indexed-product-comparison.md)
17. [17 â€” Product Metadata Duplication Analysis](./17-product-metadata-duplication-analysis.md)
18. [18 â€” Organic Growth Opportunity Report](./18-organic-growth-opportunity-report.md)
19. [19 â€” SEO Equity Preservation & Expansion Strategy](./19-seo-equity-preservation-and-expansion-strategy.md)
20. [20 â€” Prioritized Implementation Roadmap](./20-prioritized-implementation-roadmap.md)
21. [21 â€” Regression Testing & Verification Plan](./21-regression-testing-and-verification-plan.md)
22. [22 â€” Investigation Coverage & Unresolved Questions](./22-investigation-coverage-and-unresolved-questions.md)
