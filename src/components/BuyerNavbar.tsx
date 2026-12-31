"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  User,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  BookOpen,
  LogOut,
} from "lucide-react";
import NavbarSearchBox from "./NavbarSearchBox";
import BrandLogo from "./BrandLogo";
import CartIcon from "./CartIcon";
import { getGuestCart } from "@/lib/guest-cart";
import { getClientAuthUser, clearClientAuthCache } from "@/lib/client-auth";
import {
  V3_UTILITY_LINKS,
  V3_ACADEMY_SECTIONS,
  V3_NAV_DEPARTMENTS,
  getPublicSubmenuGroups,
  type V3Department,
  type V3Submenu,
} from "@/lib/v3-navigation";

export default function BuyerNavbar() {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);

  // Utility Academy dropdown state (desktop & mobile collapsible)
  const [academyMenuOpen, setAcademyMenuOpen] = useState(false);
  const [mobileAcademyOpen, setMobileAcademyOpen] = useState(false);

  // Desktop Layer-3 Mega-Menu state
  const [activeDeptId, setActiveDeptId] = useState<string | null>(null);
  const [activeSubmenuId, setActiveSubmenuId] = useState<string | null>(null);

  // Mobile 3-Level Drill-Down Navigation state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileLevel, setMobileLevel] = useState<0 | 1 | 2>(0);
  const [mobileDeptId, setMobileDeptId] = useState<string | null>(null);
  const [mobileSubmenuId, setMobileSubmenuId] = useState<string | null>(null);

  // Account & Cart status
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [cartCount, setCartCount] = useState(0);

  const headerWrapperRef = useRef<HTMLDivElement | null>(null);
  const academyRef = useRef<HTMLDivElement | null>(null);
  const mobileScrollRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const subHoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const academyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync auth state once on mount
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

  // Sync cart count for subtle mobile badge / aria labels
  useEffect(() => {
    const syncCart = (e?: Event) => {
      const detail = (e as CustomEvent | undefined)?.detail;
      if (detail && typeof detail.count === "number") {
        setCartCount(detail.count);
        return;
      }
      try {
        const items = getGuestCart();
        const total = items.reduce((sum: number, item: any) => sum + (Number(item?.quantity) || 1), 0);
        setCartCount(total);
      } catch {
        setCartCount(0);
      }
    };
    syncCart();
    window.addEventListener("cart-updated", syncCart);
    window.addEventListener("storage", syncCart);
    return () => {
      window.removeEventListener("cart-updated", syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  // Scroll shadow tracking
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus automatically on navigation
  useEffect(() => {
    setActiveDeptId(null);
    setAcademyMenuOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  // Body scroll lock when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  // Outside click and Escape key closing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveDeptId(null);
        setAcademyMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (headerWrapperRef.current && !headerWrapperRef.current.contains(e.target as Node)) {
        setActiveDeptId(null);
        setAcademyMenuOpen(false);
      } else if (academyRef.current && !academyRef.current.contains(e.target as Node)) {
        setAcademyMenuOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, []);

  // Cleanup pending hover timers
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      if (subHoverTimerRef.current) clearTimeout(subHoverTimerRef.current);
      if (academyTimerRef.current) clearTimeout(academyTimerRef.current);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    clearClientAuthCache();
    setCurrentUser(null);
    setMobileMenuOpen(false);
    window.location.href = "/";
  };

  // Desktop mega-menu open / hover tolerance helpers
  const cancelDesktopClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleDesktopClose = () => {
    cancelDesktopClose();
    closeTimerRef.current = setTimeout(() => {
      setActiveDeptId(null);
    }, 150);
  };

  const openDepartmentMenu = (dept: V3Department) => {
    cancelDesktopClose();
    setAcademyMenuOpen(false);
    if (activeDeptId !== dept.id) {
      setActiveDeptId(dept.id);
      setActiveSubmenuId(dept.submenus[0]?.id ?? null);
    }
  };

  const selectSubmenuInstant = (submenuId: string) => {
    if (subHoverTimerRef.current) {
      clearTimeout(subHoverTimerRef.current);
      subHoverTimerRef.current = null;
    }
    setActiveSubmenuId(submenuId);
  };

  const selectSubmenuWithHoverIntent = (submenuId: string) => {
    if (subHoverTimerRef.current) clearTimeout(subHoverTimerRef.current);
    subHoverTimerRef.current = setTimeout(() => {
      setActiveSubmenuId(submenuId);
    }, 35);
  };

  // Resolved active desktop department & submenu
  const activeDepartment: V3Department | null = useMemo(() => {
    if (!activeDeptId) return null;
    return V3_NAV_DEPARTMENTS.find((d) => d.id === activeDeptId) ?? null;
  }, [activeDeptId]);

  const activeSubmenu: V3Submenu | null = useMemo(() => {
    if (!activeDepartment) return null;
    return (
      activeDepartment.submenus.find((s) => s.id === activeSubmenuId) ??
      activeDepartment.submenus[0] ??
      null
    );
  }, [activeDepartment, activeSubmenuId]);

  const activeRightGroups = useMemo(() => {
    if (!activeSubmenu) return [];
    return getPublicSubmenuGroups(activeSubmenu);
  }, [activeSubmenu]);

  // Resolved mobile drill-down objects
  const activeMobileDept: V3Department | null = useMemo(() => {
    if (!mobileDeptId) return null;
    return V3_NAV_DEPARTMENTS.find((d) => d.id === mobileDeptId) ?? null;
  }, [mobileDeptId]);

  const activeMobileSubmenu: V3Submenu | null = useMemo(() => {
    if (!activeMobileDept || !mobileSubmenuId) return null;
    return activeMobileDept.submenus.find((s) => s.id === mobileSubmenuId) ?? null;
  }, [activeMobileDept, mobileSubmenuId]);

  const mobileSubmenuGroups = useMemo(() => {
    if (!activeMobileSubmenu) return [];
    return getPublicSubmenuGroups(activeMobileSubmenu);
  }, [activeMobileSubmenu]);

  const resetMobileScroll = () => {
    if (mobileScrollRef.current) {
      mobileScrollRef.current.scrollTop = 0;
    }
  };

  const openMobileDepartment = (deptId: string) => {
    setMobileDeptId(deptId);
    setMobileSubmenuId(null);
    setMobileLevel(1);
    resetMobileScroll();
  };

  const openMobileSubmenu = (subId: string) => {
    setMobileSubmenuId(subId);
    setMobileLevel(2);
    resetMobileScroll();
  };

  const closeAllMenus = () => {
    setActiveDeptId(null);
    setAcademyMenuOpen(false);
    setMobileMenuOpen(false);
  };

  const handleLogoClick = () => {
    closeAllMenus();
    if (pathname === "/") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const accountDisplayName =
    currentUser?.brandName || currentUser?.name?.split(" ")?.[0] || "Account";

  return (
    <div
      ref={headerWrapperRef}
      className={`sticky top-0 z-50 bg-white transition-shadow duration-200 ${
        isScrolled || activeDeptId || mobileMenuOpen
          ? "shadow-md border-b border-stone-200"
          : "border-b border-stone-200"
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#2B1B12] focus:text-white focus:rounded-md focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>
      {/* =================================================================== */}
      {/* LAYER 1 — UTILITY NAVIGATION BAR                                    */}
      {/* =================================================================== */}
      <div className="bg-[#2B1B12] text-[#F5F2EE] border-b border-[#3D271B]">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 min-h-9 py-1.5 md:py-0 md:h-9 flex items-center justify-between gap-4 text-[11.5px] sm:text-[12px]">
          <span className="hidden xl:inline-flex items-center gap-2 text-[#E4D4C6] font-normal whitespace-nowrap">
            <span>Direct Factory Supply</span>
            <span aria-hidden="true" className="text-[#8B6A53]">•</span>
            <span>GST B2B Tax Invoices</span>
            <span aria-hidden="true" className="text-[#8B6A53]">•</span>
            <span>Pan-India Studio Dispatch</span>
          </span>

          <nav
            aria-label="Utility navigation"
            className="flex items-center justify-center md:justify-end w-full xl:w-auto gap-3 sm:gap-5"
          >
            <div className="flex flex-wrap md:flex-nowrap items-center justify-center gap-x-3 gap-y-1 sm:gap-5">
              {V3_UTILITY_LINKS.map((item) => {
                if (item.kind === "academy") {
                  return (
                    <div
                      key={item.id}
                      ref={academyRef}
                      className="relative"
                      onMouseEnter={() => {
                        if (academyTimerRef.current) clearTimeout(academyTimerRef.current);
                        setActiveDeptId(null);
                        setAcademyMenuOpen(true);
                      }}
                      onMouseLeave={() => {
                        academyTimerRef.current = setTimeout(() => {
                          setAcademyMenuOpen(false);
                        }, 150);
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDeptId(null);
                          setAcademyMenuOpen((prev) => !prev);
                        }}
                        aria-expanded={academyMenuOpen}
                        aria-haspopup="true"
                        className={`inline-flex items-center gap-1 py-1 font-medium transition-colors whitespace-nowrap ${
                          academyMenuOpen
                            ? "text-[#F6C892]"
                            : "text-[#F5F2EE] hover:text-[#F6C892]"
                        }`}
                      >
                        <span>{item.label}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-150 ${
                            academyMenuOpen ? "rotate-180 text-[#F6C892]" : ""
                          }`}
                        />
                      </button>

                      {/* Preserved Rich Academy Dropdown */}
                      <div
                        className={
                          academyMenuOpen
                            ? "hidden md:block fixed left-0 right-0 top-9 z-60 px-6 lg:px-8 pointer-events-none"
                            : "hidden"
                        }
                      >
                        <div className="max-w-[1180px] mx-auto flex justify-end pointer-events-auto">
                          <div className="w-full max-w-[900px] bg-white text-stone-900 border border-stone-200 rounded-b-xl shadow-2xl p-6">
                            <div className="flex items-center justify-between border-b border-stone-200 pb-3 mb-4">
                              <div className="flex items-center gap-2">
                                <BookOpen className="w-4 h-4 text-[#A8520F]" />
                                <span className="text-sm font-bold text-stone-900">
                                  Ekora Academy &amp; Studio Tools
                                </span>
                              </div>
                              <div className="flex items-center gap-4 text-xs font-semibold">
                                <Link
                                  href="/guides"
                                  onClick={() => setAcademyMenuOpen(false)}
                                  className="text-[#A8520F] hover:underline inline-flex items-center gap-1"
                                >
                                  <span>Buying Guides</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                                <Link
                                  href="/tools/fragrance-load-calculator"
                                  onClick={() => setAcademyMenuOpen(false)}
                                  className="text-stone-700 hover:text-[#A8520F]"
                                >
                                  Calculator
                                </Link>
                                <Link
                                  href="/formulations"
                                  onClick={() => setAcademyMenuOpen(false)}
                                  className="text-stone-700 hover:text-[#A8520F]"
                                >
                                  Formulations
                                </Link>
                                <Link
                                  href="/blog"
                                  onClick={() => setAcademyMenuOpen(false)}
                                  className="text-stone-700 hover:text-[#A8520F]"
                                >
                                  Blog
                                </Link>
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-6">
                              {V3_ACADEMY_SECTIONS.map((sec) => (
                                <div key={sec.heading}>
                                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900 border-b border-stone-100 pb-1.5 mb-2">
                                    {sec.heading}
                                  </h3>
                                  <ul className="space-y-1.5">
                                    {sec.links.map((l) => (
                                      <li key={l.href + l.label}>
                                        <Link
                                          href={l.href}
                                          onClick={() => setAcademyMenuOpen(false)}
                                          className="block text-[13px] text-stone-700 hover:text-[#A8520F] py-0.5 transition-colors"
                                        >
                                          {l.label}
                                        </Link>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={closeAllMenus}
                    className="font-medium text-[#F5F2EE] hover:text-[#F6C892] transition-colors whitespace-nowrap py-1"
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <Link
              href="/shop"
              onClick={closeAllMenus}
              className="hidden sm:inline-flex items-center gap-1 pl-3 border-l border-[#4B3224] text-[#F6C892] hover:text-white font-semibold whitespace-nowrap py-1 transition-colors"
            >
              <span>All Catalogue</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </nav>
        </div>
      </div>

      {/* =================================================================== */}
      {/* LAYER 2 — MAIN HEADER (LOGO · SEARCH · ACCOUNT · CART · MOBILE MENU) */}
      {/* =================================================================== */}
      <header className="bg-white">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 md:py-3">
          <div className="flex items-center justify-between gap-3 md:gap-6">
            {/* Logo */}
            <div className="shrink-0">
              <Link
                href="/"
                prefetch={true}
                aria-label="Ekora Bazaar home"
                onClick={handleLogoClick}
                className="inline-flex items-center cursor-pointer hover:opacity-85 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8520F] rounded-md"
              >
                <BrandLogo size="md" />
              </Link>
            </div>

            {/* Desktop Prominent Search */}
            <div className="hidden md:block flex-1 max-w-2xl">
              <NavbarSearchBox />
            </div>

            {/* Account, Cart & Mobile Toggle */}
            <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
              <Link
                href={currentUser ? "/account" : "/login"}
                onClick={closeAllMenus}
                className="inline-flex items-center gap-2 px-2.5 py-2 rounded-lg text-stone-700 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                aria-label={currentUser ? `Account (${accountDisplayName})` : "Customer Account Login"}
              >
                <span className="w-7 h-7 rounded-full bg-[#F7F4F0] border border-stone-200 flex items-center justify-center text-[#A8520F]">
                  <User className="w-4 h-4" />
                </span>
                <span className="hidden lg:flex flex-col text-left leading-tight">
                  <span className="text-[10px] uppercase tracking-wider text-stone-500">
                    {currentUser ? "B2B Account" : "Sign In"}
                  </span>
                  <span className="text-xs font-semibold text-stone-900 max-w-[110px] truncate">
                    {currentUser ? accountDisplayName : "Account & Orders"}
                  </span>
                </span>
              </Link>

              <div className="shrink-0" aria-label={`Shopping cart (${cartCount} items)`}>
                <CartIcon />
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={mobileMenuOpen}
                className="md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-stone-200 text-stone-800 hover:bg-stone-100 transition-colors"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Search Bar */}
          <div className="md:hidden mt-2.5">
            <NavbarSearchBox isMobile />
          </div>
        </div>
      </header>

      {/* =================================================================== */}
      {/* LAYER 3 — PRIMARY NAVIGATION (8 DEPARTMENTS, EXACT V3 ORDER)        */}
      {/* + TWO-PANEL DYNAMIC DESKTOP MEGA-MENU                               */}
      {/* =================================================================== */}
      <div
        className="hidden md:block relative border-t border-stone-100 bg-white"
        onMouseEnter={cancelDesktopClose}
        onMouseLeave={scheduleDesktopClose}
      >
        <nav aria-label="Primary departments" className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
          <ul className="flex items-center justify-between lg:justify-center gap-1 lg:gap-4 xl:gap-7 h-11">
            {V3_NAV_DEPARTMENTS.map((dept) => {
              const isOpen = activeDeptId === dept.id;
              return (
                <li key={dept.id} className="shrink-0 h-full flex items-center">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? `v3-megamenu-${dept.id}` : undefined}
                    onMouseEnter={() => openDepartmentMenu(dept)}
                    onFocus={() => openDepartmentMenu(dept)}
                    onClick={() => {
                      if (isOpen) {
                        setActiveDeptId(null);
                      } else {
                        openDepartmentMenu(dept);
                      }
                    }}
                    className={`relative h-full inline-flex items-center gap-1 px-1.5 xl:px-2 text-[13px] lg:text-[13.5px] font-medium whitespace-nowrap transition-colors ${
                      isOpen
                        ? "text-[#A8520F] font-semibold"
                        : "text-stone-800 hover:text-[#A8520F]"
                    }`}
                  >
                    <span>{dept.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${
                        isOpen ? "rotate-180 text-[#A8520F]" : "text-stone-400"
                      }`}
                    />
                    {isOpen && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1 right-1 bottom-0 h-[2.5px] bg-[#C2651A] rounded-t-full"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* TWO-PANEL DYNAMIC MEGA-MENU */}
        {activeDepartment && activeSubmenu && (
          <div
            id={`v3-megamenu-${activeDepartment.id}`}
            role="region"
            aria-label={`${activeDepartment.label} menu`}
            className="absolute left-0 right-0 top-full z-50 border-t border-stone-200 bg-white shadow-2xl"
          >
            <div className="max-w-[1340px] mx-auto flex min-h-[370px] max-h-[calc(100vh-145px)]">
              {/* LEFT PANEL — Vertical list of dedicated second-level categories */}
              <div className="w-[260px] lg:w-[295px] shrink-0 bg-[#F7F4F0] border-r border-[#EAE4DC] flex flex-col justify-between py-3 overflow-y-auto">
                <div>
                  <div className="px-4 pb-2 mb-1.5 border-b border-[#EAE4DC]/80">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      {activeDepartment.label}
                    </span>
                  </div>
                  <div
                    role="tablist"
                    aria-label={`${activeDepartment.label} subcategories`}
                    aria-orientation="vertical"
                    className="flex flex-col"
                  >
                    {activeDepartment.submenus.map((sub, idx) => {
                      const isActive = sub.id === activeSubmenu.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onMouseEnter={() => selectSubmenuWithHoverIntent(sub.id)}
                          onFocus={() => selectSubmenuInstant(sub.id)}
                          onClick={() => selectSubmenuInstant(sub.id)}
                          onKeyDown={(e) => {
                            const subs = activeDepartment.submenus;
                            if (e.key === "ArrowDown") {
                              e.preventDefault();
                              const next = subs[(idx + 1) % subs.length];
                              selectSubmenuInstant(next.id);
                            } else if (e.key === "ArrowUp") {
                              e.preventDefault();
                              const prev = subs[(idx - 1 + subs.length) % subs.length];
                              selectSubmenuInstant(prev.id);
                            }
                          }}
                          className={`w-full flex items-center justify-between px-4 py-2.5 text-left text-[13.5px] transition-colors border-l-[3px] ${
                            isActive
                              ? "bg-white text-[#A8520F] font-semibold border-[#C2651A] shadow-2xs"
                              : "border-transparent text-stone-800 hover:bg-white/65 hover:text-stone-950 font-medium"
                          }`}
                        >
                          <span className="pr-2">{sub.label}</span>
                          <ChevronRight
                            className={`w-4 h-4 shrink-0 transition-transform ${
                              isActive ? "text-[#C2651A] translate-x-0.5" : "text-stone-400"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="px-4 pt-3 mt-2 border-t border-[#EAE4DC]">
                  <Link
                    href={activeDepartment.href}
                    onClick={closeAllMenus}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8520F] hover:text-[#843D08] transition-colors"
                  >
                    <span>Explore all {activeDepartment.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* RIGHT PANEL — Dynamically replaced product groups for selected second-level category */}
              <div
                key={activeSubmenu.id}
                role="tabpanel"
                aria-label={activeSubmenu.label}
                className="flex-1 bg-white p-6 lg:p-7 overflow-y-auto"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-stone-200 pb-3.5 mb-5">
                  <div>
                    <Link
                      href={activeSubmenu.href}
                      onClick={closeAllMenus}
                      className="text-xl font-bold text-stone-900 hover:text-[#A8520F] transition-colors inline-flex items-center gap-2"
                    >
                      <span>{activeSubmenu.label}</span>
                    </Link>
                    <p className="text-xs text-stone-500 mt-0.5">{activeSubmenu.tagline}</p>
                  </div>
                  <Link
                    href={activeSubmenu.href}
                    onClick={closeAllMenus}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8520F] hover:underline shrink-0"
                  >
                    <span>{activeSubmenu.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div
                  className={`grid gap-x-7 gap-y-6 ${
                    activeRightGroups.length >= 4
                      ? "grid-cols-2 lg:grid-cols-4"
                      : activeRightGroups.length === 2
                        ? "grid-cols-2 lg:grid-cols-2 max-w-3xl"
                        : "grid-cols-2 lg:grid-cols-3"
                  }`}
                >
                  {activeRightGroups.map((group) => (
                    <div key={group.id}>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-stone-900 border-b border-stone-100 pb-1.5 mb-2.5">
                        {group.heading}
                      </h4>
                      <ul className="space-y-1">
                        {group.links.map((leaf) => (
                          <li key={leaf.id}>
                            <Link
                              href={leaf.href}
                              onClick={closeAllMenus}
                              className="block py-1 text-[13.5px] leading-snug text-stone-700 hover:text-[#A8520F] transition-colors"
                            >
                              {leaf.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* INDEPENDENT MOBILE 3-LEVEL DRILL-DOWN NAVIGATION (< md)             */}
      {/* =================================================================== */}
      {mobileMenuOpen && (
        <div
          id="v3-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile catalogue navigation"
          className="md:hidden absolute inset-x-0 top-full h-[calc(100dvh-148px)] z-50 bg-white border-t border-stone-200 flex flex-col overflow-hidden shadow-xl"
        >
          {/* Sticky Drill-Down Back / Breadcrumb Bar for Levels 1 & 2 */}
          {mobileLevel === 1 && activeMobileDept && (
            <div className="shrink-0 bg-[#F7F4F0] border-b border-stone-200 px-4 py-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileLevel(0);
                  resetMobileScroll();
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-2 -ml-2 text-sm font-semibold text-stone-800 hover:text-[#A8520F]"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>All Departments</span>
              </button>
              <Link
                href={activeMobileDept.href}
                onClick={closeAllMenus}
                className="text-xs font-semibold text-[#A8520F] hover:underline whitespace-nowrap"
              >
                Shop All
              </Link>
            </div>
          )}

          {mobileLevel === 2 && activeMobileDept && activeMobileSubmenu && (
            <div className="shrink-0 bg-[#F7F4F0] border-b border-stone-200 px-4 py-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileLevel(1);
                  resetMobileScroll();
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-2 -ml-2 text-sm font-semibold text-stone-800 hover:text-[#A8520F]"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{activeMobileDept.label}</span>
              </button>
              <Link
                href={activeMobileSubmenu.href}
                onClick={closeAllMenus}
                className="text-xs font-semibold text-[#A8520F] hover:underline whitespace-nowrap"
              >
                View All
              </Link>
            </div>
          )}

          {/* Scrollable Body */}
          <div ref={mobileScrollRef} className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-5">
            {/* LEVEL 0: 8 Primary Departments + Utility Paths */}
            {mobileLevel === 0 && (
              <>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-2">
                    Shop by Department
                  </p>
                  <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-white">
                    {V3_NAV_DEPARTMENTS.map((dept) => (
                      <button
                        key={dept.id}
                        type="button"
                        onClick={() => openMobileDepartment(dept.id)}
                        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#FAF7F2] active:bg-[#F7F4F0] transition-colors"
                      >
                        <div>
                          <div className="text-[15px] font-semibold text-stone-900">
                            {dept.label}
                          </div>
                          <div className="text-xs text-stone-500 line-clamp-1 mt-0.5">
                            {dept.submenus.length} categories
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-[#C2651A] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Utility Links */}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-2">
                    Quick Procurement &amp; Academy
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/shop"
                      onClick={closeAllMenus}
                      className="min-h-[44px] px-3 py-2.5 rounded-lg border border-stone-200 bg-[#FAF7F2] text-xs font-semibold text-stone-900 flex items-center justify-between"
                    >
                      <span>Full Catalogue</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#A8520F]" />
                    </Link>
                    {V3_UTILITY_LINKS.filter((u) => u.kind !== "academy").map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={closeAllMenus}
                        className="min-h-[44px] px-3 py-2.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-800 flex items-center justify-between hover:border-[#C2651A]"
                      >
                        <span>{item.label}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
                      </Link>
                    ))}
                  </div>

                  {/* Collapsible Academy section on mobile */}
                  <div className="mt-2.5 border border-stone-200 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setMobileAcademyOpen((prev) => !prev)}
                      aria-expanded={mobileAcademyOpen}
                      className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-stone-900 bg-stone-50"
                    >
                      <span className="inline-flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-[#A8520F]" />
                        <span>Academy, Guides &amp; Calculators</span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-stone-500 transition-transform ${
                          mobileAcademyOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {mobileAcademyOpen && (
                      <div className="p-3.5 space-y-3 bg-white border-t border-stone-200">
                        {V3_ACADEMY_SECTIONS.map((sec) => (
                          <div key={sec.heading}>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                              {sec.heading}
                            </p>
                            <div className="space-y-1">
                              {sec.links.map((l) => (
                                <Link
                                  key={l.href + l.label}
                                  href={l.href}
                                  onClick={closeAllMenus}
                                  className="block py-1.5 text-xs font-medium text-stone-700 hover:text-[#A8520F]"
                                >
                                  {l.label}
                                </Link>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Account Footer on Mobile */}
                <div className="pt-2 border-t border-stone-200 flex items-center justify-between gap-3">
                  <Link
                    href={currentUser ? "/account" : "/login"}
                    onClick={closeAllMenus}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#2B1B12] text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <User className="w-4 h-4" />
                    <span>{currentUser ? `Account (${accountDisplayName})` : "Sign In / Register"}</span>
                  </Link>
                  {currentUser && (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 inline-flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  )}
                </div>
              </>
            )}

            {/* LEVEL 1: Dedicated Second-Level Categories inside Selected Department */}
            {mobileLevel === 1 && activeMobileDept && (
              <div>
                <div className="mb-3">
                  <h2 className="text-lg font-bold text-stone-900">{activeMobileDept.label}</h2>
                  <p className="text-xs text-stone-500 mt-0.5">{activeMobileDept.tagline}</p>
                </div>

                <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-white">
                  {activeMobileDept.submenus.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => openMobileSubmenu(sub.id)}
                      className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#FAF7F2] active:bg-[#F7F4F0] transition-colors"
                    >
                      <span className="text-[14.5px] font-semibold text-stone-900 pr-2">
                        {sub.label}
                      </span>
                      <ChevronRight className="w-5 h-5 text-[#C2651A] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* LEVEL 2: Grouped Product Destinations inside Selected Submenu */}
            {mobileLevel === 2 && activeMobileDept && activeMobileSubmenu && (
              <div className="space-y-4">
                <div className="border-b border-stone-200 pb-3">
                  <h2 className="text-lg font-bold text-stone-900">{activeMobileSubmenu.label}</h2>
                  <p className="text-xs text-stone-500 mt-0.5">{activeMobileSubmenu.tagline}</p>
                  <Link
                    href={activeMobileSubmenu.href}
                    onClick={closeAllMenus}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8520F] hover:underline"
                  >
                    <span>{activeMobileSubmenu.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="space-y-5 pb-6">
                  {mobileSubmenuGroups.map((group) => (
                    <div key={group.id}>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900 border-b border-stone-100 pb-1.5 mb-2">
                        {group.heading}
                      </h3>
                      <div className="divide-y divide-stone-100 rounded-lg border border-stone-100 bg-stone-50/40">
                        {group.links.map((leaf) => (
                          <Link
                            key={leaf.id}
                            href={leaf.href}
                            onClick={closeAllMenus}
                            className="min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-sm text-stone-800 hover:text-[#A8520F] hover:bg-white transition-colors"
                          >
                            <span>{leaf.label}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
