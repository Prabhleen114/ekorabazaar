#!/usr/bin/env node
/**
 * Searches the ENTIRE catalog outside "Precision Studio Moulds" for genuine
 * misplaced moulds (candle, soap, resin, eco-resin/concrete, fondant/chocolate/baking,
 * festive, storage/tray), rescues them into the correct primary category inside
 * "Precision Studio Moulds", attaches canonical `suitable-for:<Category>` tags
 * for multi-use moulds, and applies the two owner-flagged fixes:
 *   - d3d57820-c5b1-4417-a621-4180a5bf3f41 -> "Choco Rose Petal Confectionery Silicone Mould (CFM009)"
 *   - f41a806f-67a3-4d8d-8a7a-214aeba6f73a -> Candle & Pillar Moulds (WCM-342)
 *
 * Preserves ALL product IDs and total catalog count (7,785).
 * Usage: node scripts/recategorize-moulds/rescue-outside-moulds.mjs [--apply]
 */

import fs from "node:fs";
import path from "node:path";

const APPLY = process.argv.includes("--apply");
const PRODUCTS_PATH = path.resolve(process.cwd(), "src/lib/data/products.json");
const OUT_DIR = path.resolve(process.cwd(), "scratch/recat-moulds");
const OUT_JSON = path.join(OUT_DIR, "rescue-outside-moulds.json");

const MOLD_RE = /\b(mo[u]?lds?|cavit(?:y|ies)|fondant\s*cutter|cookie\s*cutter|baking\s*(?:pan|tray|mo[u]?ld))\b/i;
// Exclude only true non-mould accessories like mould release spray / mould cleaner
const NOT_A_MOLD_RE = /\b(mo[u]?ld\s*release|release\s*spray|mo[u]?ld\s*cleaner|anti[- ]?mo[u]?ld)\b/i;

const DOMAIN_RULES = [
  { cat: "Festive & Holiday Molds", re: /\b(diwali|diya|ganesh(?:a)?|ganpati|lakshmi|laxmi|modak|rakhi|christmas|xmas|santa|reindeer|snowflake|snowman|halloween|skull|pumpkin|easter|bunny|valentine|holi|eid|ramadan)\b/i },
  { cat: "Candle & Pillar Moulds", re: /\b(candle|pillar|taper|votive|wax\s*melt|wax\s*sachet|wax\s*beads?|tealight|tea\s*light|wcm[- ]?\d+)\b/i },
  { cat: "Culinary & Fondant Moulds", re: /\b(fondant|confection(?:ery|ary)|chocolate|choco\b|candy|gummy|gummies|jelly(?!\s*fish)|cake|cupcake|muffin|macaron|brownie|waffle|doughnut|lollipop|ice\s*cube|ice\s*tray|baking|cookie|biscuit|pastry|dessert|pudding|mousse|cfm[- ]?\d+)\b/i },
  { cat: "Soap & Bar Moulds", re: /\b(soap|bath\s*bomb|shampoo\s*bar|lotion\s*bar|massage\s*bar|ssm[- ]?\d+)\b/i },
  { cat: "Eco-Resin & Stone Moulds", re: /\b(jesmonite|concrete|cement|gypsum|plaster|terrazzo|eco[- ]?resin|planter|flower\s*pot|vase)\b/i },
  { cat: "Resin Art & Casting Moulds", re: /\b(epoxy|uv\s*resin|crystal\s*drop\s*glue|resin\s*(?:art|craft|casting|drop|keychain|earring|jewel|bookmark|coaster|domino|chess|pyramid|comb|shaker|bezel|pendant|ring|bangle|clock|alphabet|letter|number|agate)|\bresin\b)\b/i },
];

function classifyMold(title, currentCat) {
  const matched = [];
  for (const r of DOMAIN_RULES) {
    if (r.re.test(title)) matched.push(r.cat);
  }
  if (matched.length === 0) {
    if (/\b(tray|dish|bowl|box|jar|holder|coaster)\b/i.test(title)) {
      return { primary: "Storage & Trays", secondary: [] };
    }
    return { primary: "General Silicone Moulds", secondary: [] };
  }
  // Prefer specific festive/candle/culinary/soap/ecoResin/resinArt order:
  const primary = matched[0];
  const secondary = matched.slice(1).filter((c) => c !== primary);
  return { primary, secondary };
}

function main() {
  const products = JSON.parse(fs.readFileSync(PRODUCTS_PATH, "utf8"));
  const initialCount = products.length;
  const runId = `recat-moulds-rescue-${new Date().toISOString().slice(0, 10)}`;

  const moves = [];
  const skippedNotMold = [];
  const countByOld = {};
  const countByNew = {};

  const nextProducts = products.map((p) => {
    const id = String(p.id);
    const title = String(p.name || "").trim();

    // Owner-flagged Product #1: d3d57820-c5b1-4417-a621-4180a5bf3f41 (CFM009 Choco Rose Petal)
    if (id === "d3d57820-c5b1-4417-a621-4180a5bf3f41") {
      const newName = "Choco Rose Petal Confectionery Silicone Mould (CFM009)";
      const newCat = "Culinary & Fondant Moulds";
      const newDesc =
        "Food-grade Choco Rose Petal confectionery silicone mould (CFM009) for chocolate decorating, fondant cake toppers, sugarcraft, and artisanal edible craft.";
      moves.push({
        id,
        name: newName,
        oldName: title,
        oldDepartment: p.department,
        oldCategory: p.category,
        newDepartment: "Precision Studio Moulds",
        newCategory: newCat,
        newDescription: newDesc,
        moveType: "OWNER_FLAGGED_FIX",
        confidence: 1.0,
        reason: "Owner confirmed CFM009 Choco Rose Petal is a confectionery mould (renamed from bare 'Choco Rose Petal' and moved out of Dry Flowers and Clays)",
        secondaryDomains: ["Candle & Pillar Moulds", "Soap & Bar Moulds"],
      });
      countByOld[`${p.department} :: ${p.category}`] = (countByOld[`${p.department} :: ${p.category}`] || 0) + 1;
      countByNew[newCat] = (countByNew[newCat] || 0) + 1;
      const existingTags = Array.isArray(p.tags) ? p.tags : [];
      const nextTags = Array.from(
        new Set([
          ...existingTags.filter((t) => !/dry flowers and clays|dried rose petals|natural herbal clay/i.test(String(t))),
          "confectionery silicone mould",
          "chocolate rose petal mould",
          "suitable-for:Candle & Pillar Moulds",
          "suitable-for:Soap & Bar Moulds",
          `recat:${runId}`,
        ])
      );
      return { ...p, name: newName, description: newDesc, department: "Precision Studio Moulds", category: newCat, tags: nextTags };
    }

    // Owner-flagged Product #2: f41a806f-67a3-4d8d-8a7a-214aeba6f73a (WCM-342 Candle Pillar Mould)
    if (id === "f41a806f-67a3-4d8d-8a7a-214aeba6f73a") {
      const newCat = "Candle & Pillar Moulds";
      moves.push({
        id,
        name: title,
        oldDepartment: p.department,
        oldCategory: p.category,
        newDepartment: "Precision Studio Moulds",
        newCategory: newCat,
        moveType: "OWNER_FLAGGED_FIX",
        confidence: 1.0,
        reason: "WCM-342 3D Acrylic Round Pillar Stripes Candle Polycarbonate Mould wrongly placed in Dry Flowers and Clays",
        secondaryDomains: ["Soap & Bar Moulds"],
      });
      countByOld[`${p.department} :: ${p.category}`] = (countByOld[`${p.department} :: ${p.category}`] || 0) + 1;
      countByNew[newCat] = (countByNew[newCat] || 0) + 1;
      const existingTags = Array.isArray(p.tags) ? p.tags : [];
      const nextTags = Array.from(
        new Set([
          ...existingTags.filter((t) => !/dry flowers and clays|dried rose petals|natural herbal clay/i.test(String(t))),
          "suitable-for:Soap & Bar Moulds",
          `recat:${runId}`,
        ])
      );
      return { ...p, department: "Precision Studio Moulds", category: newCat, tags: nextTags };
    }

    // Scan ALL other products outside Precision Studio Moulds
    if (p.department === "Precision Studio Moulds") return p;
    if (!MOLD_RE.test(title)) return p;

    // Exclude true non-moulds mentioning mould in description/name
    if (NOT_A_MOLD_RE.test(title) && !/\bsilicone\s*mo[u]?ld|polycarbonate\s*mo[u]?ld|3d\s*.*mo[u]?ld|\d+\s*cavity/i.test(title)) {
      skippedNotMold.push({ id, dept: p.department, cat: p.category, name: title });
      return p;
    }

    // Special guard: Essential Oils / Fragrance Oils categories (only skip if clearly an oil bottle, NOT a silicone/cavity soap mold!)
    if (p.department === "Scent & Flavor Lab" && !/\b(silicone\s*mo[u]?ld|soap\s*mo[u]?ld|\d+\s*cavity)\b/i.test(title)) {
      skippedNotMold.push({ id, dept: p.department, cat: p.category, name: title });
      return p;
    }

    const { primary, secondary } = classifyMold(title, p.category);
    moves.push({
      id,
      name: title,
      oldDepartment: p.department,
      oldCategory: p.category,
      newDepartment: "Precision Studio Moulds",
      newCategory: primary,
      moveType: "OUTSIDE_MOULD_RESCUE",
      confidence: 0.94,
      reason: `Genuine mould found outside Precision Studio Moulds (${p.category})`,
      secondaryDomains: secondary,
    });
    countByOld[`${p.department} :: ${p.category}`] = (countByOld[`${p.department} :: ${p.category}`] || 0) + 1;
    countByNew[primary] = (countByNew[primary] || 0) + 1;

    const existingTags = Array.isArray(p.tags) ? p.tags : [];
    const nextTags = Array.from(
      new Set([
        ...existingTags,
        ...secondary.map((sc) => `suitable-for:${sc}`),
        `recat:${runId}`,
      ])
    );
    return {
      ...p,
      department: "Precision Studio Moulds",
      category: primary,
      tags: nextTags,
    };
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    OUT_JSON,
    JSON.stringify(
      {
        runId,
        generatedAt: new Date().toISOString(),
        appliedToProductsJson: APPLY,
        totals: { catalogTotal: initialCount, rescuedCount: moves.length, skippedNotMold: skippedNotMold.length },
        countByOld,
        countByNew,
        moves,
      },
      null,
      2
    ),
    "utf8"
  );

  console.log("=== Rescue Outside Moulds Summary ===");
  console.log({ catalogTotal: initialCount, rescuedCount: moves.length, skippedNotMold: skippedNotMold.length, applied: APPLY });
  console.log("Rescued FROM:", countByOld);
  console.log("Rescued INTO:", countByNew);
  console.log("\nSkipped (not actual moulds):");
  for (const s of skippedNotMold) console.log(`  [${s.id}] ${s.dept} :: ${s.cat} | ${s.name}`);

  if (APPLY) {
    if (nextProducts.length !== initialCount) {
      throw new Error("Safety abort: product count changed!");
    }
    const tmp = `${PRODUCTS_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(nextProducts, null, 2), "utf8");
    fs.renameSync(tmp, PRODUCTS_PATH);
    console.log(`\nAPPLIED ${moves.length} fixes to src/lib/data/products.json (count preserved: ${nextProducts.length}).`);
  }
}

main();
