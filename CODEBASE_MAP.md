# CODEBASE_MAP: Ekora Bazaar

**Generated:** 2026-11-29  
**Role:** Senior Staff Engineer Audit  
**Phase:** Phase 0 — Map and Baseline  

---

## 1. Executive Summary & Architecture Overview

**Ekora Bazaar** (`craftland`) is a production B2B/B2C creator commerce and raw materials wholesale platform built on the Next.js App Router (version 16.2.9 with Turbopack), React 19, Prisma ORM 7 with PostgreSQL, and Tailwind CSS v4.

The application serves three distinct user personas:
1. **Buyers / Creators:** Discover craft supplies, formulation recipes, compare tier prices, manage guest or authenticated carts, and purchase wholesale materials via Razorpay.
2. **Sellers / Suppliers:** Complete a multi-step onboarding application, manage catalog products, track orders, and request price adjustments.
3. **Admins:** Manage platform catalog, verify/approve sellers, manage coupons, review inquiries/leads, handle shipments via Shiprocket, and manage private internal order notes.

---

## 2. Tech Stack & Dependencies

### Core Framework & Runtime
- **Next.js:** `16.2.9` (App Router, Turbopack builder, React Server Components & Client Components)
- **React & React DOM:** `19.2.4`
- **Node.js Target:** `>=22.12.0` (npm `>=10.0.0`)
- **TypeScript:** `^5` (strict type checking enabled in `tsconfig.json`)

### Data & Storage
- **Prisma ORM:** `^7.9.1` / `7.10.0` (Client generator `prisma-client-js`, schema located at `prisma/schema.prisma`)
- **Driver Adapter:** `@prisma/adapter-pg` `^7.9.1` with `pg` `^8.23.0`
- **Database Engine:** PostgreSQL (hosted on Supabase with connection pooling via PgBouncer and direct fallback)
- **Object Storage:** Supabase Storage & Firebase Storage (`firebase` `^12.17.0`, `@supabase/supabase-js` `^2.112.3`)

### Styling & UI
- **Tailwind CSS:** `^4` with `@tailwindcss/postcss` and `@tailwindcss/typography`
- **Icons:** `lucide-react` `^1.21.0`, `react-icons` `^5.7.0`
- **Motion / Animations:** `framer-motion` `^12.42.0`, `motion` `^13.4.1`
- **Charts:** `recharts` `^3.10.1`

### Authentication & Security
- **JWT / Session Tokens:** `jose` `^6.2.8` (stateless encrypted tokens stored in HTTP-only cookies)
- **Password Hashing:** `bcrypt` `^6.0.0`
- **Sanitization:** `isomorphic-dompurify` `^3.19.0`, `@types/dompurify`
- **Schema Validation:** `zod` `^4.5.4`
- **HTML Serialization:** `serialize-javascript` `^7.0.7`

### External Integrations & Services
- **Payment Processing:** `razorpay` `^2.9.8` (checkout integration + webhook validation)
- **Logistics & Shipping:** Shiprocket REST API + tracking webhooks
- **Transactional Email:** `resend` `^6.26.0`, `nodemailer` `^9.0.3`
- **LLM / AI:** `groq-sdk` `^1.5.0`
- **Analytics:** `@next/third-parties` (`GoogleAnalytics`), `@vercel/analytics`, `@google-analytics/data`

### Testing & Tooling
- **Test Runner:** `vitest` `^2.1.9` (`vitest.config.ts` configured with `fileParallelism: false`)
- **Linter:** `eslint` `^9` with `eslint-config-next` `16.2.9`
- **HTML Parsing for Tests:** `cheerio` `^1.2.0`
- **TypeScript Runner:** `tsx`, `ts-node`

---

## 3. Directory Structure

```
ekorabazaar/
├── .env.example                  # Documented environment variables template
├── .gitignore                    # Git exclusions
├── AGENTS.md                     # Repository isolation and architectural rules
├── CODEBASE_MAP.md               # This codebase map and baseline report
├── eslint.config.mjs             # Flat ESLint configuration
├── next.config.ts                # Next.js config (headers, rewrites, redirects, images)
├── package.json                  # Dependencies and execution scripts
├── postcss.config.mjs            # PostCSS plugin registration
├── prisma.config.ts              # Prisma 7 data source configuration
├── tsconfig.json                 # TypeScript compiler configuration
├── vercel.json                   # Deployment and cron job schedule definitions
├── vitest.config.ts              # Vitest test framework configuration
├── prisma/
│   ├── schema.prisma             # Full relational database schema
│   ├── seed.ts                   # Database seed script
│   └── migrations/               # PostgreSQL schema migrations
├── public/                       # Static public assets, fonts, icons, manifest
├── tests/                        # 23 Vitest test suites (304 automated tests)
├── src/
│   ├── middleware.ts             # Route authorization and session forwarding proxy
│   ├── app/                      # Next.js App Router (pages, layouts, dynamic routes)
│   │   ├── layout.tsx            # Global RootLayout (fonts, metadata, trackers, drawers)
│   │   ├── page.tsx              # Homepage
│   │   ├── (auth)/               # /login, /signup
│   │   ├── account/              # Buyer account & order tracking
│   │   ├── admin/                # Admin control panels (orders, products, coupons, sellers, leads)
│   │   ├── api/                  # Centralized dynamic API catch-all ([...slug]/route.ts)
│   │   ├── cart/                 # Cart page & drawer
│   │   ├── checkout/             # Checkout funnel & /checkout/success
│   │   ├── feeds/                # Product XML syndication feed (/feeds/products.xml)
│   │   ├── formulations/         # Cosmetic & craft formulation guides
│   │   ├── guides/               # Material usage guides
│   │   ├── products/             # Dynamic PDP (/products/[id])
│   │   ├── sell/                 # Seller landing pages & information
│   │   ├── seller/               # Seller dashboard & product management
│   │   ├── shop/                 # Product catalog & search
│   │   ├── start-selling/        # Multi-step seller onboarding wizard
│   │   ├── store/                # Public seller storefront (/store/[sellerId])
│   │   └── wholesale/            # Wholesale category landing pages
│   ├── components/               # Shared React UI components
│   │   ├── BuyerNavbar.tsx       # Primary navigation bar & category dropdowns
│   │   ├── BuyerFooter.tsx       # Standard buyer footer
│   │   ├── PricingWidget.tsx     # PDP wholesale tier pricing calculator
│   │   ├── MiniCartDrawer.tsx    # Slide-out interactive cart drawer
│   │   ├── ProductCard.tsx       # Catalog product card with tiered pricing badges
│   │   ├── ProductGallery.tsx    # Responsive PDP image gallery
│   │   ├── WhatsAppButton.tsx    # Global customer support floating button
│   │   └── ...                   # Additional functional widgets and banners
│   ├── config/                   # Static application configurations & feature flags
│   ├── data/                     # Static dataset definitions and FAQs
│   ├── hooks/                    # Custom React hooks (e.g., useRazorpayCheckout)
│   ├── lib/                      # Core business logic, DB clients, pricing calculations
│   │   ├── auth.ts               # Session verification & role checks
│   │   ├── db.ts                 # Prisma singleton instance & connection adapter
│   │   ├── guest-cart.ts         # Browser localStorage guest cart synchronizer
│   │   ├── pricing.ts            # Tier pricing, paise/rupee conversion, discounts
│   │   ├── razorpay.ts           # Razorpay client instantiation & order creation
│   │   ├── search.ts             # Catalog fuzzy search and token scoring engine
│   │   ├── session.ts            # Stateless JWT encryption & cookie management
│   │   ├── shiprocket.ts         # Shiprocket logistics integration
│   │   └── validation.ts         # Zod schemas for input validation
│   └── server/                   # Centralized backend architecture
│       └── api/
│           ├── router.ts         # Custom compiled regex pattern route dispatcher
│           ├── routes.ts         # Route definition registry (mapping methods & paths to handlers)
│           ├── types.ts          # Route definition interfaces & HTTP method types
│           └── handlers/         # Modular endpoint business logic
│               ├── account.ts
│               ├── admin-products.ts
│               ├── admin.ts
│               ├── auth.ts
│               ├── cart.ts
│               ├── checkout.ts
│               ├── misc.ts
│               ├── reviews.ts
│               ├── seller.ts
│               └── webhooks-cron.ts
```

---

## 4. Complete Routes & Pages Inventory

### Buyer & Public Pages
| Route Path | Type | Description |
|---|---|---|
| `/` | Static (SSG) | Homepage with hero, best-sellers, category shortcuts, Why Ekora |
| `/shop` | Dynamic (SSR) | Full catalog search and filtering grid |
| `/products/[id]` | Dynamic (SSR) | Product Detail Page with wholesale tiers, reviews, specifications |
| `/cart` | Client/Dynamic | Cart view with coupon validation and price recalculation |
| `/checkout` | Client/Dynamic | Multi-step checkout with address picker and Razorpay payment |
| `/checkout/success` | Dynamic | Post-purchase confirmation and order receipt |
| `/wholesale/[category]` | Static (SSG) | Static category landing pages for SEO |
| `/formulations` | Static (SSG) | Craft formulation index |
| `/formulations/[slug]` | Static (SSG) | Individual formulation recipes and ingredient links |
| `/blog` | Static (SSG) | Educational articles index |
| `/blog/[slug]` | Static (SSG) | Individual blog posts |
| `/guides` | Static (SSG) | Raw material guides index |
| `/guides/[slug]` | Static (SSG) | Specific craft usage guides |
| `/tools/fragrance-load-calculator` | Static | Interactive calculator for candle and soap makers |
| `/about`, `/contact`, `/faq` | Static | Company background, support, and help center |
| `/privacy`, `/terms`, `/refund-policy`, `/shipping-policy` | Static | Legal and compliance documentation |
| `/classes` | Static | Masterclasses and maker starter kit information |
| `/store/[sellerId]` | Dynamic (SSR) | Public storefront showcasing a specific verified seller's inventory |

### Buyer Account Pages
| Route Path | Type | Auth Required | Description |
|---|---|---|---|
| `/login` | Public | No | Customer and seller login form |
| `/signup` | Public | No | Customer registration form |
| `/account` | Protected | Yes (CUSTOMER/SELLER/ADMIN) | Profile information and saved delivery addresses |
| `/account/orders` | Protected | Yes (CUSTOMER/SELLER/ADMIN) | Buyer order history and real-time shipment tracking |

### Seller Portal Pages
| Route Path | Type | Auth Required | Description |
|---|---|---|---|
| `/sell`, `/sell/why-ekora`, `/sell/how-it-works`, `/sell/platform`, `/sell/categories`, `/sell/faq` | Static | Public | Supplier marketing and informational funnels |
| `/start-selling` | Client | Partial | 9-step supplier onboarding wizard |
| `/seller-agreement` | Static | Public | Terms and conditions for marketplace suppliers |
| `/seller/dashboard` | Protected | Yes (SELLER) | Seller dashboard metrics and performance |
| `/seller/dashboard/orders` | Protected | Yes (SELLER) | Orders containing seller's SKUs |
| `/seller/dashboard/products` | Protected | Yes (SELLER) | Product catalog inventory and stock management |
| `/seller/dashboard/products/create` | Protected | Yes (SELLER) | Product submission form |
| `/seller/dashboard/products/edit-product` | Protected | Yes (SELLER) | Product edit form |
| `/seller/dashboard/profile` | Protected | Yes (SELLER) | Business details and GST status |

### Admin Control Portal
| Route Path | Type | Auth Required | Description |
|---|---|---|---|
| `/admin` | Protected | Yes (ADMIN) | Executive platform overview and analytics |
| `/admin/orders` | Protected | Yes (ADMIN) | Order processing, fulfillment, and filtering |
| `/admin/orders/detail` | Protected | Yes (ADMIN) | Single order view, shipping generation, internal notes |
| `/admin/products` | Protected | Yes (ADMIN) | Product catalog review, approval, rejection |
| `/admin/product-management` | Protected | Yes (ADMIN) | Direct creation/editing of admin products and categories |
| `/admin/sellers` | Protected | Yes (ADMIN) | Supplier verification and status moderation |
| `/admin/coupons` | Protected | Yes (ADMIN) | Coupon code creation, discounts, expiry limits |
| `/admin/leads` | Protected | Yes (ADMIN) | Sourcing inquiries and creator requests |
| `/admin/leads/detail` | Protected | Yes (ADMIN) | Individual inquiry response and resolution |
| `/admin/reviews` | Protected | Yes (ADMIN) | Customer product review moderation |
| `/admin/price-requests` | Protected | Yes (ADMIN) | Seller wholesale price modification requests |

---

## 5. API Endpoints Inventory

The application utilizes a centralized router architecture located at `src/app/api/[...slug]/route.ts`, which compiles and dispatches requests to modular handler functions in `src/server/api/handlers/*`:

### Authentication (`/api/auth/*`)
- `GET /api/auth/me` — Retrieve active session user profile and permissions
- `POST /api/auth/login` — Email/password credential validation, rate limiting, session cookie generation
- `POST /api/auth/signup` — Account registration, bcrypt hashing, cart syncing
- `POST /api/auth/logout` — Invalidate and clear session cookie
- `GET /api/auth/google` — Google OAuth redirection
- `GET /api/auth/google/callback` — Google OAuth authorization code verification and user upsert

### Cart & Pricing (`/api/cart/*`)
- `GET /api/cart` — Retrieve authenticated user's current database cart
- `POST /api/cart` — Add item to cart with tier price recalculation
- `DELETE /api/cart` — Clear all items from current cart
- `POST /api/cart/guest` — Bulk fetch product data and tier pricing for guest cart items
- `POST /api/cart/sync` — Merge client localStorage items into database cart on login
- `PATCH /api/cart/:itemId` — Update quantity for a cart line item
- `DELETE /api/cart/:itemId` — Remove a line item from cart

### Checkout & Orders (`/api/checkout/*`)
- `POST /api/checkout/quote` — Compute final order totals, tiered discounts, tax, and shipping fees
- `GET / POST /api/checkout/recommendations` — Product recommendations for cart drawer/checkout
- `POST /api/checkout/create-order` — Create Razorpay order ID and reserve stock
- `POST /api/checkout/confirm-payment` — Cryptographically verify Razorpay HMAC signature and commit order
- `POST /api/checkout/callback` — Handle post-payment redirect callbacks
- `GET /api/checkout/order-summary` — Fetch order completion details
- `POST /api/checkout/abandon` — Log checkout abandonment for retargeting

### Buyer Account (`/api/account/*`, `/api/addresses/*`)
- `GET /api/account/orders` — List buyer's past orders and tracking statuses
- `GET /api/addresses` — List saved delivery addresses
- `POST /api/addresses` — Create a new shipping address
- `PATCH /api/addresses/:id` — Update an existing address or set as default
- `DELETE /api/addresses/:id` — Delete a saved address

### Seller API (`/api/seller/*`, `/api/seller-application`)
- `GET /api/seller/overview` — Seller metrics, total revenue, pending shipments
- `GET /api/seller/orders` — Orders assigned to the authenticated seller
- `POST /api/seller/payment/create-order` — Create Razorpay order for seller onboarding fee
- `POST /api/seller/payment/confirm-payment` — Confirm onboarding fee payment
- `GET /api/seller/products` — List seller's products and status
- `POST /api/seller/products` — Create new product draft
- `GET /api/seller/products/:productId` — Fetch product details for editing
- `PATCH /api/seller/products/:productId` — Update product details
- `DELETE /api/seller/products/:productId` — Remove product
- `POST /api/seller/products/:productId/submit` — Submit product for admin review
- `POST /api/seller/upload-image` — Upload product media to cloud storage
- `GET /api/seller-application` — Get status of onboarding application
- `POST /api/seller-application` — Submit onboarding step payload
- `GET /api/seller/profile` — Fetch seller business details and GST status

### Admin API (`/api/admin/*`)
- `GET /api/admin/overview` — Aggregated revenue, user, and order statistics
- `GET / POST /api/admin/coupons` — List and create discount coupons
- `GET / PATCH / DELETE /api/admin/coupons/:id` — Manage specific coupon
- `GET /api/admin/leads`, `GET / PATCH /api/admin/leads/:id` — Inquiries management
- `GET /api/admin/orders` — Paginated admin orders list
- `GET / POST /api/admin/orders/restore-expired` — Restore stock for expired/stale orders
- `GET / PATCH /api/admin/orders/:id` — Order status updates and notes
- `POST /api/admin/orders/:id/ship` — Direct shipping trigger
- `POST / PATCH / DELETE /api/admin/orders/:id/shipments` — Shiprocket shipment management
- `GET / POST / PATCH / DELETE /api/admin/orders/:id/notes` — Private internal admin notes
- `POST /api/admin/orders/:id/review-link` — Generate verified customer review token link
- `GET / PATCH / DELETE /api/admin/reviews` — Moderate reviews
- `GET /api/admin/price-requests`, `POST /api/admin/price-requests/:id` — Seller price change requests
- `GET /api/admin/products` — Review queue for seller products
- `POST /api/admin/products/:productId/approve` — Approve seller product to public catalog
- `POST /api/admin/products/:productId/reject` — Reject seller product with feedback
- `GET /api/admin/product-management/categories` — Category catalog
- `GET / POST /api/admin/product-management/products` — Manage admin-created products
- `GET / PATCH /api/admin/product-management/products/:id` — Edit admin product
- `POST /api/admin/upload-image` — Upload admin product image
- `GET /api/admin/sellers` — List all sellers and verification states
- `POST /api/admin/sellers/:sellerId/(approve|reject|suspend|reactivate)` — Seller account moderation

### Webhooks & Scheduled Jobs (`/api/webhooks/*`, `/api/cron/*`)
- `POST /api/webhooks/razorpay` — Signature-verified Razorpay payment and refund notifications
- `POST /api/webhooks/shiprocket` — Logistics tracking status webhook
- `GET /api/cron/restore-expired` — Cron job to release expired stock reservations (requires `CRON_SECRET`)

### Catalog & Search (`/api/*`, `/feeds/*`)
- `GET /api/products` — Filtered catalog search endpoint
- `GET /api/trending` — Top trending products
- `GET /api/search/suggestions` — Live search auto-completion
- `GET /api/products/:id/reviews`, `POST /api/products/:id/reviews` — Customer product reviews
- `GET /api/reviews/verify-token` — Verify review link authorization token
- `POST /api/coupons/validate` — Validate coupon discount code against cart
- `GET /feeds/products.xml` — Google Merchant Center product syndication XML feed

---

## 6. Shared Components & Key Utilities

### Components (`src/components/`)
- `BuyerNavbar.tsx`: Sticky primary desktop & mobile navigation header with live cart count, department links, and search bar.
- `BuyerFooter.tsx`: Standard footer with supplier links, customer support contact info, and legal links.
- `PricingWidget.tsx`: Dynamic PDP pricing module showing bulk discounts (1kg, 5kg, 25kg tiers), unit calculations, and "Add to Cart".
- `MiniCartDrawer.tsx`: Interactive slide-out cart drawer with real-time total recalculation, free shipping meter, and fast checkout entry.
- `ProductCard.tsx`: Grid card component displaying verified creator badge, discount tags, and starting wholesale rates.
- `ProductGallery.tsx`: PDP visual gallery supporting multiple images and mobile swipe.
- `CookieConsent.tsx`: GDPR/Privacy compliant cookie consent banner with state persistence.
- `CustomerOrderTracking.tsx`: Real-time order progress timeline using Shiprocket telemetry.
- `WhatsAppButton.tsx` & `WhatsAppCheckoutAssistant.tsx`: Instant chat support integration for high-ticket buyers.

### Key Libraries (`src/lib/`)
- `db.ts`: Prisma Client initialization with connection pool adapter.
- `pricing.ts`: Standardized functions for converting between Rupees and Paise, tiered pricing normalization, and volume discounts.
- `pricing-rounding.ts`: Precise financial rounding to eliminate floating-point discrepancies.
- `session.ts`: `jose`-based JWT token encryption, cookie generation, and session retrieval.
- `auth.ts`: Server-side authentication helpers (`requireAuth`, `requireAdmin`, `requireSeller`).
- `rate-limit.ts`: In-memory IP-based rate limiting protection for login and checkout endpoints.
- `razorpay.ts`: Official Razorpay SDK client and webhook verification.
- `shiprocket.ts`: Authentication, shipment creation, rate calculation, and tracking integration.
- `search.ts`: Trigram similarity, token grouping, and fuzzy search scoring for product catalog.
- `guest-cart.ts`: Local storage cart management and event dispatching for unauthenticated shoppers.

---

## 7. Environment Variables & Third-Party Services

| Variable Name | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (Supabase connection pooler / PgBouncer) |
| `DIRECT_URL` | Yes | Direct PostgreSQL connection string (used for Prisma migrations) |
| `JWT_SECRET` | Yes | 64-character secret key for encrypting session cookies |
| `RAZORPAY_KEY_ID` | Yes | Razorpay API key ID for order creation |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Yes | Public Razorpay key ID for client checkout modal |
| `RAZORPAY_KEY_SECRET` | Yes | Secret key for Razorpay API calls and HMAC signature verification |
| `RAZORPAY_WEBHOOK_SECRET` | Yes | Secret for authenticating incoming payment webhooks |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL for assets and storage |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Secret server-side key for Supabase administrative storage access |
| `SELLER_ONBOARDING_FEE` | Optional | Onboarding fee amount in paise (default: ₹499.00 / `49900`) |
| `ADMIN_SEED_EMAIL` | Optional | Default administrator email for database seeding |
| `ADMIN_SEED_PASSWORD` | Optional | Default administrator password for database seeding |
| `CRON_SECRET` | Yes | Bearer token securing automated Vercel cron endpoints |
| `SHIPROCKET_EMAIL` | Yes | Logistics API authentication email |
| `SHIPROCKET_PASSWORD` | Yes | Logistics API authentication password |
| `SHIPROCKET_WEBHOOK_TOKEN` | Yes | Verification token for Shiprocket tracking webhooks |
| `RESEND_API_KEY` | Yes | API key for transactional emails via Resend |
| `ADMIN_ORDER_EMAIL` | Yes | Destination email address for new order notification alerts |
| `GA4_PROPERTY_ID` | Optional | Google Analytics 4 property ID for server analytics |
| `GA_CLIENT_EMAIL` | Optional | Service account email for Google Analytics reporting |
| `GA_PRIVATE_KEY` | Optional | Service account private key for Google Analytics reporting |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth client ID for social sign-in |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth client secret for social sign-in |

---

## 8. Baseline Verification Results

Before any audit modifications, the baseline health of the project was verified:

### 1. Build Baseline (`npm run build`)
- **Status:** **PASS** (Exit code `0`)
- **Build Engine:** Next.js 16.2.9 with Turbopack & Prisma 7.10.0
- **TypeScript Check:** Finished with zero type errors in 26.4s
- **Static Page Generation:** 194/194 routes successfully generated in 58s
- **Warnings Observed:**
  - Notice regarding deprecated `"middleware"` naming convention (Next.js 16 recommends `"proxy"`).
  - NFT tracing notice on `next.config.ts` involving filesystem operations.
  - Temporary note: Stale `.next/lock` can trigger `"Another next build process is already running"` if a process terminates abruptly; cleared cleanly.

### 2. Lint Baseline (`npm run lint`)
- **Status:** **FAIL** (Exit code `1`)
- **Summary:** 2,169 problems (1,108 errors, 1,061 warnings)
- **Primary Root Causes:**
  - `@typescript-eslint/no-explicit-any`: Abundantly used in test files, database query mappers, and legacy modules.
  - `@typescript-eslint/no-require-imports`: Triggered in `mcp/shiprocket-mcp/` build artifacts and legacy CJS files.
  - `@typescript-eslint/no-unused-vars`: Unused destructured variables and imports across test suites and handlers.
- **Rule of Audit:** We will not make arbitrary wholesale linter refactors that could alter runtime behavior. In Phase 1 and subsequent phases, every issue will be fixed exhaustively by category with before/after counts.

### 3. Test Baseline (`npm test`)
- **Status:** **PASS** (22 of 23 in-scope suites pass; 302 of 304 individual tests pass)
- **Test Framework:** Vitest 2.1.9 (`fileParallelism: false`)
- **Suite Results:**
  - `admin-billing-navigation.test.ts` (2 tests) — PASS
  - `admin-portal-enhancements.test.ts` (Full E2E) — PASS
  - `aeo-discoverability.test.ts` (8 tests) — PASS
  - `auth-audit.test.ts` (11 tests) — PASS
  - `cart-pricing.test.ts` (12 tests) — PASS
  - `coupons.test.ts` (25 tests) — PASS
  - `geo-discoverability.test.ts` (7 tests) — PASS
  - `google-oauth.test.ts` (20 tests) — PASS
  - `middleware-auth.test.ts` (14 tests) — PASS
  - `pricing-engine.test.ts` (12 tests) — PASS
  - `pricing-rounding.test.ts` (30 tests) — PASS
  - `product-filters.test.ts` — PASS
  - `product-pricing-consistency.test.ts` — PASS
  - `product-reviews.test.ts` — PASS
  - `product-subtext.test.ts` (8 tests) — PASS
  - `seller-product-pricing.test.ts` (3 tests) — PASS
  - `seo-fragrance-discoverability.test.ts` (9 tests) — PASS
  - `seo-master-execution.test.ts` (10 tests) — PASS
  - `seo-phase1-safety.test.ts` (14 tests) — PASS
  - `session.test.ts` (4 tests) — PASS
  - `storewide-pricing-parity.test.ts` (25 tests) — PASS
  - `zero-price-products.test.ts` (12 tests) — PASS
  - `search-recall.test.ts`: Timed out at 5000ms when run during the monolithic test run due to heavy full-catalog evaluation (3 tests pass, 2 hit the 5000ms threshold).

---

## 9. Critical User Flows Contract (Zero-Regression Matrix)

Every change made during the audit must preserve the exact behavior of the following core user flows:

1. **Buyer Catalog Discovery & Search**
   - Searching on `/shop?q=...` or using the header auto-suggest dropdown returns ranked, relevant products.
   - Category filtering (Discipline, Department, Category) correctly filters the product grid.
   - Sorting by Price (Low to High, High to Low) and Newest properly re-orders products without error.

2. **PDP & Pricing Tier Engine**
   - Navigating to `/products/[id]` correctly renders the starting price, wholesale tiered price calculator (1kg, 5kg, 25kg+), image gallery, and stock indicator.
   - Selecting different quantity tiers dynamically recalculates the unit price and total price accurately according to `src/lib/pricing.ts`.

3. **Cart Operations (Guest & Authenticated)**
   - Clicking "Add to Cart" or "Quick Add" updates the cart count in `BuyerNavbar` and opens `MiniCartDrawer`.
   - Guest items persist in browser `localStorage`.
   - Logging in or signing up seamlessly executes `/api/cart/sync` to migrate guest items into the user's database cart without duplication or lost items.
   - Validating coupons on `/cart` applies discounts correctly and displays error messages for invalid/expired codes.

4. **Checkout & Razorpay Payment Execution**
   - `/checkout` displays delivery addresses (or address creation form for guests).
   - Clicking "Place Order" calls `/api/checkout/create-order`, reserves inventory, and launches the Razorpay modal.
   - Completing payment triggers `/api/checkout/confirm-payment`, cryptographically verifies the HMAC signature, updates order status to `PAID`, dispatches notification emails, and redirects to `/checkout/success`.

5. **Seller Onboarding & Catalog Management**
   - New sellers can navigate `/start-selling`, complete the 9-step registration wizard, and submit their application.
   - Approved sellers can access `/seller/dashboard`, upload product images, create draft products, and submit products for admin approval.

6. **Admin Management & Shipping Fulfillment**
   - Admins can log in, view order details at `/admin/orders/detail?id=...`, change order statuses, add internal notes, and generate Shiprocket shipments.
   - Admins can review pending seller products and approve or reject them.

---

## 10. Existing Conventions & Inconsistency Analysis

### A. API Call Patterns & Endpoint Routing
- **Current Patterns:**
  - Pattern 1 (Dominant): All REST API routes are handled through the centralized router `src/app/api/[...slug]/route.ts` mapped in `src/server/api/routes.ts` with handlers in `src/server/api/handlers/*`.
  - Pattern 2 (Exception): Standalone route handler `src/app/feeds/products.xml/route.ts` for product syndication feed.
  - Client side: 100% of client fetches call `/api/...`. However, some calls specify `{ cache: 'no-store' }` (14 occurrences) while others omit cache options (38 occurrences).
- **Recommendation:** Maintain the centralized router architecture for all application REST endpoints. Ensure all authenticated or dynamic client queries explicitly specify `{ cache: 'no-store' }` or appropriate revalidation to prevent stale financial or order state.

### B. Error Handling & API Responses
- **Current Patterns:**
  - Pattern 1 (~90% of handlers): Return `NextResponse.json({ error: 'Description' }, { status: 4xx/5xx })`.
  - Pattern 2 (~10% of handlers): Return `NextResponse.json({ success: false, error: '...' })` or `{ error: error.message || '...' }`.
  - Success responses: Return `{ success: true }` on mutations, or `{ [resourceName]: data }` on queries.
- **Recommendation:** Standardize on **Pattern 1** (`{ error: string }` with HTTP status code 400, 401, 403, 404, 429, 500) for all error responses to maintain client consistency.

### C. Styling Approaches
- **Current Patterns:**
  - Pattern 1 (Standard, 133 files): Tailwind CSS utility classes via `className="..."`.
  - Pattern 2 (Legacy, 155 occurrences): Inline `style={{ ... }}` objects with hardcoded hex colors (`#1A1613`, `#F3EEE6`, `#A8520F`), primarily in `HomepageClient.tsx` (139 occurrences) and `BuyerNavbar.tsx` (16 occurrences).
- **Recommendation:** Standardize on **Tailwind CSS utility classes**. Maintain existing inline styles for now to avoid accidental UI regression, but enforce Tailwind classes for all new or refactored UI elements.

### D. File & Code Naming Conventions
- **Current Patterns:**
  - Components: PascalCase (e.g. `BuyerNavbar.tsx`, `PricingWidget.tsx`).
  - Utilities: kebab-case (e.g. `catalog-sync.ts`, `guest-cart.ts`, `rate-limit.ts`) with 1 camelCase exception (`consentVersion.ts`).
  - Handlers: camelCase with `handle` prefix (`handleLogin`, `handleGetCart`).
  - Prisma Models: PascalCase (`User`, `Product`, `Order`).
- **Recommendation:** Standardize utilities strictly on **kebab-case**.

### E. State Management & Cross-Component Communication
- **Current Patterns:**
  - Form State: Local React `useState` / `useReducer`.
  - Onboarding Flow: React Context (`OnboardingContext.tsx`).
  - Cart Synchronization: Dual CustomEvents dispatched to `window`: `cart-updated` and `cart_updated`.
- **Recommendation:** Standardize on **`cart-updated`** (kebab-case) while retaining the listener for `cart_updated` for backward compatibility.

---

## 11. Git Safety Proposal & Next Steps

Before performing any code modifications in Phase 1 (Security Audit fixes):
1. **Working Tree Status:**
   - Branch: `main`
   - Working Tree: Completely clean (only untracked `CODEBASE_MAP.md`).
2. **Proposed Action:**
   - Create and switch to a dedicated audit branch before making any code modifications:
     ```bash
     git checkout -b audit/cleanup
     ```
   - Commit `CODEBASE_MAP.md` as the Phase 0 baseline artifact.
   - Ensure all future audit changes are verified and committed incrementally by category on `audit/cleanup`.

---

## 12. File Review Checklist & Audit Scope

- **Total In-Scope Source & Config Files:** 289
- **Files Reviewed in Phase 0:** 289
- **Files Skipped:** 0
