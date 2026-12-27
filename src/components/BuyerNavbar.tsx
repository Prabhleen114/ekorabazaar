"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Menu,
  X,
  User,
  Package,
  MapPin,
  LogOut,
  Phone,
  ChevronDown,
  ChevronRight,
  FlaskConical,
  BookOpen,
  Calculator,
  ArrowRight,
} from "lucide-react";
import NavbarSearchBox from "./NavbarSearchBox";
import BrandLogo from "./BrandLogo";
import CartIcon from "./CartIcon";
import { getGuestCart } from "@/lib/guest-cart";
import { NAV_CATEGORIES } from "@/lib/nav-categories";
import { getClientAuthUser, clearClientAuthCache } from "@/lib/client-auth";

export default function BuyerNavbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [academyMenuOpen, setAcademyMenuOpen] = useState(false);
  const [activeMegaMenuId, setActiveMegaMenuId] = useState<string | null>(null);
  const [expandedMobileCatId, setExpandedMobileCatId] = useState<string | null>(null);
  const [expandedSubmenuKey, setExpandedSubmenuKey] = useState<string | null>(null);
  const [expandedMobileSubKey, setExpandedMobileSubKey] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [cartCount, setCartCount] = useState(0);
  const megaNavRef = useRef<HTMLDivElement | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    getClientAuthUser()
      .then((user) => {
        if (active && user) setCurrentUser(user);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Sync cart count across guest and customer sessions (single listener)
  useEffect(() => {
    const syncCart = (e?: Event) => {
      try {
        const detail = (e as CustomEvent<{ count?: number }>)?.detail;
        if (typeof detail?.count === "number") {
          setCartCount(detail.count);
          return;
        }
        const guestItems = getGuestCart();
        const count = guestItems.reduce((acc, item) => acc + item.quantity, 0);
        setCartCount(count);
      } catch (_) {}
    };

    syncCart();
    window.addEventListener("cart-updated", syncCart);
    window.addEventListener("storage", syncCart);

    return () => {
      window.removeEventListener("cart-updated", syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  const handleNavbarLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    clearClientAuthCache();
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

  // Close menu on Escape key or click outside mega-menu
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setActiveMegaMenuId(null);
        setExpandedSubmenuKey(null);
        setExpandedMobileSubKey(null);
        setAcademyMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (megaNavRef.current && !megaNavRef.current.contains(e.target as Node)) {
        setActiveMegaMenuId(null);
        setExpandedSubmenuKey(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const openMegaMenu = (id: string) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    setAcademyMenuOpen(false);
    setActiveMegaMenuId((prev) => {
      if (prev !== id) setExpandedSubmenuKey(null);
      return id;
    });
  };

  const scheduleCloseMegaMenu = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setActiveMegaMenuId(null);
      setExpandedSubmenuKey(null);
    }, 150);
  };

  const toggleSubmenu = (key: string) => {
    setExpandedSubmenuKey((prev) => (prev === key ? null : key));
  };

  const closeAllMenus = () => {
    setActiveMegaMenuId(null);
    setExpandedSubmenuKey(null);
    setMobileMenuOpen(false);
    setExpandedMobileSubKey(null);
  };

  const activeMegaItem = NAV_CATEGORIES.find((c) => c.id === activeMegaMenuId && c.hasMegaMenu) || null;

  return (
    <>
      {/* ── 1. Announcement Bar ── */}
      <div
        className="w-full select-none overflow-hidden"
        style={{
          background: "#1A1613",
          color: "#F3EEE6",
          fontSize: "11px",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          padding: "8px clamp(10px, 3vw, 40px)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <span className="hidden md:inline text-xs" style={{ color: "#D9D0C4" }}>
          Direct from the factory
        </span>
        <span className="min-w-0 break-words leading-snug" style={{ fontWeight: 700, textAlign: "center", flex: 1 }}>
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
        className={`sticky top-0 inset-x-0 z-50 transition-all duration-200 px-3 py-2 sm:px-5 sm:py-2.5 md:px-8 md:py-3 ${
          isScrolled || mobileMenuOpen
            ? "bg-white border-b border-stone-200/90 shadow-sm"
            : "bg-white border-b border-stone-200/70"
        }`}
      >
        <div className="max-w-[1400px] mx-auto flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-4">
          {/* Top row on mobile: Brand Logo + Actions kept on one tight line */}
          <div className="flex items-center justify-between flex-nowrap gap-2 w-full min-w-0 md:gap-4">
            {/* Brand Logo */}
            <Link
              href="/"
              aria-label="Ekora Bazaar home"
              className="inline-flex items-center group shrink min-w-0 py-0.5 hover:opacity-85 transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            >
              <BrandLogo size="md" />
            </Link>

            {/* Desktop Search Bar */}
            <div className="hidden md:block flex-1 min-w-0 max-w-[560px] mx-4">
              <NavbarSearchBox />
            </div>

            {/* Right Actions: Account, Cart, Menu Toggle */}
            <div className="flex items-center gap-1.5 min-[400px]:gap-2.5 sm:gap-5 shrink-0">
              <Link
                href={currentUser ? "/account" : "/login"}
                onClick={() => setMobileMenuOpen(false)}
                className="flex flex-col items-center justify-center text-stone-700 hover:text-stone-950 transition-colors px-1 py-0.5 sm:p-1"
                aria-label="User profile"
              >
                <User className="w-5 h-5 text-stone-700 hover:text-stone-950" />
                <span className="text-[8px] sm:text-[9px] uppercase tracking-wider sm:tracking-widest text-stone-500 mt-0.5 font-sans leading-none">
                  {currentUser ? (currentUser.displayName?.split(" ")[0] || "Account") : "Account"}
                </span>
              </Link>

              <CartIcon />

              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
                aria-controls="main-menu-drawer"
                className="flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-lg border-0 bg-transparent hover:bg-stone-100 transition-colors cursor-pointer text-[#1A1613]"
                title="Menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
              </button>
            </div>
          </div>

          {/* Mobile Full-Width Search Bar (Row 2) */}
          <div className="w-full md:hidden">
            <NavbarSearchBox isMobile />
          </div>
        </div>

        {/* ── Menu Drawer (Operational on Laptop, Tablet & Mobile) ── */}
        {mobileMenuOpen && (
          <div
            id="main-menu-drawer"
            className="border-t border-[#E8E2D9] bg-[#FAF8F4] px-3 sm:px-5 md:px-12 py-5 shadow-sm mt-2.5 -mx-3 sm:-mx-5 md:-mx-8 max-h-[calc(100vh-140px)] overflow-y-auto overscroll-contain transition-opacity duration-150 motion-reduce:transition-none"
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
                        href="/shop?category=Fine%20Fragrances"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Fine Fragrances</span>
                        <span className="text-xs text-stone-400 font-normal">Designer &amp; Oriental &rarr;</span>
                      </Link>
                      <Link
                        href="/shop?category=Perfume%20Bases"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Perfume Bases</span>
                        <span className="text-xs text-stone-400 font-normal">Reed, DPG &amp; Ethanol &rarr;</span>
                      </Link>
                      <Link
                        href="/shop?department=Precision%20Studio%20Moulds&sort=price_asc"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>All Studio Moulds</span>
                        <span className="text-xs text-stone-400 font-normal">Low to High &rarr;</span>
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
                        <span className="text-xs text-[#A8520F] font-semibold">Browse All &rarr;</span>
                      </Link>
                      <Link
                        href="/classes"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Classes, Supply &amp; Business Kits</span>
                        <span className="text-xs text-stone-400 font-normal">Book &amp; Build &rarr;</span>
                      </Link>
                      <Link
                        href="/samples"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-bold text-[#A8520F] hover:text-[#8f440b] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Buy 5 Fragrance Samples</span>
                        <span className="text-xs bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-semibold">₹444 · 10 for ₹840</span>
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
                      <Link
                        href="/blog"
                        onClick={() => setMobileMenuOpen(false)}
                        className="text-sm font-semibold text-stone-800 hover:text-[#A8520F] transition-colors py-1 flex items-center justify-between"
                      >
                        <span>Maker Knowledge Base</span>
                        <span className="text-xs text-stone-400 font-normal">Tutorial Blog &rarr;</span>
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
                        <Link
                          href="/private-label"
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center justify-between p-2.5 rounded-lg hover:bg-stone-50 transition-colors text-xs font-semibold text-stone-700"
                        >
                          <span>Private Label &amp; White Label</span>
                          <span>&rarr;</span>
                        </Link>
                        <Link
                          href="/reselling"
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center justify-between p-2.5 rounded-lg hover:bg-stone-50 transition-colors text-xs font-semibold text-stone-700"
                        >
                          <span>Wholesale Reselling Program</span>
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
                  {/* Mobile Quick B2B Discovery Strip */}
                  <div className="grid grid-cols-2 gap-2 pb-1">
                    <Link
                      href="/shop"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-[11px] font-bold text-white bg-[#A8520F] hover:bg-[#8f440b] px-3 py-2.5 rounded-xl flex items-center justify-between"
                    >
                      <span>All Materials</span>
                      <span>&rarr;</span>
                    </Link>
                    <Link
                      href="/shop?inStockOnly=true"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-[11px] font-bold text-[#1A1613] bg-[#F3ECE1] hover:bg-[#EBE1D1] px-3 py-2.5 rounded-xl flex items-center justify-between"
                    >
                      <span>In-Stock Bulk</span>
                      <span>&rarr;</span>
                    </Link>
                    <Link
                      href="/samples"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-[11px] font-semibold text-[#1A1613] bg-white border border-[#E8E2D9] px-3 py-2 rounded-xl flex items-center justify-between"
                    >
                      <span>Sample Packs</span>
                      <span>&rarr;</span>
                    </Link>
                    <Link
                      href="/wholesale/cosmetic-formulation-actives"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-[11px] font-semibold text-[#1A1613] bg-white border border-[#E8E2D9] px-3 py-2 rounded-xl flex items-center justify-between"
                    >
                      <span>Actives &amp; Bases</span>
                      <span>&rarr;</span>
                    </Link>
                  </div>
                  {/* Mobile Industry & Application Accordion */}
                  {NAV_CATEGORIES.map((cat) => {
                    const isExpanded = expandedMobileCatId === cat.id;
                    if (!cat.hasMegaMenu || !cat.columns) {
                      return (
                        <Link
                          key={cat.id}
                          href={cat.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`text-xs uppercase tracking-widest font-bold py-2 border-b border-[#E8E2D9] flex items-center justify-between ${
                            cat.isAccentText ? "text-[#A8520F]" : "text-[#1A1613]"
                          }`}
                        >
                          <span>{cat.label}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                        </Link>
                      );
                    }

                    return (
                      <div key={cat.id} className="border-b border-[#E8E2D9]">
                        <button
                          type="button"
                          onClick={() => setExpandedMobileCatId(isExpanded ? null : cat.id)}
                          aria-expanded={isExpanded}
                          className="w-full text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2.5 flex items-center justify-between text-left"
                        >
                          <span>{cat.label}</span>
                          <ChevronDown
                            className={`w-4 h-4 text-stone-500 transition-transform ${
                              isExpanded ? "rotate-180 text-[#A8520F]" : ""
                            }`}
                          />
                        </button>
                        {isExpanded && (
                          <div className="pb-3 pl-2 space-y-3">
                            <Link
                              href={cat.href}
                              onClick={() => setMobileMenuOpen(false)}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A8520F] py-1"
                            >
                              <span>{cat.ctaLabel || `View All ${cat.label}`}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                            {cat.columns.map((col) => (
                              <div key={col.heading} className="space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">
                                  {col.heading}
                                </span>
                                <div className="flex flex-col gap-1">
                                  {col.links.map((sub) => {
                                    const hasSub = Boolean(sub.subgroups && sub.subgroups.length > 0);
                                    const subKey = `${cat.id}-${col.heading}-${sub.label}`;
                                    const subPanelId = `mobile-sub-${subKey.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
                                    const isSubExpanded = expandedMobileSubKey === subKey;
                                    if (!hasSub) {
                                      return (
                                        <Link
                                          key={sub.href + sub.label}
                                          href={sub.href}
                                          onClick={closeAllMenus}
                                          className="text-xs text-stone-700 hover:text-[#A8520F] py-1 flex items-center justify-between"
                                        >
                                          <span>{sub.label}</span>
                                          {sub.badge && (
                                            <span className="text-[10px] bg-amber-50 text-[#A8520F] px-1.5 py-0.5 rounded font-semibold">
                                              {sub.badge}
                                            </span>
                                          )}
                                        </Link>
                                      );
                                    }
                                    return (
                                      <div key={subKey} className="rounded-lg">
                                        <div className="flex items-center justify-between gap-1">
                                          <Link
                                            href={sub.href}
                                            onClick={closeAllMenus}
                                            className="flex-1 text-xs font-semibold text-stone-800 hover:text-[#A8520F] py-1 flex items-center gap-2 min-w-0"
                                          >
                                            <span className="truncate">{sub.label}</span>
                                            {sub.badge && (
                                              <span className="text-[10px] bg-amber-50 text-[#A8520F] px-1.5 py-0.5 rounded font-semibold shrink-0">
                                                {sub.badge}
                                              </span>
                                            )}
                                          </Link>
                                          <button
                                            type="button"
                                            onClick={() => setExpandedMobileSubKey(isSubExpanded ? null : subKey)}
                                            aria-expanded={isSubExpanded}
                                            aria-controls={subPanelId}
                                            aria-label={`${isSubExpanded ? "Collapse" : "Expand"} ${sub.label} subcategories`}
                                            className="w-8 h-8 flex items-center justify-center rounded-md text-stone-500 hover:bg-stone-200/60 hover:text-[#A8520F] shrink-0 cursor-pointer border-0 bg-transparent"
                                          >
                                            <ChevronRight
                                              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                                                isSubExpanded ? "rotate-90 text-[#A8520F]" : ""
                                              }`}
                                            />
                                          </button>
                                        </div>
                                        <div
                                          id={subPanelId}
                                          hidden={!isSubExpanded}
                                          className="ml-2 pl-3 border-l-2 border-[#A8520F]/25 space-y-2 pb-1.5 pt-1"
                                        >
                                          {sub.subgroups!.map((grp, grpIdx) => (
                                            <div key={`${subKey}-g-${grpIdx}`} className="space-y-0.5">
                                              {grp.heading && (
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block pt-0.5">
                                                  {grp.heading}
                                                </span>
                                              )}
                                              {grp.links.map((leaf) => (
                                                <Link
                                                  key={leaf.href + leaf.label}
                                                  href={leaf.href}
                                                  onClick={closeAllMenus}
                                                  className="text-xs text-stone-600 hover:text-[#A8520F] py-1 flex items-center justify-between"
                                                >
                                                  <span>{leaf.label}</span>
                                                  {leaf.badge && (
                                                    <span className="text-[9px] bg-amber-50 text-[#A8520F] px-1.5 py-0.5 rounded font-semibold">
                                                      {leaf.badge}
                                                    </span>
                                                  )}
                                                </Link>
                                              ))}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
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
                    href="/blog"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9] flex items-center justify-between"
                  >
                    <span>Maker Knowledge Base</span>
                    <span className="text-[10px] text-[#A8520F] font-semibold">Blog &rarr;</span>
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
                    href="/private-label"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9] flex items-center justify-between"
                  >
                    <span>Private Label &amp; White Label</span>
                    <span className="text-[10px] text-[#A8520F] font-semibold">Custom &rarr;</span>
                  </Link>
                  <Link
                    href="/reselling"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-xs uppercase tracking-widest font-bold text-[#1A1613] py-2 border-b border-[#E8E2D9] flex items-center justify-between"
                  >
                    <span>Wholesale Reselling</span>
                    <span className="text-[10px] text-stone-500 font-normal">B2B &rarr;</span>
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
          </div>
        )}
      </header>

      {/* ── 3. Category Navigation Row & Vistaprint-Inspired Mega-Menu (Desktop) ── */}
      <div
        ref={megaNavRef}
        className="hidden md:block relative z-40 bg-white border-b border-[#E8E2D9]"
        onMouseLeave={scheduleCloseMegaMenu}
      >
        <nav
          className="flex items-center flex-wrap xl:flex-nowrap max-w-[1440px] mx-auto"
          aria-label="Main categories"
          style={{
            padding: "0 clamp(12px, 1.8vw, 32px)",
            gap: "clamp(6px, 0.7vw, 18px)",
          }}
        >
          {NAV_CATEGORIES.map((item) => {
            const isOpen = activeMegaMenuId === item.id;
            if (item.isPrimaryButton) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => openMegaMenu(item.id)}
                  onClick={() => setActiveMegaMenuId((prev) => (prev === item.id ? null : item.id))}
                  aria-expanded={isOpen}
                  className="bg-[#A8520F] hover:bg-[#8f440b] text-white text-[11px] xl:text-[11.5px] 2xl:text-[12.5px] font-bold tracking-[0.04em] 2xl:tracking-[0.07em] uppercase whitespace-nowrap shrink-0 px-3 xl:px-3.5 2xl:px-5 py-3.5 flex items-center gap-1.5 transition-colors cursor-pointer border-none"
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
                  <span>{item.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              );
            }

            if (!item.hasMegaMenu) {
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onMouseEnter={() => setActiveMegaMenuId(null)}
                  onClick={() => setActiveMegaMenuId(null)}
                  className={`py-4 text-[11.5px] xl:text-[12px] 2xl:text-[13px] font-bold tracking-[0.04em] 2xl:tracking-[0.08em] uppercase whitespace-nowrap shrink-0 transition-colors no-underline ${
                    item.isAccentText
                      ? "text-[#A8520F] hover:text-[#8f440b]"
                      : "text-[#1A1613] hover:text-[#A8520F]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => openMegaMenu(item.id)}
                onClick={() => setActiveMegaMenuId((prev) => (prev === item.id ? null : item.id))}
                aria-expanded={isOpen}
                className={`relative py-4 text-[11px] xl:text-[11.5px] 2xl:text-[12.5px] font-bold tracking-[0.03em] 2xl:tracking-[0.06em] uppercase whitespace-nowrap shrink-0 flex items-center gap-1 bg-transparent border-none cursor-pointer transition-colors ${
                  isOpen ? "text-[#A8520F]" : "text-[#1A1613] hover:text-[#A8520F]"
                }`}
              >
                <span>{item.label}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    isOpen ? "rotate-180 text-[#A8520F]" : "text-stone-400"
                  }`}
                />
                {isOpen && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#A8520F] rounded-full"
                  />
                )}
              </button>
            );
          })}

        {/* The Academy Dropdown Menu (Formulations, Sourcing Guides, Blog, Fragrance Calculator) */}
        <div
          className="relative ml-auto shrink-0"
          onMouseEnter={() => {
            setActiveMegaMenuId(null);
            setAcademyMenuOpen(true);
          }}
          onMouseLeave={() => setAcademyMenuOpen(false)}
        >
          <button
            type="button"
            onClick={() => setAcademyMenuOpen((prev) => !prev)}
            aria-expanded={academyMenuOpen}
            className="flex items-center gap-1 py-4 text-[11px] xl:text-[11px] 2xl:text-[12.5px] font-bold tracking-[0.02em] xl:tracking-[0.03em] 2xl:tracking-[0.06em] uppercase whitespace-nowrap text-[#1A1613] hover:text-[#A8520F] transition-colors cursor-pointer bg-transparent border-none"
          >
            <span>The Academy</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                academyMenuOpen ? "rotate-180 text-[#A8520F]" : ""
              }`}
            />
          </button>

          {academyMenuOpen && (
            <div
              className="absolute right-0 top-full w-84 bg-white rounded-xl shadow-xl border border-[#E8E2D9] p-3 z-50 flex flex-col gap-1.5 transition-all duration-150 motion-reduce:transition-none"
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
                  href="/blog"
                  onClick={() => setAcademyMenuOpen(false)}
                  className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-[#FAF8F4] transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center shrink-0 text-[#A8520F] group-hover:bg-[#A8520F] group-hover:text-white transition-colors">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-stone-900 group-hover:text-[#A8520F] transition-colors block">
                      Maker Knowledge Base &bull; Blog
                    </span>
                    <span className="text-[11px] text-stone-500 leading-tight block">
                      Tutorials on candles, soaps, perfume &amp; haircare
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
            </div>
          )}
        </div>
      </nav>

        {/* Vistaprint-Inspired Full-Width Category Mega-Menu */}
        {activeMegaItem && activeMegaItem.columns && (
          <div
            key={activeMegaItem.id}
            onMouseEnter={() => {
              if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
            }}
            onMouseLeave={scheduleCloseMegaMenu}
            className="absolute inset-x-0 top-full bg-white border-t border-b border-[#E8E2D9] shadow-2xl z-50 max-h-[calc(100dvh-10rem)] overflow-y-auto overscroll-contain transition-opacity duration-150 motion-reduce:transition-none"
          >
              <div className="max-w-[1360px] mx-auto px-6 lg:px-10 py-6 grid grid-cols-12 gap-6 lg:gap-8 items-stretch">
                {/* Category Columns */}
                <div
                  className={`${
                    activeMegaItem.columns.length >= 4
                      ? "col-span-12 grid grid-cols-2 lg:grid-cols-4 gap-6"
                      : `col-span-8 lg:col-span-9 grid gap-7 ${
                          activeMegaItem.columns.length >= 3 ? "grid-cols-3" : "grid-cols-2"
                        }`
                  }`}
                >
                  {activeMegaItem.columns.map((col) => (
                    <div key={col.heading} className="flex flex-col">
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A8520F] pb-2 mb-2.5 border-b border-[#E8E2D9] block">
                        {col.heading}
                      </span>
                      <ul className="space-y-1 m-0 p-0 list-none">
                        {col.links.map((subLink) => {
                          const hasSub = Boolean(subLink.subgroups && subLink.subgroups.length > 0);
                          const subKey = `${activeMegaItem.id}-${col.heading}-${subLink.label}`;
                          const subPanelId = `desktop-sub-${subKey.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
                          const isExpanded = expandedSubmenuKey === subKey;

                          if (!hasSub) {
                            return (
                              <li key={subLink.href + subLink.label}>
                                <Link
                                  href={subLink.href}
                                  onClick={closeAllMenus}
                                  className="group flex items-center justify-between gap-2 py-1.5 px-2 -mx-2 rounded-lg text-[13px] font-medium text-[#1A1613] hover:bg-[#FAF8F4] hover:text-[#A8520F] transition-colors no-underline"
                                >
                                  <span className="truncate">{subLink.label}</span>
                                  <span className="flex items-center gap-1.5 shrink-0">
                                    {subLink.badge && (
                                      <span className="text-[10px] font-bold bg-amber-50 text-[#A8520F] border border-amber-200/70 px-1.5 py-0.5 rounded-full">
                                        {subLink.badge}
                                      </span>
                                    )}
                                    <ChevronRight className="w-3.5 h-3.5 text-stone-300 group-hover:text-[#A8520F] group-hover:translate-x-0.5 transition-all" />
                                  </span>
                                </Link>
                              </li>
                            );
                          }

                          return (
                            <li key={subKey} className="-mx-2">
                              <div
                                className={`flex items-center justify-between gap-1 rounded-lg transition-colors ${
                                  isExpanded ? "bg-[#FAF8F4]" : "hover:bg-[#FAF8F4]"
                                }`}
                              >
                                <Link
                                  href={subLink.href}
                                  onClick={closeAllMenus}
                                  className={`flex-1 flex items-center gap-2 py-1.5 pl-2 pr-1 text-[13px] font-semibold transition-colors no-underline min-w-0 ${
                                    isExpanded ? "text-[#A8520F]" : "text-[#1A1613] hover:text-[#A8520F]"
                                  }`}
                                >
                                  <span className="truncate">{subLink.label}</span>
                                  {subLink.badge && (
                                    <span className="text-[10px] font-bold bg-amber-50 text-[#A8520F] border border-amber-200/70 px-1.5 py-0.5 rounded-full shrink-0">
                                      {subLink.badge}
                                    </span>
                                  )}
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => toggleSubmenu(subKey)}
                                  aria-expanded={isExpanded}
                                  aria-controls={subPanelId}
                                  aria-label={`${isExpanded ? "Collapse" : "Expand"} ${subLink.label} options`}
                                  className={`w-7 h-7 mr-1 flex items-center justify-center rounded-md border-0 bg-transparent cursor-pointer shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#A8520F] ${
                                    isExpanded
                                      ? "text-[#A8520F] bg-amber-100/60"
                                      : "text-stone-400 hover:text-[#A8520F] hover:bg-stone-200/60"
                                  }`}
                                >
                                  <ChevronRight
                                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                                      isExpanded ? "rotate-90" : ""
                                    }`}
                                  />
                                </button>
                              </div>
                              <div
                                id={subPanelId}
                                hidden={!isExpanded}
                                className="mt-1 mb-2 ml-3 pl-3 pr-2 py-2 border-l-2 border-[#A8520F]/40 bg-[#FAF8F4]/70 rounded-r-lg space-y-2.5"
                              >
                                {subLink.subgroups!.map((group, groupIdx) => (
                                  <div key={`${subKey}-grp-${groupIdx}`} className="space-y-1">
                                    {group.heading && (
                                      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-stone-500 block">
                                        {group.heading}
                                      </span>
                                    )}
                                    <ul className="space-y-0.5 m-0 p-0 list-none">
                                      {group.links.map((leaf) => (
                                        <li key={leaf.href + leaf.label}>
                                          <Link
                                            href={leaf.href}
                                            onClick={closeAllMenus}
                                            className="flex items-center justify-between gap-2 py-1 px-1.5 -mx-1.5 rounded-md text-[12px] font-medium text-[#4A423B] hover:bg-white hover:text-[#A8520F] transition-colors no-underline"
                                          >
                                            <span className="truncate">{leaf.label}</span>
                                            {leaf.badge && (
                                              <span className="text-[9px] font-semibold bg-white text-[#A8520F] border border-amber-200/70 px-1.5 py-0.5 rounded-full shrink-0">
                                                {leaf.badge}
                                              </span>
                                            )}
                                          </Link>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                ))}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>

                {/* Studio Summary / Direct Action Panel */}
                {activeMegaItem.columns.length >= 4 ? (
                  <div className="col-span-12 bg-[#FAF8F4] border border-[#E8E2D9] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                      {activeMegaItem.startingBadge && (
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#0B6B4E] bg-[#E3F5EE] px-2.5 py-1 rounded-full shrink-0">
                          {activeMegaItem.startingBadge}
                        </span>
                      )}
                      <p className="text-xs text-[#5C534B] leading-snug m-0">
                        {activeMegaItem.tagline}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 shrink-0">
                      {activeMegaItem.popularLinks &&
                        activeMegaItem.popularLinks.map((pLink) =>
                          pLink.href.startsWith("http") ? (
                            <a
                              key={pLink.href}
                              href={pLink.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={closeAllMenus}
                              className="text-xs font-semibold text-emerald-700 hover:underline no-underline whitespace-nowrap"
                            >
                              {pLink.label} &rarr;
                            </a>
                          ) : (
                            <Link
                              key={pLink.href}
                              href={pLink.href}
                              onClick={closeAllMenus}
                              className="text-xs font-semibold text-[#A8520F] hover:underline no-underline whitespace-nowrap"
                            >
                              {pLink.label} &rarr;
                            </Link>
                          )
                        )}
                      <Link
                        href={activeMegaItem.href}
                        onClick={closeAllMenus}
                        className="inline-flex items-center justify-center gap-2 bg-[#1A1613] hover:bg-[#A8520F] text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-xl transition-colors no-underline whitespace-nowrap"
                      >
                        <span>{activeMegaItem.ctaLabel || `Shop ${activeMegaItem.label}`}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="col-span-4 lg:col-span-3 bg-[#FAF8F4] border border-[#E8E2D9] rounded-2xl p-5 flex flex-col justify-between">
                    <div>
                      {activeMegaItem.startingBadge && (
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#0B6B4E] bg-[#E3F5EE] px-2.5 py-1 rounded-full mb-3">
                          {activeMegaItem.startingBadge}
                        </span>
                      )}
                      <span className="font-serif text-xl font-bold text-[#1A1613] mb-1.5 block">
                        {activeMegaItem.label}
                      </span>
                      <p className="text-xs text-[#5C534B] leading-relaxed m-0">
                        {activeMegaItem.tagline}
                      </p>

                      {activeMegaItem.popularLinks && activeMegaItem.popularLinks.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-[#E8E2D9] space-y-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">
                            Quick Shortcuts
                          </span>
                          {activeMegaItem.popularLinks.map((pLink) =>
                            pLink.href.startsWith("http") ? (
                              <a
                                key={pLink.href}
                                href={pLink.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={closeAllMenus}
                                className="block text-xs font-semibold text-emerald-700 hover:underline py-0.5 no-underline"
                              >
                                {pLink.label} &rarr;
                              </a>
                            ) : (
                              <Link
                                key={pLink.href}
                                href={pLink.href}
                                onClick={closeAllMenus}
                                className="block text-xs font-semibold text-[#A8520F] hover:underline py-0.5 no-underline"
                              >
                                {pLink.label} &rarr;
                              </Link>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#E8E2D9] flex items-center justify-between gap-2">
                      <Link
                        href={activeMegaItem.href}
                        onClick={closeAllMenus}
                        className="w-full inline-flex items-center justify-center gap-2 bg-[#1A1613] hover:bg-[#A8520F] text-white text-xs font-bold uppercase tracking-wider px-4 py-3 rounded-xl transition-colors no-underline"
                      >
                        <span>{activeMegaItem.ctaLabel || `Shop ${activeMegaItem.label}`}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
          </div>
        )}
      </div>

      {/* Dimmed Backdrop Scrim on Mobile */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-stone-950/30 backdrop-blur-xs z-40 md:hidden transition-opacity duration-200 motion-reduce:transition-none"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
    </>
  );
}
