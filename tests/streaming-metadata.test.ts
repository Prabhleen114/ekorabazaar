import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("Streaming metadata and soft-404 prevention", () => {
  it("disables streaming metadata for link-preview/legacy crawlers while streaming SSR for modern crawlers", () => {
    expect(nextConfig.htmlLimitedBots).toBeInstanceOf(RegExp);
    const pattern = nextConfig.htmlLimitedBots as RegExp;
    expect(pattern.test("facebookexternalhit/1.1")).toBe(true);
    expect(pattern.test("WhatsApp/2.24")).toBe(true);
    expect(pattern.test("LinkedInBot/1.0")).toBe(true);
    expect(pattern.test("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")).toBe(false);
  });

  it("removes route-level loading.tsx boundaries on /products/[id] and /shop so 404/metadata never flush prematurely", () => {
    const root = process.cwd();
    expect(fs.existsSync(path.join(root, "src", "app", "products", "[id]", "loading.tsx"))).toBe(false);
    expect(fs.existsSync(path.join(root, "src", "app", "shop", "loading.tsx"))).toBe(false);
  });
});
