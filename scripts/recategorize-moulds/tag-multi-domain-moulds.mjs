#!/usr/bin/env node
/**
 * Tags multi-use Precision Studio Moulds with canonical `suitable-for:<Category>` tags
 * so multi-domain products (e.g. moulds usable for Candle, Chocolate, Soap & Baking)
 * appear in EVERY matching category filter while preserving ONE canonical /products/[id] URL.
 *
 * Merges BOTH:
 *   1. Deterministic multi-domain title cues (e.g. "Gummies, Chocolates & Wax Melts")
 *   2. Real photo-verified `secondaryDomains` from scratch/recat-moulds/vision-results.jsonl
 *
 * Preserves total product count, IDs, primary categories, and existing tags.
 * Usage: node scripts/recategorize-moulds/tag-multi-domain-moulds.mjs [--apply]
 */

import fs from "node:fs";
import path from "node:path";

const APPLY = process.argv.includes("--apply");
const PRODUCTS_PATH = path.resolve(process.cwd(), "src/lib/data/products.json");
const VISION_PATH = path.resolve(process.cwd(), "scratch/recat-moulds/vision-results.jsonl");

const CANONICAL_MOLD_CATS = new Set([
  "Candle & Pillar Moulds",
  "Soap & Bar Moulds",
  "Culinary & Fondant Moulds",
  "Resin Art & Casting Moulds",
  "Eco-Resin & Stone Moulds",
  "Festive & Holiday Molds",
  "Storage & Trays",
]);

const DOMAIN_TAG_RULES = [
  { cat: "Candle & Pillar Moulds", re: /\b(candle|pillar|taper|votive|wax\s*melt|wax\s*sachet|wick|tealight|tea\s*light|aroma\s*wax)\b/i },
  { cat: "Soap & Bar Moulds", re: /\b(soap|bath\s*bomb|shampoo\s*bar|lotion\s*bar|massage\s*bar)\b/i },
  { cat: "Culinary & Fondant Moulds", re: /\b(fondant|gum\s*paste|sugar\s*paste|sugarcraft|flip\s*sugar|chocolate|candy|gummy|gummies|jelly(?!\s*fish)|cake|cupcake|muffin|macaron|brownie|waffle|doughnut|lollipop|popsicle|kulfi|ice\s*cube|ice\s*tray|baking|cookie|biscuit|pastry|pudding|mousse|entremet|bread)\b/i },
  { cat: "Resin Art & Casting Moulds", re: /\b(epoxy|uv\s*resin|crystal\s*drop\s*glue|resin\s*(?:art|craft|casting|keychain|earring|jewel|bookmark|coaster|domino|chess|pyramid|comb|shaker|bezel|pendant|ring|bangle|clock|alphabet|letter|number|agate)|\bresin\b(?!.*(?:concrete|cement|jesmonite|gypsum|plaster)))\b/i },
  { cat: "Eco-Resin & Stone Moulds", re: /\b(jesmonite|concrete|cement|gypsum|plaster|terrazzo|eco[- ]?resin|planter|flower\s*pot|vase)\b/i },
  { cat: "Festive & Holiday Molds", re: /\b(diwali|diya|ganesh(?:a)?|ganpati|lakshmi|laxmi|modak|rakhi|christmas|xmas|santa|reindeer|snowflake|snowman|halloween|skull|pumpkin|easter|bunny|valentine|holi|eid|ramadan)\b/i },
];

function main() {
  const products = JSON.parse(fs.readFileSync(PRODUCTS_PATH, "utf8"));
  const initialCount = products.length;

  // Load Vision secondaryDomains if present
  const visionById = new Map();
  if (fs.existsSync(VISION_PATH)) {
    for (const line of fs.readFileSync(VISION_PATH, "utf8").split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const obj = JSON.parse(line);
        if (obj?.id && Array.isArray(obj.secondaryDomains)) {
          visionById.set(String(obj.id), obj.secondaryDomains);
        }
      } catch {}
    }
  }

  let taggedCount = 0;
  let totalTagsAdded = 0;
  const catTagCounts = {};
  const samples = [];

  const nextProducts = products.map((p) => {
    if (p.department !== "Precision Studio Moulds") return p;
    const primary = String(p.category || "");
    const title = String(p.name || "");
    const detected = new Set();

    for (const r of DOMAIN_TAG_RULES) {
      if (r.cat !== primary && r.re.test(title)) detected.add(r.cat);
    }
    const visSec = visionById.get(String(p.id)) || [];
    for (const sc of visSec) {
      if (CANONICAL_MOLD_CATS.has(sc) && sc !== primary) detected.add(sc);
    }

    if (detected.size === 0) return p;

    const existingTags = Array.isArray(p.tags) ? p.tags : [];
    const existingLower = new Set(existingTags.map((t) => String(t).toLowerCase()));
    const newTags = [...existingTags];
    let addedHere = 0;

    for (const cat of detected) {
      const tag = `suitable-for:${cat}`;
      if (!existingLower.has(tag.toLowerCase())) {
        newTags.push(tag);
        existingLower.add(tag.toLowerCase());
        catTagCounts[cat] = (catTagCounts[cat] || 0) + 1;
        addedHere++;
        totalTagsAdded++;
      }
    }

    if (addedHere === 0) return p;
    taggedCount++;
    if (samples.length < 8 || /baby\s*shower|baby\s*in\s*shawl/i.test(title)) {
      samples.push({ id: p.id, primary, added: Array.from(detected), name: title.slice(0, 70) });
    }
    return { ...p, tags: newTags };
  });

  console.log({
    catalogTotal: initialCount,
    visionRowsLoaded: visionById.size,
    productsTagged: taggedCount,
    totalTagsAdded,
    applied: APPLY,
  });
  console.log("Secondary tags added by category:", catTagCounts);
  console.log("Samples:");
  for (const s of samples.slice(0, 10)) {
    console.log(" ", s.id, "| primary:", s.primary, "| +suitable-for:", s.added.join(", "), "|", s.name);
  }

  if (APPLY) {
    if (nextProducts.length !== initialCount) {
      throw new Error("Safety abort: catalog count changed!");
    }
    const tmp = `${PRODUCTS_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(nextProducts, null, 2), "utf8");
    fs.renameSync(tmp, PRODUCTS_PATH);
    console.log(`APPLIED suitable-for tags to ${taggedCount} products (count preserved: ${nextProducts.length}).`);
  }
}

main();
