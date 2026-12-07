"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, Search, Sparkles, X } from "lucide-react";
import {
  GUIDE_DOMAINS,
  type GuideCardEntry,
  type GuideDomainId,
  type TopicBankLink,
} from "@/lib/guide-domains";

interface GuidesDirectoryClientProps {
  entries: GuideCardEntry[];
  topicLinks?: TopicBankLink[];
}

export default function GuidesDirectoryClient({
  entries,
  topicLinks = [],
}: GuidesDirectoryClientProps) {
  const [selectedDomain, setSelectedDomain] = useState<GuideDomainId | "all">("all");
  const [query, setQuery] = useState("");

  const countsByDomain = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of entries) {
      counts[entry.domainId] = (counts[entry.domainId] || 0) + 1;
    }
    return counts;
  }, [entries]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (selectedDomain !== "all" && entry.domainId !== selectedDomain) {
        return false;
      }
      if (!normalizedQuery) return true;
      return entry.searchKeywords.includes(normalizedQuery);
    });
  }, [entries, selectedDomain, normalizedQuery]);

  const visibleDomains = useMemo(() => {
    return GUIDE_DOMAINS.map((domain) => {
      const domainGuides = filteredEntries
        .filter((e) => e.domainId === domain.id)
        .sort((a, b) => Number(b.isCompletePlaybook) - Number(a.isCompletePlaybook));
      return { domain, guides: domainGuides };
    }).filter((group) => group.guides.length > 0);
  }, [filteredEntries]);

  const isFiltered = selectedDomain !== "all" || normalizedQuery.length > 0;

  return (
    <section aria-label="Craft guides directory" className="space-y-8">
      {/* Filter & Search Toolbar */}
      <div className="bg-white rounded-2xl border border-brand-linen p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="guide-search"
              className="block text-xs font-semibold uppercase tracking-wider text-brand-charcoal/70 mb-1.5"
            >
              Find a guide by craft, material, or problem
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-brand-stone absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id="guide-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try: soy wax, sweating soap, attar, reed diffuser, chocolate, shampoo, cream..."
                className="w-full min-h-[42px] pl-10 pr-9 py-2 text-sm bg-brand-bg border border-brand-linen rounded-xl text-brand-charcoal placeholder:text-brand-stone/80 focus:outline-2 focus:outline-brand-orange focus:border-brand-orange"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-brand-stone hover:text-brand-charcoal"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div
            aria-live="polite"
            className="text-xs font-medium text-brand-charcoal/70 shrink-0 sm:pb-2.5"
          >
            Showing <strong className="text-brand-charcoal">{filteredEntries.length}</strong> of{" "}
            {entries.length} beginner guides
          </div>
        </div>

        {/* Craft Domain Filter Pills */}
        <div
          role="group"
          aria-label="Filter guides by craft domain"
          className="domain-pill-strip no-scrollbar pb-1"
        >
          <button
            type="button"
            aria-pressed={selectedDomain === "all"}
            onClick={() => setSelectedDomain("all")}
            className={`domain-pill inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full text-xs border transition-colors ${
              selectedDomain === "all"
                ? "bg-brand-charcoal text-white border-brand-charcoal"
                : "bg-stone-50 text-brand-charcoal/85 border-brand-linen hover:border-brand-orange/60 hover:text-brand-charcoal"
            }`}
          >
            {selectedDomain === "all" && <Check aria-hidden="true" className="w-3.5 h-3.5" />}
            <span>All Crafts</span>
            <span className="opacity-75">({entries.length})</span>
          </button>

          {GUIDE_DOMAINS.map((domain) => {
            const count = countsByDomain[domain.id] || 0;
            if (count === 0) return null;
            const active = selectedDomain === domain.id;
            return (
              <button
                key={domain.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedDomain(domain.id)}
                className={`domain-pill inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full text-xs border transition-colors ${
                  active
                    ? "bg-brand-orange text-white border-brand-orange"
                    : "bg-stone-50 text-brand-charcoal/85 border-brand-linen hover:border-brand-orange/60 hover:text-brand-charcoal"
                }`}
              >
                {active && <Check aria-hidden="true" className="w-3.5 h-3.5" />}
                <span>{domain.shortLabel}</span>
                <span className="opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty Search Fallback */}
      {visibleDomains.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-linen p-8 text-center space-y-3">
          <p className="text-base font-semibold text-brand-charcoal">
            No guides matched &ldquo;{query}&rdquo;
          </p>
          <p className="text-sm text-brand-charcoal/70">
            Try a broader term like candle, soap, perfume, diffuser, chocolate, shampoo, cream, or resin.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedDomain("all");
              setQuery("");
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-charcoal text-white text-xs font-semibold hover:bg-black transition-colors"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-9">
          {visibleDomains.map(({ domain, guides }) => (
            <section
              key={domain.id}
              id={`domain-${domain.id}`}
              aria-labelledby={`heading-${domain.id}`}
              className="space-y-4"
            >
              {/* Domain Header Row */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-3 border-b border-brand-linen">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2
                      id={`heading-${domain.id}`}
                      className="font-serif font-bold text-2xl text-brand-charcoal"
                    >
                      {domain.label}
                    </h2>
                    <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 text-brand-charcoal/70">
                      {guides.length} {guides.length === 1 ? "guide" : "guides"}
                    </span>
                  </div>
                  <p className="text-sm text-brand-charcoal/75 mt-1">
                    {domain.lifesaverTagline}
                  </p>
                </div>

                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-950 shrink-0 self-start lg:self-center">
                  <Sparkles aria-hidden="true" className="w-3.5 h-3.5 text-brand-orange shrink-0" />
                  <span>
                    <strong>1st-batch tip:</strong> {domain.firstBatchTip}
                  </span>
                </div>
              </div>

              {/* Subgrid Guide Cards */}
              <div className="guide-grid">
                {guides.map((guide) => (
                  <article
                    key={guide.slug}
                    className={`guide-card rounded-2xl p-5 border transition-all duration-200 ${
                      guide.isCompletePlaybook
                        ? "bg-white border-brand-orange/35 hover:border-brand-orange shadow-xs hover:shadow-md"
                        : "bg-white border-brand-linen hover:border-brand-orange/50 hover:shadow-md"
                    }`}
                  >
                    <header className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md ${
                            guide.isCompletePlaybook
                              ? "bg-brand-orange/12 text-brand-terracotta font-semibold"
                              : "bg-stone-100 text-stone-600"
                          }`}
                        >
                          {guide.isCompletePlaybook ? "Complete Playbook" : "Quick Checklist"}
                        </span>
                        {guide.readingTimeMinutes ? (
                          <span className="text-xs text-brand-stone font-medium">
                            {guide.readingTimeMinutes} min read
                          </span>
                        ) : (
                          <BookOpen
                            aria-hidden="true"
                            className="w-3.5 h-3.5 text-brand-stone/70"
                          />
                        )}
                      </div>

                      <h3 className="font-serif font-bold text-lg leading-snug text-brand-charcoal">
                        <Link
                          href={`/guides/${guide.slug}`}
                          className="card-link hover:text-brand-orange transition-colors"
                        >
                          {guide.title}
                        </Link>
                      </h3>
                    </header>

                    <p className="text-sm text-brand-charcoal/75 leading-relaxed">
                      {guide.description}
                    </p>

                    <footer className="pt-3 border-t border-brand-linen/70 flex items-center justify-between text-xs font-semibold text-brand-orange">
                      <span>Read beginner guide</span>
                      <ArrowRight aria-hidden="true" className="w-4 h-4" />
                    </footer>
                  </article>
                ))}
              </div>

              {/* Domain Tutorial Curriculum (Beginner -> Intermediate -> Expert) */}
              {(() => {
                const domainPosts = topicLinks.filter((t) => t.domainId === domain.id);
                if (domainPosts.length === 0) return null;
                const levels: Array<"Beginner" | "Intermediate" | "Expert"> = [
                  "Beginner",
                  "Intermediate",
                  "Expert",
                ];
                return (
                  <details
                    className="bg-white rounded-2xl border border-brand-linen p-4 sm:p-5 group"
                    open={selectedDomain === domain.id}
                  >
                    <summary className="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-brand-charcoal select-none">
                      <span className="inline-flex items-center gap-2">
                        <BookOpen aria-hidden="true" className="w-4 h-4 text-brand-orange" />
                        <span>
                          {domain.label} Learning Path: {domainPosts.length} Step-by-Step Blog Guides
                          (Beginner · Intermediate · Expert)
                        </span>
                      </span>
                      <span className="text-xs font-mono text-brand-orange group-open:hidden">
                        Show all {domainPosts.length} →
                      </span>
                      <span className="text-xs font-mono text-brand-stone hidden group-open:inline">
                        Collapse ↑
                      </span>
                    </summary>

                    <div className="mt-4 pt-4 border-t border-brand-linen grid grid-cols-1 lg:grid-cols-3 gap-5">
                      {levels.map((lvl) => {
                        const lvlPosts = domainPosts.filter((p) => p.level === lvl);
                        return (
                          <div key={lvl} className="space-y-2">
                            <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-brand-terracotta">
                              {lvl} ({lvlPosts.length})
                            </h4>
                            <ol className="space-y-1.5 text-xs sm:text-sm">
                              {lvlPosts.map((p) => (
                                <li key={p.slug}>
                                  <Link
                                    href={`/blog/${p.slug}`}
                                    className="text-brand-charcoal/85 hover:text-brand-orange hover:underline leading-snug block"
                                  >
                                    {p.num}. {p.title}
                                  </Link>
                                </li>
                              ))}
                            </ol>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                );
              })()}
            </section>
          ))}
        </div>
      )}

      {isFiltered && (
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => {
              setSelectedDomain("all");
              setQuery("");
            }}
            className="text-xs font-semibold text-brand-orange hover:text-brand-terracotta underline underline-offset-4"
          >
            Show all {entries.length} guides across all 9 craft domains
          </button>
        </div>
      )}
    </section>
  );
}
