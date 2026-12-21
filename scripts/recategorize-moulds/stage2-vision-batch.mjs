#!/usr/bin/env node
/**
 * Stage 2/3: Multimodal Vision AI Batch Classifier for Ambiguous Precision Studio Moulds
 *
 * Supports:
 *   - Gemini 2.5 Flash   (set GEMINI_API_KEY, default provider if set)
 *   - OpenAI GPT-4o-mini (set OPENAI_API_KEY)
 *
 * Features:
 *   - Downloads up to 3 images per SKU, resizes to 512x512 WebP/JPEG using `sharp` (installed in repo)
 *   - SHA-256 image deduplication cache (classifies identical photos once, guarantees consistency)
 *   - Concurrency-limited fetching (default 4) with timeout + retry/backoff for slow hosts (e.g. jindeal.com)
 *   - Resume-safe checkpointing (<OUT_DIR>/vision-results.jsonl)
 *   - Strict JSON schema enforcing visual disambiguation rubric & wrongImageMismatch detection
 *
 * Usage:
 *   GEMINI_API_KEY=... node scripts/recategorize-moulds/stage2-vision-batch.mjs --input=scratch/recat-moulds/recat-moulds-vision-queue.json --limit=200
 *   OPENAI_API_KEY=... node scripts/recategorize-moulds/stage2-vision-batch.mjs --provider=openai --input=...
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

// Lightweight .env loader (never prints values!)
function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}
loadDotEnv();

const args = process.argv.slice(2);
const getArg = (name, def) => {
  const found = args.find((a) => a.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : def;
};

const INPUT_PATH = path.resolve(
  process.cwd(),
  getArg("input", "scratch/recat-moulds/recat-moulds-vision-queue.json")
);
const OUT_DIR = path.dirname(INPUT_PATH);
const RESULTS_PATH = path.join(OUT_DIR, "vision-results.jsonl");
const HASH_CACHE_PATH = path.join(OUT_DIR, "vision-hash-cache.json");
const LIMIT = Number(getArg("limit", "0")) || Infinity;
const CONCURRENCY = Math.max(1, Math.min(8, Number(getArg("concurrency", "4")) || 4));
const FETCH_TIMEOUT_MS = 10_000;

const GEMINI_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = getArg("model", process.env.GEMINI_MODEL || "gemini-3.5-flash-lite");
const GEMINI_MODELS = getArg("models", `${GEMINI_MODEL},gemini-3.1-flash-lite,gemini-3-flash-preview`)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const DELAY_MS = Math.max(0, Number(getArg("delay", "1500")) || 0);
const GEMINI_ENDPOINT = getArg(
  "endpoint",
  process.env.GEMINI_ENDPOINT || "generateContent"
);
const OPENAI_KEY = process.env.OPENAI_API_KEY || "";
const PROVIDER = getArg(
  "provider",
  GEMINI_KEY ? "gemini" : OPENAI_KEY ? "openai" : ""
);

if (!PROVIDER || (PROVIDER === "gemini" && !GEMINI_KEY) || (PROVIDER === "openai" && !OPENAI_KEY)) {
  console.error(
    [
      "ERROR: No Vision AI API key found in environment.",
      "Set GEMINI_API_KEY (recommended: Gemini 2.5 Flash) or OPENAI_API_KEY (GPT-4o-mini) and re-run.",
      "Example (PowerShell):",
      '  $env:GEMINI_API_KEY="YOUR_KEY"; node scripts/recategorize-moulds/stage2-vision-batch.mjs --limit=200',
    ].join("\n")
  );
  process.exit(1);
}

const SYSTEM_PROMPT = `You are a specialist product cataloguer for Ekora Bazaar (Indian maker-supply wholesaler).
Inspect the product title AND attached photo(s) carefully. Photos showing a clearly identifiable finished cast (lit candle with wick, tempered shiny chocolate, translucent cured resin keychain, concrete/terrazzo planter, or stamped rectangular soap bar) are the strongest ground-truth clue!
MULTI-USE TIE-BREAKER RULE: When a mold works for multiple crafts (e.g. candle, soap, and cake/fondant) AND the photo does NOT show a definitive single-medium cast (like a lit wick, tempered chocolate, or concrete planter), preserve the PRIMARY craft explicitly stated in the title (e.g. "Fondant Mold for Cake Decoration" -> "Culinary & Fondant Moulds") and list all other compatible crafts in secondaryDomains!

Choose EXACTLY ONE primaryCategory from:
- "Candle & Pillar Moulds": lit wick, melted wax, pillar height > width, wick hole in base, rubber-band slit, bubble/ribbed/torso/sculptural wax candle
- "Resin Art & Casting Moulds": glossy mirror-finish shallow silicone (2-8 mm), keychain hole peg, earring/comb/chess/domino/bezel/geode/bookmark/coaster/shaker/phone stand, translucent cured epoxy piece
- "Eco-Resin & Stone Moulds": matte thick-walled rigid silicone, concrete/terrazzo/white plaster/Jesmonite cast shown, planter drainage hole, ribbed jar + lid, vase, incense holder, architectural vessel
- "Soap & Bar Moulds": rectangular loaf box/wooden crate sleeve, ~70-120g bar cavities, opaque matte pastel soap bar, botanical soap stamp, bath-bomb dome
- "Culinary & Fondant Moulds": thin pink/brown/grey food-grade sheet, 12-40 tiny uniform bite-size cavities, tempered shiny chocolate, fondant topper/lace, icing/piping, baking pan
- "Festive & Holiday Molds": recognizable Diya, Ganesh, Lakshmi, Modak, Santa, Christmas tree, Reindeer, Rakhi, Easter egg, Valentine heart bouquet (ALSO specify festiveTheme + secondaryDomains with the primary medium!)
- "Storage & Trays": flat jewelry/vanity/rolling tray, lid box, organizer dish (when medium is not clearly concrete/resin-only)
- "NOT_A_MOLD": bottle, jar, powder pouch, clay bag, metal diya, gloves, mask, sticks, tool, shade kit, packaging -> provide suggestedDepartment + suggestedCategory

Valid suggestedDepartment/Category for NOT_A_MOLD:
- Casting Mediums & Raw Bases: Candle Waxes & Additives, Artisan Soap Bases, Skincare & Body Bases, Body & Facial Scrubs, Haircare & Wash Bases, Raw Butters & Carrier Oils, Cosmetic Preservatives & Chemicals
- Scent & Flavor Lab: Fragrance Oils, Essential Oils, Hydrosols & Floral Waters, Food-Grade Flavor Oils
- Color & Pigment Studio: Micas & Pigments
- Vessels & Packaging Studio: Candle Jars & Containers, Cosmetic Jars & Bottles, Metal Containers & Tins, Packaging Boxes & Mailers, Gift Bags & Pouches, Stickers & Labels
- Tools & Studio Equipment: Wick Systems & Hardware, Soap Making Tools, Dry Flowers and Clays, Resin & Concrete Craft, Studio Equipment

Respond ONLY with strict JSON matching:
{
  "isMold": boolean,
  "primaryCategory": string,
  "suggestedDepartment": string | null,
  "suggestedCategory": string | null,
  "secondaryDomains": string[],
  "festiveTheme": string | null,
  "visualEvidence": string,
  "imageQuality": "good" | "low" | "missing",
  "wrongImageMismatch": boolean,
  "confidence": number,
  "needsHumanReview": boolean
}`;

async function fetchAndResizeImage(url, attempt = 1) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "EkoraBazaarCatalogBot/1.0" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = Buffer.from(await res.arrayBuffer());
    const resized = await sharp(raw)
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();
    const sha256 = crypto.createHash("sha256").update(resized).digest("hex");
    return { base64: resized.toString("base64"), mimeType: "image/jpeg", sha256 };
  } catch (err) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 800 * attempt));
      return fetchAndResizeImage(url, attempt + 1);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let activeModelIdx = 0;

async function callGemini(item, images, attempt = 1, modelIdx = activeModelIdx) {
  const modelName = GEMINI_MODELS[modelIdx % GEMINI_MODELS.length];
  const useInteractions = GEMINI_ENDPOINT.includes("/interactions");
  const promptText = `${SYSTEM_PROMPT}\n\nProduct ID: ${item.id}\nCurrent Category: ${item.currentCategory}\nTitle: ${item.name}\nPrice: INR ${item.price}\nImages attached: ${images.length}\nReturn ONLY raw valid JSON (no markdown fences).`;

  const res = useInteractions
    ? await fetch(GEMINI_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": GEMINI_KEY,
        },
        body: JSON.stringify({
          model: modelName,
          input: [
            { type: "text", text: promptText },
            ...images.map((img) => ({
              type: "image",
              data: img.base64,
              mime_type: img.mimeType,
            })),
          ],
        }),
      })
    : await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": GEMINI_KEY,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: promptText },
                  ...images.map((img) => ({
                    inline_data: { mime_type: img.mimeType, data: img.base64 },
                  })),
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
          }),
        }
      );

  if (res.status === 429 || res.status === 503 || res.status === 404) {
    const nextModelIdx = (modelIdx + 1) % GEMINI_MODELS.length;
    if (GEMINI_MODELS.length > 1 && attempt <= GEMINI_MODELS.length * 2) {
      activeModelIdx = nextModelIdx;
      const waitMs = res.status === 404 ? 200 : 2500 * Math.min(4, attempt);
      await new Promise((r) => setTimeout(r, waitMs));
      return callGemini(item, images, attempt + 1, nextModelIdx);
    }
    if (attempt < 4) {
      await new Promise((r) => setTimeout(r, 3000 * attempt));
      return callGemini(item, images, attempt + 1, modelIdx);
    }
  }
  if (!res.ok) throw new Error(`Gemini (${modelName}) HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);

  const data = await res.json();
  const txt =
    data?.output_text ||
    data?.outputs?.map((o) => o?.text || "").join("") ||
    data?.candidates?.[0]?.content?.parts?.[0]?.text ||
    "";
  const cleaned = txt.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const parsed = JSON.parse(cleaned);
  parsed._modelUsed = modelName;
  if (DELAY_MS > 0) await new Promise((r) => setTimeout(r, DELAY_MS));
  return parsed;
}

async function callOpenAI(item, images) {
  const content = [
    {
      type: "text",
      text: `Product ID: ${item.id}\nCurrent Category: ${item.currentCategory}\nTitle: ${item.name}\nPrice: INR ${item.price}\nImages attached: ${images.length}`,
    },
    ...images.map((img) => ({
      type: "image_url",
      image_url: { url: `data:${img.mimeType};base64,${img.base64}`, detail: "low" },
    })),
  ];
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return JSON.parse(data.choices[0].message.content);
}

async function main() {
  const queue = JSON.parse(fs.readFileSync(INPUT_PATH, "utf8"));
  const doneIds = new Set();
  if (fs.existsSync(RESULTS_PATH)) {
    for (const line of fs.readFileSync(RESULTS_PATH, "utf8").split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        doneIds.add(JSON.parse(line).id);
      } catch {}
    }
  }
  let hashCache = {};
  if (fs.existsSync(HASH_CACHE_PATH)) {
    try {
      hashCache = JSON.parse(fs.readFileSync(HASH_CACHE_PATH, "utf8"));
    } catch {}
  }

  const todo = queue.filter((x) => !doneIds.has(x.id)).slice(0, LIMIT);
  console.log(`Provider: ${PROVIDER} | Queue: ${queue.length} | Already done: ${doneIds.size} | Running now: ${todo.length}`);

  const stream = fs.createWriteStream(RESULTS_PATH, { flags: "a" });
  let idx = 0;
  let processed = 0;
  let cacheHits = 0;

  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= todo.length) break;
      const item = todo[i];
      if (!item.images || item.images.length === 0) {
        stream.write(
          JSON.stringify({
            id: item.id,
            provider: "none",
            isMold: null,
            primaryCategory: item.currentCategory,
            imageQuality: "missing",
            confidence: 0,
            needsHumanReview: true,
            visualEvidence: "No usable product image URL; routed to manual review.",
          }) + "\n"
        );
        processed++;
        continue;
      }

      const imgs = [];
      for (const u of item.images.slice(0, 3)) {
        const fetched = await fetchAndResizeImage(u);
        if (fetched) imgs.push(fetched);
      }
      if (imgs.length === 0) {
        stream.write(
          JSON.stringify({
            id: item.id,
            provider: "fetch_failed",
            isMold: null,
            primaryCategory: item.currentCategory,
            imageQuality: "missing",
            confidence: 0,
            needsHumanReview: true,
            visualEvidence: "All image downloads failed; routed to manual review.",
          }) + "\n"
        );
        processed++;
        continue;
      }

      const comboHash = crypto
        .createHash("sha256")
        .update(imgs.map((x) => x.sha256).join("|"))
        .digest("hex");

      let verdict = hashCache[comboHash];
      if (verdict) {
        cacheHits++;
      } else {
        verdict = PROVIDER === "gemini" ? await callGemini(item, imgs) : await callOpenAI(item, imgs);
        hashCache[comboHash] = verdict;
      }

      const needsHumanReview =
        Boolean(verdict.needsHumanReview) ||
        Boolean(verdict.wrongImageMismatch) ||
        (Number(verdict.confidence) || 0) < 0.85;

      stream.write(
        JSON.stringify({
          id: item.id,
          name: item.name,
          oldCategory: item.currentCategory,
          provider: PROVIDER,
          photoHash: comboHash,
          ...verdict,
          needsHumanReview,
        }) + "\n"
      );
      processed++;
      if (processed % 25 === 0) {
        fs.writeFileSync(HASH_CACHE_PATH, JSON.stringify(hashCache), "utf8");
        console.log(`Progress: ${processed}/${todo.length} (hash cache hits: ${cacheHits})`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  stream.end();
  fs.writeFileSync(HASH_CACHE_PATH, JSON.stringify(hashCache), "utf8");
  console.log(`Finished ${processed} items (hash cache hits: ${cacheHits}). Results: ${RESULTS_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
