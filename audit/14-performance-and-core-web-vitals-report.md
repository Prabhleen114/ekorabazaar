# 14 — Performance & Core Web Vitals Report

## 1. Live Measured TTFB, Payload Sizes & Cache Behavior (`2026-12-21`)

| Endpoint / Route | HTTP | Measured TTFB | Raw HTML/XML Size | `x-nextjs-cache` | `Cache-Control` | Assessment |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| `/` | 200 | 816ms (1st: 1.50s) | 186 KB | `HIT` | `s-maxage=1800, swr=31534200` | Acceptable warm; check LCP image + hero JS |
| `/shop` | 200 | **654ms – 6.98s** | 214 KB | `null` (**DYNAMIC**) | **`private, no-cache, no-store`** | **POOR — uncached SSR under load** |
| `/wholesale/candle-waxes-additives` | 200 | 426ms | 174 KB | `STALE` | `s-maxage=1800, swr=31534200` | Good edge speed (content bug: ₹0.70!) |
| `/wholesale/fragrance-oils` | 200 | 466ms | 230 KB | `STALE` | `s-maxage=1800, swr=31534200` | Heavy HTML (36 cards w/ `srcset`) |
| `/wholesale/candle-pillar-moulds` | 200 | 466ms | 212 KB | `STALE` | `s-maxage=1800, swr=31534200` | Good edge speed |
| `/products/2` | 200 | **1,548ms** | 151 KB | `null` (**DYNAMIC**) | **`private, no-cache, no-store`** | **POOR TTFB (>1.5s)!** |
| `/products/904` | 200 | **1,652ms** | 156 KB | `null` (**DYNAMIC**) | **`private, no-cache, no-store`** | **POOR TTFB (>1.6s)!** |
| `/products/790` | 200 | **1,516ms** | 161 KB | `null` (**DYNAMIC**) | **`private, no-cache, no-store`** | **POOR TTFB (>1.5s)!** |
| `/products/399` (redirect) | 308 | 332ms | 0 KB | — | — | Clean permanent redirect |
| `/blog` | 200 | 473ms | **479 KB** | `HIT` | `s-maxage=31536000` | **BLOAT — 479 KB directory HTML!** |
| `/tools/fragrance-load-calculator` | 200 | 526ms | 83 KB | `HIT` | `s-maxage=31536000` | Fast |
| `/privacy`, `/shipping-policy`, `/refund-policy` | 200 | 356–572ms | 45–52 KB | `HIT` | `s-maxage=31536000` | Fast |
| `/sitemap/products.xml` | 200 | **1,274ms** | 1.00 MB (6,173 URLs) | — | — | Acceptable |
| `/feeds/products.xml` | 200 | **5,950ms** | **7.03 MB** | `STALE` | `public, s-maxage=3600, swr=86400` | **SLOW & HUGE (6s!)** |
| `/api/trending` | 200 | 680ms | 5.7 KB | — | `s-maxage=21600, swr=86400` | Good |

*Note: Real-user CrUX / Lighthouse field LCP, INP, and CLS scores require PageSpeed Insights / Search Console CWV access (unavailable in this session).*

## 2. Code-Level Causes of Slow TTFB & CWV Risks
1. **Dynamic Uncached PDPs (1.5–1.65s TTFB):** `/products/[id]` sets `no-cache, no-store` instead of ISR (`revalidate = 1800` or on-demand `revalidatePath` on admin update). Every Googlebot hit and organic click triggers live DB queries + full catalog JSON fallback lookups.
2. **`htmlLimitedBots: /.*/` (`next.config.ts:5`):** Disables streaming metadata for **all** user agents (not just bots), forcing blocking `<head>` resolution before sending the first byte.
3. **Single-Threaded Image Optimizer (`imgOptConcurrency: 1`):** Deliberately throttled for flat RAM on Railway, which protects against OOM **but serializes** cold WebP encodes of hotlinked external images (`cdn.shopify.com`, `jindeal.com`, `supabase.co`).
4. **479 KB `/blog` Directory HTML:** Serializes all 127 blog entries (frontmatter, excerpts, tags, filter data) directly into SSR HTML + RSC payload without pagination.
5. **Unconditional Third-Party Scripts:** `ProductionAnalytics.tsx` loads both GA4 (`gtag.js`) AND Microsoft Clarity (`clarity.ms` session replay, DOM observer) on every page — directly inflating **INP** and main-thread blocking time on low-end Indian Android phones!
6. **LCP / CLS Observations from Screenshots:**
   - **CLS Risk:** Cookie banner pops in at bottom-left, covering headings/cards; Hero H1 rotates client-side (`Candles` → `Resin art`).
   - **Mobile Viewport Failure (`390px`):** Horizontal overflow ruins mobile usability score & triggers GSC "Content wider than screen" usability issues.
   - **Image Aspect-Ratio Mismatch:** `/wholesale/fragrance-oils` serves dark 16:9 photos inside tall 3:4 boxes with padding (`object-contain`), shrinking effective image size and slowing visual scan.

## 3. Concrete Targets & Fixes
1. Convert `/products/[id]` to ISR (`revalidate = 1800`) + tag-based invalidation on product/stock/price updates → cut PDP TTFB from **1,550ms → <150ms** (10× faster crawl & user experience!).
2. Remove `/.*/` catch-all on `htmlLimitedBots` once metadata streaming compatibility is verified, or keep only known legacy crawlers.
3. Paginate `/blog` (24 posts/page) → cut HTML from **479 KB → ~80 KB**.
4. Cache/pre-generate `/feeds/products.xml` → cut from **5.95s → <200ms**.
5. Fix global 390px mobile overflow and set `font-variant-numeric: lining-nums tabular-nums` on Playfair Display price numerals.
6. Gate GA4 & Clarity behind user consent + `strategy="lazyOnload"` (or Partytown/defer) to protect INP on mobile.
