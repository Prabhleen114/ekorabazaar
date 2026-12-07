import fs from "fs";
import path from "path";
import { markdownToHtml, extractToc } from "@/lib/blog";
import {
  getAllWholesaleDefinitions,
  resolveWholesaleCategoryBySlug,
  WholesaleCategoryDefinition,
} from "@/lib/fragrance-collections";
import type { FaqItem } from "@/lib/faqs";
import {
  GUIDE_DOMAIN_MAP,
  type GuideCardEntry,
  type GuideDomainId,
  type TopicBankLink,
} from "@/lib/guide-domains";

const GUIDES_DIR = path.join(process.cwd(), "content/guides");

export interface GuideFrontmatter {
  title: string;
  metaTitle: string;
  metaDescription: string;
  category: string;
  slug: string;
  wholesaleSlug: string;
  publishedAt: string;
  updatedAt?: string;
  readingTimeMinutes: number;
}

export interface ParsedGuide {
  slug: string;
  frontmatter: GuideFrontmatter;
  quickAnswerHtml: string;
  mainHtml: string;
  ctaHtml: string;
  faqs: FaqItem[];
  toc: Array<{ level: 2 | 3; text: string; id: string }>;
}

export interface GuideDefinition extends WholesaleCategoryDefinition {
  wholesaleSlug?: string;
}

export const EDITORIAL_EXTRA_GUIDES: GuideDefinition[] = [
  {
    slug: "candle-making-supplies",
    label: "Candle Making Supplies",
    id: "Candle Making Supplies",
    wholesaleSlug: "candle-waxes-additives",
  },
];

export function getAllGuideDefinitions(): GuideDefinition[] {
  const base = getAllWholesaleDefinitions();
  const seen = new Set(base.map((b) => b.slug));
  const merged: GuideDefinition[] = [...base];
  for (const extra of EDITORIAL_EXTRA_GUIDES) {
    if (!seen.has(extra.slug)) {
      seen.add(extra.slug);
      merged.push(extra);
    }
  }
  return merged;
}

export function resolveGuideDefinitionBySlug(slug: string): GuideDefinition | undefined {
  const extra = EDITORIAL_EXTRA_GUIDES.find((g) => g.slug === slug);
  if (extra) return extra;
  return resolveWholesaleCategoryBySlug(slug);
}

function parseGuideFrontmatter(raw: string): { frontmatter: GuideFrontmatter; body: string } {
  const lines = raw.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") {
    throw new Error("Missing frontmatter");
  }
  const endIdx = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (endIdx === -1) {
    throw new Error("Unclosed frontmatter");
  }

  const fm: Record<string, string> = {};
  for (const line of lines.slice(1, endIdx)) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, "");
    fm[key] = val;
  }

  return {
    frontmatter: {
      title: fm.title || "",
      metaTitle: fm.metaTitle || fm.title || "",
      metaDescription: fm.metaDescription || "",
      category: fm.category || "",
      slug: fm.slug || "",
      wholesaleSlug: fm.wholesaleSlug || fm.slug || "",
      publishedAt: fm.publishedAt || new Date().toISOString(),
      updatedAt: fm.updatedAt,
      readingTimeMinutes: parseInt(fm.readingTimeMinutes || "8", 10),
    },
    body: lines.slice(endIdx + 1).join("\n").trim(),
  };
}

function splitMarkdownSections(publicBody: string): {
  quickAnswerMd: string;
  mainMd: string;
  ctaMd: string;
  faqMd: string;
} {
  // Drop leading H1 line (rendered separately from frontmatter.title)
  const withoutH1 = publicBody.replace(/^# .+\r?\n*/m, "").trim();
  const sections = withoutH1.split(/(?=^## )/m);

  let quickAnswerMd = "";
  let faqMd = "";
  let ctaMd = "";
  const mainParts: string[] = [];

  for (const section of sections) {
    const trimmed = section.trim();
    if (!trimmed) continue;
    if (/^## Quick Answer\b/i.test(trimmed)) {
      quickAnswerMd = trimmed.replace(/^## Quick Answer\s*\r?\n*/i, "").trim();
    } else if (/^## Frequently Asked Questions\b/i.test(trimmed)) {
      faqMd = trimmed.replace(/^## Frequently Asked Questions\s*\r?\n*/i, "").trim();
    } else if (/^## Ready to Start Testing\?/i.test(trimmed)) {
      ctaMd = trimmed.replace(/^## Ready to Start Testing\?\s*\r?\n*/i, "").trim();
    } else {
      mainParts.push(trimmed);
    }
  }

  return {
    quickAnswerMd,
    mainMd: mainParts.join("\n\n"),
    ctaMd,
    faqMd,
  };
}

function parseFaqsFromEditorialOrMarkdown(editorialPart: string, faqMd: string): FaqItem[] {
  // Prefer the structured JSON-LD block in the editorial section so UI and schema stay identical
  const jsonMatch = editorialPart.match(/```json\s*([\s\S]*?)```/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      if (Array.isArray(parsed?.mainEntity)) {
        const items = parsed.mainEntity
          .map((entry: any) => ({
            question: String(entry?.name || "").trim(),
            answer: String(entry?.acceptedAnswer?.text || "").trim(),
          }))
          .filter((item: FaqItem) => item.question && item.answer);
        if (items.length > 0) return items;
      }
    } catch {
      // Fallback to markdown heading extraction below
    }
  }

  if (!faqMd) return [];
  return faqMd
    .split(/(?=^### )/m)
    .map((block) => {
      const lines = block.trim().split(/\r?\n/);
      const question = (lines[0] || "").replace(/^###\s+(?:\d+\.\s*)?/, "").trim();
      const answer = lines
        .slice(1)
        .join(" ")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .trim();
      return { question, answer };
    })
    .filter((item) => item.question && item.answer);
}

function stripEditorialMarkers(input: string): string {
  return input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\(\s*`?\[VERIFY(?::[^\]]*)?\]`?\s*\)/gi, "")
    .replace(/\s*`?\[VERIFY(?::[^\]]*)?\]`?/gi, "")
    .replace(/([ \t]){2,}/g, " ")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .trim();
}

export function getGuideContentBySlug(slug: string): ParsedGuide | null {
  const filePath = path.join(GUIDES_DIR, `${slug}.md`);
  if (!fs.existsSync(filePath)) return null;

  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const { frontmatter, body } = parseGuideFrontmatter(raw);
    const [rawPublicBody, editorialPart = ""] = body.split("<!-- EDITORIAL_ONLY -->");
    const publicBody = stripEditorialMarkers(rawPublicBody);
    const { quickAnswerMd, mainMd, ctaMd, faqMd } = splitMarkdownSections(publicBody);

    return {
      slug,
      frontmatter,
      quickAnswerHtml: quickAnswerMd ? markdownToHtml(quickAnswerMd) : "",
      mainHtml: mainMd ? markdownToHtml(mainMd) : "",
      ctaHtml: ctaMd ? markdownToHtml(ctaMd) : "",
      faqs: parseFaqsFromEditorialOrMarkdown(editorialPart, faqMd).map((faq) => ({
        question: stripEditorialMarkers(faq.question),
        answer: stripEditorialMarkers(faq.answer),
      })),
      toc: extractToc(mainMd),
    };
  } catch (err) {
    console.warn(`Failed to parse guide markdown for ${slug}:`, err);
    return null;
  }
}

export function getGuidesDirectoryEntries(): GuideCardEntry[] {
  return getAllGuideDefinitions().map((def) => {
    const custom = getGuideContentBySlug(def.slug);
    const domainMeta = GUIDE_DOMAIN_MAP[def.slug];
    const domainId = domainMeta?.domainId ?? "packaging-tools";
    const title = custom
      ? custom.frontmatter.title
      : domainMeta?.title ?? `How to Choose ${def.label}`;
    const description = custom
      ? custom.frontmatter.metaDescription
      : domainMeta?.description ??
        `Beginner-first buying criteria, starter quantities, and common mistakes to avoid for ${def.label.toLowerCase()}.`;

    return {
      slug: def.slug,
      label: def.label,
      domainId,
      title,
      description,
      isCompletePlaybook: Boolean(custom),
      readingTimeMinutes: custom?.frontmatter.readingTimeMinutes,
      searchKeywords: `${def.label} ${title} ${description} ${domainMeta?.keywords ?? ""}`.toLowerCase(),
    };
  });
}

const MANIFEST_PATH = path.join(process.cwd(), "content", "blog-topic-bank-manifest.json");
const CAT_TO_DOMAIN_ID: Record<string, GuideDomainId> = {
  candle: "candle",
  soap: "soap",
  perfume: "perfume-attar",
  shampoo: "shampoo-base",
};

export function getAllTopicBankLinks(): TopicBankLink[] {
  if (!fs.existsSync(MANIFEST_PATH)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item: any): TopicBankLink | null => {
        const domainId = CAT_TO_DOMAIN_ID[String(item.cat || "")];
        if (!domainId || !item.slug || !item.title) return null;
        return {
          slug: String(item.slug),
          title: String(item.title),
          level: item.level,
          num: Number(item.num || 0),
          domainId,
        };
      })
      .filter((x: TopicBankLink | null): x is TopicBankLink => x !== null);
  } catch {
    return [];
  }
}

export function getTopicBankClusterForGuideSlug(slug: string): TopicBankLink[] {
  const domainId = GUIDE_DOMAIN_MAP[slug]?.domainId;
  if (!domainId) return [];
  return getAllTopicBankLinks().filter((item) => item.domainId === domainId);
}
