import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getAllGuideDefinitions, getGuidesDirectoryEntries } from "@/lib/guides";

describe("Internal linking & crawlable shop pagination", () => {
  const root = process.cwd();

  it("links every guide definition from sitemap/guides.xml on /guides index", () => {
    const guidesPage = fs.readFileSync(path.join(root, "src", "app", "guides", "page.tsx"), "utf8");
    expect(
      guidesPage.includes("getAllGuideDefinitions") ||
        guidesPage.includes("getGuidesDirectoryEntries"),
    ).toBe(true);
    const definitions = getAllGuideDefinitions();
    expect(definitions.length).toBeGreaterThanOrEqual(40);
    expect(getGuidesDirectoryEntries().length).toBe(definitions.length);
  });

  it("links /wholesale/* hubs from /sell/categories", () => {
    const sellCats = fs.readFileSync(
      path.join(root, "src", "app", "sell", "categories", "page.tsx"),
      "utf8",
    );
    expect(sellCats).toContain("/wholesale/${wholesaleSlug}");
    expect(sellCats).toContain("/shop?category=");
  });

  it("links public /store/[sellerId] storefronts from PDPs while excluding dev sellers", () => {
    const pdp = fs.readFileSync(
      path.join(root, "src", "app", "products", "[id]", "page.tsx"),
      "utf8",
    );
    expect(pdp).toContain("isNonPublicDevSeller");
    expect(pdp).toContain("/store/${productData.sellerId}");
  });

  it("provides crawlable <Link> pagination in ShopClient alongside infinite scroll", () => {
    const shopClient = fs.readFileSync(path.join(root, "src", "app", "shop", "ShopClient.tsx"), "utf8");
    expect(shopClient).toContain('aria-label="Catalog pagination"');
    expect(shopClient).toContain("buildShopPageHref");
    expect(shopClient).toContain('rel="prev"');
    expect(shopClient).toContain('rel="next"');
    expect(shopClient).toContain("setCurrentPage(initialPage)");
  });

  it("exposes policy, FAQ, classes, and core wholesale hubs from BuyerFooter", () => {
    const footer = fs.readFileSync(path.join(root, "src", "components", "BuyerFooter.tsx"), "utf8");
    for (const href of [
      "/faq",
      "/shipping-policy",
      "/classes",
      "/sell/categories",
      "/wholesale/fragrance-oils",
      "/wholesale/essential-oils",
      "/wholesale/artisan-soap-bases",
    ]) {
      expect(footer).toContain(`href="${href}"`);
    }
  });
});
