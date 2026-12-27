"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import ProductImageClient from "@/components/ProductImageClient";
import {
  PackageSearch,
  Search,
  X,
  SlidersHorizontal,
  ChevronDown,
  Check,
  ChevronRight,
  Columns2,
  Columns3,
  Columns4,
  LayoutGrid
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { DEPARTMENTS, DISCIPLINE_HUBS } from "@/lib/taxonomy";
import QuickAddButton from "@/components/QuickAddButton";
import { ALL_CATEGORIES } from "@/lib/categories";
import { normalizeSortKey, NormalizedProduct, SortKey } from "@/lib/product-types";
import type { CatalogFacetCounts } from "@/lib/product-filters";
import { normalizeProductTitle } from "@/lib/product-title";
import {
  PUBLIC_AUDIT_DOMAINS,
  DISCOVERY_CUES,
} from "@/lib/catalogue-taxonomy-config";
import { resolveAvailabilityMeta } from "@/lib/availability";
import { formatPricePerStandardUnit } from "@/lib/variants";

type PriceOption = "all" | "under_500" | "500_1500" | "1500_3000" | "over_3000" | "custom";

interface ShopClientProps {
  initialProducts: NormalizedProduct[];
  initialTotal: number;
  initialPage?: number;
  initialTotalPages?: number;
  initialFacets?: CatalogFacetCounts;
}

export default function ShopClient({
  initialProducts = [],
  initialTotal = 0,
  initialPage = 1,
  initialTotalPages = 1,
  initialFacets,
}: ShopClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Search parameters as the single source of truth
  const selectedDiscipline = searchParams.get("discipline") || null;
  const selectedDepartment = searchParams.get("department") || null;
  const selectedCategory = searchParams.get("category") || null;
  const selectedAudience = searchParams.get("audience") || null;
  const selectedSeason = searchParams.get("season") || null;
  const selectedStyle = searchParams.get("style") || null;
  const selectedBaseType = searchParams.get("baseType") || null;
  const selectedScentFormat = searchParams.get("scentFormat") || null;
  const selectedHouse = searchParams.get("house") || null;
  const selectedScentFamily = searchParams.get("scentFamily") || searchParams.get("family") || null;
  const selectedCompat = searchParams.get("compat") || null;
  const selectedAuditDomain = searchParams.get("auditDomain") || searchParams.get("domain") || null;
  const selectedSubdomain = searchParams.get("subdomain") || null;
  const selectedCue = searchParams.get("cue") || null;
  const auditSubdomains = useMemo(() => {
    if (!selectedAuditDomain || !initialFacets?.subdomains) return [];
    return Object.entries(initialFacets.subdomains)
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [selectedAuditDomain, initialFacets]);
  const isFineFragrances = (selectedCategory || "").trim().toLowerCase() === "fine fragrances";
  const isPerfumeBaseView = [
    "perfume & diffuser bases",
    "perfume bases",
    "scented reed diffuser bases",
    "car diffuser bases",
    "ready-to-use attars",
  ].includes((selectedCategory || "").trim().toLowerCase());
  const searchQuery = searchParams.get("q") || "";
  const priceOption = (searchParams.get("priceOption") as PriceOption) || "all";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const inStockOnly = searchParams.get("inStockOnly") === "true";
  const rawSort = searchParams.get("sort") || searchParams.get("sortBy") || searchParams.get("order") || "recommended";
  const sortBy = normalizeSortKey(rawSort);

  // Pagination & infinite scroll state
  const [extraProducts, setExtraProducts] = useState<NormalizedProduct[]>([]);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [loadingMore, setLoadingMore] = useState(false);
  const totalProducts = initialTotal;
  const totalPages = initialTotalPages;
  const hasMore = currentPage < totalPages;
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const buildShopPageHref = useCallback(
    (targetPage: number) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("sortBy");
      params.delete("order");
      if (targetPage <= 1) {
        params.delete("page");
      } else {
        params.set("page", String(targetPage));
      }
      const qs = params.toString();
      return qs ? `/shop?${qs}` : "/shop";
    },
    [searchParams]
  );

  // Visible products derived from props + extra loaded pages
  const products = useMemo(() => {
    return [...initialProducts, ...extraProducts];
  }, [initialProducts, extraProducts]);

  // Grid Density / Products per row (Default 4)
  const [gridCols, setGridCols] = useState<number>(4);

  useEffect(() => {
    setCurrentPage(initialPage);
    setExtraProducts([]);
  }, [initialPage, initialProducts]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ekora_shop_grid_cols");
      if (saved) {
        const parsed = parseInt(saved, 10);
        if ([2, 3, 4, 5].includes(parsed)) setGridCols(parsed);
      }
    } catch (_e) {}
  }, []);

  const handleSetGridCols = (cols: number) => {
    setGridCols(cols);
    try {
      localStorage.setItem("ekora_shop_grid_cols", String(cols));
    } catch (_e) {}
  };

  // Search Input State with Debounce
  const [searchInput, setSearchInput] = useState(searchQuery);
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery]);

  // Custom price input local state with Debounce
  const [customMinInput, setCustomMinInput] = useState(minPrice);
  const [customMaxInput, setCustomMaxInput] = useState(maxPrice);
  const priceDebounceRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setCustomMinInput(minPrice);
    setCustomMaxInput(maxPrice);
  }, [minPrice, maxPrice]);

  // Single URL Updater function
  const updateUrlParams = useCallback(
    (updates: Record<string, string | null | undefined>, resetPage = true) => {
      const params = new URLSearchParams(searchParams.toString());

      if (resetPage) {
        params.delete("page");
      }

      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === undefined || value === "") {
          params.delete(key);
        } else {
          // URLSearchParams handles percent-encoding internally without double-encoding
          params.set(key, value);
        }
      }

      // Clean up deprecated legacy query params
      params.delete("sortBy");
      params.delete("order");

      const qs = params.toString();
      router.push(qs ? `/shop?${qs}` : "/shop", { scroll: false });
    },
    [router, searchParams]
  );

  const handleSearchChange = (val: string) => {
    setSearchInput(val);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      updateUrlParams({ q: val.trim() });
    }, 350);
  };

  // Expanded department accordions in filter drawer
  const [expandedDepts, setExpandedDepts] = useState<Record<string, boolean>>(() => {
    if (selectedDepartment) return { [selectedDepartment]: true };
    if (selectedCategory) {
      const parentDept = DEPARTMENTS.find(d => d.subcategories.includes(selectedCategory));
      if (parentDept) return { [parentDept.name]: true };
    }
    return {};
  });

  const toggleDeptExpand = (deptName: string) => {
    setExpandedDepts(prev => ({ ...prev, [deptName]: !prev[deptName] }));
  };

  // Filter Drawer State
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  useEffect(() => {
    if (isFilterDrawerOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
  }, [isFilterDrawerOpen]);

  // Infinite Scroll Trigger (Progressive loading of next pages)
  const loadNextPage = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);

    try {
      const nextP = currentPage + 1;
      const params = new URLSearchParams(searchParams.toString());
      params.set("page", String(nextP));
      params.set("limit", "48");

      const res = await fetch(`/api/products?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const newItems: NormalizedProduct[] = data.items || data.products || [];
        setExtraProducts(prev => [...prev, ...newItems]);
        setCurrentPage(nextP);
      }
    } catch (err) {
      console.error("Failed to load more products:", err);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, currentPage, searchParams]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !loadingMore) {
          loadNextPage();
        }
      },
      { threshold: 0.1, rootMargin: "300px" }
    );

    const currentSentinel = sentinelRef.current;
    if (currentSentinel) {
      observer.observe(currentSentinel);
    }

    return () => {
      if (currentSentinel) observer.unobserve(currentSentinel);
    };
  }, [hasMore, loadingMore, loadNextPage]);

  // Dynamic Facet Counts: prefer full-catalog contextual facets from server, fall back to visible slice
  const taxonomyCounts = useMemo(() => {
    if (initialFacets) {
      return {
        discCounts: initialFacets.disciplines || {},
        deptCounts: initialFacets.departments || {},
        catCounts: initialFacets.categories || {},
        auditDomainCounts: initialFacets.auditDomains || {},
        subdomainCounts: initialFacets.subdomains || {},
        cueCounts: initialFacets.discoveryCues || {},
        houseCounts: initialFacets.referenceHouses || {},
        familyCounts: initialFacets.scentFamilies || {},
      };
    }

    const discCounts: Record<string, number> = {};
    const deptCounts: Record<string, number> = {};
    const catCounts: Record<string, number> = {};

    products.forEach(p => {
      if (p.disciplines) {
        p.disciplines.forEach(d => {
          discCounts[d] = (discCounts[d] || 0) + 1;
        });
      }
      if (p.department) {
        deptCounts[p.department] = (deptCounts[p.department] || 0) + 1;
      }
      if (p.category) {
        catCounts[p.category] = (catCounts[p.category] || 0) + 1;
      }
    });

    return {
      discCounts,
      deptCounts,
      catCounts,
      auditDomainCounts: {} as Record<string, number>,
      subdomainCounts: {} as Record<string, number>,
      cueCounts: {} as Record<string, number>,
      houseCounts: {} as Record<string, number>,
      familyCounts: {} as Record<string, number>,
    };
  }, [initialFacets, products]);

  const activeDisciplineInfo = useMemo(() => {
    if (!selectedDiscipline) return null;
    return DISCIPLINE_HUBS.find(h => h.id === selectedDiscipline) || null;
  }, [selectedDiscipline]);

  const activeFilterCount =
    (selectedDiscipline ? 1 : 0) +
    (selectedDepartment ? 1 : 0) +
    (selectedCategory ? 1 : 0) +
    (selectedAuditDomain ? 1 : 0) +
    (selectedSubdomain ? 1 : 0) +
    (selectedCue ? 1 : 0) +
    (selectedAudience ? 1 : 0) +
    (selectedSeason ? 1 : 0) +
    (selectedStyle ? 1 : 0) +
    (selectedBaseType ? 1 : 0) +
    (selectedScentFormat ? 1 : 0) +
    (selectedHouse ? 1 : 0) +
    (selectedScentFamily ? 1 : 0) +
    (selectedCompat ? 1 : 0) +
    (priceOption !== "all" || minPrice || maxPrice ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (searchQuery ? 1 : 0);

  const clearAllFilters = () => {
    setIsFilterDrawerOpen(false);
    router.push("/shop", { scroll: false });
  };

  // Active Page Title
  const activeTitle = useMemo(() => {
    if (activeDisciplineInfo) return activeDisciplineInfo.name;
    if (selectedSubdomain) return selectedSubdomain;
    if (selectedCategory) return selectedCategory;
    if (selectedAuditDomain) return selectedAuditDomain;
    if (selectedCue) return selectedCue;
    if (selectedDepartment) return selectedDepartment;
    if (searchQuery) return `Search: "${searchQuery}"`;
    return "All Wholesale Products";
  }, [
    activeDisciplineInfo,
    selectedSubdomain,
    selectedCategory,
    selectedAuditDomain,
    selectedCue,
    selectedDepartment,
    searchQuery,
  ]);

  // Dynamic Grid Class generator based on column selection
  const getGridColsClass = () => {
    switch (gridCols) {
      case 2:
        return "grid grid-cols-2 sm:grid-cols-2 gap-x-2 gap-y-4 sm:gap-x-4 sm:gap-y-8 lg:gap-x-6 lg:gap-y-10";
      case 3:
        return "grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-x-2 gap-y-4 sm:gap-x-4 sm:gap-y-8 lg:gap-x-6 lg:gap-y-10";
      case 5:
        return "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-x-2 gap-y-4 sm:gap-x-4 sm:gap-y-8 lg:gap-x-6 lg:gap-y-10";
      case 4:
      default:
        return "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-2 gap-y-4 sm:gap-x-4 sm:gap-y-8 lg:gap-x-6 lg:gap-y-10";
    }
  };

  return (
    <div className="pt-3 md:pt-4 pb-16 px-3 sm:px-4 md:px-8 max-w-7xl mx-auto w-full flex-1 flex flex-col gap-3 md:gap-3.5">
      {/* ========================================================================= */}
      {/* HEADER & TOOLBAR (COMPACT DIPTYQUE FOR FINE FRAGRANCES, DEFAULT OTHERS)   */}
      {/* ========================================================================= */}
      {isFineFragrances ? (
        <div className="flex flex-col gap-2.5">
          {/* Compact Editorial Apothecary Header + Utility Strip */}
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-2.5 border-b border-[#141312]/15">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
              <h1 className="font-serif font-normal text-[#141312] tracking-[0.02em] leading-tight text-2xl sm:text-[1.75rem]">
                Fine Fragrances
              </h1>
              <span className="text-[0.6875rem] uppercase tracking-[0.18em] text-[#6B655D] font-sans whitespace-nowrap">
                {totalProducts.toLocaleString()} {totalProducts === 1 ? "edition" : "editions"}
              </span>
              <span className="hidden lg:inline font-serif italic text-xs text-[#555049]">
                &middot; Designer-inspired &amp; oriental oils
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 ml-auto flex-wrap">
              <div className="w-40 sm:w-56 md:w-64">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                    updateUrlParams({ q: searchInput.trim() });
                  }}
                  className="relative flex items-center"
                >
                  <input
                    type="text"
                    name="shop-search"
                    aria-label="Search fine fragrances"
                    value={searchInput}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Search scent or note..."
                    className="w-full bg-transparent border-0 border-b border-[#141312]/25 rounded-none pl-5 pr-6 py-1.5 text-xs font-sans text-[#141312] placeholder:text-[#787169] placeholder:italic focus:outline-none focus-visible:outline-none focus:border-[#141312] transition-colors"
                  />
                  <Search className="w-3.5 h-3.5 absolute left-0 text-[#6B655D]" aria-hidden="true" />
                  {searchInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                        setSearchInput("");
                        updateUrlParams({ q: null });
                      }}
                      className="absolute right-0 text-[#6B655D] hover:text-[#141312] min-h-7 min-w-7 flex items-center justify-center cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  ) : null}
                </form>
              </div>

              <button
                type="button"
                onClick={() => setIsFilterDrawerOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3 min-h-8 rounded-none text-[0.6875rem] uppercase tracking-[0.14em] font-sans border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141312] ${
                  activeFilterCount > 0
                    ? "bg-[#141312] border-[#141312] text-[#FAF8F4]"
                    : "bg-transparent border-[#141312]/25 text-[#141312] hover:border-[#141312]"
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="text-[0.625rem] opacity-80">({activeFilterCount})</span>
                )}
              </button>

              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => updateUrlParams({ sort: e.target.value === "recommended" ? null : e.target.value })}
                  aria-label="Sort products"
                  className="appearance-none bg-transparent border border-[#141312]/25 hover:border-[#141312] rounded-none pl-2.5 pr-7 min-h-8 text-[0.6875rem] uppercase tracking-[0.12em] font-sans text-[#141312] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141312] cursor-pointer transition-colors"
                >
                  {searchQuery ? (
                    <option value="recommended">Relevance</option>
                  ) : (
                    <option value="recommended">Featured</option>
                  )}
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="newest">Newest Editions</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#6B655D] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              </div>

              <div className="hidden sm:flex items-center border border-[#141312]/20 rounded-none">
                {[
                  { cols: 2, label: "2 products per row", Icon: Columns2 },
                  { cols: 3, label: "3 products per row", Icon: Columns3 },
                  { cols: 4, label: "4 products per row", Icon: Columns4 },
                  { cols: 5, label: "5 products per row", Icon: LayoutGrid, xlOnly: true },
                ].map(({ cols, label, Icon, xlOnly }) => (
                  <button
                    key={cols}
                    type="button"
                    onClick={() => handleSetGridCols(cols)}
                    aria-label={label}
                    aria-pressed={gridCols === cols}
                    className={`${xlOnly ? "hidden xl:flex" : "flex"} items-center justify-center min-h-8 min-w-8 text-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#141312] ${
                      gridCols === cols
                        ? "bg-[#141312] text-[#FAF8F4]"
                        : "bg-transparent text-[#6B655D] hover:text-[#141312]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </header>

          {/* Compact Single-Strip Hairline Filter Ledger */}
          <nav
            aria-label="Fine fragrance filters"
            className="border-b border-[#141312]/15 bg-[#FAF8F4]/70 px-3 py-1.5"
          >
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              {/* Group 1: Profile */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[0.625rem] uppercase tracking-[0.2em] text-[#6B655D] font-sans">
                  Profile
                </span>
                <div className="flex items-center gap-2.5">
                  {[
                    { label: "All", value: null },
                    { label: "Masculine", value: "Masculine" },
                    { label: "Feminine", value: "Feminine" },
                    { label: "Unisex", value: "Unisex" },
                  ].map((opt) => {
                    const active =
                      opt.value === null
                        ? !selectedAudience
                        : (selectedAudience || "").toLowerCase() === opt.value.toLowerCase();
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updateUrlParams({ audience: opt.value })}
                        className={`min-h-7 px-0.5 font-serif text-[0.875rem] leading-[1.2] bg-transparent border-0 border-b cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141312] ${
                          active
                            ? "text-[#141312] font-bold border-b-[1.5px] border-[#141312]"
                            : "text-[#555049] font-normal border-transparent hover:text-[#141312] hover:border-[#141312]/35"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <span className="hidden lg:inline-block h-3.5 w-px bg-[#141312]/20" aria-hidden="true" />

              {/* Group 2: Collection */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[0.625rem] uppercase tracking-[0.2em] text-[#6B655D] font-sans">
                  Collection
                </span>
                <div className="flex items-center gap-2.5">
                  {["Designer", "Oriental"].map((st) => {
                    const active = (selectedStyle || "").toLowerCase() === st.toLowerCase();
                    return (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updateUrlParams({ style: active ? null : st })}
                        className={`min-h-7 px-0.5 font-serif text-[0.875rem] leading-[1.2] bg-transparent border-0 border-b cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141312] ${
                          active
                            ? "text-[#141312] font-bold border-b-[1.5px] border-[#141312]"
                            : "text-[#555049] font-normal border-transparent hover:text-[#141312] hover:border-[#141312]/35"
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>

              <span className="hidden lg:inline-block h-3.5 w-px bg-[#141312]/20" aria-hidden="true" />

              {/* Group 3: Season + Clear */}
              <div className="flex items-center gap-2.5 flex-wrap flex-1">
                <span className="text-[0.625rem] uppercase tracking-[0.2em] text-[#6B655D] font-sans">
                  Season
                </span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {["Spring", "Summer", "Autumn", "Winter"].map((s) => {
                    const active = (selectedSeason || "").toLowerCase() === s.toLowerCase();
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updateUrlParams({ season: active ? null : s })}
                        className={`min-h-7 px-0.5 font-serif text-[0.875rem] leading-[1.2] bg-transparent border-0 border-b cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141312] ${
                          active
                            ? "text-[#141312] font-bold border-b-[1.5px] border-[#141312]"
                            : "text-[#555049] font-normal border-transparent hover:text-[#141312] hover:border-[#141312]/35"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
                {(selectedAudience || selectedSeason || selectedStyle || selectedHouse || selectedScentFamily) && (
                  <button
                    type="button"
                    onClick={() => updateUrlParams({ audience: null, season: null, style: null, house: null, scentFamily: null, family: null })}
                    className="ml-auto font-serif italic text-xs text-[#141312] underline underline-offset-4 hover:opacity-70 cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141312]"
                  >
                    Clear selection
                  </button>
                )}
              </div>
            </div>

            {/* Group 4: Fragrance Families & Dynamic Reference House Directory */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 mt-1.5 border-t border-[#141312]/10">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[0.625rem] uppercase tracking-[0.2em] text-[#6B655D] font-sans">
                  Family
                </span>
                {["Oriental", "Oud", "Floral", "Woody", "Fruity", "Gourmand", "Aquatic", "Musk", "Citrus", "Fresh"].map((fam) => {
                  const active = (selectedScentFamily || "").toLowerCase() === fam.toLowerCase();
                  return (
                    <button
                      key={fam}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateUrlParams({ scentFamily: active ? null : fam, family: null })}
                      className={`px-2 py-0.5 text-xs font-serif border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#141312] text-[#FAF8F4] border-[#141312] font-semibold"
                          : "bg-white/80 text-[#555049] border-[#141312]/15 hover:border-[#141312]"
                      }`}
                    >
                      {fam}
                    </button>
                  );
                })}
              </div>

              {Object.keys(taxonomyCounts.houseCounts).length > 0 && (
                <div className="flex items-center gap-2 ml-auto">
                  <label htmlFor="ff-reference-house" className="text-[0.625rem] uppercase tracking-[0.2em] text-[#6B655D] font-sans">
                    Inspired By House
                  </label>
                  <select
                    id="ff-reference-house"
                    value={selectedHouse || ""}
                    onChange={(e) => updateUrlParams({ house: e.target.value || null })}
                    className="bg-white border border-[#141312]/25 px-2.5 py-1 text-xs font-serif text-[#141312] focus:outline-none focus:border-[#141312] cursor-pointer"
                  >
                    <option value="">All Reference Houses</option>
                    {Object.entries(taxonomyCounts.houseCounts)
                      .sort((a, b) => b[1] - a[1])
                      .map(([houseName, count]) => (
                        <option key={houseName} value={houseName}>
                          {houseName} ({count})
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          </nav>
        </div>
      ) : (
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-2.5 border-b border-stone-200/80">
            {/* Left: Title & Product Count */}
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-[1.75rem] font-bold font-serif text-stone-900 tracking-tight leading-tight">
                {activeTitle}
              </h1>
              <span className="text-xs md:text-sm font-medium text-stone-500 whitespace-nowrap">
                {totalProducts.toLocaleString()} product{totalProducts !== 1 ? "s" : ""}
              </span>
            </div>

            {/* Right Toolbar Controls */}
            <div className="flex items-center gap-2 sm:gap-2.5 ml-auto flex-wrap">
              {/* In-Shop Search Input */}
              <div className="hidden sm:block w-48 md:w-60">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                    updateUrlParams({ q: searchInput.trim() });
                  }}
                  className="relative flex items-center"
                >
                  <input
                    type="text"
                    name="shop-search"
                    value={searchInput}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Search products..."
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-8 pr-7 py-1.5 text-xs font-medium focus:outline-none focus:border-brand-orange focus:bg-white transition-all shadow-2xs"
                  />
                  <Search className="w-3.5 h-3.5 absolute left-2.5 text-stone-400" />
                  {searchInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                        setSearchInput("");
                        updateUrlParams({ q: null });
                      }}
                      className="absolute right-2 text-stone-400 hover:text-stone-700 p-0.5"
                      title="Clear search"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  ) : null}
                </form>
              </div>

              {/* 1. Concise Filter Button (Expands on click) */}
              <button
                type="button"
                onClick={() => setIsFilterDrawerOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 ${
                  activeFilterCount > 0
                    ? "bg-amber-50 border-amber-300 text-amber-900 shadow-xs"
                    : "bg-white border-stone-200 text-stone-700 hover:border-stone-400 hover:bg-stone-50 shadow-2xs"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-600" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="w-4.5 h-4.5 rounded-full bg-amber-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* 2. Sort Dropdown */}
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => updateUrlParams({ sort: e.target.value === "recommended" ? null : e.target.value })}
                  aria-label="Sort products"
                  className="appearance-none bg-white border border-stone-200 hover:border-stone-400 rounded-xl pl-2.5 pr-7 py-1.5 text-xs font-semibold text-stone-800 focus:outline-none focus:border-amber-600 cursor-pointer transition-colors shadow-2xs"
                >
                  {searchQuery ? (
                    <option value="recommended">Relevance</option>
                  ) : (
                    <option value="recommended">Featured</option>
                  )}
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="newest">Newest Arrivals</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-stone-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* 3. Products Per Row Switcher */}
              <div className="hidden sm:flex items-center gap-0.5 bg-stone-100 p-0.5 rounded-xl border border-stone-200/80">
                <button
                  type="button"
                  onClick={() => handleSetGridCols(2)}
                  title="2 products per row"
                  aria-label="2 products per row"
                  className={`p-1.5 rounded-lg text-xs transition-all ${
                    gridCols === 2 ? "bg-white text-stone-900 shadow-xs" : "text-stone-400 hover:text-stone-700"
                  }`}
                >
                  <Columns2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSetGridCols(3)}
                  title="3 products per row"
                  aria-label="3 products per row"
                  className={`p-1.5 rounded-lg text-xs transition-all ${
                    gridCols === 3 ? "bg-white text-stone-900 shadow-xs" : "text-stone-400 hover:text-stone-700"
                  }`}
                >
                  <Columns3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSetGridCols(4)}
                  title="4 products per row"
                  aria-label="4 products per row"
                  className={`p-1.5 rounded-lg text-xs transition-all ${
                    gridCols === 4 ? "bg-white text-stone-900 shadow-xs" : "text-stone-400 hover:text-stone-700"
                  }`}
                >
                  <Columns4 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSetGridCols(5)}
                  title="5 products per row"
                  aria-label="5 products per row"
                  className={`hidden xl:block p-1.5 rounded-lg text-xs transition-all ${
                    gridCols === 5 ? "bg-white text-stone-900 shadow-xs" : "text-stone-400 hover:text-stone-700"
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Perfume & Diffuser Bases Compact Comparison Strip (Scented & Unscented) */}
      {isPerfumeBaseView && (
        <div className="bg-white border border-stone-200/90 rounded-xl px-3 py-2 shadow-2xs flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mr-0.5 shrink-0">
              Use
            </span>
            {[
              { label: "All", value: null },
              { label: "Reed Diffuser", value: "reed" },
              { label: "Car Diffuser", value: "car" },
              { label: "Attar", value: "attar" },
              { label: "Alcohol & Solvents", value: "solvents" },
            ].map((opt) => {
              const catLower = (selectedCategory || "").trim().toLowerCase();
              const inferredType =
                selectedBaseType?.toLowerCase() ||
                (catLower === "scented reed diffuser bases"
                  ? "reed"
                  : catLower === "car diffuser bases"
                  ? "car"
                  : catLower === "ready-to-use attars"
                  ? "attar"
                  : null);
              const active = opt.value === null ? !inferredType : inferredType === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() =>
                    updateUrlParams({
                      category: "Perfume & Diffuser Bases",
                      baseType: opt.value,
                    })
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#1A1613] text-white border-[#1A1613]"
                      : "bg-stone-50 text-stone-700 border-stone-200 hover:border-[#A8520F] hover:text-[#A8520F]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <span className="hidden xl:inline-block h-4 w-px bg-stone-200" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-1.5 flex-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mr-0.5 shrink-0">
              Format
            </span>
            {[
              { label: "All", value: null },
              { label: "Unscented", value: "unscented" },
              { label: "Ready-to-Use Scented", value: "scented" },
            ].map((opt) => {
              const catLower = (selectedCategory || "").trim().toLowerCase();
              const inferredFormat =
                selectedScentFormat?.toLowerCase() ||
                (catLower === "perfume bases"
                  ? "unscented"
                  : ["scented reed diffuser bases", "car diffuser bases", "ready-to-use attars"].includes(catLower)
                  ? "scented"
                  : null);
              const active = opt.value === null ? !inferredFormat : inferredFormat === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    const inferredType =
                      selectedBaseType ||
                      (catLower === "scented reed diffuser bases"
                        ? "reed"
                        : catLower === "car diffuser bases"
                        ? "car"
                        : catLower === "ready-to-use attars"
                        ? "attar"
                        : null);
                    updateUrlParams({
                      category: "Perfume & Diffuser Bases",
                      baseType: inferredType,
                      scentFormat: opt.value,
                    });
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#A8520F] text-white border-[#A8520F]"
                      : "bg-stone-50 text-stone-700 border-stone-200 hover:border-[#A8520F] hover:text-[#A8520F]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {(selectedBaseType || selectedScentFormat || (selectedCategory || "").toLowerCase() !== "perfume & diffuser bases") && (
              <button
                type="button"
                onClick={() =>
                  updateUrlParams({
                    category: "Perfume & Diffuser Bases",
                    baseType: null,
                    scentFormat: null,
                  })
                }
                className="ml-auto text-[11px] font-semibold text-[#A8520F] hover:underline cursor-pointer"
              >
                Compare all bases
              </button>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MAIN PRODUCT GRID */}
      {/* ========================================================================= */}
      <div className="w-full">
        {products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-12 flex flex-col items-center justify-center text-center shadow-sm">
            <PackageSearch className="w-16 h-16 text-stone-300 mb-4" />
            {searchQuery ? (
              <>
                <h3 className="text-xl font-bold text-stone-900 mb-2 font-serif">
                  No results for &ldquo;{searchQuery}&rdquo;
                </h3>
                <p className="text-stone-600 mb-2 text-sm max-w-sm">
                  Check your spelling, try a more general term, or browse by category.
                </p>
                <p className="text-stone-400 mb-6 text-xs max-w-sm">
                  Tip: try &ldquo;fragrance oil&rdquo;, &ldquo;silicone mould&rdquo;, or &ldquo;candle wax&rdquo;
                </p>
              </>
            ) : (
              <>
                <h3 className="text-xl font-bold text-stone-900 mb-2 font-serif">No products match your filters</h3>
                <p className="text-stone-600 mb-6 text-sm">
                  Try choosing another craft studio, broadening your price range, or clearing active filters.
                </p>
              </>
            )}
            <button
              onClick={clearAllFilters}
              className="bg-stone-900 text-white px-4 md:px-6 py-3 rounded-xl font-bold hover:bg-black transition-colors shadow-md text-sm"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <>
            <div className={getGridColsClass()}>
              {products.map((product, index) => {
                const categoryLabel =
                  ALL_CATEGORIES.find(c => c.id === product.category || c.label === product.category)?.label ||
                  product.category ||
                  "Wholesale Craft Supplies";
                const displayName = normalizeProductTitle(product.name);

                return (
                  <div
                    key={product.id}
                    className="group flex flex-col transition-all duration-300"
                  >
                    <Link
                      href={`/products/${product.id}`}
                      className="flex flex-col flex-1"
                    >
                      <div
                        className={`aspect-[4/5] w-full bg-[#FAF8F5] relative overflow-hidden flex items-center justify-center mb-3 transition-colors ${
                          isFineFragrances
                            ? "border border-[#141312]/12 group-hover:border-[#141312]/45"
                            : "border border-stone-200/60"
                        }`}
                      >
                        <ProductImageClient
                          src={product.image}
                          alt={`${displayName} - ${categoryLabel}`}
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                          priority={index < 4}
                          quality={80}
                          ambientFrame
                          className=""
                          fallbackSrc="/og-image.jpg"
                        />
                        {(() => {
                          const avail = resolveAvailabilityMeta({
                            id: product.id,
                            category: product.category,
                            inStock: product.inStock,
                            isQuoteOnly: product.isQuoteOnly,
                            price: product.price,
                          });
                          if (avail.status === "IN_STOCK") return null;
                          return (
                            <div className={`absolute top-2.5 left-2.5 z-10 border text-[9px] uppercase tracking-widest px-2 py-0.5 font-sans font-bold shadow-xs ${avail.badgeClass}`}>
                              {avail.shortLabel}
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex flex-col flex-1">
                        {isFineFragrances ? (
                          <span
                            className="h-px w-8 bg-[#141312]/25 mb-2 group-hover:w-12 group-hover:bg-[#141312]/60 transition-all"
                            aria-hidden="true"
                          />
                        ) : (
                          <span className="text-[10px] uppercase tracking-wider text-stone-500 font-sans mb-1 line-clamp-1">
                            {categoryLabel}
                          </span>
                        )}
                        <h2
                          className={`font-serif text-sm md:text-base font-normal leading-snug line-clamp-2 min-h-[2.5rem] md:min-h-[2.75rem] mb-2 transition-colors ${
                            isFineFragrances
                              ? "text-[#141312] tracking-[0.01em] group-hover:opacity-70"
                              : "text-stone-900 group-hover:text-[#8C734B]"
                          }`}
                        >
                          {displayName}
                        </h2>
                        {product.displayAlias && (
                          <p className="text-[11px] font-sans text-stone-500 line-clamp-1 -mt-1 mb-1.5">
                            [{product.displayAlias}]
                          </p>
                        )}
                        {(() => {
                          const isZeroOrMissing = product.isQuoteOnly || product.price == null || isNaN(product.price) || product.price <= 0;
                          const displayPriceText = !isZeroOrMissing
                            ? (product.price >= 1 ? (Number.isInteger(product.price) ? product.price.toLocaleString('en-IN') : product.price.toFixed(2)) : product.price.toFixed(2))
                            : "";
                          const hasMultiVar = Array.isArray(product.variants) && product.variants.length > 1;
                          const unitPriceBadge = !isZeroOrMissing && !hasMultiVar
                            ? formatPricePerStandardUnit(product.price, product.packagingUnit)
                            : null;
                          const moqNum = Number((product as { moq?: number }).moq || 0);

                          return (
                            <div className="text-xs font-sans text-stone-800 flex items-baseline justify-between gap-2 mb-2 mt-auto">
                              {isZeroOrMissing ? (
                                <span className="text-stone-500 italic">Quote on Request</span>
                              ) : (
                                <div className="flex items-baseline gap-1.5 flex-wrap">
                                  <span className="font-bold text-sm text-stone-950">
                                    {hasMultiVar
                                      ? `From ₹${displayPriceText}`
                                      : `₹${displayPriceText}`}
                                  </span>
                                  {!hasMultiVar && product.packagingUnit && (
                                    <span className="text-[11px] text-stone-500 font-medium">
                                      / {product.packagingUnit}
                                    </span>
                                  )}
                                  {unitPriceBadge && (
                                    <span className="text-[10px] text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded font-mono">
                                      {unitPriceBadge}
                                    </span>
                                  )}
                                  {moqNum > 1 && (
                                    <span className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 rounded font-mono">
                                      MOQ {moqNum}
                                    </span>
                                  )}
                                  {product.mrp !== null && product.mrp !== undefined && product.mrp > product.price && (
                                    <span className="text-[11px] text-stone-400 line-through">
                                      ₹{product.mrp.toLocaleString('en-IN')}
                                    </span>
                                  )}
                                </div>
                              )}
                              <span className="text-[10px] uppercase tracking-widest text-stone-400 group-hover:text-stone-900 transition-colors shrink-0">
                                View &rarr;
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    </Link>

                    {!(product.isQuoteOnly || product.price == null || isNaN(product.price) || product.price <= 0) && (
                      <div className="pt-1">
                        <QuickAddButton
                          productId={String(product.id)}
                          productName={displayName}
                          basePrice={product.price}
                          category={product.category}
                          inStock={product.inStock}
                          variantLabel={
                            Array.isArray(product.variants) && product.variants.length > 0
                              ? product.variants[0].size
                              : product.packagingUnit || undefined
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Infinite Scroll Sentinel & Crawlable SSR Pagination */}
            <div ref={sentinelRef} className="w-full py-10 flex flex-col items-center justify-center gap-4">
              {loadingMore && (
                <div className="flex items-center gap-2.5 text-sm font-semibold text-stone-700 bg-white px-5 py-2.5 rounded-full border border-stone-200 shadow-sm">
                  <div className="w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
                  Loading more craft supplies...
                </div>
              )}
              {!hasMore && products.length > 0 && (
                <div className="text-xs font-semibold text-stone-400 bg-stone-100 px-4 py-1.5 rounded-full">
                  ✓ You&apos;ve viewed all {totalProducts} products
                </div>
              )}
              {totalPages > 1 && (
                <nav
                  aria-label="Catalog pagination"
                  className="flex flex-wrap items-center justify-center gap-1.5 pt-2"
                >
                  {currentPage > 1 && (
                    <Link
                      href={buildShopPageHref(currentPage - 1)}
                      rel="prev"
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-200 bg-white text-stone-700 hover:border-brand-orange hover:text-brand-orange transition-colors"
                    >
                      Previous
                    </Link>
                  )}
                  {Array.from(
                    new Set(
                      [
                        1,
                        ...Array.from(
                          { length: Math.min(totalPages, currentPage + 3) - Math.max(1, currentPage - 2) + 1 },
                          (_, i) => Math.max(1, currentPage - 2) + i
                        ),
                        totalPages,
                      ].filter((p) => p >= 1 && p <= totalPages)
                    )
                  ).map((pageNum) => (
                    <Link
                      key={pageNum}
                      href={buildShopPageHref(pageNum)}
                      aria-current={pageNum === currentPage ? "page" : undefined}
                      className={`min-w-[2.25rem] px-2.5 py-2 text-center text-xs font-semibold rounded-lg border transition-colors ${
                        pageNum === currentPage
                          ? "border-brand-charcoal bg-brand-charcoal text-white"
                          : "border-stone-200 bg-white text-stone-700 hover:border-brand-orange hover:text-brand-orange"
                      }`}
                    >
                      {pageNum}
                    </Link>
                  ))}
                  {currentPage < totalPages && (
                    <Link
                      href={buildShopPageHref(currentPage + 1)}
                      rel="next"
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-200 bg-white text-stone-700 hover:border-brand-orange hover:text-brand-orange transition-colors"
                    >
                      Next
                    </Link>
                  )}
                </nav>
              )}
            </div>
          </>
        )}
      </div>

      {/* ========================================================================= */}
      {/* SLIDE-OVER FILTER DRAWER */}
      {/* ========================================================================= */}
      {isFilterDrawerOpen && (
          <div
            className="fixed inset-0 z-50 bg-stone-950/40 backdrop-blur-xs flex justify-end transition-opacity duration-150 motion-reduce:transition-none"
            onClick={() => setIsFilterDrawerOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl overflow-hidden transition-transform duration-200 motion-reduce:transition-none"
            >
              {/* Drawer Header */}
              <div className="p-5 px-4 md:px-6 border-b border-stone-200 flex items-center justify-between bg-white shrink-0">
                <div className="flex items-center gap-2.5">
                  <SlidersHorizontal className="w-4 h-4 text-amber-600" />
                  <h3 className="text-lg font-bold font-serif text-stone-900">Filter Catalog</h3>
                  {activeFilterCount > 0 && (
                    <span className="text-xs bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
                      {activeFilterCount}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="text-xs font-semibold text-stone-500 hover:text-amber-700 transition-colors"
                    >
                      Clear All
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsFilterDrawerOpen(false)}
                    className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 transition-colors"
                    aria-label="Close filter drawer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Filter Controls */}
              <div className="p-5 overflow-y-auto flex-1 space-y-6">
                {activeFilterCount > 0 && (
                  <div className="pb-4 border-b border-stone-200">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-2">
                      Active Filters
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedDiscipline && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-amber-50 text-amber-900 border border-amber-200/80 px-2.5 py-1 rounded-lg">
                          <span>Studio: {activeDisciplineInfo?.shortName || selectedDiscipline}</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ discipline: null })}
                            className="hover:text-amber-700"
                            title="Remove studio filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {selectedDepartment && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-stone-100 text-stone-800 border border-stone-200 px-2.5 py-1 rounded-lg">
                          <span>Dept: {selectedDepartment}</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ department: null, category: null })}
                            className="hover:text-stone-900"
                            title="Remove department filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {selectedCategory && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-stone-100 text-stone-800 border border-stone-200 px-2.5 py-1 rounded-lg">
                          <span>Category: {selectedCategory}</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ category: null })}
                            className="hover:text-stone-900"
                            title="Remove category filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {selectedAuditDomain && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-amber-50 text-[#A8520F] border border-amber-200 px-2.5 py-1 rounded-lg">
                          <span>Domain: {selectedAuditDomain}</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ auditDomain: null, subdomain: null })}
                            className="hover:text-stone-900"
                            title="Remove material domain filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {selectedSubdomain && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-amber-50 text-[#A8520F] border border-amber-200 px-2.5 py-1 rounded-lg">
                          <span>Type: {selectedSubdomain}</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ subdomain: null })}
                            className="hover:text-stone-900"
                            title="Remove subdomain filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {selectedCue && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-stone-100 text-stone-800 border border-stone-200 px-2.5 py-1 rounded-lg">
                          <span>App: {selectedCue}</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ cue: null })}
                            className="hover:text-stone-900"
                            title="Remove application filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {selectedHouse && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-amber-50 text-[#A8520F] border border-amber-200 px-2.5 py-1 rounded-lg">
                          <span>House: {selectedHouse}</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ house: null })}
                            className="hover:text-stone-900"
                            title="Remove reference house filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {selectedScentFamily && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-stone-100 text-stone-800 border border-stone-200 px-2.5 py-1 rounded-lg">
                          <span>Family: {selectedScentFamily}</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ scentFamily: null, family: null })}
                            className="hover:text-stone-900"
                            title="Remove fragrance family filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {selectedCompat && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-lg">
                          <span>Verified: {selectedCompat}</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ compat: null })}
                            className="hover:text-stone-900"
                            title="Remove compatibility filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {(priceOption !== "all" || minPrice || maxPrice) && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-stone-100 text-stone-800 border border-stone-200 px-2.5 py-1 rounded-lg">
                          <span>
                            Price:{" "}
                            {priceOption === "custom"
                              ? `₹${minPrice || "0"} – ₹${maxPrice || "Any"}`
                              : priceOption.replace("_", " ")}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ priceOption: null, minPrice: null, maxPrice: null })}
                            className="hover:text-stone-900"
                            title="Remove price filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {inStockOnly && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-stone-100 text-stone-800 border border-stone-200 px-2.5 py-1 rounded-lg">
                          <span>In Stock Only</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ inStockOnly: null })}
                            className="hover:text-stone-900"
                            title="Remove stock filter"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                      {searchQuery && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-stone-100 text-stone-800 border border-stone-200 px-2.5 py-1 rounded-lg">
                          <span>Search: &ldquo;{searchQuery}&rdquo;</span>
                          <button
                            type="button"
                            onClick={() => updateUrlParams({ q: null })}
                            className="hover:text-stone-900"
                            title="Remove search term"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* 1. Departments & Categories */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-stone-500">
                      Department &amp; Category
                    </h4>
                    {(selectedDepartment || selectedCategory) && (
                      <button
                        type="button"
                        onClick={() => updateUrlParams({ department: null, category: null })}
                        className="text-xs text-[#A8520F] hover:underline font-semibold"
                      >
                        All Departments
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {DEPARTMENTS.map((dept) => {
                      const isDeptSelected = selectedDepartment === dept.name;
                      const isExpanded = expandedDepts[dept.name] ?? isDeptSelected;
                      const count = taxonomyCounts.deptCounts[dept.name] || 0;

                      return (
                        <div
                          key={dept.name}
                          className={`rounded-xl border transition-colors ${
                            isDeptSelected
                              ? "border-[#A8520F]/50 bg-amber-50/40"
                              : "border-stone-200 bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 p-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => {
                                updateUrlParams({
                                  department: isDeptSelected ? null : dept.name,
                                  category: null,
                                });
                                if (!isDeptSelected) {
                                  setExpandedDepts((prev) => ({ ...prev, [dept.name]: true }));
                                }
                              }}
                              className={`flex-1 text-left text-xs font-semibold flex items-center gap-2 ${
                                isDeptSelected ? "text-[#A8520F]" : "text-stone-800 hover:text-stone-950"
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isDeptSelected ? "bg-[#A8520F]" : "bg-stone-300"
                                }`}
                              />
                              <span className="truncate">{dept.name}</span>
                            </button>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[11px] font-semibold text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full">
                                {count.toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleDeptExpand(dept.name)}
                                aria-label={`Toggle subcategories for ${dept.name}`}
                                className="p-1 rounded-lg hover:bg-stone-100 text-stone-500"
                              >
                                <ChevronRight
                                  className={`w-4 h-4 transition-transform ${
                                    isExpanded ? "rotate-90 text-[#A8520F]" : ""
                                  }`}
                                />
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="px-3 pb-3 pt-1.5 border-t border-stone-100 flex flex-wrap gap-1.5">
                              {dept.subcategories.map((sub) => {
                                const isCatSelected = selectedCategory === sub;
                                const subCount = taxonomyCounts.catCounts[sub] || 0;
                                return (
                                  <button
                                    key={sub}
                                    type="button"
                                    onClick={() =>
                                      updateUrlParams({
                                        department: dept.name,
                                        category: isCatSelected ? null : sub,
                                      })
                                    }
                                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                                      isCatSelected
                                        ? "bg-[#A8520F] border-[#A8520F] text-white font-semibold"
                                        : "bg-white border-stone-200 text-stone-700 hover:border-stone-400"
                                    }`}
                                  >
                                    <span>{sub}</span>
                                    {subCount > 0 && (
                                      <span
                                        className={`text-[10px] ${
                                          isCatSelected ? "text-amber-100" : "text-stone-400"
                                        }`}
                                      >
                                        {subCount}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Price Range (Compact 2-Col Pills) */}
                <div className="pt-4 border-t border-stone-200">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-stone-500 mb-2.5">
                    Price Range
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "all", label: "All Prices" },
                      { id: "under_500", label: "Under ₹500" },
                      { id: "500_1500", label: "₹500 – ₹1,500" },
                      { id: "1500_3000", label: "₹1,500 – ₹3,000" },
                      { id: "over_3000", label: "₹3,000+" },
                      { id: "custom", label: "Custom ₹" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (opt.id === "all") {
                            updateUrlParams({ priceOption: null, minPrice: null, maxPrice: null });
                          } else if (opt.id === "custom") {
                            updateUrlParams({ priceOption: "custom" });
                          } else {
                            updateUrlParams({ priceOption: opt.id, minPrice: null, maxPrice: null });
                          }
                        }}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors ${
                          priceOption === opt.id
                            ? "border-[#A8520F] bg-amber-50 text-[#A8520F]"
                            : "border-stone-200 text-stone-700 hover:bg-stone-50"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {priceOption === opt.id && <Check className="w-3.5 h-3.5 text-[#A8520F]" />}
                      </button>
                    ))}
                  </div>

                  {priceOption === "custom" && (
                    <div className="flex items-center gap-2 mt-3 pt-3 border-t border-stone-100">
                      <div className="flex-1">
                        <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Min ₹</label>
                        <input
                          type="number"
                          placeholder="0"
                          value={customMinInput}
                          onChange={(e) => {
                            setCustomMinInput(e.target.value);
                            if (priceDebounceRef.current) clearTimeout(priceDebounceRef.current);
                            priceDebounceRef.current = setTimeout(() => {
                              updateUrlParams({ priceOption: "custom", minPrice: e.target.value });
                            }, 400);
                          }}
                          className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
                        />
                      </div>
                      <span className="text-stone-400 text-xs mt-4">–</span>
                      <div className="flex-1">
                        <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Max ₹</label>
                        <input
                          type="number"
                          placeholder="5000"
                          value={customMaxInput}
                          onChange={(e) => {
                            setCustomMaxInput(e.target.value);
                            if (priceDebounceRef.current) clearTimeout(priceDebounceRef.current);
                            priceDebounceRef.current = setTimeout(() => {
                              updateUrlParams({ priceOption: "custom", maxPrice: e.target.value });
                            }, 400);
                          }}
                          className="w-full bg-white border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Craft Studios (Compact Chips) */}
                <div className="pt-4 border-t border-stone-200">
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-stone-500">Craft Studio</h4>
                    {selectedDiscipline && (
                      <button
                        type="button"
                        onClick={() => updateUrlParams({ discipline: null })}
                        className="text-xs text-[#A8520F] hover:underline font-semibold"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {DISCIPLINE_HUBS.map((hub) => {
                      const isSelected = selectedDiscipline === hub.id;
                      const studioCount = taxonomyCounts.discCounts[hub.id] || 0;
                      return (
                        <button
                          key={hub.id}
                          type="button"
                          onClick={() => updateUrlParams({ discipline: isSelected ? null : hub.id })}
                          className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-1.5 transition-colors ${
                            isSelected
                              ? "border-[#A8520F] bg-amber-50 text-[#A8520F] font-bold"
                              : "border-stone-200 hover:border-stone-300 text-stone-700 hover:bg-stone-50"
                          }`}
                        >
                          <span className="text-xs font-semibold truncate">{hub.shortName}</span>
                          {studioCount > 0 && (
                            <span className="text-[10px] text-stone-400 font-semibold shrink-0">
                              {studioCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Material Domains (Audited Marketplace Classification) */}
                <div className="pt-4 border-t border-stone-200">
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-stone-500">Material &amp; Supply Domain</h4>
                    {(selectedAuditDomain || selectedSubdomain) && (
                      <button
                        type="button"
                        onClick={() => updateUrlParams({ auditDomain: null, subdomain: null })}
                        className="text-xs text-[#A8520F] hover:underline font-semibold"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PUBLIC_AUDIT_DOMAINS.filter((d) => (taxonomyCounts.auditDomainCounts[d] || 0) > 0 || selectedAuditDomain === d).map((dom) => {
                      const active = selectedAuditDomain === dom;
                      const cnt = taxonomyCounts.auditDomainCounts[dom] || 0;
                      return (
                        <button
                          key={dom}
                          type="button"
                          onClick={() => updateUrlParams({ auditDomain: active ? null : dom, subdomain: null })}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                            active
                              ? "bg-[#A8520F] border-[#A8520F] text-white font-semibold"
                              : "bg-white border-stone-200 text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          <span>{dom}</span>
                          {cnt > 0 && (
                            <span className={`text-[10px] ${active ? "text-amber-100" : "text-stone-400"}`}>
                              {cnt}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {selectedAuditDomain && Object.keys(taxonomyCounts.subdomainCounts).length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-stone-100">
                      <span className="block text-[11px] font-semibold text-stone-500 mb-1.5">
                        Subdomains in {selectedAuditDomain}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(taxonomyCounts.subdomainCounts)
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 24)
                          .map(([sub, cnt]) => {
                            const activeSub = selectedSubdomain === sub;
                            return (
                              <button
                                key={sub}
                                type="button"
                                onClick={() => updateUrlParams({ subdomain: activeSub ? null : sub })}
                                className={`px-2 py-1 rounded-md border text-[11px] inline-flex items-center gap-1 transition-colors ${
                                  activeSub
                                    ? "bg-stone-900 border-stone-900 text-white font-semibold"
                                    : "bg-stone-50 border-stone-200 text-stone-700 hover:border-stone-400"
                                }`}
                              >
                                <span>{sub}</span>
                                <span className={`text-[10px] ${activeSub ? "text-stone-300" : "text-stone-400"}`}>{cnt}</span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Application & Formulation Cues */}
                <div className="pt-4 border-t border-stone-200">
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-stone-500">By Application</h4>
                    {selectedCue && (
                      <button
                        type="button"
                        onClick={() => updateUrlParams({ cue: null })}
                        className="text-xs text-[#A8520F] hover:underline font-semibold"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {DISCOVERY_CUES.map((cueName) => {
                      const activeCue = selectedCue === cueName;
                      const cnt = taxonomyCounts.cueCounts[cueName] || 0;
                      return (
                        <button
                          key={cueName}
                          type="button"
                          onClick={() => updateUrlParams({ cue: activeCue ? null : cueName })}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                            activeCue
                              ? "bg-[#1A1613] border-[#1A1613] text-white font-semibold"
                              : "bg-white border-stone-200 text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          <span>{cueName}</span>
                          {cnt > 0 && (
                            <span className={`text-[10px] ${activeCue ? "text-stone-300" : "text-stone-400"}`}>
                              {cnt}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5b. Verified Compatibility & Format */}
                <div className="pt-4 border-t border-stone-200">
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-stone-500">
                      Compatibility &amp; Format
                    </h4>
                    {selectedCompat && (
                      <button
                        type="button"
                        onClick={() => updateUrlParams({ compat: null })}
                        className="text-xs text-[#A8520F] hover:underline font-semibold"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: "cp-tested", label: "CP-Tested" },
                      { id: "food-contact", label: "Verified Food-Contact" },
                      { id: "mini-bottle", label: "Mini Bottles (<30ml)" },
                      { id: "full-bottle", label: "Full Bottles (30ml+)" },
                    ].map((opt) => {
                      const active = (selectedCompat || "").toLowerCase() === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateUrlParams({ compat: active ? null : opt.id })}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                            active
                              ? "bg-[#C2651A] text-white border-[#C2651A] shadow-xs"
                              : "bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 6. Availability */}
                <div className="pt-4 border-t border-stone-200">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-stone-500 mb-2.5">Availability</h4>
                  <label className="flex items-center justify-between p-3 rounded-xl border border-stone-200 hover:bg-stone-50 cursor-pointer transition-colors">
                    <span className="text-xs font-semibold text-stone-800">In Stock Only</span>
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => updateUrlParams({ inStockOnly: e.target.checked ? "true" : null })}
                      className="rounded text-[#A8520F] accent-[#A8520F] w-4 h-4 shrink-0 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Drawer Sticky Action Footer */}
              <div className="p-4 px-4 md:px-6 border-t border-stone-200 bg-stone-50 shrink-0">
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="flex-1 py-3 rounded-xl font-bold text-xs text-stone-700 bg-white border border-stone-200 hover:bg-stone-100 transition-colors shadow-2xs"
                  >
                    Reset All
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFilterDrawerOpen(false)}
                    className="flex-[2] py-3 rounded-xl font-bold text-xs text-white bg-stone-900 hover:bg-black transition-colors shadow-sm"
                  >
                    View {totalProducts} Products
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
