import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isIndexableStorefront, isNonPublicDevSeller } from "@/lib/storefront-visibility";
import productsData from "@/lib/data/products.json";

describe("Storefront de-indexing and product image integrity", () => {
  it("excludes dev and test storefronts from indexing and sitemaps", () => {
    expect(
      isNonPublicDevSeller({
        sellerId: "EKO-SELL-000001",
        brandName: "Ekora Official Development",
      }),
    ).toBe(true);
    expect(
      isIndexableStorefront({
        sellerId: "EKO-SELL-000001",
        brandName: "Ekora Official Development",
        accountStatus: "ACTIVE",
        publishedProductCount: 67,
      }),
    ).toBe(false);

    expect(
      isIndexableStorefront({
        sellerId: "EKO-TEST-1787201312739",
        brandName: "Test Seller Brand",
        accountStatus: "ACTIVE",
        publishedProductCount: 5,
      }),
    ).toBe(false);

    expect(
      isIndexableStorefront({
        sellerId: "EKO-OFFICIAL-01",
        brandName: "Ekora Official Supplier",
        accountStatus: "ACTIVE",
        publishedProductCount: 94,
      }),
    ).toBe(true);
  });

  it("wires storefront-visibility rules into sitemap.ts and store/[sellerId]/page.tsx", () => {
    const root = process.cwd();
    const sitemapSource = fs.readFileSync(path.join(root, "src", "app", "sitemap.ts"), "utf8");
    const storeSource = fs.readFileSync(path.join(root, "src", "app", "store", "[sellerId]", "page.tsx"), "utf8");
    expect(sitemapSource).toContain("isIndexableStorefront");
    expect(storeSource).toContain("isNonPublicDevSeller");
    expect(storeSource).toContain("isIndexableStorefront");
    expect(storeSource).toContain("follow: !isDevSeller");
  });

  it("verifies every local product image in products.json exists under public/", () => {
    const publicDir = path.join(process.cwd(), "public");
    const missing: Array<{ id: string | number; src: string }> = [];

    for (const product of productsData as Array<{
      id: string | number;
      image?: string;
      images?: string[];
      variants?: Array<{ image?: string }>;
    }>) {
      const refs = [
        product.image,
        ...(Array.isArray(product.images) ? product.images : []),
        ...((product.variants ?? []).map((v) => v.image)),
      ].filter((src): src is string => Boolean(src && src.startsWith("/")));

      for (const src of refs) {
        const relativePath = decodeURIComponent(src.split("?")[0]).replace(/^\/+/, "");
        if (!fs.existsSync(path.join(publicDir, relativePath))) {
          missing.push({ id: product.id, src });
        }
      }
    }

    expect(missing).toEqual([]);
  });

  it("keeps priority LCP product images visible before JS onLoad hydration", () => {
    const clientSource = fs.readFileSync(
      path.join(process.cwd(), "src", "components", "ProductImageClient.tsx"),
      "utf8",
    );
    expect(clientSource).toContain('priority || isLoaded ? "opacity-100" : "opacity-0"');
  });
});
