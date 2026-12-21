"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Search, X } from "lucide-react";

export interface BlogCardSummary {
  slug: string;
  title: string;
  description: string;
  author: string;
  domain?: string;
  level?: "Beginner" | "Intermediate" | "Expert";
  tag?: string;
  readingTimeMinutes: number;
  publishedAtFormatted: string;
}

const DOMAIN_FILTERS = [
  { id: "all", label: "All Topics" },
  { id: "candle", label: "Candle Making" },
  { id: "soap", label: "Soap Making" },
  { id: "perfume-attar", label: "Perfume & Attar" },
  { id: "shampoo-base", label: "Shampoo Bases" },
  { id: "resin-moulds", label: "Resin & Moulds" },
];

const LEVEL_FILTERS: Array<{ id: "all" | "Beginner" | "Intermediate" | "Expert"; label: string }> = [
  { id: "all", label: "All Levels" },
  { id: "Beginner", label: "Beginner" },
  { id: "Intermediate", label: "Intermediate" },
  { id: "Expert", label: "Expert" },
];

function inferDomain(post: BlogCardSummary): string {
  if (post.domain) return post.domain;
  const text = `${post.slug} ${post.title} ${post.tag || ""}`.toLowerCase();
  if (text.includes("candle") || text.includes("wax") || text.includes("wick")) return "candle";
  if (text.includes("soap") || text.includes("botanical") || text.includes("lye")) return "soap";
  if (text.includes("perfume") || text.includes("fragrance") || text.includes("essential") || text.includes("ifra") || text.includes("attar")) return "perfume-attar";
  if (text.includes("shampoo") || text.includes("hair")) return "shampoo-base";
  if (text.includes("resin") || text.includes("mould")) return "resin-moulds";
  return "other";
}

export default function BlogDirectoryClient({ posts }: { posts: BlogCardSummary[] }) {
  const [domain, setDomain] = useState<string>("all");
  const [level, setLevel] = useState<"all" | "Beginner" | "Intermediate" | "Expert">("all");
  const [query, setQuery] = useState<string>("");
  const [visibleCount, setVisibleCount] = useState<number>(24);

  const q = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      if (domain !== "all" && inferDomain(p) !== domain) return false;
      if (level !== "all" && p.level !== level) return false;
      if (q) {
        const hay = `${p.title} ${p.description} ${p.tag || ""} ${p.level || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, domain, level, q]);

  const visiblePosts = filtered.slice(0, visibleCount);

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-brand-linen p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="blog-search"
              className="block text-xs font-semibold uppercase tracking-wider text-brand-charcoal/70 mb-1.5"
            >
              Search maker guides &amp; tutorials
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-brand-stone absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id="blog-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by keyword: soy frosting, lye safety, EDP recipe, salt curve..."
                className="w-full min-h-[40px] pl-10 pr-9 py-2 text-sm bg-brand-bg border border-brand-linen rounded-xl text-brand-charcoal placeholder:text-brand-stone/80 focus:outline-2 focus:outline-brand-orange"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-brand-stone hover:text-brand-charcoal"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <div aria-live="polite" className="text-xs font-medium text-brand-charcoal/70 shrink-0 sm:pb-2">
            Showing <strong className="text-brand-charcoal">{filtered.length}</strong> of {posts.length} articles
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div role="group" aria-label="Filter articles by craft category" className="flex flex-wrap gap-1.5">
            {DOMAIN_FILTERS.map((d) => {
              const active = domain === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDomain(d.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                    active
                      ? "bg-brand-charcoal text-white border-brand-charcoal"
                      : "bg-stone-50 text-brand-charcoal/85 border-brand-linen hover:border-brand-orange/60"
                  }`}
                >
                  {active && <Check aria-hidden="true" className="w-3 h-3" />}
                  <span>{d.label}</span>
                </button>
              );
            })}
          </div>

          <div role="group" aria-label="Filter articles by skill level" className="flex flex-wrap gap-1.5">
            {LEVEL_FILTERS.map((lv) => {
              const active = level === lv.id;
              return (
                <button
                  key={lv.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLevel(lv.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                    active
                      ? "bg-brand-orange text-white border-brand-orange"
                      : "bg-stone-50 text-brand-charcoal/85 border-brand-linen hover:border-brand-orange/60"
                  }`}
                >
                  {active && <Check aria-hidden="true" className="w-3 h-3" />}
                  <span>{lv.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Article Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-linen p-8 text-center space-y-2">
          <p className="font-semibold text-brand-charcoal">No articles matched your filters.</p>
          <button
            type="button"
            onClick={() => {
              setDomain("all");
              setLevel("all");
              setQuery("");
            }}
            className="text-xs font-semibold text-brand-orange underline"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visiblePosts.map((post) => (
            <article
              key={post.slug}
              className="guide-card bg-white rounded-2xl border border-brand-linen p-6 hover:border-brand-orange/50 hover:shadow-md transition-all"
            >
              <header className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-brand-orange">
                    {post.tag || "Craft Guide"}
                  </span>
                  {post.level && (
                    <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 text-brand-charcoal/80">
                      {post.level}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold font-serif text-brand-charcoal">
                  <Link href={`/blog/${post.slug}`} className="card-link hover:text-brand-orange transition-colors">
                    {post.title}
                  </Link>
                </h2>
              </header>

              <p className="text-brand-charcoal/70 text-sm leading-relaxed line-clamp-3">
                {post.description}
              </p>

              <footer className="pt-3 border-t border-brand-linen flex items-center justify-between text-xs text-brand-charcoal/55">
                <span>{post.author}</span>
                <span className="flex items-center gap-3">
                  <span>{post.readingTimeMinutes} min read</span>
                  <span>{post.publishedAtFormatted}</span>
                </span>
              </footer>
            </article>
            ))}
          </div>
          {visiblePosts.length < filtered.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 24)}
                className="px-6 py-2.5 rounded-xl bg-brand-charcoal text-white text-sm font-semibold hover:bg-black transition-colors"
              >
                Show more articles ({filtered.length - visiblePosts.length} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
