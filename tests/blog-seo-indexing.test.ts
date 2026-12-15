import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  extractBlogFaqs,
  extractToc,
  getAllPosts,
  getPostBySlug,
  getRelatedPosts,
  markdownToHtml,
} from "@/lib/blog";
import { metadata as blogIndexMetadata } from "@/app/blog/page";
import { generateMetadata as generateArticleMetadata } from "@/app/blog/[slug]/page";
import sitemap from "@/app/sitemap";

describe("Blog SEO, Indexing, Structured Data, and Markdown Quality", () => {
  const posts = getAllPosts();

  it("discovers all 127 published articles and excludes drafts", () => {
    expect(posts.length).toBe(127);
    const slugs = new Set(posts.map((p) => p.slug));
    expect(slugs.has("cosmetic-preservatives-guide")).toBe(false);
    expect(slugs.has("skincare-base-formulation")).toBe(false);
  });

  it("ensures every published article has a unique title, unique <=160 char description, and genuine publishedAt date", () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const post of posts) {
      const { title, description, publishedAt, updatedAt } = post.frontmatter;
      expect(title.trim().length).toBeGreaterThan(15);
      expect(description.trim().length).toBeGreaterThan(40);
      expect(description.trim().length).toBeLessThanOrEqual(160);
      expect(titles.has(title), `Duplicate blog title: ${title}`).toBe(false);
      expect(descriptions.has(description), `Duplicate blog description: ${description}`).toBe(false);
      titles.add(title);
      descriptions.add(description);

      expect(publishedAt).toBeTruthy();
      expect(Number.isNaN(Date.parse(publishedAt))).toBe(false);
      if (updatedAt) {
        expect(Number.isNaN(Date.parse(updatedAt))).toBe(false);
      }
    }
  });

  it("configures /blog index metadata with self-canonical, clean title, robots indexable, and Twitter card", () => {
    expect(String(blogIndexMetadata.title)).not.toContain("|");
    expect(blogIndexMetadata.alternates?.canonical).toBe("https://ekorabazaar.in/blog");
    expect(blogIndexMetadata.robots).toEqual({ index: true, follow: true });
    expect(String(blogIndexMetadata.description).length).toBeLessThanOrEqual(160);
    expect((blogIndexMetadata.twitter as { title?: string })?.title).toBe(
      String(blogIndexMetadata.title),
    );
  });

  it("generates indexable canonical metadata for published articles and noindex for drafts", async () => {
    const sample = posts[0];
    const meta = await generateArticleMetadata({
      params: Promise.resolve({ slug: sample.slug }),
    });
    expect(meta.alternates?.canonical).toBe(`https://ekorabazaar.in/blog/${sample.slug}`);
    expect(meta.robots).toEqual({ index: true, follow: true });
    expect((meta.twitter as { title?: string })?.title).toBe(sample.frontmatter.title);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);

    const draftPost = getPostBySlug("cosmetic-preservatives-guide");
    expect(draftPost?.frontmatter.draft).toBe(true);
    const draftMeta = await generateArticleMetadata({
      params: Promise.resolve({ slug: "cosmetic-preservatives-guide" }),
    });
    expect(draftMeta.robots).toEqual({ index: false, follow: false });
  });

  it("includes /blog and all 127 published articles in XML sitemaps with genuine lastModified dates", async () => {
    const staticEntries = await sitemap({ id: Promise.resolve("static") });
    const blogStaticEntry = staticEntries.find((e) => e.url === "https://ekorabazaar.in/blog");
    expect(blogStaticEntry).toBeDefined();
    expect(blogStaticEntry?.lastModified).toBeInstanceOf(Date);

    const blogEntries = await sitemap({ id: Promise.resolve("blog") });
    expect(blogEntries.length).toBe(posts.length);

    const todayDateStr = new Date().toISOString().slice(0, 10);
    for (const entry of blogEntries) {
      expect(entry.url.startsWith("https://ekorabazaar.in/blog/")).toBe(true);
      expect(entry.lastModified).toBeInstanceOf(Date);
      const iso = (entry.lastModified as Date).toISOString();
      expect(iso.slice(0, 10)).not.toBe(todayDateStr);
    }
  });

  it("permits /blog crawling in public/robots.txt and lists sitemap_index.xml", () => {
    const robots = fs.readFileSync(path.join(process.cwd(), "public", "robots.txt"), "utf8");
    expect(robots).toContain("Allow: /");
    expect(robots).not.toContain("Disallow: /blog");
    expect(robots).toContain("Sitemap: https://ekorabazaar.in/sitemap_index.xml");
  });

  it("renders CRLF markdown, blockquotes, grouped lists, and strips backtick-wrapped VERIFY comments cleanly", () => {
    const md =
      "# Title\r\n\r\nIntro sentence. `<!-- VERIFY: hidden note -->`\r\n\r\n> **Safety Warning:** Stay safe.\r\n\r\n## Steps\r\n\r\nObserve:\r\n- First\r\n- Second\r\n\r\n1. One\r\n2. Two\r\n";
    const html = markdownToHtml(md);

    expect(html).not.toContain("<h1>");
    expect(html).not.toContain("VERIFY");
    expect(html).not.toContain("``");
    expect(html).toContain("<blockquote><p><strong>Safety Warning:</strong> Stay safe.</p></blockquote>");
    expect(html).toContain("<ul><li>First</li><li>Second</li></ul>");
    expect(html).toContain("<ol><li>One</li><li>Two</li></ol>");
    expect(html).not.toContain("<p>Observe: <ul>");

    const toc = extractToc(md);
    expect(toc).toEqual([{ level: 2, text: "Steps", id: "steps" }]);
  });

  it("renders zero stray double-backticks or raw > blockquotes across all 127 published articles", () => {
    for (const post of posts) {
      const html = markdownToHtml(post.content);
      expect(html, `Stray backticks in ${post.slug}`).not.toContain("``");
      expect(html, `Unconverted blockquote in ${post.slug}`).not.toContain("<p>&gt;");
      expect(html, `Unconverted blockquote in ${post.slug}`).not.toContain("<p>>");
      const faqs = extractBlogFaqs(post.content);
      for (const f of faqs) {
        expect(f.question.length).toBeGreaterThan(0);
        expect(f.answer.length).toBeGreaterThan(0);
      }
    }
  });

  it("provides deterministic related articles and homepage/navbar crawl links to /blog", () => {
    const sample = getPostBySlug("wick-sizing-guide")!;
    const related = getRelatedPosts(sample, 4);
    expect(related.length).toBe(4);
    expect(related.every((r) => r.slug !== sample.slug)).toBe(true);

    const navbarSrc = fs.readFileSync(path.join(process.cwd(), "src", "components", "BuyerNavbar.tsx"), "utf8");
    const homepageSrc = fs.readFileSync(path.join(process.cwd(), "src", "components", "HomepageClient.tsx"), "utf8");
    expect(navbarSrc).toContain('href="/blog"');
    expect(homepageSrc).toContain('href="/blog"');
  });
});
