"use client";

import Link from "next/link";
import { trackWhatsAppClick } from "@/lib/tracking";
import BrandLogo from "@/components/BrandLogo";

export default function BuyerFooter() {
  return (
    <footer className="bg-brand-bg border-t border-brand-linen py-8 md:py-12">
      <div className="max-w-6xl mx-auto px-5 md:px-6">
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-6 gap-6 md:gap-8 mb-8 md:mb-10">
          {/* Brand */}
          <div className="col-span-2 lg:col-span-2">
            <Link href="/" prefetch={true} aria-label="Ekora Bazaar home" className="inline-block mb-3 cursor-pointer hover:opacity-85 transition-opacity">
              <BrandLogo size="md" />
            </Link>
            <p className="text-xs sm:text-sm text-brand-charcoal/60 mb-4 max-w-xs leading-relaxed">
              India&apos;s Premium Craft Supplies Marketplace. Batch-tested, reliable raw materials for serious creators.
            </p>
            <div className="flex items-center gap-4 text-xs sm:text-sm font-medium text-brand-charcoal/50">
              <a href="https://instagram.com/ekorabazaar" target="_blank" rel="noopener noreferrer" className="hover:text-brand-charcoal transition-colors">Instagram</a>
              <a href="https://twitter.com/ekorabazaar" target="_blank" rel="noopener noreferrer" className="hover:text-brand-charcoal transition-colors">Twitter</a>
              <a href="https://www.linkedin.com/company/ekorabazaar" target="_blank" rel="noopener noreferrer" className="hover:text-brand-charcoal transition-colors">LinkedIn</a>
            </div>
          </div>

          {/* Shop */}
          <div>
            <h2 className="text-brand-charcoal font-semibold mb-3 font-serif text-sm">Shop</h2>
            <ul className="space-y-2 text-xs sm:text-sm text-brand-charcoal/65 font-medium">
              <li><Link href="/shop?department=Scent%20%26%20Flavor%20Lab" className="hover:text-brand-charcoal transition-colors">Scent &amp; Flavor Lab</Link></li>
              <li><Link href="/shop?discipline=candle-studio" className="hover:text-brand-charcoal transition-colors">The Candle Studio</Link></li>
              <li><Link href="/shop?discipline=soap-atelier" className="hover:text-brand-charcoal transition-colors">The Soap Atelier</Link></li>
              <li><Link href="/shop?department=Precision%20Studio%20Moulds" className="hover:text-brand-charcoal transition-colors">Precision Moulds</Link></li>
              <li><Link href="/wholesale/candle-waxes-additives" className="hover:text-brand-charcoal transition-colors">Candle Waxes &amp; Additives</Link></li>
              <li><Link href="/wholesale/fragrance-oils" className="hover:text-brand-charcoal transition-colors">Wholesale Fragrance Oils</Link></li>
              <li><Link href="/wholesale/essential-oils" className="hover:text-brand-charcoal transition-colors">Pure Essential Oils</Link></li>
              <li><Link href="/wholesale/artisan-soap-bases" className="hover:text-brand-charcoal transition-colors">Artisan Soap Bases</Link></li>
              <li><Link href="/wholesale/urli-diya-decor" className="hover:text-brand-charcoal transition-colors">Urli Bowls &amp; Diyas</Link></li>
              <li><Link href="/wholesale/devotional-idol-moulds" className="hover:text-brand-charcoal transition-colors">Devotional Idol Moulds</Link></li>
              <li><Link href="/wholesale/tray-coaster-moulds" className="hover:text-brand-charcoal transition-colors">Tray &amp; Coaster Moulds</Link></li>
              <li><Link href="/wholesale/vase-planter-holder-moulds" className="hover:text-brand-charcoal transition-colors">Vase &amp; Planter Moulds</Link></li>
              <li><Link href="/wholesale/herbal-powders-botanicals" className="hover:text-brand-charcoal transition-colors">Herbal Powders &amp; Herbs</Link></li>
              <li><Link href="/sell/categories" className="hover:text-brand-charcoal transition-colors">All Wholesale Categories</Link></li>
            </ul>
          </div>

          {/* Support & Resources */}
          <div>
            <h2 className="text-brand-charcoal font-semibold mb-3 font-serif text-sm">Maker Resources</h2>
            <ul className="space-y-2 text-xs sm:text-sm text-brand-charcoal/65 font-medium">
              <li><Link href="/guides" className="hover:text-brand-charcoal transition-colors">Sourcing Guides Hub</Link></li>
              <li><Link href="/formulations" className="hover:text-brand-charcoal transition-colors">Formulation Recipes</Link></li>
              <li><Link href="/tools/fragrance-load-calculator" className="hover:text-brand-charcoal transition-colors">Fragrance Calculator</Link></li>
              <li><Link href="/tools/soap-lye-calculator" className="hover:text-brand-charcoal transition-colors">Soap Lye Calculator</Link></li>
              <li><Link href="/tools/batch-cost-and-test-log" className="hover:text-brand-charcoal transition-colors">Batch Cost &amp; Test Log</Link></li>
              <li><Link href="/samples" className="hover:text-brand-charcoal transition-colors">Fragrance Sample Packs</Link></li>
              <li><Link href="/classes" className="hover:text-brand-charcoal transition-colors">Workshops &amp; Classes</Link></li>
              <li><Link href="/blog" className="hover:text-brand-charcoal transition-colors text-brand-orange font-semibold">Maker Tutorial Blog</Link></li>
              <li><Link href="/faq" className="hover:text-brand-charcoal transition-colors">Buyer FAQ</Link></li>
              <li><Link href="/about" className="hover:text-brand-charcoal transition-colors">About Us</Link></li>
              <li><Link href="/contact" className="hover:text-brand-charcoal transition-colors">Contact Support</Link></li>
            </ul>
          </div>

          {/* Supplier Relations */}
          <div>
            <h2 className="text-brand-charcoal font-semibold mb-3 font-serif text-sm">Supplier Relations</h2>
            <ul className="space-y-2 text-xs sm:text-sm text-brand-charcoal/65 font-medium">
              <li><Link href="/sell" className="hover:text-brand-charcoal transition-colors text-brand-orange">Become a Seller</Link></li>
              <li><Link href="/sell/platform" className="hover:text-brand-charcoal transition-colors">Seller Tools</Link></li>
              <li><Link href="/sell/faq" className="hover:text-brand-charcoal transition-colors">Supplier FAQ</Link></li>
              <li><Link href="/sell/why-ekora" className="hover:text-brand-charcoal transition-colors">Why Sell With Us</Link></li>
              <li><Link href="/private-label" className="hover:text-brand-charcoal transition-colors">Private Label</Link></li>
              <li><Link href="/reselling" className="hover:text-brand-charcoal transition-colors">Reselling Program</Link></li>
              <li><Link href="/shipping-policy" className="hover:text-brand-charcoal transition-colors">Shipping Policy</Link></li>
              <li><Link href="/export" className="hover:text-brand-charcoal transition-colors text-brand-orange font-semibold">Global Export</Link></li>
            </ul>
          </div>

        {/* Contact Us */}
        <div className="col-span-2 md:col-span-1">
          <h2 className="text-brand-charcoal font-semibold mb-4 md:mb-6 font-serif">Contact Us</h2>
          <div className="space-y-3 text-sm text-brand-charcoal/60 font-medium leading-relaxed">
            <p>
              Ekora Bazaar<br />
              Near Shyam Mandir Marg, Sutapatti,<br />
              Muzaffarpur, Bihar - 842001
            </p>
            <p className="pt-1">
              <a href="tel:+919041500605" className="hover:text-brand-charcoal transition-colors">+91 9041500605</a>
            </p>
            <p>
              <a href="mailto:ekorabazaar@gmail.com" className="hover:text-brand-charcoal transition-colors">ekorabazaar@gmail.com</a>
            </p>
            <div className="pt-2">
              <a
                href="https://wa.me/919041500605?text=Hi%20Ekora!%20I%20need%20help%20with%20my%20supplies%20order."
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick({ location: "buyer_footer" })}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#25D366] text-white rounded-md text-sm font-bold transition-transform hover:scale-105 shadow-sm"
                title="WhatsApp click to chat"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.82 9.82 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
                </svg>
                Chat with us
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Legal */}
      <div className="pt-8 border-t border-brand-linen flex flex-col md:flex-row items-start justify-between gap-4 text-sm font-medium text-brand-charcoal/40">
        <div className="flex flex-col gap-2">
          <ul className="flex flex-wrap gap-4 md:gap-6">
            <li><Link href="/terms" className="hover:text-brand-charcoal transition-colors">Terms &amp; Conditions</Link></li>
            <li><Link href="/privacy" className="hover:text-brand-charcoal transition-colors">Privacy Policy</Link></li>
            <li><Link href="/refund-policy" className="hover:text-brand-charcoal transition-colors">Refund Policy</Link></li>
            <li><Link href="/shipping-policy" className="hover:text-brand-charcoal transition-colors">Shipping Policy</Link></li>
            <li>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("ekora:open-consent"))}
                className="hover:text-brand-charcoal transition-colors cursor-pointer"
              >
                Cookie Preferences
              </button>
            </li>
            <li><Link href="/contact" className="hover:text-brand-charcoal transition-colors text-brand-orange">Contact Us</Link></li>
          </ul>
          <div className="text-xs text-brand-charcoal/40 mt-2">
            <p>Ekora Technologies | MSME Registered Enterprise</p>
            <p className="font-semibold mt-1">GST invoice provided on every order.</p>
          </div>
        </div>
        <div className="flex gap-4 items-center">
          <p>© {new Date().getFullYear()} Ekora Bazaar. All rights reserved.</p>
          <p>Made in India</p>
        </div>
      </div>
    </div>
  </footer>
);
}
