"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Menu,
  X,
  ChevronDown,
  GraduationCap,
  Sparkles,
  ArrowRight,
  User,
  ShoppingBag,
  Package,
  MapPin,
  LogOut,
  Phone,
  BookOpen,
  Calculator
} from "lucide-react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import TopUtilityBar from "./TopUtilityBar";
import { DEPARTMENTS, DISCIPLINE_HUBS } from "@/lib/taxonomy";
import NavbarSearchBox from "./NavbarSearchBox";
import CartIcon from "./CartIcon";
import { getGuestCart } from "@/lib/guest-cart";

type NavMenu = "craft" | "departments" | "academy" | "profile" | null;

export default function BuyerNavbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<NavMenu>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    // Check auth
    fetch('/api/auth/me')
      .then(res => res.json())
      .then(data => {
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
    await fetch('/api/auth/logout', { method: 'POST' });
    setCurrentUser(null);
    window.location.href = '/';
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

  // Close menus on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeMenu();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Smooth hover intent handlers (prevents accidental closing and mouse-jitter)
  const handleMouseEnter = (menu: NavMenu) => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setActiveMenu(menu);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      setActiveMenu(null);
    }, 180);
  };

  const closeMenu = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setActiveMenu(null);
  };

  return (
    <>
      <TopUtilityBar />
      <header
        className={`sticky top-0 inset-x-0 z-50 transition-all duration-200 ${
          isScrolled || mobileMenuOpen
            ? "bg-white border-b border-stone-200/90 shadow-sm"
            : "bg-white border-b border-stone-200/70"
        }`}
      >
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 lg:px-12 py-2 md:py-0 md:h-20 flex flex-wrap md:flex-nowrap items-center justify-between gap-y-2 relative">
          {/* Left: Brand Logo */}
          <div className="shrink-0 flex justify-start items-center">
            <Link
              href="/"
              className="flex items-center group py-1"
              onClick={() => {
                setMobileMenuOpen(false);
                closeMenu();
              }}
            >
              <Image
                src="/images/rectangle logo ekora bazaar.jpeg"
                alt="Ekora Bazaar"
                width={184}
                height={38}
                priority
                className="object-contain mix-blend-multiply group-hover:opacity-90 transition-opacity"
                style={{ height: "36px", width: "auto" }}
              />
            </Link>
          </div>

          {/* Center: Desktop Navigation Bar */}
          <nav className="hidden md:flex justify-center items-center space-x-8 h-full">

            {/* 1. Craft Studios Mega Menu Trigger */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => handleMouseEnter("craft")}
              onMouseLeave={handleMouseLeave}
            >
              <button
                onClick={() => (activeMenu === "craft" ? closeMenu() : handleMouseEnter("craft"))}
                aria-expanded={activeMenu === "craft"}
                aria-haspopup="true"
                className={`relative flex items-center gap-1.5 text-[12px] tracking-[0.18em] uppercase font-medium h-full transition-colors ${
                  activeMenu === "craft" ? "text-stone-950 font-semibold" : "text-stone-700 hover:text-stone-950"
                }`}
              >
                <span>Craft Studios</span>
                <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${activeMenu === "craft" ? "rotate-180 text-stone-900" : "text-stone-400"}`} />
                {activeMenu === "craft" && (
                  <motion.div
                    layoutId="activeUnderline"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-stone-900"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  />
                )}
              </button>
            </div>

            {/* 2. Departments Mega Menu Trigger */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => handleMouseEnter("departments")}
              onMouseLeave={handleMouseLeave}
            >
              <button
                onClick={() => (activeMenu === "departments" ? closeMenu() : handleMouseEnter("departments"))}
                aria-expanded={activeMenu === "departments"}
                aria-haspopup="true"
                className={`relative flex items-center gap-1.5 text-[12px] tracking-[0.18em] uppercase font-medium h-full transition-colors ${
                  activeMenu === "departments" ? "text-stone-950 font-semibold" : "text-stone-700 hover:text-stone-950"
                }`}
              >
                <span>Departments</span>
                <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${activeMenu === "departments" ? "rotate-180 text-stone-900" : "text-stone-400"}`} />
                {activeMenu === "departments" && (
                  <motion.div
                    layoutId="activeUnderline"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-stone-900"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  />
                )}
              </button>
            </div>

            {/* 3. New Arrivals */}
            <Link
              href="/shop?sort=new"
              onClick={closeMenu}
              className="text-[12px] tracking-[0.18em] uppercase text-stone-700 hover:text-stone-950 font-medium transition-colors py-5"
            >
              New Arrivals
            </Link>

            {/* 4. The Academy Dropdown */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => handleMouseEnter("academy")}
              onMouseLeave={handleMouseLeave}
            >
              <button
                onClick={() => (activeMenu === "academy" ? closeMenu() : handleMouseEnter("academy"))}
                aria-expanded={activeMenu === "academy"}
                aria-haspopup="true"
                className={`relative flex items-center gap-1 text-[12px] tracking-[0.18em] uppercase font-medium h-full transition-colors ${
                  activeMenu === "academy" ? "text-stone-950 font-semibold" : "text-stone-700 hover:text-stone-950"
                }`}
              >
                <span>The Academy</span>
                <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${activeMenu === "academy" ? "rotate-180 text-stone-900" : "text-stone-400"}`} />
                {activeMenu === "academy" && (
                  <motion.div
                    layoutId="activeUnderline"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-stone-900"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                  />
                )}
              </button>

              <AnimatePresence>
                {activeMenu === "academy" && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                    onMouseEnter={() => handleMouseEnter("academy")}
                    onMouseLeave={handleMouseLeave}
                    className="absolute top-14 left-0 w-64 bg-white rounded-none border border-stone-200 shadow-xl p-2.5 z-50"
                  >
                    <Link
                      href="/formulations"
                      onClick={closeMenu}
                      className="flex items-start gap-3 p-3 hover:bg-stone-50 transition-colors group"
                    >
                      <div className="w-8 h-8 bg-stone-100 flex items-center justify-center text-stone-800 shrink-0 mt-0.5">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-stone-900 group-hover:text-stone-950 transition-colors">
                          Free Formulations
                        </div>
                        <div className="text-[11px] text-stone-500 font-normal leading-snug mt-0.5">
                          Lab-tested recipes &amp; percentages
                        </div>
                      </div>
                    </Link>
                    <Link
                      href="/guides"
                      onClick={closeMenu}
                      className="flex items-start gap-3 p-3 hover:bg-stone-50 transition-colors group"
                    >
                      <div className="w-8 h-8 bg-stone-100 flex items-center justify-center text-stone-800 shrink-0 mt-0.5">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-stone-900 group-hover:text-stone-950 transition-colors">
                          Buying &amp; Sourcing Guides
                        </div>
                        <div className="text-[11px] text-stone-500 font-normal leading-snug mt-0.5">
                          Quality standards &amp; batch selection
                        </div>
                      </div>
                    </Link>
                    <Link
                      href="/tools/fragrance-load-calculator"
                      onClick={closeMenu}
                      className="flex items-start gap-3 p-3 hover:bg-stone-50 transition-colors group"
                    >
                      <div className="w-8 h-8 bg-stone-100 flex items-center justify-center text-stone-800 shrink-0 mt-0.5">
                        <Calculator className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-stone-900 group-hover:text-stone-950 transition-colors">
                          Fragrance Load Calculator
                        </div>
                        <div className="text-[11px] text-stone-500 font-normal leading-snug mt-0.5">
                          Precise oil &amp; wax gram weights
                        </div>
                      </div>
                    </Link>
                    <Link
                      href="/classes"
                      onClick={closeMenu}
                      className="flex items-start gap-3 p-3 hover:bg-stone-50 transition-colors group"
                    >
                      <div className="w-8 h-8 bg-stone-100 flex items-center justify-center text-stone-800 shrink-0 mt-0.5">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-stone-900 group-hover:text-stone-950 transition-colors">
                          Discovery Kits &amp; Masterclasses
                        </div>
                        <div className="text-[11px] text-stone-500 font-normal leading-snug mt-0.5">
                          Professional workshops &amp; artisan kits
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 5. Sell With Us */}
            <Link
              href="/sell/platform"
              onClick={closeMenu}
              className="text-[12px] tracking-[0.18em] uppercase text-stone-700 hover:text-stone-950 font-medium transition-colors py-5"
            >
              Sell With Us
            </Link>
          </nav>

          {/* Right: Search, Cart, Profile & Mobile Hamburger */}
          <div className="flex items-center space-x-2 sm:space-x-4 md:space-x-5 ml-auto md:ml-0">
            {/* Desktop Autocomplete Search Box (hidden on mobile row 1) */}
            <div className="hidden md:block">
              <NavbarSearchBox />
            </div>

            {/* Profile Dropdown */}
            <div
              className="relative flex items-center"
              onMouseEnter={() => handleMouseEnter("profile")}
              onMouseLeave={handleMouseLeave}
            >
              <Link
                href={currentUser ? "/account" : "/login"}
                onClick={closeMenu}
                className="flex flex-col items-center justify-center text-stone-700 hover:text-stone-950 transition-colors p-1"
                aria-label="User profile"
              >
                <User className="w-4 h-4 text-stone-700 hover:text-stone-950" />
                <span className="text-[9px] uppercase tracking-widest text-stone-500 mt-0.5 font-sans">Account</span>
              </Link>

              <AnimatePresence>
                {activeMenu === "profile" && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                    onMouseEnter={() => handleMouseEnter("profile")}
                    onMouseLeave={handleMouseLeave}
                    className="absolute top-12 right-0 w-72 bg-white rounded-2xl border border-stone-200 shadow-2xl p-5 z-50 text-left"
                  >
                    {currentUser ? (
                      <div>
                        <div className="pb-3 border-b border-stone-100">
                          <p className="font-serif font-bold text-base text-stone-900">
                            Hello, {currentUser.displayName || 'Creator'}
                          </p>
                          <p className="text-xs text-stone-500 truncate mt-0.5 font-sans">
                            {currentUser.email}
                          </p>
                        </div>

                        <div className="py-2.5 space-y-1">
                          <Link
                            href="/account?tab=orders"
                            onClick={closeMenu}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-amber-700 hover:bg-stone-50 transition-colors"
                          >
                            <Package className="w-4 h-4 text-amber-600" />
                            <span>My Orders</span>
                          </Link>
                          <Link
                            href="/account?tab=addresses"
                            onClick={closeMenu}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-amber-700 hover:bg-stone-50 transition-colors"
                          >
                            <MapPin className="w-4 h-4 text-amber-600" />
                            <span>Saved Addresses</span>
                          </Link>
                          <Link
                            href="/account?tab=profile"
                            onClick={closeMenu}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-amber-700 hover:bg-stone-50 transition-colors"
                          >
                            <User className="w-4 h-4 text-amber-600" />
                            <span>Personal Details</span>
                          </Link>
                          <a
                            href="https://wa.me/919041500605"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={closeMenu}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 hover:text-emerald-700 hover:bg-emerald-50/60 transition-colors"
                          >
                            <Phone className="w-4 h-4 text-emerald-600" />
                            <span>Contact Concierge</span>
                          </a>
                        </div>

                        <div className="pt-2.5 border-t border-stone-100">
                          <button
                            onClick={handleNavbarLogout}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="pb-3 mb-3 border-b border-stone-100">
                          <h4 className="font-serif font-bold text-base text-stone-900">
                            Welcome Creator
                          </h4>
                          <p className="text-xs text-stone-500 mt-0.5">
                            Sign in to access tier discounts, saved carts &amp; order tracking
                          </p>
                          <Link
                            href="/login"
                            onClick={closeMenu}
                            className="mt-3 w-full inline-flex items-center justify-center py-2.5 px-4 rounded-xl bg-stone-900 hover:bg-black text-white text-xs font-bold tracking-wider transition-colors shadow-sm"
                          >
                            LOGIN / SIGN UP
                          </Link>
                        </div>

                        <div className="space-y-1">
                          <Link
                            href="/login?redirect=/account?tab=orders"
                            onClick={closeMenu}
                            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-stone-600 hover:text-amber-700 hover:bg-stone-50 transition-colors"
                          >
                            <span>Orders</span>
                            <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
                          </Link>
                          <Link
                            href="/login?redirect=/account?tab=addresses"
                            onClick={closeMenu}
                            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-stone-600 hover:text-amber-700 hover:bg-stone-50 transition-colors"
                          >
                            <span>Saved Addresses</span>
                            <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
                          </Link>
                          <a
                            href="https://wa.me/919041500605"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={closeMenu}
                            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-stone-600 hover:text-emerald-700 hover:bg-stone-50 transition-colors"
                          >
                            <span>Contact Support</span>
                            <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
                          </a>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <CartIcon />

            {/* Mobile Hamburger Toggle Button */}
            <button
              className="md:hidden p-2 text-stone-700 hover:text-stone-950 focus:outline-none flex items-center justify-center min-w-[44px] min-h-[44px] -mr-1"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6 text-[#1A1613]" /> : <Menu className="w-6 h-6 text-[#1A1613]" />}
            </button>
          </div>

          {/* Row 2 Mobile: Dedicated Full-Width Autocomplete Search Box */}
          <div className="w-full md:hidden order-3 pb-1">
            <NavbarSearchBox isMobile />
          </div>
        </div>

        {/* ========================================================================= */}
        {/* DESKTOP MEGA-MENUS: FLUSH TO NAVBAR WITH OPAQUE LUXURY STYLING & ZERO GAP */}
        {/* ========================================================================= */}

        {/* 1. Craft Studios Mega Menu Panel */}
        <AnimatePresence>
          {activeMenu === "craft" && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              onMouseEnter={() => handleMouseEnter("craft")}
              onMouseLeave={handleMouseLeave}
              className="absolute top-full left-0 right-0 w-full bg-[#FAF8F5] border-b border-stone-200/80 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.12)] z-50 overflow-hidden"
            >
              <div className="max-w-[1400px] mx-auto px-4 md:px-6 lg:px-12 py-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-5">
                  {DISCIPLINE_HUBS.map((hub) => (
                    <Link
                      key={hub.id}
                      href={`/shop?discipline=${hub.id}`}
                      onClick={closeMenu}
                      className="group flex flex-col py-1 text-left transition-colors"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-serif text-[15px] font-medium text-stone-900 group-hover:text-[#8C734B] transition-colors leading-snug">
                          {hub.name}
                        </span>
                        <ArrowRight className="w-3 h-3 text-stone-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                      <span className="text-[11px] text-stone-500 font-mono tracking-tight mt-0.5 line-clamp-1 group-hover:text-stone-700 transition-colors">
                        {hub.tagline}
                      </span>
                    </Link>
                  ))}
                </div>

                <div className="border-t border-stone-200/70 pt-3.5 mt-5 flex items-center justify-between">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-stone-400 font-sans">
                    8 Dedicated Craft Hubs &bull; Direct Factory Sourcing
                  </div>
                  <Link
                    href="/shop"
                    onClick={closeMenu}
                    className="text-[11px] uppercase tracking-[0.18em] text-stone-700 hover:text-stone-950 font-sans flex items-center gap-1.5 transition-colors group"
                  >
                    <span>Browse Complete Catalog (10,000+ SKUs)</span>
                    <ArrowRight className="w-3 h-3 text-stone-400 group-hover:text-stone-900 group-hover:translate-x-0.5 transition-all" />
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 2. Departments Mega Menu Panel */}
        <AnimatePresence>
          {activeMenu === "departments" && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              onMouseEnter={() => handleMouseEnter("departments")}
              onMouseLeave={handleMouseLeave}
              className="absolute top-full left-0 right-0 w-full bg-[#FAF8F5] border-b border-stone-200/80 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.12)] z-50 overflow-hidden"
            >
              <div className="max-w-[1400px] mx-auto px-4 md:px-6 lg:px-12 py-6">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-6 text-left items-start">
                  {DEPARTMENTS.map((dept) => (
                    <div key={dept.name} className="flex flex-col items-start">
                      <Link
                        href={`/shop?department=${encodeURIComponent(dept.name)}`}
                        onClick={closeMenu}
                        className="font-serif font-medium text-[13.5px] text-stone-900 hover:text-[#8C734B] tracking-tight mb-2 transition-colors block border-b border-stone-200/80 pb-1.5 w-full"
                      >
                        {dept.name}
                      </Link>
                      <ul className="space-y-1.5 w-full">
                        {dept.subcategories.map((sub) => {
                          const isSubOption = sub === "Skin Safe Fragrances";
                          return (
                            <li key={sub} className={isSubOption ? "pl-2 border-l border-amber-300/80 my-0.5" : ""}>
                              <Link
                                href={`/shop?category=${encodeURIComponent(sub)}`}
                                onClick={closeMenu}
                                className={`text-[12px] ${
                                  isSubOption
                                    ? "text-stone-500 hover:text-stone-950 font-medium flex items-center gap-1.5"
                                    : "text-stone-600 hover:text-stone-950"
                                } block py-0.5 leading-snug transition-colors`}
                              >
                                {isSubOption && <span className="text-[10px] text-amber-700/80 font-mono">↳</span>}
                                <span>{sub}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="border-t border-stone-200/70 pt-3.5 mt-5 flex items-center justify-between">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-stone-400 font-sans">
                    Raw Materials &bull; Botanical Extracts &bull; Precision Moulds
                  </div>
                  <Link
                    href="/shop"
                    onClick={closeMenu}
                    className="text-[11px] uppercase tracking-[0.18em] text-stone-700 hover:text-stone-950 font-sans flex items-center gap-1.5 transition-colors group"
                  >
                    <span>View All Departments</span>
                    <ArrowRight className="w-3 h-3 text-stone-400 group-hover:text-stone-900 group-hover:translate-x-0.5 transition-all" />
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Unified Mobile Menu Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="md:hidden border-t border-[#E8E2D9] bg-[#FAF8F4] px-4 py-5 shadow-lg max-h-[calc(100vh-140px)] overflow-y-auto overscroll-contain"
            >
              <div className="flex flex-col gap-2.5">
                {/* Quick Cart */}
                <Link
                  href="/cart"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#A8520F] py-2 flex items-center justify-between border-b border-[#E8E2D9]"
                >
                  <span>My Cart ({cartCount})</span>
                  <span className="flex items-center gap-1 font-bold">
                    View <ArrowRight className="w-3.5 h-3.5 inline" />
                  </span>
                </Link>

                {/* All Wholesale Products */}
                <Link
                  href="/shop"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#A8520F] py-2 flex items-center justify-between border-b border-[#E8E2D9]"
                >
                  <span>All Wholesale Products</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                {/* Direct Craft Studio Categories */}
                <Link
                  href="/shop?discipline=candle-studio"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
                >
                  Candles
                </Link>
                <Link
                  href="/shop?discipline=soap-atelier"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
                >
                  Soap &amp; Bath
                </Link>
                <Link
                  href="/shop?category=Fragrance%20Oils"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
                >
                  Perfume &amp; Oils
                </Link>
                <Link
                  href="/shop?category=Eco-Resin%20%26%20Stone%20Moulds"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
                >
                  Moulds
                </Link>
                <Link
                  href="/shop?department=Vessels%20%26%20Packaging%20Studio"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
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
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
                >
                  New Arrivals
                </Link>

                {/* Academy & Tools */}
                <Link
                  href="/formulations"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
                >
                  The Academy &bull; Formulations
                </Link>
                <Link
                  href="/guides"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
                >
                  Sourcing &amp; Buying Guides
                </Link>
                <Link
                  href="/tools/fragrance-load-calculator"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
                >
                  Fragrance Load Calculator
                </Link>
                <Link
                  href="/sell/platform"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xs uppercase tracking-widest font-bold text-[#1A1613] hover:text-[#A8520F] py-2 border-b border-[#E8E2D9] transition-colors"
                >
                  Sell With Us
                </Link>

                {/* User Account / Profile Section */}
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

                  {/* Direct WhatsApp Concierge */}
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
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Dimmed Backdrop Scrim (Dims page content underneath when mega menu is open) */}
      <AnimatePresence>
        {(activeMenu === "craft" || activeMenu === "departments") && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 top-20 bg-stone-950/30 backdrop-blur-xs z-40 pointer-events-auto"
            onClick={closeMenu}
          />
        )}
      </AnimatePresence>

      {/* Mobile Drawer Dimmed Backdrop */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 top-[120px] bg-stone-950/30 backdrop-blur-xs z-40 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
