import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Accessibility landmarks, heading hierarchy, skip links, and UI overlap prevention", () => {
  const root = process.cwd();

  it("wraps HomepageClient in <main id='main-content'> and renders MakerNavigator H1 cleanly", () => {
    const src = fs.readFileSync(path.join(root, "src", "components", "HomepageClient.tsx"), "utf8");
    const makerSrc = fs.readFileSync(path.join(root, "src", "components", "MakerNavigator.tsx"), "utf8");
    expect(src).toContain('<main id="main-content">');
    expect(src).toContain("</main>");
    expect(makerSrc).toContain("<h1>What are you <em>making today?</em></h1>");
  });

  it("provides Skip to main content links and home logo link in BuyerNavbar and Navbar", () => {
    const buyerNav = fs.readFileSync(path.join(root, "src", "components", "BuyerNavbar.tsx"), "utf8");
    const sellNav = fs.readFileSync(path.join(root, "src", "components", "Navbar.tsx"), "utf8");
    expect(buyerNav).toContain('href="#main-content"');
    expect(buyerNav).toMatch(/<Link\s[^>]*href="\/"[\s\S]{0,350}<BrandLogo/);
    expect(sellNav).toContain('href="#main-content"');

    const carouselSrc = fs.readFileSync(path.join(root, "src", "components", "HeroShowcaseCarousel.tsx"), "utf8");
    expect(carouselSrc).toContain('aria-label="Previous slide"');
    expect(carouselSrc).toContain('aria-label="Next slide"');
    expect(carouselSrc).toContain('onEnded={goNext}');
  });

  it("keeps every BrandLogo and auth/admin brand mark linked directly to the main homepage (/)", () => {
    const brandTargets = [
      "src/components/BuyerNavbar.tsx",
      "src/components/Navbar.tsx",
      "src/components/BuyerFooter.tsx",
      "src/components/Footer.tsx",
      "src/app/cart/page.tsx",
      "src/app/checkout/page.tsx",
    ];
    for (const rel of brandTargets) {
      const src = fs.readFileSync(path.join(root, rel), "utf8");
      expect(src, `${rel} should wrap BrandLogo in <Link href="/">`).toMatch(
        /<Link\s[^>]*href="\/"[\s\S]{0,400}<BrandLogo/,
      );
    }

    const buyerNav = fs.readFileSync(path.join(root, "src/components/BuyerNavbar.tsx"), "utf8");
    expect(buyerNav).toContain('window.scrollTo({ top: 0, behavior: "instant" })');

    const adminLayout = fs.readFileSync(path.join(root, "src/app/admin/layout.tsx"), "utf8");
    expect(adminLayout).toMatch(/<Link\s[^>]*href="\/"[^>]*>\s*Ekora Admin\s*<\/Link>/);
  });

  it("avoids duplicate <header> landmark inside formulation article and <object> button-in-link in ShopClient", () => {
    const formulationSrc = fs.readFileSync(
      path.join(root, "src", "app", "formulations", "[slug]", "page.tsx"),
      "utf8",
    );
    expect(formulationSrc).not.toContain('<header className="mb-8 text-center">');

    const shopClientSrc = fs.readFileSync(path.join(root, "src", "app", "shop", "ShopClient.tsx"), "utf8");
    expect(shopClientSrc).not.toContain("<object>");
    expect(shopClientSrc).not.toContain("</object>");
  });

  it("eliminates H4 heading skips and unaligned LinkedIn/start-selling URLs in footers and PDPs", () => {
    const buyerFooter = fs.readFileSync(path.join(root, "src", "components", "BuyerFooter.tsx"), "utf8");
    const sellFooter = fs.readFileSync(path.join(root, "src", "components", "Footer.tsx"), "utf8");
    const pdp = fs.readFileSync(path.join(root, "src", "app", "products", "[id]", "page.tsx"), "utf8");

    expect(buyerFooter).not.toContain("<h4");
    expect(sellFooter).not.toContain("<h4");
    expect(buyerFooter).toContain("https://www.linkedin.com/company/ekorabazaar");
    expect(sellFooter).toContain("https://www.linkedin.com/company/ekorabazaar");
    expect(sellFooter).not.toContain('href="/sell/start-selling"');
    expect(pdp).not.toContain('<h3 className="font-serif text-lg font-bold text-stone-900">');
  });

  it("positions CookieConsent bottom-left with an Essential Only dismiss action so it never overlaps WhatsAppButton", () => {
    const cookieSrc = fs.readFileSync(path.join(root, "src", "components", "CookieConsent.tsx"), "utf8");
    expect(cookieSrc).toContain("Essential Only");
    expect(cookieSrc).toContain("md:right-auto");
    expect(cookieSrc).toContain("Accept All");
  });
});
