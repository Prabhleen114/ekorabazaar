import BuyerNavbar from "@/components/BuyerNavbar";
import BuyerFooter from "@/components/BuyerFooter";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Read Ekora Bazaar's Terms & Conditions covering orders, Razorpay payments, GST pricing, shipping, cancellations, refunds, and user responsibilities.",
  alternates: {
    canonical: "https://ekorabazaar.in/terms",
  },
  openGraph: {
    title: "Terms & Conditions",
    description:
      "Read Ekora Bazaar's Terms & Conditions covering orders, Razorpay payments, GST pricing, shipping, cancellations, refunds, and user responsibilities.",
    url: "https://ekorabazaar.in/terms",
    type: "website",
    images: [
      {
        url: "https://ekorabazaar.in/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Ekora Bazaar Terms & Conditions",
      },
    ],
  },
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-brand-bg flex flex-col">
      <BuyerNavbar />
      <div className="pt-12 md:pt-16 pb-16 px-4 md:px-6 max-w-4xl mx-auto w-full flex-1">
        <h1 className="text-4xl md:text-5xl font-bold font-serif text-brand-charcoal mb-4">
          Terms &amp; Conditions
        </h1>
        <p className="text-sm font-mono text-brand-charcoal/60 mb-8">
          Last updated: December 2026
        </p>

        <div className="prose prose-brand max-w-none text-brand-charcoal/80 space-y-6">
          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              1. Acceptance of Terms &amp; Company Identity
            </h2>
            <p>
              These Terms &amp; Conditions (&ldquo;Terms&rdquo;) constitute a legally binding
              agreement between you (&ldquo;User&rdquo;, &ldquo;Buyer&rdquo;, or
              &ldquo;Seller&rdquo;) and <strong>Ekora Technologies</strong> (&ldquo;Ekora
              Bazaar&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;), an MSME
              Registered Enterprise operating from Near Shyam Mandir Marg, Sutapatti, Muzaffarpur,
              Bihar &ndash; 842001, India.
            </p>
            <p>
              By accessing, browsing, registering an account, or placing an order through{" "}
              <code>https://ekorabazaar.in</code>, you acknowledge that you have read, understood,
              and agreed to be bound by these Terms &amp; Conditions, together with our{" "}
              <Link href="/privacy" className="text-brand-orange hover:underline">
                Privacy Policy
              </Link>
              ,{" "}
              <Link href="/shipping-policy" className="text-brand-orange hover:underline">
                Shipping Policy
              </Link>
              , and{" "}
              <Link href="/refund-policy" className="text-brand-orange hover:underline">
                Refund Policy
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              2. Platform &amp; Commercial Services
            </h2>
            <p>
              Ekora Bazaar operates an e-commerce marketplace connecting independent Indian craft
              creators and suppliers with buyers, alongside a specialized B2B wholesale raw
              materials catalog supplying candle waxes, fragrance oils, essential oils, soap bases,
              silicone moulds, plant butters, cosmetic ingredients, and packaging containers.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              3. Orders &amp; Order Acceptance
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                Orders may be placed via registered buyer accounts or guest checkout, subject to the
                minimum order quantities (MOQs) and pack sizes specified on each product page.
              </li>
              <li>
                All orders are subject to product availability and payment confirmation. An order is
                accepted and confirmed only after successful payment authorization and dispatch
                initiation.
              </li>
              <li>
                Ekora Bazaar reserves the right to decline, limit, or cancel any order in cases of
                stock unavailability, typographical or pricing errors, incomplete or unserviceable
                delivery addresses, or suspected fraudulent activity. If an order is cancelled after
                payment has been captured, the full amount will be refunded to the original payment
                method.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              4. Payments &amp; Billing
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                All online orders on Ekora Bazaar are <strong>100% prepaid</strong> and processed
                securely through <strong>Razorpay</strong> using supported payment methods including
                UPI, credit cards, debit cards, and net banking. Cash on Delivery (COD) is not
                offered on wholesale orders.
              </li>
              <li>
                By submitting payment details, you represent that you are authorized to use the
                selected payment instrument. Ekora Bazaar does not store your card numbers, CVV, or
                banking credentials on its servers.
              </li>
              <li>
                In the event of a failed, interrupted, or pending payment where funds are debited
                from your bank account without order confirmation, amounts are automatically
                reconciled or refunded by your bank/payment gateway within standard banking timelines.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              5. Pricing, Wholesale Tiers &amp; GST Invoicing
            </h2>
            <p>
              All listed product prices on Ekora Bazaar are denominated in Indian Rupees (&inr; /
              INR). Volume-based wholesale discount tiers, where applicable, are automatically
              calculated in your cart and checkout summary based on order quantities. Prices are
              subject to change prior to order placement.
            </p>
            <p>
              All commercial transactions comply with Indian Goods and Services Tax (GST)
              regulations. A GST invoice is provided on every order, and B2B buyers may enter their
              15-digit GSTIN and registered business name during checkout to claim eligible Input
              Tax Credit (ITC).
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              6. Delivery &amp; Shipping
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Serviceable Territory:</strong> Ekora Bazaar delivers pan-India and
                supports international air export shipping to eligible destinations (customs duties
                and local import taxes are payable by the buyer).
              </li>
              <li>
                <strong>Shipping Charges:</strong> Shipping is calculated dynamically from total
                billable order weight in 500g slabs: <strong>&#8377;90 up to 1 kg</strong> (+&#8377;25
                per additional 500g) for Domestic Standard, <strong>&#8377;200/kg</strong> for
                Domestic Express, and <strong>&#8377;2,000/kg</strong> for International air export,
                as shown transparently at checkout.
              </li>
              <li>
                <strong>Processing &amp; Transit Timelines:</strong> Orders are typically processed
                and dispatched within <strong>24 to 48 hours</strong> of payment confirmation.
                Standard delivery across India generally takes <strong>4 to 7 business days</strong>{" "}
                after dispatch via national logistics partners or specialized freight carriers for
                heavy wholesale consignments. Tracking details are shared via email or SMS once
                dispatched.
              </li>
              <li>
                Buyers are responsible for providing an accurate shipping address, pincode, and
                reachable phone number to avoid courier delays or failed deliveries.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              7. Cancellations
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                To maintain batch purity, lot integrity, and fast dispatch turnaround,{" "}
                <strong>
                  standard wholesale raw material and craft supply orders cannot be cancelled once
                  processed or dispatched
                </strong>
                .
              </li>
              <li>
                If you need urgent assistance immediately after placing an order and before dispatch
                has occurred, contact our support team at{" "}
                <a href="mailto:ekorabazaar@gmail.com" className="text-brand-orange hover:underline">
                  ekorabazaar@gmail.com
                </a>{" "}
                or WhatsApp{" "}
                <a href="tel:+919041500605" className="text-brand-orange hover:underline">
                  +91 9041500605
                </a>{" "}
                with your Order ID.
              </li>
              <li>
                For classes and masterclasses, cancellations made at least 7 days prior to the start
                of a live class may be eligible for a partial refund or credit, whereas enrollment
                fees are non-refundable once course materials or kits have been dispatched or
                accessed.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              8. Returns, Refunds &amp; Transit Damage Claims
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                Given the sensitive and consumable nature of wholesale craft ingredients (such as
                waxes, plant butters, cosmetic bases, and fragrance oils),{" "}
                <strong>
                  we do not accept general returns or exchanges once orders are dispatched
                </strong>
                .
              </li>
              <li>
                <strong>Damaged, Leaking, or Incorrect Items:</strong> If your shipment arrives
                damaged, broken, leaking, or with missing/incorrect items, you must report the
                issue within <strong>48 hours of delivery</strong> along with a{" "}
                <strong>continuous, uncut unboxing video</strong> clearly displaying the unopened
                courier box, shipping label, and inner seal condition. Claims without a complete
                unboxing video cannot be verified.
              </li>
              <li>
                Upon verification of a valid transit damage or shortage claim, Ekora Bazaar will
                promptly issue a free replacement or a refund to the original payment method. Please
                review our{" "}
                <Link href="/refund-policy" className="text-brand-orange hover:underline">
                  Refund Policy
                </Link>{" "}
                for full details.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              9. User Responsibilities &amp; Product Usage
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Account Security:</strong> You are responsible for safeguarding your account
                credentials, passwords, and authentication tokens, and for all activities conducted
                through your account. Notify us immediately if you suspect unauthorized access.
              </li>
              <li>
                <strong>Accurate Information:</strong> You agree to provide truthful, current, and
                accurate contact, delivery, billing, and GSTIN details when placing orders or
                applying as a seller.
              </li>
              <li>
                <strong>Bench Testing &amp; Compliance:</strong> Raw materials and cosmetic/craft
                ingredients are supplied for formulation and studio manufacturing. Buyers are
                responsible for conducting small-batch stability, burn, skin-patch, and
                compatibility testing prior to commercial production, and for ensuring finished
                goods comply with applicable Indian regulations. Technical documentation (COA, TDS,
                MSDS, or IFRA sheets) is provided when uploaded by suppliers or upon commercial
                request.
              </li>
              <li>
                <strong>Prohibited Conduct:</strong> You agree not to misuse the platform, attempt
                unauthorized access to systems or APIs, submit fraudulent orders or chargebacks,
                scrape catalog data unlawfully, or post unlawful, infringing, or misleading content.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              10. Intellectual Property
            </h2>
            <p>
              All trademarks, brand logos, product catalogs, formulation guides, images, software,
              and editorial content on Ekora Bazaar are the intellectual property of Ekora
              Technologies or its respective suppliers and creators. You may not reproduce,
              redistribute, or commercially exploit platform content without prior written
              permission.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              11. Limitation of Liability
            </h2>
            <p>
              To the maximum extent permitted under Indian law, Ekora Technologies shall not be
              liable for any indirect, incidental, consequential, or lost-profit damages arising
              from the use of our platform, courier delays beyond reasonable control, or improper
              formulation, storage, or handling of raw materials after delivery. Our aggregate
              liability for any order-related claim shall not exceed the amount paid by you for that
              specific order.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              12. Governing Law &amp; Dispute Resolution
            </h2>
            <p>
              These Terms &amp; Conditions and any dispute or claim arising out of or in connection
              with them shall be governed by and construed in accordance with the laws of India. Any
              legal proceedings or dispute resolution shall be subject to the exclusive jurisdiction
              of the competent courts in <strong>Muzaffarpur, Bihar</strong> or{" "}
              <strong>New Delhi, India</strong>.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-brand-charcoal mt-8 mb-3">
              13. Grievance Redressal &amp; Contact Information
            </h2>
            <p>
              In accordance with the Information Technology Act, 2000 and the Consumer Protection
              (E-Commerce) Rules, 2020, you may reach us for order support, policy clarifications,
              or grievance redressal at:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Legal Entity:</strong> Ekora Technologies (Ekora Bazaar)
              </li>
              <li>
                <strong>Email:</strong>{" "}
                <a
                  href="mailto:ekorabazaar@gmail.com"
                  className="text-brand-orange hover:underline"
                >
                  ekorabazaar@gmail.com
                </a>
              </li>
              <li>
                <strong>Phone / WhatsApp:</strong>{" "}
                <a href="tel:+919041500605" className="text-brand-orange hover:underline">
                  +91-9041500605
                </a>
              </li>
              <li>
                <strong>Address:</strong> Near Shyam Mandir Marg, Sutapatti, Muzaffarpur, Bihar
                &ndash; 842001, India
              </li>
            </ul>
          </section>
        </div>
      </div>
      <BuyerFooter />
    </main>
  );
}
