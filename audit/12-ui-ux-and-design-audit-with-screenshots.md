# 12 â€” UI/UX & Design Audit (With Verified Live Screenshots)

> **Capture Method:** Live headless Chrome (`chrome.exe --headless=new`, virtual time budget 8s) against `https://ekorabazaar.in` on `2026-12-21`.
> *Limitation:* Built-in Hub `webview_browser` was unavailable in this session; interactive flows (`/cart`, `/checkout`, drawer states, JS console/network waterfall) could not be interactively clicked via browser subagent.

---

## 1. Homepage â€” Desktop (`1440Ã—900`)

![Homepage Desktop](./screenshots/home_desktop.png)

- **Strengths:** Cohesive warm parchment/terracotta/Playfair Display brand palette; clear value proposition (`"FACTORY PRICE Â· NO MIDDLEMAN"`), strong search bar, clear 4-tile entry-price cards (`â‚¹38`, `â‚¹110`, `â‚¹109`, `â‚¹5`), helpful maker resource pills (`Formulations`, `Sourcing Guides`, `Fragrance Calculator`).
- **Defects Verified:**
  1. **Cookie banner overlaps primary content:** Bottom-left black cookie card covers the `"Top Studio Fragrances & Precision Moulds"` heading AND the terracotta category marquee bar.
  2. **Oldstyle numerals in Playfair Display (`â‚¹38`, `â‚¹110`, `â‚¹109`, `â‚¹5`):** Descending/uneven baselines make price callouts look slightly misaligned (`font-variant-numeric: lining-nums tabular-nums` fixes this cleanly!).
  3. **Client-side H1 rotation:** SSR HTML H1 is `"Make your own Candles"` while screenshot rendered `"Make your own Resin art"` â€” inconsistent messaging for SEO/users.
  4. **Crowded trust chips + floating WhatsApp button** competing for bottom-right attention.

---

## 2. Homepage â€” Mobile (`390Ã—844`) â€” **SEVERE P0 LAYOUT BUG**

![Homepage Mobile](./screenshots/home_mobile.png)

- **Severe Horizontal Overflow Across Entire Site at 390px:**
  1. Top black announcement bar clipped on right (`"...POWDER AT JU"` / `"KG"`).
  2. Header right actions clipped: **`ACCOUNT` cut off as `"ACCOU"`**, **Cart icon & Hamburger menu pushed completely off-screen!** Mobile users literally cannot open the cart or menu!
  3. Hero description clipped on right (`"in one shop"`, `"straight fr"`).
  4. Trust cards (`Lab & IFRA Docs`) clipped on right edge.
  5. **Cookie consent banner clipped off-screen:** `"Accept All"` button is cut off â€” only a sliver of orange is visible!

---

## 3. `/shop` â€” Desktop (`1440Ã—900`) â€” **SEVERE MERCHANDISING DAMAGE**

![Shop Desktop](./screenshots/shop_desktop.png)

- **Strengths:** Clean 4-column card grid, clear filter/sort/density toolbar (`6,052 products`).
- **Critical Merchandising & Visual Defects:**
  1. **Slot #1 on the entire store** is a **man wearing a disposable blue surgical face mask**: `"3 Ply Aic Anti- T Disposable Surgical Medical Salon Ear Loop Face Mouth..."` categorized under **`SILICONE & BAKING MOLDS`** for **`â‚¹3`**! (Likely Featured sort falls back to price-ascending!)
  2. **Slot #3** (`"3 Ply Corrugated Soap Box"`) is a low-grade floor photo on green-striped linoleum with a **`"REDMI NOTE 10 PRO"` watermark** in the bottom-left corner.
  3. **Slot #4** has a broken truncated scraper title: `"10ml Roll on Bottle Plastic Bpa Free Body By"`.
  4. Cookie banner obscures row 2 product cards.

---

## 4. `/products/790` â€” Desktop (`1440Ã—900`) â€” **P0 LIVE 100Ã— OVERPRICING**

![Product 790 Desktop](./screenshots/product_790_desktop.png)

- **Critical Trust & Financial Defect:**
  1. The clean studio bottle photo **literally prints `"1 KG â€” 400 Rs/kg"`** on the label!
  2. Directly beside it, the **variant dropdown & buttons charge `â‚¹12,000` (100 ml), `â‚¹25,000` (500 ml), and `â‚¹35,000` (1 Litre / 1 Kg)** â€” **100Ã— overpriced** due to `variants.ts:273-274`!
  3. Green trust strip (`"INDIA & WORLDWIDE EXPOR..."`) is clipped behind the floating WhatsApp `"Chat with us"` button.
  4. `"Be the first to review"` shown on the #1 trending product (0 reviews in DB).

---

## 5. `/products/904` â€” Mobile (`390Ã—844`) â€” **SEVERE HORIZONTAL OVERFLOW**

![Product 904 Mobile](./screenshots/product_904_mobile.png)

- **Visual Quality:** Gorgeous studio bottle image of Sandalwood Hydrosol!
- **Defects:** Identical global mobile horizontal overflow clipping the announcement bar, `ACCOUNT` (`"ACCOU"`), cart, menu, search input, and cookie consent `"Accept All"` button! Product title/price/CTA pushed below the initial fold by tall image box + clipped header.

---

## 6. `/wholesale/fragrance-oils` â€” Desktop (`1440Ã—900`) â€” **P0 LIVE 1/100th UNDERPRICING**

![Category Fragrance Oils Desktop](./screenshots/category_fragrance_desktop.png)

- **Critical Financial Defect:** **ALL visible products show `From â‚¹1.09`** instead of **`From â‚¹109`** (`wholesale/[category]/page.tsx:187` â†’ `ProductCard.tsx:46` double-division bug)!
- **Visual Defect:** Dark 16:9 landscape hero photos placed inside tall 3:4 portrait white cards leave massive empty white margins above/below each image (`aspect-[4/3]` or `object-cover` fills cards far better).
- **Crawl Defect:** Header shows `"36 products"` (hard cap!) with `"View All â†’"` linking to `/shop`.

---

## 7. `/privacy` â€” Desktop (`1440Ã—900`)

![Privacy Policy Desktop](./screenshots/privacy_desktop.png)

- Only 3 short paragraphs (`Last updated: August 2026`); cookie banner covers Section 3 text; lacks all DPDP Act disclosures (see Report 11).

---

## Root Cause of Global Mobile Overflow (`390px`)
In `home_mobile.png` and `product_904_mobile.png`, the entire page layout expands wider than `390px` â€” likely caused by an unconstrained child inside the top announcement bar, header flex container (`BuyerNavbar.tsx`), search bar, or `CookieConsent.tsx` (which uses a fixed `min-width` / `max-w` wider than `390px` without `left-3 right-3`). Inspect `BuyerNavbar.tsx` + `CookieConsent.tsx` + `html/body` `overflow-x-hidden` immediately!
