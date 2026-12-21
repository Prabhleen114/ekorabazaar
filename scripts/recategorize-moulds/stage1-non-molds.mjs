#!/usr/bin/env node
/**
 * Stage 1: Deterministic Non-Mold Extraction & High-Precision Cross-Domain Mold Reassignment
 *
 * Reads:  src/lib/data/products.json
 * Writes: <SCRATCH_DIR>/recat-moulds-stage1.json
 *         <SCRATCH_DIR>/recat-moulds-stage1.csv
 *         <SCRATCH_DIR>/recat-moulds-quarantine.csv
 *         <SCRATCH_DIR>/recat-moulds-gold-200.csv
 *         <SCRATCH_DIR>/recat-moulds-vision-queue.json
 *
 * Flags:
 *   (default)   Dry-run only — does NOT modify src/lib/data/products.json
 *   --apply     Atomically applies ONLY high-confidence Stage 1 moves to src/lib/data/products.json
 *               (preserves every single product id, URL, and total catalog count!).
 *   --scratch=<dir>  Override output dir (defaults to artifact scratch dir or ./scratch/recat-moulds)
 *
 * Note: Never touches src/customer-intelligence/ or deletes/redirects any product URL.
 */

import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const scratchArg = args.find((a) => a.startsWith("--scratch="));
const DEFAULT_SCRATCH = path.join(process.cwd(), "scratch", "recat-moulds");
const OUT_DIR = scratchArg ? path.resolve(scratchArg.slice("--scratch=".length)) : DEFAULT_SCRATCH;

const PRODUCTS_PATH = path.resolve(process.cwd(), "src/lib/data/products.json");
const TARGET_DEPT = "Precision Studio Moulds";

// Canonical Department lookup (must match src/lib/taxonomy.ts)
const CATEGORY_TO_DEPT = {
  // Casting Mediums & Raw Bases
  "Candle Waxes & Additives": "Casting Mediums & Raw Bases",
  "Artisan Soap Bases": "Casting Mediums & Raw Bases",
  "Skincare & Body Bases": "Casting Mediums & Raw Bases",
  "Body & Facial Scrubs": "Casting Mediums & Raw Bases",
  "Haircare & Wash Bases": "Casting Mediums & Raw Bases",
  "Raw Butters & Carrier Oils": "Casting Mediums & Raw Bases",
  "Cosmetic Preservatives & Chemicals": "Casting Mediums & Raw Bases",

  // Scent & Flavor Lab
  "Fine Fragrances": "Scent & Flavor Lab",
  "Fragrance Oils": "Scent & Flavor Lab",
  "Skin Safe Fragrances": "Scent & Flavor Lab",
  "Essential Oils": "Scent & Flavor Lab",
  "Perfume Bases": "Scent & Flavor Lab",
  "Scented Reed Diffuser Bases": "Scent & Flavor Lab",
  "Car Diffuser Bases": "Scent & Flavor Lab",
  "Ready-to-Use Attars": "Scent & Flavor Lab",
  "Food-Grade Flavor Oils": "Scent & Flavor Lab",
  "Hydrosols & Floral Waters": "Scent & Flavor Lab",

  // Color & Pigment Studio
  "Micas & Pigments": "Color & Pigment Studio",

  // Precision Studio Moulds
  "Candle & Pillar Moulds": "Precision Studio Moulds",
  "Soap & Bar Moulds": "Precision Studio Moulds",
  "Festive & Holiday Molds": "Precision Studio Moulds",
  "Storage & Trays": "Precision Studio Moulds",
  "Eco-Resin & Stone Moulds": "Precision Studio Moulds",
  "Resin Art & Casting Moulds": "Precision Studio Moulds",
  "Culinary & Fondant Moulds": "Precision Studio Moulds",
  "Cake & Chocolate Decorating": "Precision Studio Moulds",
  "Silicone & Baking Molds": "Precision Studio Moulds",
  "General Silicone Moulds": "Precision Studio Moulds",

  // Vessels & Packaging Studio
  "Candle Jars & Containers": "Vessels & Packaging Studio",
  "Attar & Perfume Bottles": "Vessels & Packaging Studio",
  "Diffuser Bottles & Reed Sticks": "Vessels & Packaging Studio",
  "Car Hanging Diffusers": "Vessels & Packaging Studio",
  "Cosmetic Jars & Bottles": "Vessels & Packaging Studio",
  "Lids, Caps & Closures": "Vessels & Packaging Studio",
  "Metal Containers & Tins": "Vessels & Packaging Studio",
  "Packaging Boxes & Mailers": "Vessels & Packaging Studio",
  "Packaging & Containers": "Vessels & Packaging Studio",
  "Gift Bags & Pouches": "Vessels & Packaging Studio",
  "Stickers & Labels": "Vessels & Packaging Studio",

  // Tools & Studio Equipment
  "Wick Systems & Hardware": "Tools & Studio Equipment",
  "Soap Making Tools": "Tools & Studio Equipment",
  "Dry Flowers and Clays": "Tools & Studio Equipment",
  "Candle & Soap Making": "Tools & Studio Equipment",
  "Resin & Concrete Craft": "Tools & Studio Equipment",
  "Studio Equipment": "Tools & Studio Equipment",
};

const MOLD_WORD_RE = /\b(mo[u]?lds?|mo[u]?lding\s*form|cavit(?:y|ies)|cookie\s*cutter|clay\s*cutter|fondant\s*cutter|plunger\s*cutter|embosser|impression\s*mat|lace\s*mat|silicone\s*mat\s*for\s*fondant|baking\s*(?:mat|pan|tray|cup|liner)|muffin\s*cup|loaf\s*box|soap\s*stamp|stencil|bezel\s*tray|shaker\s*mo[u]?ld|tray\s*mo[u]?ld|coaster\s*mo[u]?ld)\b/i;

// Tools that say "silicone" or "tray" without being casting moulds
const TOOL_NOT_MOLD_RE = /\b(silicone\s*(?:spatula|brush|basting|whisk|tongs|spoon|stirrer|rod|measuring\s*cup|mixing\s*cup|beaker|funnel|folding\s*funnel|collapsible\s*funnel|mat(?!\s*for\s*fondant|\s*lace)|glove|lid|mat|holder|scraper|dropper|pipette|mat\b|mat\s*pad)|measuring\s*cup|mixing\s*cup|graduated\s*cylinder|pouring\s*pitcher|melting\s*pot|double\s*boiler|heat\s*gun|thermometer|digital\s*scale|weighing\s*scale|stirring\s*rod|popsicle\s*stick|wooden\s*stick|ice\s*cream\s*stick|bamboo\s*stick|wooden\s*wick\s*holder|wick\s*center|wick\s*tab|wick\s*sticker|glue\s*dot|disposable\s*glove|nitrile\s*glove|latex\s*glove|hand\s*glove|apron|droppers?|pipettes?|spray\s*bottle|shrink\s*wrap|heat\s*seal|bubble\s*wrap|tweezers?|scissors?|wire\s*cutter|soap\s*cutter|soap\s*beveler|soap\s*planer|acrylic\s*scraper|palette\s*knife|spreader|rolling\s*pin|turntable|piping\s*bag|nozzle\s*set|icing\s*tip|paint\s*brush|sanding\s*paper|sandpaper|drill\s*bit|hand\s*drill|polishing\s*cloth|buffing|plunger\s*tool|dotting\s*tool|ball\s*stylus|carving\s*tool|glue\s*gun)\b/i;

const QUARANTINE_RE = /\b(only\s*shipping\s*charge|shipping\s*charges?|extra\s*shipping|delivery\s*charge|freight\s*charge|surgical\s*medical|surgical\s*mask|disposable\s*(?:face|surgical).*?masks?|face\s*mouth\s*masks?|face\s*mask\s*3\s*ply|3\s*ply\s*(?:aic|anti|disposable|face|surgical|mask)|n95\s*mask|kn95|ready\s*to\s*use\s*(?:or\s*sell\s*)?(?:bath\s*)?soap|ready\s*bath\s*soap)\b/i;

// Ordered high-precision non-mold rules (ONLY invoked when item is NOT a mold!)
const NON_MOLD_RULES = [
  {
    category: "Cosmetic Preservatives & Chemicals",
    reason: "Non-mold cosmetic chemical/preservative/surfactant",
    re: /\b(iscaguard|phenoxyethanol|dmdm|paraben|potassium\s*sorbate|sodium\s*benzoate|citric\s*acid|stearic\s*acid|lactic\s*acid|hyaluronic\s*acid|salicylic\s*acid|glycolic\s*acid|kojic\s*acid|boric\s*acid|xanthan\s*gum|guar\s*gum|carbopol|carbomer|polysorbate|tween\s*20|tween\s*80|ginopol|sles|sls\s*needles?|sodium\s*lauryl|coco\s*betaine|cocamidopropyl|cetyl\s*alcohol|cetearyl\s*alcohol|emulsifying\s*wax|btms|edta|glycerine?|propylene\s*glycol|dipropylene\s*glycol|dpg\b|triethanolamine|zinc\s*oxide|titanium\s*dioxide|niacinamide|allantoin|panthenol|vitamin\s*e\s*oil|tocopherol|alum\s*bar|alum\s*powder|fitkari|baking\s*soda|sodium\s*bicarbonate|soda\s*ash|lye\b|caustic\s*soda|sodium\s*hydroxide|potassium\s*hydroxide|preservative|surfactant|emulsifier|solubilizer|thickener|chelating|ph\s*adjuster)\b/i,
    excludeRe: /\b(bath\s*bomb\s*mo[u]?ld|acid\s*proof\s*mo[u]?ld)\b/i,
  },
  {
    category: "Dry Flowers and Clays",
    reason: "Non-mold clay, botanical powder, dried flower, or mineral salt",
    re: /\b(clay\s*powder|brazilian\s*(?:purple|pink|yellow|red|green|black|white)\s*clay|kaolin\s*clay|bentonite\s*clay|french\s*(?:green|pink|red|yellow|white)\s*clay|multani\s*mitti|fuller'?s\s*earth|rhassoul\s*clay|moroccan\s*clay|calamine\s*powder|activated\s*charcoal\s*powder|bamboo\s*charcoal\s*powder|himalayan\s*pink\s*salt|epsom\s*salt|dead\s*sea\s*salt|bath\s*salt|sea\s*salt|jatamansi|ashwagandha|neem\s*powder|hibiscus\s*powder|rose\s*petal\s*powder|sandalwood\s*powder|chandan\s*powder|turmeric\s*powder|haldi\s*powder|amla\s*powder|shikakai|reetha|bhringraj|brahmi|manjistha|orange\s*peel\s*powder|lemon\s*peel\s*powder|oatmeal\s*powder|colloidal\s*oat|spirulina|matcha\s*powder|dried\s*(?:rose|lavender|chamomile|calendula|jasmine|hibiscus|cornflower|flower|flowers|floral|petals?|botanicals?)|dry\s*(?:rose|lavender|flower|petals?)|baby['’]?s\s*breath\s*flowers?|pressed\s*flowers?|potpourri|herbal\s*powder|conventional\s*powder|leaf\s*powder|leaves\s*powder|arjuna\s*powder|lotus\s*powder|tulsi\s*(?:leaves?\s*)?powder|papaya\s*leaf\s*powder|nila\s*powder|beetroot\s*powder|spinach\s*powder|licorice\s*powder|mulethi|aloevera\s*powder|aloe\s*vera\s*powder|rosehip\s*powder|moringa\s*powder|wheatgrass|henna\s*powder|indigo\s*powder|senna\s*powder|coffee\s*powder|walnut\s*shell\s*powder|apricot\s*scrub\s*granules?|loofah\s*slice)\b/i,
    excludeRe: /\b(polymer\s*clay\s*(?:cutter|mo[u]?ld)|air\s*dry\s*clay\s*mo[u]?ld|clay\s*mo[u]?ld|clay\s*cutter|flower\s*mo[u]?ld|rose\s*mo[u]?ld|salt\s*lamp\s*mo[u]?ld)\b/i,
  },
  {
    category: "Artisan Soap Bases",
    reason: "Non-mold melt-and-pour soap base",
    re: /\b(soap\s*bases?|melt\s*(?:and|&|n)\s*pour\s*bases?|glycerin\s*soap\s*bases?|goat\s*milk\s*(?:soap\s*)?bases?|shea\s*butter\s*soap\s*bases?|charcoal\s*soap\s*bases?|aloe\s*vera\s*soap\s*bases?|tea\s*tree\s*soap\s*bases?|transparent\s*soap\s*bases?|white\s*soap\s*bases?|ultra\s*clear\s*soap\s*bases?|syndet\s*bases?|sls\s*free\s*soap\s*bases?|olive\s*oil\s*soap\s*bases?|honey\s*soap\s*bases?|ubtan\s*soap\s*bases?|neem\s*tulsi\s*soap\s*bases?|saffron\s*soap\s*bases?|coffee\s*soap\s*bases?|turmeric\s*soap\s*bases?|oatmeal\s*soap\s*bases?)\b/i,
  },
  {
    category: "Skincare & Body Bases",
    reason: "Non-mold skincare cream, lotion, serum, or gel base",
    re: /\b(body\s*butter\s*(?:bath\s*)?bases?|lotion\s*bases?|cream\s*bases?|gel\s*bases?|aloe\s*vera\s*gel|under\s*eye\s*gel|papaya\s*gel|cucumber\s*gel|saffron\s*gel|rose\s*gel|serum\s*bases?|lip\s*balm\s*bases?|lip\s*gloss\s*bases?|face\s*wash\s*bases?|cleanser\s*bases?|toner\s*bases?|body\s*wash\s*bases?|shower\s*gel\s*bases?|moisturizer\s*bases?|cold\s*cream\s*bases?|massage\s*cream\s*bases?|pack\s*bases?|face\s*pack\s*bases?|peel\s*off\s*mask\s*bases?)\b/i,
  },
  {
    category: "Haircare & Wash Bases",
    reason: "Non-mold shampoo, conditioner, or hair mask base",
    re: /\b(shampoo\s*bases?|conditioner\s*bases?|hair\s*mask\s*bases?|hair\s*gel\s*bases?|hair\s*serum\s*bases?|hand\s*wash\s*bases?|liquid\s*soap\s*bases?|castile\s*soap\s*bases?|sulphate\s*free\s*shampoo|sulfate\s*free\s*shampoo)\b/i,
  },
  {
    category: "Body & Facial Scrubs",
    reason: "Non-mold scrub or exfoliating base",
    re: /\b(body\s*scrub\s*bases?|face\s*scrub\s*bases?|facial\s*scrub|sugar\s*scrub\s*bases?|salt\s*scrub\s*bases?|walnut\s*scrub\s*bases?|coffee\s*scrub\s*bases?|exfoliating\s*scrub\s*bases?)\b/i,
  },
  {
    category: "Essential Oils",
    reason: "Non-mold essential oil",
    re: /\b(essential\s*oils?|pure\s*distilled\s*essential|eo\b.*?\d+\s*ml)\b/i,
  },
  {
    category: "Raw Butters & Carrier Oils",
    reason: "Non-mold butter, cold-pressed oil, botanical extract, or carrier oil",
    re: /\b(shea\s*butter|cocoa\s*butter|mango\s*butter|kokum\s*butter|murumuru\s*butter|cupuacu\s*butter|avocado\s*butter|cold\s*pressed\s*oil|natural\s*therapeutic\s*grade|natural\s*extracts?\s*oil\s*soluble|amla\s*oil|bhrigraj\s*oil|bhringraj\s*oil|bakuchi\s*(?:\(babchi\)\s*)?oil|baobab\s*oil|green\s*tea\s*oil|canola\s*oil|onion\s*seed\s*oil|tamanu\s*oil|hazel\s*nut\s*oil|walnut\s*oil|almond\s*oil|jojoba\s*oil|argan\s*oil|castor\s*oil|sweet\s*almond|rosehip\s*oil|olive\s*oil|grapeseed\s*oil|hemp\s*seed\s*oil|neem\s*oil|sesame\s*oil|coconut\s*oil|fractionated\s*coconut|sunflower\s*oil|avocado\s*oil|moringa\s*oil|marula\s*oil|wheatgerm\s*oil|black\s*seed\s*oil|kalonji\s*oil|apricot\s*kernel\s*oil|macadamia\s*oil|evening\s*primrose|sea\s*buckthorn|squalane|carrier\s*oil|extra\s*virgin.*?oil)\b/i,
    excludeRe: /\b(soap\s*base|butter\s*base|oil\s*lamp|oil\s*burner|essential\s*oils?|fragrance\s*oils?|butter\s*dish|butter\s*knife|mo[u]?ld)\b/i,
  },
  {
    category: "Candle Waxes & Additives",
    reason: "Non-mold candle wax or wax additive",
    re: /\b(soy\s*wax|soya\s*wax|bees\s*wax|beeswax|paraffin\s*wax|gel\s*wax|palm\s*wax|coconut\s*wax|candle\s*wax|microcrystalline\s*wax|carnauba\s*wax|candelilla\s*wax|vybar|pillar\s*wax|container\s*wax|wax\s*flakes?|wax\s*pellets?|wax\s*slabs?)\b/i,
    excludeRe: /\b(wax\s*melt\s*mo[u]?ld|wax\s*sachet\s*mo[u]?ld|wax\s*seal\s*stamp|wax\s*seal\s*mo[u]?ld|wax\s*warmer)\b/i,
  },
  {
    category: "Fragrance Oils",
    reason: "Non-mold fragrance/aroma/perfume oil",
    re: /\b(fragrance\s*oils?|aroma\s*oils?|perfume\s*oils?|candle\s*scent\s*oils?|soap\s*fragrance|diffuser\s*oils?|reed\s*diffuser\s*oils?|scented\s*oils?)\b/i,
    excludeRe: /\b(oil\s*burner|oil\s*lamp|diffuser\s*mo[u]?ld)\b/i,
  },
  {
    category: "Hydrosols & Floral Waters",
    reason: "Non-mold hydrosol or floral water",
    re: /\b(hydrosol|floral\s*water|rose\s*water|lavender\s*water|witch\s*hazel\s*water|neroli\s*water|chamomile\s*water|peppermint\s*water)\b/i,
  },
  {
    category: "Micas & Pigments",
    reason: "Non-mold mica, pigment, dye, glitter, or colour kit",
    re: /\b(mica\s*powder|pigment\s*powder|liquid\s*pigment|alcohol\s*ink|acrylic\s*colou?r|colou?r\s*shade\s*kit|candle\s*dye|soap\s*dye|wax\s*dye|resin\s*pigment|resin\s*colou?r|fluorescent\s*pigment|glow\s*in\s*the\s*dark\s*powder|pearl\s*powder|oxide\s*pigment|iron\s*oxide|ultramarine|neon\s*pigment|glitter\s*powder|chunky\s*glitter|gold\s*leaf\s*flakes?|silver\s*leaf\s*flakes?|foil\s*flakes?|varak|warak|metallic\s*powder|shimmer\s*powder|dye\s*chips?|dye\s*blocks?|food\s*colou?r|gel\s*colou?r|edible\s*dust|luster\s*dust|petal\s*dust|gold\s*dust\s*spray|acrylic\s*paint|gouache)\b/i,
    excludeRe: /\b(palette\s*mo[u]?ld|pigment\s*tray\s*mo[u]?ld|paint\s*palette\s*mo[u]?ld|color\s*palette\s*mo[u]?ld)\b/i,
  },
  {
    category: "Wick Systems & Hardware",
    reason: "Non-mold candle wick, sustainer, or holder hardware",
    re: /\b(cotton\s*wick|wooden\s*wick|wood\s*wick|candle\s*wick|braided\s*wick|waxed\s*wick|wick\s*tabs?|wick\s*sustainers?|wick\s*stickers?|wick\s*centering|wick\s*holder|wick\s*bar|wick\s*trimmer|snuffer|candle\s*lighter|electric\s*lighter|tea\s*light\s*(?:cup|holder|case|container)|polycarbonate\s*tea\s*light|metal\s*wick|t-?light\s*(?:cup|holder|case|shell))\b/i,
  },
  {
    category: "Candle Jars & Containers",
    reason: "Non-mold glass jar, metal diya, or finished candle vessel",
    re: /\b(diwali\s*(?:gold\s*)?metal\s*(?:iron\s*)?(?:round|lotus)?\s*diya|metal\s*(?:iron\s*)?(?:round|lotus)?\s*diya|brass\s*diya|iron\s*lotus\s*diya|glass\s*candle\s*jar|candle\s*jar|candle\s*glass|shot\s*glass\s*candle|amber\s*candle\s*jar|frosted\s*candle\s*jar|urli\s*bowl\s*metal|iron\s*urli|metal\s*urli|votive\s*holder|candle\s*holder\s*glass)\b/i,
    excludeRe: /\b(mo[u]?ld|silicone)\b/i,
  },
  {
    category: "Cosmetic Jars & Bottles",
    reason: "Non-mold cosmetic container, lip balm tube, or dropper bottle",
    re: /\b(lip\s*balm\s*tubes?|lip\s*gloss\s*tubes?|lipstick\s*tubes?|deodorant\s*tubes?|roll\s*on\s*bottles?|dropper\s*bottles?|spray\s*bottles?|mist\s*bottles?|pump\s*bottles?|airless\s*pump|cream\s*jars?|pet\s*jars?|hdpe\s*bottles?|amber\s*bottles?|frosted\s*bottles?|mascara\s*tubes?|eyeliner\s*tubes?|compact\s*cases?|jar\s*with\s*lid\s*\d+\s*(?:ml|g|gm))\b/i,
  },
  {
    category: "Metal Containers & Tins",
    reason: "Non-mold aluminum/metal tin",
    re: /\b(alumin(?:um|ium)\s*tin|metal\s*tin|candle\s*tin|balm\s*tin|screw\s*lid\s*tin|slip\s*lid\s*tin|seamless\s*tin|tin\s*box(?:es)?\s*\d+\s*(?:ml|g|gm|oz))\b/i,
  },
  {
    category: "Gift Bags & Pouches",
    reason: "Non-mold pouch, gift bag, or drawstring bag",
    re: /\b(organza\s*bag|organza\s*pouch|jute\s*bag|velvet\s*pouch|drawstring\s*bag|gift\s*bags?|pvc\s*bags?|paper\s*bag|kraft\s*bag|stand\s*up\s*pouch|ziplock\s*pouch|foil\s*pouch|mylar\s*bag)\b/i,
  },
  {
    category: "Stickers & Labels",
    reason: "Non-mold sticker, label, or warning tag",
    re: /\b(warning\s*label|candle\s*warning|thank\s*you\s*sticker|kraft\s*sticker|seal\s*sticker|adhesive\s*label|vinyl\s*sticker|logo\s*sticker|jar\s*label|barcode\s*label)\b/i,
  },
  {
    category: "Packaging Boxes & Mailers",
    reason: "Non-mold box or mailer packaging",
    re: /\b(corrugated\s*box|mailer\s*box|shipping\s*box|gift\s*box(?:es)?\s*\d+|rigid\s*box|kraft\s*box|window\s*box|cake\s*box|chocolate\s*box\s*pack|cupcake\s*box|hamper\s*box|shredded\s*paper|tissue\s*paper|butter\s*paper|bubble\s*wrap|honeycomb\s*wrap)\b/i,
  },
  {
    category: "Resin & Concrete Craft",
    reason: "Non-mold resin/concrete inclusion, filler, hardware, or raw material",
    re: /\b(concrete\s*powder|gypsum\s*powder|jesmonite\s*(?:liquid|base|powder)|eco\s*resin\s*powder|concrete\s*sealer|stone\s*sealer|epoxy\s*(?:clear\s*)?resin\s*(?:and\s*harde?ner|kit|harde?ner|\d+\s*(?:ml|kg|g))|uv\s*resin\b|resin\s*harde?ner|keychain\s*rings?|key\s*ring\s*chain|jump\s*rings?|lobster\s*clasp|earring\s*hooks?|stud\s*base|bail\s*pin|eye\s*pins?|head\s*pins?|tassels?|bezel\s*setting|pendant\s*tray\s*metal|clock\s*mechanism|clock\s*hands?|clock\s*movement|led\s*wood\s*base|wooden\s*light\s*base|pop\s*socket\s*base|badge\s*reel|phone\s*grip\s*base|bookmark\s*tassel|resin\s*tape|silicone\s*tape|uv\s*lamp|uv\s*torch|crushed\s*glass|glass\s*chips?|glass\s*granules?|crystal\s*chips?|agate\s*slices?|conch\s*shell|sea\s*shell|evil\s*eye\s*beads?|pearls?\s*white|moti\s*\d+\s*g|wooden\s*slices?|dried\s*moss|faux\s*pearl|gear\s*charm|steamt?punk\s*gear|holographic\s*film|transfer\s*sheet|transfer\s*sticker)\b/i,
    excludeRe: /\b(mo[u]?ld|cavit(?:y|ies))\b/i,
  },
  {
    category: "Soap Making Tools",
    reason: "Non-mold soap making tool",
    re: /\b(soap\s*cutter|wire\s*soap\s*cutter|soap\s*beveler|soap\s*planer|soap\s*slicer|crinkle\s*cutter|wavy\s*cutter|wooden\s*soap\s*box(?!\s*mo[u]?ld)|soap\s*drying\s*rack)\b/i,
  },
  {
    category: "Studio Equipment",
    reason: "Non-mold studio tool, glove, stick, funnel, cup, or equipment",
    re: /\b(popsicle\s*sticks?|wooden\s*sticks?|ice\s*cream\s*sticks?|bamboo\s*sticks?|skewers?|toothpicks?|disposable\s*gloves?|nitrile\s*gloves?|latex\s*gloves?|poly\s*gloves?|hand\s*gloves?|folding\s*funnel|collapsible\s*funnel|silicone\s*funnel|plastic\s*funnel|mini\s*funnel|measuring\s*(?:cups?|jars?)|mixing\s*cups?|silicone\s*cup|color\s*separation\s*jug\s*cup|beakers?|graduated\s*cylinder|pouring\s*pitcher|pouring\s*pot|melting\s*pot|wax\s*melter|double\s*boiler|thermometer|infrared\s*thermometer|digital\s*scale|weighing\s*scale|kitchen\s*scale|spatulas?|silicone\s*brush|pastry\s*brush|pipettes?|droppers?|syringes?|heat\s*gun|hot\s*air\s*gun|mini\s*mixer|frother|hand\s*blender|immersion\s*blender|stirring\s*rods?|stirrer|twigs?|tweezers?|scissor|cutter\s*knife|craft\s*knife|marker\s*pens?|apron|hair\s*net|bouffant\s*cap|face\s*shield|rubber\s*bands?|piping\s*bags?|nozzles?\s*set|icing\s*nozzle|cake\s*turntable|palette\s*knife|scraper\s*set|offset\s*spatula|rolling\s*pin|bench\s*scraper|pastry\s*bag|whisk\b|tongs\b|strainer|sieve|funnel)\b/i,
  },
];

// BROAD domain cue detectors so ZERO multi-domain titles slip through Stage 1!
const DOMAIN_RES = {
  festive: /\b(diwali|diya|ganesh(?:a)?|ganpati|lakshmi|laxmi|ram\s*mandir|modak|rakhi|rakshabandhan|christmas|xmas|santa|reindeer|elk|snowflake|snowman|gingerbread|halloween|skull|pumpkin|ghost|witch|bat|easter|bunny|valentine|cupid|holi|eid|ramadan|navratri|durga|shiva|lingam|buddha)\b/i,
  candle: /\b(candle|pillar|taper|votive|wax\s*melt|wax\s*sachet|wick|tealight|tea\s*light|aroma\s*wax|soy\s*wax)\b/i,
  resinArt: /\b(resin|epoxy|uv\s*resin|crystal\s*drop\s*glue|drop\s*glue|keychain|bookmark|domino|chess|shaker|earring|jewel(?:ry|lery)|alphabet|comb|bangle|ring\s*mo[u]?ld|pendant|coaster|pyramid|geode|ashtray|phone\s*stand|photo\s*frame|agate)\b/i,
  ecoResin: /\b(jesmonite|concrete|cement|gypsum|plaster|terrazzo|eco[- ]?resin|stone\s*mo[u]?ld|planter|flower\s*pot|vase|incense\s*holder|urli)\b/i,
  soap: /\b(soap|bath\s*bomb|shampoo\s*bar|lotion\s*bar|massage\s*bar)\b/i,
  culinary: /\b(fondant|gum\s*paste|sugar\s*paste|sugarcraft|flip\s*sugar|chocolate|candy|gummy|gummies|jelly(?!\s*fish)|cake|cupcake|muffin|macaron|brownie|waffle|doughnut|lollipop|popsicle|kulfi|ice\s*cube|ice\s*tray|baking|cookie\s*cutter|biscuit|pastry|pie\s*pan|tart\s*ring|bundt|madeleine|cannele|praline|marshmallow|pudding|mousse|entremet|bread)\b/i,
  tray: /\b(trinket|vanity\s*tray|rolling\s*tray|serving\s*tray|oval\s*tray|round\s*tray|rectangular\s*tray|organizer\s*mo[u]?ld|storage\s*box|storage\s*jar)\b/i,
};

function detectDomains(text) {
  const hits = [];
  for (const [domain, re] of Object.entries(DOMAIN_RES)) {
    if (re.test(text)) hits.push(domain);
  }
  return hits;
}

function csvEscape(v) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function writeCsv(filePath, headers, rows) {
  const lines = [headers.map(csvEscape).join(",")];
  for (const r of rows) {
    lines.push(headers.map((h) => csvEscape(r[h])).join(","));
  }
  fs.writeFileSync(filePath, lines.join("\n") + "\n", "utf8");
}

function seededShuffle(arr, seed = 42) {
  const copy = [...arr];
  let s = seed;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function main() {
  const products = JSON.parse(fs.readFileSync(PRODUCTS_PATH, "utf8"));
  const initialCount = products.length;
  const moulds = products.filter((p) => p.department === TARGET_DEPT);

  console.log(`Loaded ${initialCount} total products (${moulds.length} in "${TARGET_DEPT}").`);

  const stage1Moves = [];
  const quarantine = [];
  const visionQueue = [];
  const goldBuckets = {
    nonMold: [],
    zeroCue: [],
    multiDomain: [],
    singleCue: [],
    festive: [],
  };

  const countByReason = {};
  const countByTarget = {};

  for (const p of moulds) {
    const title = String(p.name || "").trim();
    const desc = String(p.description || "").trim();
    const text = title; // title-only for high precision (descriptions contain generic boilerplate!)
    const hasMoldWord = MOLD_WORD_RE.test(text);
    const isToolNotMold = TOOL_NOT_MOLD_RE.test(text) && !/\b(?:mo[u]?ld)\b/i.test(text);
    const domains = detectDomains(text);

    // 1. Quarantine check (shipping fees, surgical masks — never delete URLs, flag for owner archive decision)
    if (QUARANTINE_RE.test(text)) {
      quarantine.push({
        id: p.id,
        name: title,
        currentCategory: p.category,
        price: p.price,
        inStock: p.inStock,
        image: p.image || "",
        reason: "Non-catalog junk/compliance item (shipping fee or medical mask)",
      });
      goldBuckets.nonMold.push({ ...p, bucket: "nonMold", proposedCategory: "QUARANTINE" });
      continue;
    }

    // 2. High-precision Non-Mold extraction
    let matchedNonMold = null;
    if (!hasMoldWord || isToolNotMold) {
      for (const rule of NON_MOLD_RULES) {
        if (rule.re.test(text) && !(rule.excludeRe && rule.excludeRe.test(text))) {
          matchedNonMold = rule;
          break;
        }
      }
    }
    // Special case: explicit raw material title with NO mold cue AND raw base/oil/chemical keyword
    if (
      !matchedNonMold &&
      /\b(only\s*body\s*butter\s*base|body\s*butter\s*(?:bath\s*)?bases?|soap\s*bases?|shampoo\s*bases?|lotion\s*bases?|gel\s*bases?|serum\s*bases?|iscaguard|phenoxyethanol|fragrance\s*oils?|essential\s*oils?)\b/i.test(text) &&
      !/\bmo[u]?ld\b/i.test(text)
    ) {
      for (const rule of NON_MOLD_RULES) {
        if (rule.re.test(text) && !(rule.excludeRe && rule.excludeRe.test(text))) {
          matchedNonMold = rule;
          break;
        }
      }
    }

    if (matchedNonMold) {
      const targetDept = CATEGORY_TO_DEPT[matchedNonMold.category];
      if (!targetDept) {
        throw new Error(`Missing department mapping for category: ${matchedNonMold.category}`);
      }
      const move = {
        id: p.id,
        name: title,
        price: p.price,
        inStock: p.inStock,
        image: p.image || "",
        oldDepartment: p.department,
        oldCategory: p.category,
        newDepartment: targetDept,
        newCategory: matchedNonMold.category,
        moveType: "NON_MOLD_EXTRACTION",
        confidence: 0.97,
        reason: matchedNonMold.reason,
      };
      stage1Moves.push(move);
      countByReason[move.moveType] = (countByReason[move.moveType] || 0) + 1;
      countByTarget[`${move.newDepartment} :: ${move.newCategory}`] =
        (countByTarget[`${move.newDepartment} :: ${move.newCategory}`] || 0) + 1;
      goldBuckets.nonMold.push({ ...p, bucket: "nonMold", proposedCategory: move.newCategory });
      continue;
    }

    // 3. Flag zero-cue / multi-domain / festive molds for Gold Set & Vision AI Queue
    const images = Array.isArray(p.images) && p.images.length > 0 ? p.images : p.image ? [p.image] : [];
    const missingImg =
      images.length === 0 ||
      images.every((u) => !u || u === "/og-image.jpg" || u.includes("og-image"));

    // 4. High-precision UNAMBIGUOUS cross-domain mold moves (ONLY single clear domain, no festive conflict!)
    let crossMove = null;
    const nonFestive = !domains.includes("festive");
    const nonTrayOnly = domains.filter((d) => d !== "tray");

    if (nonFestive && nonTrayOnly.length === 1 && hasMoldWord) {
      const dom = nonTrayOnly[0];
      if (dom === "candle" && p.category !== "Candle & Pillar Moulds") {
        crossMove = {
          newCategory: "Candle & Pillar Moulds",
          reason: "Explicit candle/pillar/wax-melt mold in wrong category",
        };
      } else if (dom === "resinArt" && p.category !== "Resin Art & Casting Moulds") {
        crossMove = {
          newCategory: "Resin Art & Casting Moulds",
          reason: "Explicit glossy epoxy resin art mold (keychain/coaster/earring/bookmark/etc.)",
        };
      } else if (dom === "ecoResin" && p.category !== "Eco-Resin & Stone Moulds") {
        crossMove = {
          newCategory: "Eco-Resin & Stone Moulds",
          reason: "Explicit concrete/gypsum/jesmonite/planter mold in wrong category",
        };
      } else if (dom === "soap" && p.category !== "Soap & Bar Moulds") {
        crossMove = {
          newCategory: "Soap & Bar Moulds",
          reason: "Explicit soap bar/loaf/bath-bomb mold in wrong category",
        };
      } else if (
        dom === "culinary" &&
        !["Culinary & Fondant Moulds", "Cake & Chocolate Decorating"].includes(p.category)
      ) {
        crossMove = {
          newCategory: "Culinary & Fondant Moulds",
          reason: "Explicit fondant/chocolate/candy/baking mold in wrong category",
        };
      }
    }

    if (crossMove) {
      const move = {
        id: p.id,
        name: title,
        price: p.price,
        inStock: p.inStock,
        image: p.image || "",
        oldDepartment: p.department,
        oldCategory: p.category,
        newDepartment: TARGET_DEPT,
        newCategory: crossMove.newCategory,
        moveType: "HIGH_CONF_CROSS_DOMAIN_MOLD",
        confidence: 0.92,
        reason: crossMove.reason,
      };
      stage1Moves.push(move);
      countByReason[move.moveType] = (countByReason[move.moveType] || 0) + 1;
      countByTarget[`${move.newDepartment} :: ${move.newCategory}`] =
        (countByTarget[`${move.newDepartment} :: ${move.newCategory}`] || 0) + 1;
      goldBuckets.singleCue.push({ ...p, bucket: "singleCue", proposedCategory: move.newCategory });
    } else {
      // Bucket for gold-200 calibration set
      if (domains.includes("festive")) {
        goldBuckets.festive.push({ ...p, bucket: "festive", proposedCategory: p.category });
      } else if (domains.length === 0) {
        goldBuckets.zeroCue.push({ ...p, bucket: "zeroCue", proposedCategory: p.category });
      } else if (domains.length > 1) {
        goldBuckets.multiDomain.push({ ...p, bucket: "multiDomain", proposedCategory: p.category });
      } else {
        goldBuckets.singleCue.push({ ...p, bucket: "singleCue", proposedCategory: p.category });
      }
    }

    // Queue EVERY remaining mold that isn't a single-cue already-matching item — wait:
    // Queue zero-cue, multi-domain, missing-image, festive, and all molds not moved by high-conf single cue
    // (Cross-domain unambiguous molds can be spot-checked in Stage 4; keeping them out of the urgent queue cuts API cost!)
    const needsVision =
      missingImg ||
      domains.length === 0 ||
      domains.length > 1 ||
      domains.includes("festive") ||
      ["Silicone & Baking Molds", "General Silicone Moulds", "Storage & Trays"].includes(p.category);

    if (needsVision && !crossMove) {
      visionQueue.push({
        id: p.id,
        name: title,
        description: desc.slice(0, 400),
        currentCategory: p.category,
        currentDepartment: p.department,
        price: p.price,
        inStock: p.inStock,
        domainsFromTitle: domains,
        hasMoldWord,
        missingImage: missingImg,
        images: missingImg ? [] : Array.from(new Set(images)).slice(0, 3),
        bucket: missingImg
          ? "missing_image"
          : domains.includes("festive")
          ? "festive"
          : domains.length === 0
          ? "zero_cue"
          : domains.length > 1
          ? "multi_domain"
          : "catch_all_verify",
      });
    }
  }

  // Build stratified 200-SKU gold-standard set (40 per bucket)
  const goldRows = [
    ...seededShuffle(goldBuckets.nonMold, 101).slice(0, 40),
    ...seededShuffle(goldBuckets.zeroCue, 202).slice(0, 40),
    ...seededShuffle(goldBuckets.multiDomain, 303).slice(0, 40),
    ...seededShuffle(goldBuckets.singleCue, 404).slice(0, 40),
    ...seededShuffle(goldBuckets.festive, 505).slice(0, 40),
  ].map((p) => ({
    id: p.id,
    bucket: p.bucket,
    name: p.name,
    currentCategory: p.category,
    stage1ProposedCategory: p.proposedCategory,
    price: p.price,
    imageUrl: p.image || "",
    groundTruthCategory: "",
    isMold_YesNo: "",
    notes: "",
  }));

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const runId = `recat-moulds-stage1-${new Date().toISOString().slice(0, 10)}`;
  const auditPayload = {
    runId,
    generatedAt: new Date().toISOString(),
    appliedToProductsJson: APPLY,
    totals: {
      catalogTotal: initialCount,
      mouldsDeptBefore: moulds.length,
      stage1Moves: stage1Moves.length,
      nonMoldExtractions: countByReason.NON_MOLD_EXTRACTION || 0,
      crossDomainMoldMoves: countByReason.HIGH_CONF_CROSS_DOMAIN_MOLD || 0,
      quarantineFlagged: quarantine.length,
      visionQueueCount: visionQueue.length,
      goldSetCount: goldRows.length,
    },
    countByTarget,
    quarantine,
    moves: stage1Moves,
  };

  fs.writeFileSync(path.join(OUT_DIR, "recat-moulds-stage1.json"), JSON.stringify(auditPayload, null, 2), "utf8");
  writeCsv(
    path.join(OUT_DIR, "recat-moulds-stage1.csv"),
    ["id", "moveType", "oldCategory", "newDepartment", "newCategory", "price", "inStock", "name", "reason", "image"],
    stage1Moves
  );
  writeCsv(
    path.join(OUT_DIR, "recat-moulds-quarantine.csv"),
    ["id", "currentCategory", "price", "inStock", "name", "reason", "image"],
    quarantine
  );
  writeCsv(
    path.join(OUT_DIR, "recat-moulds-gold-200.csv"),
    ["id", "bucket", "currentCategory", "stage1ProposedCategory", "price", "name", "imageUrl", "groundTruthCategory", "isMold_YesNo", "notes"],
    goldRows
  );
  fs.writeFileSync(path.join(OUT_DIR, "recat-moulds-vision-queue.json"), JSON.stringify(visionQueue, null, 2), "utf8");

  console.log("\n=== Stage 1 Summary ===");
  console.log(JSON.stringify(auditPayload.totals, null, 2));
  console.log("\nTarget Breakdown:");
  for (const [k, v] of Object.entries(countByTarget).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(v).padStart(4)}  ${k}`);
  }
  console.log(`\nQuarantined (${quarantine.length}):`);
  for (const q of quarantine) {
    console.log(`  [${q.id}] ₹${q.price} | ${q.currentCategory} | ${q.name}`);
  }

  if (APPLY) {
    const moveMap = new Map(stage1Moves.map((m) => [m.id, m]));
    let updatedCount = 0;
    const nextProducts = products.map((p) => {
      const m = moveMap.get(p.id);
      if (!m) return p;
      updatedCount++;
      const existingTags = Array.isArray(p.tags) ? p.tags : [];
      const auditTag = `recat:${runId}`;
      const nextTags = existingTags.includes(auditTag) ? existingTags : [...existingTags, auditTag];
      return {
        ...p,
        department: m.newDepartment,
        category: m.newCategory,
        tags: nextTags,
      };
    });

    if (nextProducts.length !== initialCount) {
      throw new Error(`Safety abort: product count changed (${initialCount} -> ${nextProducts.length})`);
    }

    const tmpPath = `${PRODUCTS_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextProducts, null, 2), "utf8");
    fs.renameSync(tmpPath, PRODUCTS_PATH);
    console.log(`\nAPPLIED ${updatedCount} moves atomically to src/lib/data/products.json (total count preserved: ${nextProducts.length}).`);
  } else {
    console.log("\nDRY RUN complete. Re-run with --apply to update src/lib/data/products.json.");
  }

  console.log(`Outputs written to: ${OUT_DIR}`);
}

main();
