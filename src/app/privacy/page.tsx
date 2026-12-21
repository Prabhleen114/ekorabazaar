import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Read how Ekora Bazaar (Ekora Technologies) collects, uses, secures, retains, and protects personal data in line with India's DPDP Act, 2023.",
  alternates: {
    canonical: "https://ekorabazaar.in/privacy",
  },
  openGraph: {
    title: "Privacy Policy | Ekora Bazaar",
    description:
      "How Ekora Bazaar handles customer, order, seller onboarding, and consent-gated analytics data under India's DPDP Act, 2023.",
    url: "https://ekorabazaar.in/privacy",
    type: "website",
    images: [{ url: "https://ekorabazaar.in/og-image.jpg", width: 1200, height: 630, alt: "Ekora Bazaar Privacy Policy" }],
  },
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />
      <div className="pt-28 pb-16 px-4 md:px-6 max-w-4xl mx-auto flex-1">
        <h1 className="text-4xl md:text-5xl font-bold font-serif text-brand-charcoal mb-4">
          Privacy Policy
        </h1>
        <p className="text-sm text-brand-charcoal/60 mb-8">
          Last updated: December 21, 2026 &middot; Effective upon legal review completion
        </p>

        <div className="prose prose-brand max-w-none text-brand-charcoal/85 space-y-6">
          <div className="rounded-xl border border-stone-200 bg-white p-5 text-sm leading-relaxed">
            <p className="m-0">
              <strong>Data Fiduciary:</strong> Ekora Technologies (operating{" "}
              <a href="https://ekorabazaar.in" className="text-brand-orange underline">
                ekorabazaar.in
              </a>
              )<br />
              <strong>Registered Address:</strong> Near Shyam Mandir Marg, Sutapatti, Muzaffarpur, Bihar – 842001, India<br />
              <strong>Grievance Officer / Privacy Contact:</strong> [Grievance Officer Name &amp; Designation — Update Before Launch]<br />
              <strong>Email:</strong>{" "}
              <a href="mailto:ekorabazaar@gmail.com" className="text-brand-orange underline">
                ekorabazaar@gmail.com
              </a>{" "}
              &middot; <strong>Phone:</strong> +91-9041500605
            </p>
          </div>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">1. Scope &amp; Eligibility</h2>
            <p>
              This Privacy Policy explains how Ekora Technologies (&ldquo;Ekora Bazaar&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) collects, uses,
              stores, shares, and protects personal data when you visit https://ekorabazaar.in, place orders, create an account, submit reviews,
              contact support, or apply to sell on the platform. Our services are intended for individuals aged 18 years or older and business entities.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">2. Personal Data We Collect</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Account &amp; Identity:</strong> Name, email address, phone number, business/trade name, bcrypt password hash, and Google
                Sign-In identifier (if you choose OAuth login).
              </li>
              <li>
                <strong>Orders &amp; Delivery:</strong> Recipient name, phone, shipping/billing address, ordered products, tax/pricing breakdowns,
                optional GSTIN and business name (for B2B GST invoicing), and courier tracking updates.
              </li>
              <li>
                <strong>Payment Metadata:</strong> Razorpay order/payment IDs, transaction status, currency, amount, and error codes. We do{" "}
                <strong>not</strong> store full card numbers, CVV, or UPI PINs on our servers.
              </li>
              <li>
                <strong>Seller Onboarding &amp; KYC (only when applying to sell):</strong> Business details, GSTIN, uploaded compliance document
                references, and bank/payout fields submitted during application. Sensitive fields such as passwords, bank account numbers, IFSC codes,
                UPI IDs, GST numbers, and document URLs are <strong>not</strong> persisted in browser <code>localStorage</code>.
              </li>
              <li>
                <strong>Reviews &amp; Enquiries:</strong> Reviewer name, private email (not publicly displayed), rating, review content, support
                messages, and WhatsApp/email inquiries.
              </li>
              <li>
                <strong>Technical &amp; Consent-Gated Analytics:</strong> Strictly necessary session/cart state, device/browser metadata, IP address
                for security and rate-limiting, and—only when you click <em>Accept All</em>—Google Analytics 4, Microsoft Clarity, and first-party
                funnel diagnostics.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">3. Purposes &amp; Legal Basis (DPDP Act, 2023)</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Order Fulfillment &amp; Contract:</strong> Creating orders, verifying payments, generating GST invoices, dispatching parcels,
                handling returns/refunds, and providing customer support.
              </li>
              <li>
                <strong>Legal &amp; Tax Compliance:</strong> GST/accounting recordkeeping, fraud prevention, and regulatory compliance under Indian law.
              </li>
              <li>
                <strong>Consent (Opt-In):</strong> Optional analytics (Google Analytics 4, Microsoft Clarity), first-party experience tracking, and
                non-transactional updates. You may withdraw consent at any time by clearing/updating cookie preferences or emailing{" "}
                <a href="mailto:ekorabazaar@gmail.com" className="text-brand-orange underline">
                  ekorabazaar@gmail.com
                </a>
                .
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">4. Third-Party Processors &amp; Cross-Border Transfers</h2>
            <p>We share only the minimum data required with:</p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li><strong>Razorpay Software Pvt. Ltd. (India):</strong> Payment capture, refunds, and webhook verification.</li>
              <li><strong>Shiprocket (Bigfoot Retail Solutions, India) &amp; Courier Partners:</strong> Shipping labels, pickup, transit, and delivery status.</li>
              <li><strong>Google LLC (US / Global):</strong> Google Sign-In OAuth, Google Analytics 4 (consent-gated), and legacy cloud storage buckets where applicable.</li>
              <li><strong>Microsoft Corporation (US / Global):</strong> Microsoft Clarity session analytics (consent-gated).</li>
              <li><strong>Railway Corp. (Global / Singapore):</strong> Application hosting and PostgreSQL database infrastructure.</li>
              <li><strong>Resend / Gmail SMTP:</strong> Transactional order, account, and inquiry emails.</li>
              <li><strong>Cloud Media Storage:</strong> Product imagery and uploaded catalog assets.</li>
            </ul>
            <p>
              Where processing occurs outside India, we rely on encrypted transport (HTTPS/TLS), access restrictions, and standard contractual safeguards.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">5. Cookies &amp; Consent Controls</h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Strictly Necessary:</strong> Signed <code>HttpOnly</code> session cookie, OAuth CSRF state cookie, cart/variant state, and
                cookie preference choice.
              </li>
              <li>
                <strong>Optional Analytics (Opt-In Only):</strong> Google Analytics 4 (<code>G-YTRDDR6JBB</code>), Microsoft Clarity (
                <code>xl8241neb6</code>), and first-party Customer Intelligence events. Choosing <em>Essential Only</em> keeps these disabled.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">6. Security &amp; Retention</h2>
            <p>
              We apply HTTPS/TLS transport encryption, bcrypt password hashing, role-based access controls, signed HTTP-only cookies, and server-side
              pricing/validation checks. No online system can guarantee absolute security, and we continuously review our controls.
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li><strong>Orders &amp; GST Invoices:</strong> Retained for up to 8 years to comply with Indian tax and accounting laws.</li>
              <li><strong>Account Profiles &amp; Addresses:</strong> Retained while active; deleted or anonymized within 30 days of a verified erasure request (excluding legally mandated tax records).</li>
              <li><strong>Analytics Events:</strong> Retained for up to 12 months before aggregation/anonymization.</li>
              <li><strong>Abandoned Checkout &amp; Enquiry Leads:</strong> Retained for up to 90 days unless converted into an order or deleted upon request.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">7. Your Rights Under India&rsquo;s DPDP Act, 2023</h2>
            <p>
              Subject to statutory obligations, you may request access to a summary of your personal data, correction of inaccurate data, erasure of
              personal data, withdrawal of consent, nomination, or grievance redressal. Email{" "}
              <a href="mailto:ekorabazaar@gmail.com" className="text-brand-orange underline">
                ekorabazaar@gmail.com
              </a>{" "}
              from your registered email address. We acknowledge grievances within <strong>48 hours</strong> and aim to resolve requests within{" "}
              <strong>30 days</strong>. Unresolved grievances may be escalated to the Data Protection Board of India.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">8. Personal Data Breach Notification</h2>
            <p>
              In the event of a qualifying personal data breach, we will notify affected individuals and the Data Protection Board of India without
              undue delay in accordance with the DPDP Act, 2023.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">9. Changes to This Policy</h2>
            <p>
              Updates will be published on this page with a revised &ldquo;Last updated&rdquo; date. Material changes affecting your rights or
              consent choices will be highlighted prominently on the website.
            </p>
          </section>
        </div>
      </div>
      <BuyerFooter />
    </main>
  );
}
