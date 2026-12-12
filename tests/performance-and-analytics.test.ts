import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { shouldBypassImageOptimizer } from "@/lib/image-optimization";

describe("Performance, image optimization, and broken analytics removal", () => {
  const root = process.cwd();

  it("removes @vercel/analytics script injection from root layout so Railway never throws 404 MIME errors", () => {
    const layoutSrc = fs.readFileSync(path.join(root, "src", "app", "layout.tsx"), "utf8");
    expect(layoutSrc).not.toContain("@vercel/analytics/next");
    expect(layoutSrc).not.toContain("<Analytics");
  });

  it("checks session via /api/auth/me before calling /api/cart in CartIcon and MiniCartDrawer", () => {
    const cartIconSrc = fs.readFileSync(path.join(root, "src", "components", "CartIcon.tsx"), "utf8");
    const drawerSrc = fs.readFileSync(path.join(root, "src", "components", "MiniCartDrawer.tsx"), "utf8");
    expect(cartIconSrc).toContain("/api/auth/me");
    expect(drawerSrc).toContain("/api/auth/me");
  });

  it("enables Next/Image optimization for configured remotePatterns while bypassing unconfigured origins", () => {
    expect(shouldBypassImageOptimizer("/images/products/perfume-base-liquid.jpg")).toBe(false);
    expect(shouldBypassImageOptimizer("https://cdn.shopify.com/s/files/1/0643/example.jpg")).toBe(false);
    expect(shouldBypassImageOptimizer("https://matinimpex.com/cdn/shop/files/example.jpg")).toBe(false);
    expect(shouldBypassImageOptimizer("https://soapytwist.com/wp-content/uploads/example.jpg")).toBe(false);
    expect(shouldBypassImageOptimizer("https://jindeal.com/wp-content/uploads/example.jpg")).toBe(false);
    expect(shouldBypassImageOptimizer("https://5.imimg.com/data5/example.jpg")).toBe(false);
    expect(shouldBypassImageOptimizer("https://ekorabazaar.in/og-image.jpg")).toBe(false);

    expect(shouldBypassImageOptimizer("https://untrusted-thirdparty.example.com/img.png")).toBe(true);
    expect(shouldBypassImageOptimizer("data:image/png;base64,abc")).toBe(true);
    expect(shouldBypassImageOptimizer("")).toBe(true);

    const picSrc = fs.readFileSync(path.join(root, "src", "components", "ProductImageClient.tsx"), "utf8");
    expect(picSrc).toContain("shouldBypassImageOptimizer");
  });

  it("configures static media Cache-Control headers in next.config.ts and ISR revalidate on product pages", async () => {
    const headersFn = nextConfig.headers;
    expect(typeof headersFn).toBe("function");
    const rules = headersFn ? await headersFn() : [];
    const imageRule = rules.find((r) => r.source === "/images/:path*");
    expect(imageRule?.headers.some((h) => h.key === "Cache-Control" && h.value.includes("max-age=86400"))).toBe(true);

    const pdpSrc = fs.readFileSync(path.join(root, "src", "app", "products", "[id]", "page.tsx"), "utf8");
    expect(pdpSrc).toContain("export const revalidate = 1800;");

    const imageConfig = (nextConfig as any).images;
    const expConfig = (nextConfig as any).experimental;
    expect(imageConfig.formats).toEqual(["image/webp"]);
    expect(imageConfig.qualities).toEqual([75, 80, 85, 90, 95]);
    expect(expConfig.imgOptConcurrency).toBe(1);
    expect(expConfig.imgOptOperationCache).toBe(false);
    expect((nextConfig as any).cacheMaxMemorySize).toBe(10 * 1024 * 1024);
  });
});

describe("Image URL normalization & memory monitoring safeguards", () => {
  it("normalizes local image filenames containing spaces and ampersands idempotently", async () => {
    const { normalizeImageSrc } = await import("../src/lib/image-optimization");
    const encoded = normalizeImageSrc("/images/products/Honey & Milk.webp");
    expect(encoded).toBe("/images/products/Honey%20%26%20Milk.webp");
    expect(normalizeImageSrc(encoded)).toBe("/images/products/Honey%20%26%20Milk.webp");
    expect(normalizeImageSrc("https://cdn.shopify.com/test.jpg")).toBe("https://cdn.shopify.com/test.jpg");
    expect(normalizeImageSrc("")).toBe("/og-image.jpg");
  });

  it("reports process memory, catalog cache telemetry, and sharp concurrency limits", async () => {
    const { getMemorySnapshot, configureSharpMemoryLimits } = await import("../src/lib/memory-monitor");
    await configureSharpMemoryLimits();
    const snap = await getMemorySnapshot();
    expect(snap.memoryMB.rss).toBeGreaterThan(0);
    expect(snap.memoryMB.heapUsed).toBeGreaterThan(0);
    expect(snap.caches).toHaveProperty("mergedCatalogItems");
    expect(snap.caches).toHaveProperty("searchVocabWords");
    if (snap.sharp) {
      expect(snap.sharp.concurrency).toBe(1);
      const cacheInfo = snap.sharp.cache as { memory?: { max?: number } } | undefined;
      expect(cacheInfo?.memory?.max).toBe(0);
    }
  });
});
