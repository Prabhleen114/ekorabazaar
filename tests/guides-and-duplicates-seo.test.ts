import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import productsData from "@/lib/data/products.json";
import { generateProductMetadata } from "@/lib/seo";
import { generateMetadata as generateGuideMetadata } from "@/app/guides/[slug]/page";
import { getGuideContentBySlug } from "@/lib/guides";
import sitemap from "@/app/sitemap";

describe("Guide deduplication, /faq separation, and duplicate product title disambiguation", () => {
  it("disambiguates duplicate catalog product titles and descriptions so every product page has a unique <title>", () => {
    const thankYouProducts = (productsData as any[]).filter(
      (p) => (p.name || "").trim().toLowerCase() === "thank you sticker",
    );
    expect(thankYouProducts.length).toBeGreaterThanOrEqual(2);

    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const p of thankYouProducts) {
      const meta = generateProductMetadata(p);
      titles.add(String(meta.title));
      descriptions.add(String(meta.description));
    }
    expect(titles.size).toBe(thankYouProducts.length);
    expect(descriptions.size).toBe(thankYouProducts.length);
  });

  it("marks fallback guides without custom markdown as noindex, follow and excludes them from sitemap/guides.xml", async () => {
    expect(getGuideContentBySlug("micas-pigments")).toBeNull();
    const fallbackMeta = await generateGuideMetadata({
      params: Promise.resolve({ slug: "micas-pigments" }),
    });
    expect(fallbackMeta.robots).toEqual({ index: false, follow: true });
    expect(String(fallbackMeta.description).length).toBeLessThanOrEqual(160);

    const customMeta = await generateGuideMetadata({
      params: Promise.resolve({ slug: "fragrance-oils" }),
    });
    expect(customMeta.robots).toEqual({ index: true, follow: true });

    const guideSitemapEntries = await sitemap({ id: Promise.resolve("guides") });
    const urls = guideSitemapEntries.map((e) => e.url);
    expect(urls).toContain("https://ekorabazaar.in/guides/fragrance-oils");
    expect(urls).not.toContain("https://ekorabazaar.in/guides/micas-pigments");
  });

  it("differentiates buyer /faq from seller /sell/faq and removes stale pre-launch claim", () => {
    const root = process.cwd();
    const faqFlags = fs.readFileSync(path.join(root, "src", "data", "faq-flags.ts"), "utf8");
    const buyerFaq = fs.readFileSync(path.join(root, "src", "app", "faq", "page.tsx"), "utf8");
    const sellFaq = fs.readFileSync(path.join(root, "src", "app", "sell", "faq", "page.tsx"), "utf8");

    expect(faqFlags).not.toContain("Not yet. We are currently in our pre-launch phase");
    expect(buyerFaq).toContain("Buyer & Wholesale Ordering FAQ");
    expect(sellFaq).toContain("Frequently Asked Questions — Sell on Ekora");
  });
});
