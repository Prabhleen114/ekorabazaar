import fs from "fs";
import path from "path";

export interface BlogFrontmatter {
  title: string;
  description: string;
  publishedAt: string; // ISO date string
  updatedAt?: string;
  author: string;
  reviewedBy?: string;
  domain?: string;
  level?: "Beginner" | "Intermediate" | "Expert";
  topicNumber?: number;
  tags: string[]; // category labels from ALL_CATEGORIES used for RelatedProducts
  readingTimeMinutes: number;
  featuredImage?: string;
  draft?: boolean;
}

export interface BlogPost {
  slug: string;
  frontmatter: BlogFrontmatter;
  content: string; // Raw markdown
}

const BLOG_DIR = path.join(process.cwd(), "content/blog");

/**
 * Parse a simple frontmatter block from a markdown file.
 * Format: lines between --- markers at top of file.
 */
function parseFrontmatter(raw: string): { frontmatter: BlogFrontmatter; content: string } {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  if (lines[0].trim() !== "---") {
    throw new Error("No frontmatter found");
  }

  const endIdx = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (endIdx === -1) throw new Error("Unclosed frontmatter");

  const fmLines = lines.slice(1, endIdx);
  const content = lines.slice(endIdx + 1).join("\n").trim();

  const fm: Record<string, any> = {};
  for (const line of fmLines) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    let val: any = line.slice(colonIdx + 1).trim();

    // Handle arrays: "- item" style or inline [a, b]
    if (val.startsWith("[")) {
      val = val
        .slice(1, -1)
        .split(",")
        .map((s: string) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    } else if (val === "" || val === undefined) {
      // Multi-line array handled below
    } else {
      val = val.replace(/^["']|["']$/g, "").replace(/\\"/g, '"');
    }

    fm[key] = val;
  }

  // Handle YAML list values (lines starting with "  - ")
  let currentKey: string | null = null;
  const arrayAccumulator: Record<string, string[]> = {};
  for (const line of fmLines) {
    if (/^\S/.test(line) && line.includes(":")) {
      currentKey = line.slice(0, line.indexOf(":")).trim();
    } else if (currentKey && /^\s+-\s+/.test(line)) {
      if (!arrayAccumulator[currentKey]) arrayAccumulator[currentKey] = [];
      arrayAccumulator[currentKey].push(
        line.replace(/^\s+-\s+/, "").trim().replace(/^["']|["']$/g, "").replace(/\\"/g, '"')
      );
    }
  }
  for (const [k, v] of Object.entries(arrayAccumulator)) {
    fm[k] = v;
  }

  const rawLevel = String(fm.level || "").trim();
  const level =
    rawLevel === "Beginner" || rawLevel === "Intermediate" || rawLevel === "Expert"
      ? rawLevel
      : undefined;

  const rawFeaturedImage = String(fm.featuredImage || fm.featured_image || "").trim();

  return {
    frontmatter: {
      title: fm.title || "",
      description: fm.description || "",
      publishedAt: String(fm.publishedAt || fm.published_at || "").trim(),
      updatedAt: fm.updatedAt || fm.updated_at ? String(fm.updatedAt || fm.updated_at).trim() : undefined,
      author: fm.author || "Ekora Bazaar Editorial Team",
      reviewedBy: fm.reviewedBy || fm.reviewed_by,
      domain: fm.domain,
      level,
      topicNumber: fm.topicNumber ? parseInt(fm.topicNumber, 10) : undefined,
      tags: Array.isArray(fm.tags) ? fm.tags : (fm.tags ? [fm.tags] : []),
      readingTimeMinutes: parseInt(fm.readingTimeMinutes || fm.reading_time || "5", 10),
      featuredImage: rawFeaturedImage || undefined,
      draft: fm.draft === "true" || fm.draft === true,
    },
    content,
  };
}

function safeTimestamp(iso: string | undefined): number {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
}

export function getAllPosts(includeDrafts = false): BlogPost[] {
  if (!fs.existsSync(BLOG_DIR)) return [];

  const files = fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith(".md"));
  const posts = files
    .map((file): BlogPost | null => {
      const slug = file.replace(/\.md$/, "");
      try {
        const raw = fs.readFileSync(path.join(BLOG_DIR, file), "utf-8");
        const { frontmatter, content } = parseFrontmatter(raw);
        if (!includeDrafts && frontmatter.draft) {
          return null;
        }
        return { slug, frontmatter, content };
      } catch {
        console.warn(`Failed to parse blog post: ${file}`);
        return null;
      }
    })
    .filter((p): p is BlogPost => p !== null)
    .sort(
      (a, b) =>
        safeTimestamp(b.frontmatter.publishedAt) -
        safeTimestamp(a.frontmatter.publishedAt)
    );

  return posts;
}

export function getPostBySlug(slug: string): BlogPost | null {
  const filePath = path.join(BLOG_DIR, `${slug}.md`);
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const { frontmatter, content } = parseFrontmatter(raw);
    return { slug, frontmatter, content };
  } catch {
    return null;
  }
}

/**
 * Convert markdown to HTML — minimal implementation with no extra deps.
 * Handles: headings (with anchor IDs for TOC), tables, blockquotes, lists, bold, italic, code, images, links, paragraphs.
 * Strips HTML comments (including backtick-wrapped verification markers) so internal notes are never rendered.
 */
export function markdownToHtml(md: string): string {
  const headingId = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const formatInline = (input: string): string => {
    const codeTokens: string[] = [];
    let result = input.replace(/`([^`]+)`/g, (_, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code>${code}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });

    // Images before links so ![alt](src) is not misparsed as !<a href="...">
    result = result.replace(
      /!\[([^\]]*)\]\(([^)]+)\)/g,
      (_, alt, src) => `<img src="${src.trim()}" alt="${alt.trim()}" loading="lazy" />`
    );
    result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
    result = result.replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>");
    result = result.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    result = result.replace(/\*(.+?)\*/g, "<em>$1</em>");

    result = result.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)] || "");
    return result;
  };

  // Normalize CRLF, strip backtick-wrapped and bare HTML verification comments, drop top-level H1
  const cleaned = md
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/`<!--[\s\S]*?-->`/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/[ \t]+(\n)/g, "$1")
    .replace(/^# .+\n*/m, "")
    .trim();

  const lines = cleaned.split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown table
    if (
      trimmed.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => formatInline(cell.trim()));

      const headers = parseRow(lines[i]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseRow(lines[i]));
        i++;
      }

      const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
        .join("")}</tbody>`;
      out.push(`<div class="overflow-x-auto my-6"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Headings
    const h4Match = trimmed.match(/^#### (.+)$/);
    if (h4Match) {
      out.push(`<h4>${formatInline(h4Match[1].trim())}</h4>`);
      i++;
      continue;
    }
    const h3Match = trimmed.match(/^### (.+)$/);
    if (h3Match) {
      const text = h3Match[1].trim();
      out.push(`<h3 id="${headingId(text)}">${formatInline(text)}</h3>`);
      i++;
      continue;
    }
    const h2Match = trimmed.match(/^## (.+)$/);
    if (h2Match) {
      const text = h2Match[1].trim();
      out.push(`<h2 id="${headingId(text)}">${formatInline(text)}</h2>`);
      i++;
      continue;
    }
    const h1Match = trimmed.match(/^# (.+)$/);
    if (h1Match) {
      const text = h1Match[1].trim();
      out.push(`<h2 id="${headingId(text)}">${formatInline(text)}</h2>`);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(?:-{3,}|\*{3,})$/.test(trimmed)) {
      out.push("<hr />");
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      const quoteText = quoteLines.filter(Boolean).join(" ");
      if (quoteText) {
        out.push(`<blockquote><p>${formatInline(quoteText)}</p></blockquote>`);
      }
      continue;
    }

    // Unordered list (including task checkboxes and 2+ space indented continuations)
    if (/^[-*] /.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (/^[-*] /.test(curTrim)) {
          let itemText = curTrim.replace(/^[-*] /, "");
          itemText = itemText.replace(/^\[[ xX]\]\s+/, "");
          items.push(itemText);
          i++;
        } else if (/^\s+[-*] /.test(cur)) {
          // Nested bullet folded cleanly as sub-text to keep valid list HTML
          const subText = curTrim.replace(/^[-*] /, "");
          if (items.length > 0) {
            items[items.length - 1] += ` — ${subText}`;
          }
          i++;
        } else {
          break;
        }
      }
      out.push(`<ul>${items.map((t) => `<li>${formatInline(t)}</li>`).join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\. /.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (/^\d+\. /.test(curTrim)) {
          items.push(curTrim.replace(/^\d+\. /, ""));
          i++;
        } else if (/^\s+[-*\d+\.] /.test(cur)) {
          const subText = curTrim.replace(/^(?:[-*]|\d+\.) /, "");
          if (items.length > 0) {
            items[items.length - 1] += ` (${subText})`;
          }
          i++;
        } else {
          break;
        }
      }
      out.push(`<ol>${items.map((t) => `<li>${formatInline(t)}</li>`).join("")}</ol>`);
      continue;
    }

    // Paragraph — stop before headings, lists, blockquotes, tables, or blank lines
    const paraLines: string[] = [];
    while (i < lines.length) {
      const curTrim = lines[i].trim();
      if (
        !curTrim ||
        /^#{1,4} /.test(curTrim) ||
        curTrim.startsWith(">") ||
        /^[-*] /.test(curTrim) ||
        /^\d+\. /.test(curTrim) ||
        /^(?:-{3,}|\*{3,})$/.test(curTrim) ||
        (curTrim.startsWith("|") &&
          i + 1 < lines.length &&
          /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim()))
      ) {
        break;
      }
      paraLines.push(curTrim);
      i++;
    }
    const paraText = paraLines.join(" ").trim();
    if (paraText) {
      out.push(`<p>${formatInline(paraText)}</p>`);
    }
  }

  return out.join("\n");
}

/**
 * Extract h2/h3 headings from markdown for table of contents.
 */
export function extractToc(md: string): Array<{ level: 2 | 3; text: string; id: string }> {
  const lines = md.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  return lines
    .filter((l) => /^#{2,3} /.test(l))
    .map((l) => {
      const level = l.startsWith("### ") ? 3 : 2;
      const text = l.replace(/^#{2,3} /, "").trim();
      const id = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      return { level, text, id };
    });
}

export function inferBlogDomain(post: Pick<BlogPost, "slug" | "frontmatter">): string {
  if (post.frontmatter.domain) return post.frontmatter.domain;
  const text = `${post.slug} ${post.frontmatter.title} ${post.frontmatter.tags.join(" ")}`.toLowerCase();
  if (text.includes("candle") || text.includes("wax") || text.includes("wick")) return "candle";
  if (text.includes("soap") || text.includes("botanical") || text.includes("lye")) return "soap";
  if (
    text.includes("perfume") ||
    text.includes("fragrance") ||
    text.includes("essential") ||
    text.includes("ifra") ||
    text.includes("attar")
  ) {
    return "perfume-attar";
  }
  if (text.includes("shampoo") || text.includes("hair")) return "shampoo-base";
  return "other";
}

/**
 * Deterministically find related published posts in the same domain/tag cluster.
 */
export function getRelatedPosts(currentPost: BlogPost, limit = 4): BlogPost[] {
  const currentDomain = inferBlogDomain(currentPost);
  const currentTags = new Set(currentPost.frontmatter.tags.map((t) => t.toLowerCase()));
  const all = getAllPosts().filter((p) => p.slug !== currentPost.slug);

  return all
    .map((candidate) => {
      let score = 0;
      if (inferBlogDomain(candidate) === currentDomain) score += 10;
      for (const tag of candidate.frontmatter.tags) {
        if (currentTags.has(tag.toLowerCase())) score += 4;
      }
      if (candidate.frontmatter.level && candidate.frontmatter.level === currentPost.frontmatter.level) {
        score += 1;
      }
      return { candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.candidate.slug.localeCompare(b.candidate.slug))
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

/**
 * Find blog posts related to a category label or tag.
 */
export function getPostsByCategory(categoryOrTag: string): BlogPost[] {
  const all = getAllPosts();
  if (!categoryOrTag) return all.slice(0, 3);
  const target = categoryOrTag.toLowerCase().trim();
  const matched = all.filter((p) =>
    p.frontmatter.tags.some(
      (t) =>
        t.toLowerCase().includes(target) ||
        target.includes(t.toLowerCase())
    )
  );
  return matched.length > 0 ? matched : all.slice(0, 3);
}

/**
 * Extract FAQ question/answer pairs from "## Frequently Asked Questions" markdown sections
 * so BlogArticlePage can emit FAQPage JSON-LD for AEO/GEO without duplicating markup.
 */
export function extractBlogFaqs(md: string): Array<{ question: string; answer: string }> {
  const normalized = md.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const faqSectionMatch = normalized.match(/## Frequently Asked Questions\s*([\s\S]*?)(?=\n## |$)/i);
  if (!faqSectionMatch) return [];

  const section = faqSectionMatch[1].trim();
  if (!section) return [];

  return section
    .split(/(?=^### )/m)
    .map((block) => {
      const lines = block.trim().split("\n");
      const question = (lines[0] || "").replace(/^###\s+(?:\d+\.\s*)?/, "").trim();
      const answer = lines
        .slice(1)
        .join(" ")
        .replace(/`<!--[\s\S]*?-->`/g, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\s+/g, " ")
        .trim();
      return { question, answer };
    })
    .filter((item) => item.question.length > 0 && item.answer.length > 0);
}

