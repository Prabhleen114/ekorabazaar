---
title: "Engineering a Wick System with Data: Heat Output, Burn Rate and Melt Pool"
description: "Engineer candle wicks with data: target 3.5–8.5 g/h burn rates, 20–35 mm flames, diameter wick matrices, linear regression, and worked test costs."
publishedAt: "2026-12-06T09:00:00.000Z"
updatedAt: "2026-12-06T09:00:00.000Z"
author: "Ekora Bazaar Editorial Team"
domain: "candle"
level: "Expert"
topicNumber: 19
tags:
  - "Candle Waxes & Additives"
  - "Candle Making"
readingTimeMinutes: 6
---

Guessing wick sizes by trial and error wastes wax, fragrance oil, and weeks of curing time. When you treat a candle wick as a calibrated fuel pump rather than a piece of string, you can match heat output to container geometry using measurable data. Before selecting hardware from our [wick systems and hardware](/wholesale/wick-systems-hardware) catalogue, review how burn rate, flame geometry, and linear regression turn wick testing into a repeatable engineering workflow.

## Core Metrics: Burn Rate, Flame Size, and Melt Pool

Three measurements govern container candle safety and scent performance:

- **Burn rate** (rate of consumption, or RoC): the mass of wax and fragrance consumed per hour, expressed in grams per hour (`g/h`). For single-wick soy or coconut-soy candles in `50–65 mm` jars, target `3.5–5.5 g/h`. For `70–85 mm` jars, target `5.5–8.5 g/h`.
- **Flame size**: the visible flame height measured in millimetres (`mm`) from the molten wax pool to the flame tip during a steady burn. Keep flames within `20–35 mm` (`2.0–3.5 cm`). Flames under `15 mm` starve the melt pool and tunnel; flames over `40 mm` generate soot and overheat glass.
- **Melt pool**: the liquid wax puddle formed on the candle surface. An engineered wick creates a full wall-to-wall pool `6–12 mm` deep within roughly `1 hour per 25 mm` of container inner diameter during a `3–4 hour` test cycle.

Always verify your wax's drop melt point (`°C`), viscosity, and maximum fragrance load on your supplier's Technical Data Sheet (TDS) before locking a wick bracket, because higher-viscosity waxes like beeswax (`62–65 °C`) demand higher capillary draw than `464` soy wax (`45–48 °C`). If you are starting your first soy batch, review [How to Make a Soy Container Candle Step by Step](/blog/how-to-make-a-soy-container-candle-step-by-step) first.

> **Safety Warning:** Burn testing involves open flames, molten wax (`55–85 °C`), and thermal stress on glass. Test on a level, non-combustible tile away from drafts, space jars at least `100 mm` apart, never exceed `4 hours` per burn cycle, and stop immediately if the outer glass wall exceeds `60 °C` or the flame climbs above `45 mm`.

## How to Measure Grams per Hour (`g/h`)

1. Trim the wick to `5 mm` and record total starting mass (`W_initial`, e.g., `240.0 g`) on a `0.1 g` digital scale.
2. Light the candle and burn for an exact timed interval (`t = 4.0 hours`).
3. Measure flame height (`mm`), melt pool diameter (`mm`), melt pool depth (`mm`), and outer glass wall temperature (`°C`) at hour 4 before extinguishing.
4. Let the candle cool for `2 hours` at `24–26 °C`, then weigh again (`W_final`, e.g., `222.4 g`).
5. Calculate `Burn Rate = (W_initial - W_final) / t`. Here, `(240.0 - 222.4) / 4.0 = 4.4 g/h`.

Log three consecutive `4-hour` cycles (early, mid-jar, and lower-third) because heat retention rises as the melt pool drops deeper inside the vessel.

## Building a Wick Matrix by Diameter

A **wick matrix** maps container inner diameter (`ID`) and wax family against candidate wick sizes so every new fragrance only requires a 3-wick bracket test instead of ten random burns.

| Inner Diameter (`mm`) | Wax Blend | Target Burn Rate (`g/h`) | Initial Wick Bracket | Target 4h Pool Depth (`mm`) |
| --- | --- | --- | --- | --- |
| `50–60` | 100% Soy (`464`) | `3.5–4.8` | 24–40 ply flat/braided | `6–10` |
| `61–72` | 100% Soy (`464`) | `4.8–6.2` | 40–50 ply / medium core | `7–11` |
| `73–85` | Soy-Coconut (`80:20`) | `6.0–8.5` | Large single or twin 24 ply | `8–12` |
| `86–105` | Paraffin-Soy (`50:50`) | `8.5–12.0` | Twin or triple wicks | `8–12` |

Fragrance density and vanillin content alter capillary flow, so pair this matrix with [How to Pick Fragrance Oils That Work in Wax](/blog/how-to-pick-fragrance-oils-that-work-in-wax) and our [wick systems guide](/guides/wick-systems-hardware).

## Regression Across Jar Sizes and Your Wick Database

**Linear regression** fits a straight line (`y = mx + c`) predicting required burn rate (`y`, in `g/h`) from container inner diameter (`x`, in `mm`) for a fixed wax and `8%` fragrance load. Once you record `8–12` validated candles across `55 mm`, `70 mm`, and `85 mm` jars, plot inner diameter against passing burn rate in a spreadsheet. Each `10 mm` increase in jar diameter typically raises required burn rate by `1.2–1.6 g/h` in soy wax.

Structure your internal **wick database** with ten fixed columns: `Batch_ID`, `Wax_SKU`, `TDS_Melt_Point_C`, `Fragrance_SKU`, `Fragrance_Load_%`, `Jar_ID_mm`, `Wick_Code`, `Cycle_1_g_per_h`, `Cycle_3_Glass_Temp_C`, and `Pass_Fail`. Within two seasonal launches, new SKUs take one confirmation bracket instead of four weeks of guesswork.

## Worked Example

Suppose you benchmark a 3-wick bracket in a `120 ml Frosted Glass Jar` (~`56 mm` ID, ₹55/jar) using `464 Soy Wax Granules` (₹320/kg) from [candle waxes and additives](/wholesale/candle-waxes-additives) at `8%` fragrance load (`90 g` total fill per jar; `270 g` across 3 jars = `248.4 g` wax + `21.6 g` oil, ~`22.7 ml` at `0.95 g/ml`).

- **3 × 120 ml Frosted Glass Jars:** `3 × ₹55` = `₹165.00`
- **464 Soy Wax Granules (`248.4 g`):** `0.2484 kg × ₹320` = `₹79.49`
- **Candle Fragrance Oil (`22.7 ml` from a ₹250 / 50 ml bottle = ₹5.00/ml):** `₹113.50`
- **3 × 40-Strand Braided Wicks 80mm (`₹140 / 20 pcs` = ₹7.00/pc):** `₹21.00`
- **3 × Wick Stickers (`₹100 / 80 drops` = ₹1.25/drop):** `₹3.75`
- **Total consumable test cost:** `₹382.74` (`₹127.58` per test candle), weighed on a Digital Scale (₹320) with temperatures tracked via a Digital Thermometer (₹310).

After a `4.0-hour` burn, Wick A (`3.3 g/h`, `44 mm` pool) tunnelled, Wick C (`6.0 g/h`, `38 mm` flame, `67 °C` wall) overheated, and Wick B hit `4.4 g/h` with a `56 mm` pool, `8 mm` depth, and `26 mm` flame—giving you a verified database entry.

## Frequently Asked Questions

### What is the ideal burn rate in grams per hour for a soy container candle?
For a standard 50–65 mm single-wick soy container candle, aim for 3.5–5.5 g/h; medium 70–85 mm jars typically need 5.5–8.5 g/h. Always confirm these targets alongside a 20–35 mm flame height and glass wall temperatures under 60 °C on your third burn cycle.

### How many test burns do I need before building a wick regression curve?
You can test 3–4 jar diameters (such as 55 mm, 70 mm, and 85 mm) using the same wax and 8% fragrance load, logging passing g/h values across 8–12 candles. Fitting a linear regression (y = mx + c) gives a reliable starting burn rate whenever you adopt a new jar diameter within that range.

### Can I use the same wick size across all fragrances in the same jar?
No—fragrance oils change wax viscosity and capillary draw, and heavy vanillin or citrus terpenes can either clog or accelerate a wick. Keep your validated wick database segmented by wax SKU, fragrance family, and load percentage rather than assuming one wick fits every scent.

### Why should I weigh burn rate across multiple 4-hour cycles instead of just the first burn?
Test at least three 4-hour burn cycles: top (hour 0–4), middle (around 50% wax remaining), and bottom (final 20–25 mm of wax). Lower-third burns trap more radiant heat inside the jar, which is where borderline over-wicked candles usually exceed 60 °C on the glass wall.

## What to Read Next

- **Recommended next (Deep Dive):** [How to Make a Soy Container Candle Step by Step](/blog/how-to-make-a-soy-container-candle-step-by-step)
- **Recommended next (Deep Dive):** [How to Pick Fragrance Oils That Work in Wax](/blog/how-to-pick-fragrance-oils-that-work-in-wax)
- **Beginner Track:** [How to Choose the Right Wick for Your Jar](/blog/how-to-choose-the-right-wick-for-your-jar)
- **Intermediate Track:** [How to Pick Fragrance Oils That Work in Wax](/blog/how-to-pick-fragrance-oils-that-work-in-wax)
- **Expert Track:** [Engineering a Wick System with Data: Heat Output, Burn Rate and Melt Pool](/blog/engineering-a-wick-system-with-data-heat-output-burn-rate-and-melt-pool)
- **Category Buying Hub:** [How to Choose Candle Making](/guides/candle-waxes-additives)
