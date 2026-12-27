# Indexing Reconciliation & Priority Submission Plan

Last Updated: 2026-12-27 (IST)

## 1. URL Count Reconciliation

| Source | URL Count | Explanation |
| :--- | ---: | :--- |
| Google Search Console (historical report) | 5,854 | Reflected earlier indexed set prior to latest catalogue reconciliation and base clean-up |
| Prior sitemap scan | 6,054 | Reflected 7 segmented sitemaps prior to new formulations/blogs and base deletions |
| Live `/sitemap_index.xml` at Phase 0 start | 6,076 | `static` (25) + `categories` (49) + `products` (5,847) + `guides` (6) + `blog` (127) + `stores` (1) + `formulations` (21) |
| Live PostgreSQL `PUBLISHED && isActive` products | 6,234 | Matches `src/lib/data/products.json` (`6,234` === `6,234`, zero drift) |
| Held / restricted internal audit products | 9 | `215`, `218` (`Pet grooming`), `2734`, `2735`, `2838`, `2839`, `3027` (`HOLD`), `3040`, `3814` (`Industrial chemicals`) — excluded from sitemap & marked `noindex, follow` |
| Eligible canonical products after fix | **6,225** | `+378` net recovered vs old `5,847` `products.xml` (`+387` rescued from `normalizeProductCore()` dedup, `-9` held/restricted) |
| New taxonomy growth wholesale pages (Phase 4) | **+12** | `categories.xml`: `49` -> **`61`** unique non-cannibalizing commercial pages |
| Added `/samples` to `static.xml` | **+1** | `static.xml`: `25` -> **`26`** |
| **Expected post-deploy sitemap total** | **6,467** | `26` static + `61` categories + `6,225` products + `6` guides + `127` blog + `1` stores + `21` formulations |

## 2. Sitemap Submission & Indexing Guidance

> **Do NOT use Google's Indexing API for ordinary e-commerce products.** Google restricts the Indexing API to `JobPosting` and `BroadcastEvent` pages.

1. Deploy this branch to Railway (first verify `ekorabazaar.in` Railway `DATABASE_URL` matches `.env` — see Phase 0 report in `PROJECT_STATE.md`).
2. Confirm `https://ekorabazaar.in/sitemap_index.xml` and all 7 child sitemaps return HTTP `200`, zero `www.` URLs, and accurate `<lastmod>` values.
3. Re-submit `https://ekorabazaar.in/sitemap_index.xml` in **Google Search Console -> Sitemaps** and **Bing Webmaster Tools**.
4. Use **GSC URL Inspection -> Request Indexing** selectively (daily quota) for:
   - Priority commercial wholesale pages:
     - `/wholesale/urli-diya-decor`
     - `/wholesale/devotional-idol-moulds`
     - `/wholesale/tray-coaster-moulds`
     - `/wholesale/vase-planter-holder-moulds`
     - `/wholesale/floral-botanical-moulds`
     - `/wholesale/herbal-powders-botanicals`
     - `/wholesale/botanical-extracts`
     - `/wholesale/fine-fragrances`
     - `/wholesale/fragrance-oils`
     - `/wholesale/perfume-bases`
   - High-margin recovered product pages that were previously excluded from `products.xml` (`23`, `62`, `38`, `39`, `26`, `63`, `54`, `65`, `10`, `2508`, `2834`).
5. Confirm `https://www.ekorabazaar.in/` root redirect (`301 -> https://ekorabazaar.in/`) resolves cleanly without timeout in DNS/Cloudflare/Railway edge settings.
6. Confirm `https://ekorabazaar.in/products/5108` returns HTTP `200` (not `404`), `/products/2753` returns `404`, `/products/845` displays `"Rose Wax"`, and `/products/617` shows verified pricing with no `₹109` 215-kg drum option.
