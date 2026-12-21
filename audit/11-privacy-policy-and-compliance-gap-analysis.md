# 11 — Privacy Policy Compliance Gap Analysis & Rewritten Policy Draft

## Part A: Gap Analysis (`src/app/privacy/page.tsx` vs. Verified Code & DPDP Act 2023)

Live `/privacy` (verified via screenshot `privacy_desktop.png`) is a **3-paragraph stub dated August 2026**.

| Requirement (India DPDP Act 2023 / IT Rules 2011 & 2021) | Current `/privacy` | Actual Platform Behavior | Severity |
| :--- | :--- | :--- | :--- |
| Itemized personal data collected (Sec. 5) | Mentions only *"name, email, shipping address, payment info"* | Also collects phone, WhatsApp, business/GSTIN, PAN, Aadhaar front/back, bank account/IFSC/UPI, reviews, highlighted text snippets (`HesitationTracker`), session replay | **CRITICAL** |
| Third-party processors disclosed | **Zero named** | Razorpay, Shiprocket, GA4 (`G-YTRDDR6JBB`), Microsoft Clarity (`xl8241neb6`), Firebase Storage, Supabase Storage, Resend, Gmail/Nodemailer, Railway, CI Service | **CRITICAL** |
| Cross-border data transfers (Sec. 16) | **Missing** | Data processed outside India (Google US, Microsoft US, Railway Singapore `sin1`, Resend, Shopify/Jindeal image servers) | **HIGH** |
| Valid, granular consent + withdrawal (Sec. 6) | **Missing** | Banner ignores `"Essential Only"` for GA4, Clarity, and CI tracker; `server-ci.ts` hardcodes `consent_granted: true` | **CRITICAL** |
| Data Principal rights (Sec. 11–14: access, correction, erasure, grievance) | **Missing** | Zero self-service export, deletion, or consent-withdrawal endpoint/UI exists | **CRITICAL** |
| Named Grievance Officer & DPO (IT Rules Rule 5(9) / DPDP) | **Missing** | No Grievance Officer name/designation/timeline; 3 conflicting emails (`ekorabazaar@`, `salesekora@`, `ekoratech@`) | **HIGH** |
| Retention schedule & deletion timelines (Sec. 8(7)) | **Missing** | No retention or automated purge rules exist | **HIGH** |
| Breach notification process (Sec. 8(6)) | **Missing** | Not disclosed | **MEDIUM** |
| Accurate security statements | Generic boilerplate | `StepBank.tsx:46` **falsely claims** bank info is *"encrypted and securely stored"* while saving plaintext in `localStorage` | **CRITICAL** |
| Children's data policy (Sec. 9) | **Missing** | Must state platform is intended for adults/B2B (18+) | **MEDIUM** |

---

## Part B: Proposed Rewritten Privacy Policy (Ready for Legal Review — Do NOT Publish Until Engineering Fixes Match!)

> **Important:** Do **not** publish consent/encryption claims before fixing `ProductionAnalytics.tsx`, `ci-tracker.ts`, `server-ci.ts`, `OnboardingContext.tsx`, Firebase Storage rules, and creating the erasure/export request workflow.

```markdown
# Privacy Policy — Ekora Bazaar (Ekora Technologies)

**Effective Date:** [INSERT DATE]
**Legal Entity (Data Fiduciary):** Ekora Technologies (operating https://ekorabazaar.in)
**Registered Address:** Near Shyam Mandir Marg, Sutapatti, Muzaffarpur, Bihar – 842001, India
**Grievance Officer / Privacy Contact:** [INSERT FULL NAME & DESIGNATION]
**Email:** ekorabazaar@gmail.com | **Phone:** +91-9041500605

## 1. Scope & Eligibility
This Privacy Policy explains how Ekora Technologies ("Ekora Bazaar", "we", "us") collects, uses, stores, shares, and protects personal data when you visit https://ekorabazaar.in, place orders, create an account, submit reviews, contact support, or apply to become a marketplace supplier. Our services are intended solely for individuals aged 18 years or older and business entities.

## 2. Personal Data We Collect
- **Account & Identity:** Name, email address, phone number, business/trade name, encrypted password hash (bcrypt), and Google Sign-In identifier (if chosen).
- **Orders & Delivery:** Shipping/billing address, recipient name and phone, order items, pricing/tax breakdowns, GSTIN and business name (when entered for B2B GST invoicing), and shipment tracking updates.
- **Payment Metadata:** Razorpay order/payment identifiers, transaction status, amount, currency, and failure reasons. We do **not** store full card numbers, CVV, or UPI PINs; payments are processed by Razorpay.
- **Seller Onboarding & KYC (only if applying to sell):** Business details, GSTIN, GST registration certificate, PAN, [REMOVE OR REPLACE WITH: masked identity verification], catalogue documents, and payout details (if submitted via secure server endpoint — **do not collect until Firebase/localStorage issues are fixed**).
- **Reviews & Support Inquiries:** Reviewer name, email (not publicly displayed), rating, review text, contact/enquiry details, and WhatsApp/email correspondence.
- **Technical, Cookies & Analytics (consent-gated for non-essential tools):** First-party session identifiers, device/browser type, IP address (truncated/processed for security & rate-limiting), pages viewed, cart/checkout events, and (only if you opt in) Google Analytics 4 and Microsoft Clarity session analytics.

## 3. Purposes & Legal Basis (India DPDP Act, 2023)
- **Contract / Order Fulfillment:** Processing orders, GST invoicing, dispatch, tracking, refunds, and customer support.
- **Legal Compliance:** Tax/accounting records (GST Act, Income Tax Act), fraud prevention, and dispute resolution.
- **Consent:** Optional analytics (Google Analytics 4, Microsoft Clarity), behavioral insights (first-party Customer Intelligence service), and marketing communications. You may withdraw consent at any time via the Cookie Settings control or by emailing ekorabazaar@gmail.com.

## 4. Third-Party Data Processors & Cross-Border Transfers
We share only the minimum necessary data with:
- **Razorpay Software Pvt. Ltd. (India):** Payment processing, refunds, and webhook verification.
- **Shiprocket (Bigfoot Retail Solutions, India) & Courier Partners:** Label generation, pickup, transit, and delivery notifications.
- **Google LLC (US / Global):** Google Sign-In OAuth, Google Analytics 4 (only with consent), and [Firebase Storage — remove once replaced].
- **Microsoft Corporation (US / Global):** Microsoft Clarity analytics (only with consent).
- **Railway Corp. (Global / Singapore):** Web application hosting and PostgreSQL database infrastructure.
- **Resend / Gmail SMTP:** Transactional order, password-reset, and enquiry emails.
- **Supabase Inc. (Global):** [REMOVE ONCE `product-images` uploads are migrated off Supabase.]
- **Ekora Customer Intelligence Service:** First-party funnel and conversion diagnostics (strictly subject to consent settings).

Where data is processed outside India, we rely on industry-standard contractual and technical safeguards (TLS in transit, restricted access controls).

## 5. Cookies & Tracking Controls
- **Strictly Necessary:** Authentication session cookie (`session`), CSRF/OAuth state cookie, cart/variant state. Cannot be disabled while using cart/account features.
- **Analytics & Experience (Optional — Opt-In):** Google Analytics 4 (`G-YTRDDR6JBB`), Microsoft Clarity (`xl8241neb6`), and first-party Customer Intelligence analytics. Choosing "Essential Only" prevents non-essential scripts and tracking beacons from firing.

## 6. Data Security & Retention
We use HTTPS/TLS encryption, bcrypt password hashing, HTTP-only signed session cookies, role-based access control, and database access restrictions. However, no internet transmission is 100% immune to risk.
- **Orders & GST Invoices:** Retained for **8 years** as required under Indian tax/accounting laws.
- **Account Profiles & Addresses:** Retained while your account is active, deleted or anonymized within **30 days** of a verified erasure request (excluding legally mandated tax records).
- **Analytics & Behavioral Events:** Retained for up to **12 months** (anonymized/aggregated thereafter).
- **Abandoned Checkout / Enquiry Leads:** Retained for up to **90 days** unless converted to an order or deleted on request.
- **Rejected Seller KYC Applications:** Deleted within **90 days** of final decision unless required for legal defense.

## 7. Your Rights Under India's DPDP Act, 2023
You may request to: (a) access a summary of personal data held, (b) correct inaccurate/incomplete data, (c) erase personal data (subject to statutory retention obligations), (d) withdraw consent, (e) nominate another person to exercise rights, and (f) file a grievance. Submit requests to **ekorabazaar@gmail.com**; we acknowledge within **48 hours** and resolve within **30 days** (IT Rules grievance SLA). Unresolved complaints may be escalated to the Data Protection Board of India.

## 8. Personal Data Breach Notification
In the event of a qualifying personal data breach, we will notify affected Data Principals and the Data Protection Board of India without undue delay in accordance with the DPDP Act, 2023.

## 9. Policy Updates
Changes will be posted on this page with an updated effective date. Material changes affecting your rights or consent choices will be prominently notified.
```
