"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Menu,
  X,
  User,
  Package,
  MapPin,
  LogOut,
  Phone,
  ChevronDown,
  FlaskConical,
  BookOpen,
  Calculator,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import NavbarSearchBox from "./NavbarSearchBox";
import CartIcon from "./CartIcon";
import { getGuestCart } from "@/lib/guest-cart";

export default function BuyerNavbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [academyMenuOpen, setAcademyMenuOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    // Check auth
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data?.user) setCurrentUser(data.user);
      })
      .catch(() => {});
  }, []);

  // Sync cart count across guest and customer sessions
  useEffect(() => {
    const syncCart = () => {
      try {
        const guestItems = getGuestCart();
        const count = guestItems.reduce((acc, item) => acc + item.quantity, 0);
        setCartCount(count);
      } catch (_) {}
    };

    syncCart();
    window.addEventListener("cart-updated", syncCart);
    window.addEventListener("cart_updated", syncCart);
    window.addEventListener("storage", syncCart);

    return () => {
      window.removeEventListener("cart-updated", syncCart);
      window.removeEventListener("cart_updated", syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  const handleNavbarLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setCurrentUser(null);
    window.location.href = "/";
  };

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
  }, [mobileMenuOpen]);

  // Close menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      {/* ── 1. Announcement Bar ── */}
      <div
        className="w-full select-none"
        style={{
          background: "#1A1613",
          color: "#F3EEE6",
          fontSize: "12px",
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          padding: "10px clamp(16px, 4vw, 40px)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "16px",
        }}
      >
        <span className="hidden md:inline text-xs" style={{ color: "#D9D0C4" }}>
          Direct from the factory
        </span>
        <span style={{ fontWeight: 700, textAlign: "center", flex: 1 }}>
          99% heavy-metal tested gypsum powder at just ₹110 per kg
        </span>
        <a
          className="hidden md:inline hover:underline text-xs"
          href="https://wa.me/919041500605?text=Hi%20Ekora!%20I'm%20interested%20in%20becoming%20a%20supplier."
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#F3C48F" }}
        >
          Become a supplier →
        </a>
      </div>

      {/* ── 2. Header (Sticky) ── */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-brand-charcoal focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>
      <header
        className={`sticky top-0 inset-x-0 z-50 transition-all duration-200 ${
          isScrolled || mobileMenuOpen
            ? "bg-white border-b border-stone-200/90 shadow-sm"
            : "bg-white border-b border-stone-200/70"
        }`}
        style={{
          padding: "12px clamp(16px, 4vw, 40px)",
        }}
      >
        <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-y-3 gap-x-4 max-w-[1400px] mx-auto">
          {/* Brand Logo */}
          <Link
            href="/"
            aria-label="Ekora Bazaar home"
            className="inline-flex items-center group shrink-0 py-1"
            onClick={() => setMobileMenuOpen(false)}
          >
            <Image
              src="/images/rectangle logo ekora bazaar.jpeg"
              alt="Ekora Bazaar"
              width={184}
              height={38}
              priority
              className="object-contain mix-blend-multiply group-hover:opacity-90 transition-opacity h-8 sm:h-9 md:h-10 w-auto"
              style={{ height: "38px", width: "auto" }}
            />
          </Link>

          {/* Desktop Search Bar */}
          <div className="hidden md:block flex-1 min-w-0 max-w-[560px] mx-4">
            <NavbarSearchBox />
          </div>

          {/* Right Actions: Account, Cart, Menu Toggle */}
          <div className="flex items-center gap-4 sm:gap-6 ml-auto md:ml-0">
            <Link
              href={currentUser ? "/account" : "/login"}
              onClick={() => setMobileMenuOpen(false)}
              className="flex flex-col items-center justify-center text-stone-700 hover:text-stone-950 transition-colors p-1"
              aria-label="User profile"
            >
              <User className="w-5 h-5 text-stone-700 hover:text-stone-950" />
              <span className="text-[9px] uppercase tracking-widest text-stone-500 mt-0.5 font-sans">
                {currentUser ? (currentUser.displayName?.split(" ")[0] || "Account") : "Account"}
              </span>
            </Link>

            <CartIcon />

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="main-menu-drawer"
              className="flex items-center justify-center w-11 h-11 rounded-lg border-0 bg-transparent hover:bg-stone-100 transition-colors cursor-pointer text-[#1A1613]"
              title="Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

          {/* Mobile Full-Width Search Bar (Row 2) */}
          <div className="w-full md:hidden order-3 pt-0.5">
            <NavbarSearchBox isMobile />
          </div>
        </div>

        {/* ── Menu Drawer (Operational on Laptop, Tablet & Mobile) ── */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              id="main-menu-drawer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="border-t border-[#E8E2D9] bg-[#FAF8F4] px-4 sm:px-6 md:px-12 py-5 shadow-sm mt-3 -mx-4 sm:-mx-6 md:-mx-12 max-h-[calc(100vh-140px)] overflow-y-auto overscroll-contain"
            >
              <div className="max-w-[1360px] mx-auto">
                {/* Desktop 3-Column Luxury Layout */}
                <div className="hidden md:grid md:grid-cols-3 gap-8 py-2">
                  {/* Column 1: Craft Studios */}
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#A8520F] block mb-3 pb-1 border-b border-[#E8E2D9]">
                      Craft Studios &amp; Raw Materials
                    </span>
                    <div className="flex flex-col gap-2">
                      <Link
                        href="/shop?discipline=candle-studio"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Candle Studio</span>
                        <span className="text-xs text-stone-400 font-normal">Waxes &amp; Wicks &rarr;</span>
                      </Link>
                      <Link
                        href="/shop?discipline=soap-atelier"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Soap &amp; Bath Atelier</span>
                        <span className="text-xs text-stone-400 font-normal">Melt &amp; Pour &rarr;</span>
                      </Link>
                      <Link
                        href="/shop?category=Fragrance%20Oils"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Perfume &amp; Fragrance Oils</span>
                        <span className="text-xs text-stone-400 font-normal">Cosmetic Grade &rarr;</span>
                      </Link>
                      <Link
                        href="/shop?category=Eco-Resin%20%26%20Stone%20Moulds"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Silicone &amp; Resin Moulds</span>
                        <span className="text-xs text-stone-400 font-normal">Factory Direct &rarr;</span>
                      </Link>
                      <Link
                        href="/shop?department=Vessels%20%26%20Packaging%20Studio"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Jars, Bottles &amp; Packaging</span>
                        <span className="text-xs text-stone-400 font-normal">Wholesale Packs &rarr;</span>
                      </Link>
                    </div>
                  </div>

                  {/* Column 2: Explore Catalog */}
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#A8520F] block mb-3 pb-1 border-b border-[#E8E2D9]">
                      Explore Catalog
                    </span>
                    <div className="flex flex-col gap-2">
                      <Link
                        href="/shop"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-bold text-stone-900 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>All Wholesale Products</span>
                        <span className="text-xs text-[#A8520F] font-semibold">Browse 400+ &rarr;</span>
                      </Link>
                      <Link
                        href="/classes"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Makers Starter Kits</span>
                        <span className="text-xs text-stone-400 font-normal">Complete Bundles &rarr;</span>
                      </Link>
                      <Link
                        href="/shop?sort=new"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>New Arrivals</span>
                        <span className="text-xs text-stone-400 font-normal">This Week &rarr;</span>
                      </Link>
                      <Link
                        href="/formulations"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Formulations &amp; Academy</span>
                        <span className="text-xs text-stone-400 font-normal">Step-by-Step &rarr;</span>
                      </Link>
                      <Link
                        href="/tools/fragrance-load-calculator"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Fragrance Calculator</span>
                        <span className="text-xs text-stone-400 font-normal">Precise Grams &rarr;</span>
                      </Link>
                      <Link
                        href="/guides"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Sourcing &amp; Buying Guides</span>
                        <span className="text-xs text-stone-400 font-normal">Quality Specs &rarr;</span>
                      </Link>
                    </div>
                  </div>

                  {/* Column 3: Quick Access */}
                  <div className="bg-white/70 p-4 rounded-xl border border-[#E8E2D9] flex flex-col justify-between">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-widest text-[#4A423B] block mb-2">
                        Quick Access
                      </span>
                      <div className="space-y-2">
                        <Link
                          href="/cart"
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center justify-between p-2.5 rounded-lg bg-stone-50 hover:bg-stone-100 transition-colors"
                        >
                          <span className="text-xs font-bold text-stone-900">Your Cart</span>
                          <span className="text-xs font-bold text-[#A8520F] bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            {cartCount} {cartCount === 1 ? "item" : "items"}
                          </span>
                        </Link>
                        <Link
                          href={currentUser ? "/account" : "/login"}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center justify-between p-2.5 rounded-lg hover:bg-stone-50 transition-colors text-xs font-semibold text-stone-700"
                        >
                          <span>{currentUser ? "My Orders & Addresses" : "Sign In / Register"}</span>
                          <span>&rarr;</span>
                        </Link>
                        {currentUser && (
                          <button
                            onClick={() => {
                              setMobileMenuOpen(false);
                              handleNavbarLogout();
                            }}
                            className="w-full text-left p-2 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors flex items-center justify-between"
                          >
                            <span>Sign Out</span>
                            <LogOut className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-stone-200">
                      <a
                        href="https://wa.me/919041500605?text=Hi%20Ekora!%20I%20have%20a%20question%20about%20raw%20materials."
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 p-2.5 rounded-lg border border-emerald-200/80 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Chat on WhatsApp</span>
                        <span className="ml-auto text-[10px] font-normal text-emerald-700">Factory Support</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Mobile Streamlined View */}
                <div className="flex md:hidden flex-col gap-2.5">
                  <Link
                    href="/cart"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#A8520F] py-2 flex items-center justify-between border-b border-[#E8E2D9]"
                  >
                    <span>My Cart ({cartCount})</span>
                    <span>View &rarr;</span>
                  </Link>
                  <Link
                    href="/shop"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#A8520F] py-2 flex items-center justify-between border-b border-[#E8E2D9]"
                  >
                    <span>All Products</span>
                    <span>&rarr;</span>
                  </Link>
                  <Link
                    href="/shop?discipline=candle-studio"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9]"
                  >
                    Candles
                  </Link>
                  <Link
                    href="/shop?discipline=soap-atelier"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9]"
                  >
                    Soap &amp; Bath
                  </Link>
                  <Link
                    href="/shop?category=Fragrance%20Oils"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9]"
                  >
                    Perfume &amp; Oils
                  </Link>
                  <Link
                    href="/shop?category=Eco-Resin%20%26%20Stone%20Moulds"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9]"
                  >
                    Moulds
                  </Link>
                  <Link
                    href="/shop?department=Vessels%20%26%20Packaging%20Studio"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9]"
                  >
                    Jars &amp; Packing
                  </Link>
                  <Link
                    href="/classes"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#A8520F] py-2 border-b border-[#E8E2D9]"
                  >
                    Starter Kits
                  </Link>
                  <Link
                    href="/shop?sort=new"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9]"
                  >
                    New Arrivals
                  </Link>
                  <Link
                    href="/formulations"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9] flex items-center justify-between"
                  >
                    <span>The Academy &bull; Formulations</span>
                    <span className="text-[10px] text-[#A8520F] font-semibold">Recipes &rarr;</span>
                  </Link>
                  <Link
                    href="/guides"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9] flex items-center justify-between"
                  >
                    <span>Sourcing &amp; Quality Guides</span>
                    <span className="text-[10px] text-stone-500 font-normal">Specs &rarr;</span>
                  </Link>
                  <Link
                    href="/tools/fragrance-load-calculator"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9] flex items-center justify-between"
                  >
                    <span>Fragrance Load Calculator</span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">Free Tool</span>
                  </Link>
                  <Link
                    href="/about"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9]"
                  >
                    Learn
                  </Link>

                  {/* Mobile Account Details & WhatsApp */}
                  <div className="pt-2 mt-1 border-t border-[#E8E2D9] space-y-2">
                    {currentUser ? (
                      <>
                        <div className="px-1 py-1 text-xs text-stone-600 font-sans">
                          Signed in as <strong className="text-stone-900 font-sans">{currentUser.email}</strong>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <Link
                            href="/account?tab=orders"
                            className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-[#E8E2D9] text-xs font-semibold text-stone-800 hover:text-amber-700 transition-colors"
                            onClick={() => setMobileMenuOpen(false)}
                          >
                            <Package className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>My Orders</span>
                          </Link>
                          <Link
                            href="/account?tab=addresses"
                            className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-[#E8E2D9] text-xs font-semibold text-stone-800 hover:text-amber-700 transition-colors"
                            onClick={() => setMobileMenuOpen(false)}
                          >
                            <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Addresses</span>
                          </Link>
                        </div>
                        <button
                          onClick={() => {
                            setMobileMenuOpen(false);
                            handleNavbarLogout();
                          }}
                          className="text-xs font-semibold text-red-600 hover:text-red-700 py-1.5 flex items-center gap-1.5"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Sign Out
                        </button>
                      </>
                    ) : (
                      <div className="pt-1">
                        <Link
                          href="/login"
                          className="w-full inline-flex items-center justify-center bg-stone-900 hover:bg-black text-white rounded-xl py-3 text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
                          onClick={() => setMobileMenuOpen(false)}
                        >
                          Login / Sign Up
                        </Link>
                      </div>
                    )}

                    <div className="pt-2">
                      <a
                        href="https://wa.me/919041500605?text=Hi%20Ekora!%20I%20have%20a%20question%20about%20raw%20materials."
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-800 text-xs font-bold transition-colors"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <span className="flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          Chat on WhatsApp
                        </span>
                        <span className="text-[10px] font-normal text-emerald-700">Factory Support &rarr;</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ── 3. Category Navigation Row (Desktop) ── */}
      <nav
        className="hidden md:flex"
        aria-label="Main categories"
        style={{
          background: "#FFFFFF",
          borderBottom: "1px solid #E8E2D9",
          padding: "0 clamp(16px, 4vw, 40px)",
          alignItems: "center",
          gap: "32px",
          flexWrap: "wrap",
        }}
      >
        <Link
          href="/shop"
          style={{
            background: "#A8520F",
            color: "#fff",
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            textDecoration: "none",
          }}
          className="hover:bg-[#8f440b] transition-colors"
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#fff"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M4 7h16M4 12h16M4 17h16"></path>
          </svg>
          All products
        </Link>
        <Link
          href="/shop?discipline=candle-studio"
          className="hover:text-[#A8520F] transition-colors"
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "16px 0",
            textDecoration: "none",
            color: "#1A1613",
          }}
        >
          Candles
        </Link>
        <Link
          href="/shop?discipline=soap-atelier"
          className="hover:text-[#A8520F] transition-colors"
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "16px 0",
            textDecoration: "none",
            color: "#1A1613",
          }}
        >
          Soap &amp; bath
        </Link>
        <Link
          href="/shop?category=Fragrance%20Oils"
          className="hover:text-[#A8520F] transition-colors"
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "16px 0",
            textDecoration: "none",
            color: "#1A1613",
          }}
        >
          Perfume &amp; oils
        </Link>
        <Link
          href="/shop?category=Eco-Resin%20%26%20Stone%20Moulds"
          className="hover:text-[#A8520F] transition-colors"
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "16px 0",
            textDecoration: "none",
            color: "#1A1613",
          }}
        >
          Moulds
        </Link>
        <Link
          href="/shop?department=Vessels%20%26%20Packaging%20Studio"
          className="hover:text-[#A8520F] transition-colors"
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "16px 0",
            textDecoration: "none",
            color: "#1A1613",
          }}
        >
          Jars &amp; packing
        </Link>
        <Link
          href="/classes"
          className="hover:text-[#A8520F] transition-colors"
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "16px 0",
            textDecoration: "none",
            color: "#A8520F",
          }}
        >
          Starter kits
        </Link>
        <Link
          href="/shop?sort=new"
          className="hover:text-[#A8520F] transition-colors"
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "16px 0",
            textDecoration: "none",
            color: "#1A1613",
          }}
        >
          New arrivals
        </Link>

        {/* Quick Direct Links for Wide Desktops */}
        <Link
          href="/formulations"
          className="hidden xl:inline-flex hover:text-[#A8520F] transition-colors"
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "16px 0",
            textDecoration: "none",
            color: "#1A1613",
          }}
        >
          Formulations
        </Link>
        <Link
          href="/tools/fragrance-load-calculator"
          className="hidden 2xl:inline-flex hover:text-[#A8520F] transition-colors"
          style={{
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "16px 0",
            textDecoration: "none",
            color: "#1A1613",
          }}
        >
          Calculator
        </Link>

        {/* The Academy Dropdown Menu (Formulations, Sourcing Guides, Fragrance Calculator) */}
        <div
          className="relative ml-auto"
          onMouseEnter={() => setAcademyMenuOpen(true)}
          onMouseLeave={() => setAcademyMenuOpen(false)}
        >
          <button
            type="button"
            onClick={() => setAcademyMenuOpen((prev) => !prev)}
            aria-expanded={academyMenuOpen}
            className="flex items-center gap-1.5 py-4 text-[13px] font-bold tracking-[0.08em] uppercase text-[#1A1613] hover:text-[#A8520F] transition-colors cursor-pointer bg-transparent border-none"
          >
            <span>The Academy</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                academyMenuOpen ? "rotate-180 text-[#A8520F]" : ""
              }`}
            />
          </button>

          <AnimatePresence>
            {academyMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute right-0 top-full w-84 bg-white rounded-xl shadow-xl border border-[#E8E2D9] p-3 z-50 flex flex-col gap-1.5"
              >
                <div className="px-3 py-2 border-b border-stone-100 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#A8520F] block">
                    Makers Studio Resources
                  </span>
                  <p className="text-xs text-stone-500 m-0 leading-tight">
                    Master recipes, testing specs &amp; interactive tools
                  </p>
                </div>

                <Link
                  href="/formulations"
                  onClick={() => setAcademyMenuOpen(false)}
                  className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-[#FAF8F4] transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center shrink-0 text-[#A8520F] group-hover:bg-[#A8520F] group-hover:text-white transition-colors">
                    <FlaskConical className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-stone-900 group-hover:text-[#A8520F] transition-colors block">
                      Master Formulations &bull; Academy
                    </span>
                    <span className="text-[11px] text-stone-500 leading-tight block">
                      Tested recipes for candles, soaps &amp; skincare
                    </span>
                  </div>
                </Link>

                <Link
                  href="/guides"
                  onClick={() => setAcademyMenuOpen(false)}
                  className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-[#FAF8F4] transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg bg-stone-100 flex items-center justify-center shrink-0 text-stone-700 group-hover:bg-[#A8520F] group-hover:text-white transition-colors">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-stone-900 group-hover:text-[#A8520F] transition-colors block">
                      Sourcing &amp; Quality Guides
                    </span>
                    <span className="text-[11px] text-stone-500 leading-tight block">
                      Purity benchmarks, wax melt temps &amp; specs
                    </span>
                  </div>
                </Link>

                <Link
                  href="/tools/fragrance-load-calculator"
                  onClick={() => setAcademyMenuOpen(false)}
                  className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-[#FAF8F4] transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                    <Calculator className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-stone-900 group-hover:text-emerald-700 transition-colors block flex items-center gap-1.5">
                      <span>Fragrance Load Calculator</span>
                      <span className="bg-emerald-100 text-emerald-800 text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase tracking-wider">
                        Free
                      </span>
                    </span>
                    <span className="text-[11px] text-stone-500 leading-tight block">
                      Interactive batch calculator for fragrance % &amp; grams
                    </span>
                  </div>
                </Link>

                <div className="border-t border-stone-100 pt-1.5 mt-1">
                  <Link
                    href="/about"
                    onClick={() => setAcademyMenuOpen(false)}
                    className="text-[11px] font-semibold text-stone-500 hover:text-stone-900 px-3 py-1 flex items-center justify-between"
                  >
                    <span>About Ekora Factory Direct</span>
                    <span>&rarr;</span>
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </nav>

      {/* Dimmed Backdrop Scrim on Mobile */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-stone-950/30 backdrop-blur-xs z-40 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
