import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { metadata as homeMetadata } from "@/app/page";
import { metadata as aboutMetadata } from "@/app/about/page";
import { metadata as contactMetadata } from "@/app/contact/page";
import { metadata as privacyMetadata } from "@/app/privacy/page";
import { metadata as refundMetadata } from "@/app/refund-policy/page";
import { metadata as shippingMetadata } from "@/app/shipping-policy/page";
import { metadata as termsMetadata } from "@/app/terms/page";
import { metadata as formulationsMetadata } from "@/app/formulations/page";
import { metadata as blogMetadata } from "@/app/blog/page";
import { metadata as guidesMetadata } from "@/app/guides/page";
import { metadata as calcMetadata } from "@/app/tools/fragrance-load-calculator/page";
import { metadata as shopLayoutMetadata } from "@/app/shop/layout";
import { metadata as sellCategoriesMetadata } from "@/app/sell/categories/page";
import { metadata as loginMetadata } from "@/app/login/layout";
import { metadata as signupMetadata } from "@/app/signup/layout";
import { metadata as checkoutSuccessMetadata } from "@/app/checkout/success/layout";

describe("Metadata, OG images, canonical/hreflang scoping, and schema deduplication", () => {
  const root = process.cwd();

  it("moves homepage canonical and hreflang out of root layout onto src/app/page.tsx", () => {
    const layoutSrc = fs.readFileSync(path.join(root, "src", "app", "layout.tsx"), "utf8");
    const pageSrc = fs.readFileSync(path.join(root, "src", "app", "page.tsx"), "utf8");

    expect(layoutSrc).not.toContain("canonical: BASE_URL");
    expect(layoutSrc).not.toContain('"en-IN": BASE_URL');
    expect(homeMetadata.alternates?.canonical).toBe("https://ekorabazaar.in");
    expect(homeMetadata.alternates?.languages).toEqual({ "en-IN": "https://ekorabazaar.in" });

    // Homepage must not re-emit duplicate WebSite/Organization schema already in layout.tsx
    expect(pageSrc).not.toContain("const websiteSchema");
    expect(pageSrc).not.toContain("const organizationSchema");
  });

  it("ensures all key public routes include openGraph.images and concise <=160-char descriptions", () => {
    const publicMetas = [
      homeMetadata,
      aboutMetadata,
      contactMetadata,
      privacyMetadata,
      refundMetadata,
      shippingMetadata,
      termsMetadata,
      formulationsMetadata,
      blogMetadata,
      guidesMetadata,
      calcMetadata,
      shopLayoutMetadata,
      sellCategoriesMetadata,
    ];

    for (const meta of publicMetas) {
      if (meta.description) {
        expect(String(meta.description).length).toBeLessThanOrEqual(160);
      }
      if (meta.openGraph) {
        const imgs = (meta.openGraph as { images?: unknown[] }).images;
        expect(Array.isArray(imgs) && imgs.length > 0).toBe(true);
      }
    }
  });

  it("prevents title double-branding and removes duplicate H1/BreadcrumbList on /shop", () => {
    expect(String(loginMetadata.title)).not.toContain("| Ekora");
    expect(String(signupMetadata.title)).not.toContain("| Ekora");
    expect(String(checkoutSuccessMetadata.title)).not.toContain("| Ekora");

    const shopPageSrc = fs.readFileSync(path.join(root, "src", "app", "shop", "page.tsx"), "utf8");
    expect(shopPageSrc).not.toContain("Ekora Wholesale");
    expect(shopPageSrc).not.toContain('<h1 className="sr-only">');
    expect(shopPageSrc).not.toContain("generateBreadcrumbSchema");

    const classesSrc = fs.readFileSync(path.join(root, "src", "app", "classes", "page.tsx"), "utf8");
    const termsSrc = fs.readFileSync(path.join(root, "src", "app", "terms", "page.tsx"), "utf8");
    expect(classesSrc).not.toContain("www.ekorabazaar");
    expect(termsSrc).not.toContain("www.ekorabazaar");
  });
});
