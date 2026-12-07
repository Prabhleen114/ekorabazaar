---
title: "Root-Cause Analysis for Candle Defects Using Designed Experiments"
description: "Fix frosting, sinkholes, and weak throw using OFAT and 2x2x2 factorial experiments—test 8 soy jars for ₹1,022 (₹128/jar) and isolate root causes fast."
publishedAt: "2026-12-06T09:00:00.000Z"
updatedAt: "2026-12-06T09:00:00.000Z"
author: "Ekora Bazaar Editorial Team"
domain: "candle"
level: "Expert"
topicNumber: 22
tags:
  - "Candle Waxes & Additives"
  - "Candle Making"
readingTimeMinutes: 6
---

When a soy candle cracks around the wick or shows chalky patches, random tweaking wastes wax and fragrance oil. **Root-cause analysis (RCA)** is the structured method of isolating the true process driver behind a defect, and **Design of Experiments (DOE)** varies inputs in a planned pattern so you can separate real effects from noise. First, review common visual symptoms in [Why Your Candle Has Frosting, Wet Spots, Sinkholes or Tunnelling](/blog/why-your-candle-has-frosting-wet-spots-sinkholes-or-tunnelling) so every run is scored consistently.

> **Safety Warning:** Hot wax causes severe burns and fragrance oils are combustible. Use a double boiler or thermostatic melter, monitor temperatures with a calibrated digital thermometer, never exceed 90 °C, keep a metal lid or dry-powder extinguisher nearby, and check your supplier's Technical Data Sheet (TDS) and Safety Data Sheet (SDS) for flashpoints before adding fragrance.

## Step 1: One Factor at a Time (OFAT)

**One Factor at a Time (OFAT)** holds every ingredient and step constant while changing one variable across 3–4 jars. Use OFAT first to narrow a wide range before running a matrix.

If 464 soy wax shows sinkholes, lock your jar (120ml frosted glass), wick, fragrance load (8%), melt temp (82 °C), addition temp (72 °C), and room ambient (25 °C). Pour three jars at **55 °C**, **62 °C**, and **68 °C**, spaced 10 cm apart. After 48 hours, measure sinkhole depth (mm) and frosting (%).

OFAT misses **interactions**—when Variable A behaves differently depending on Variable B. For instance, when tuning colourants as in [Dyes, Mica and Pigments in Candles: Dosage, Clogging and Colour Fade](/blog/dyes-mica-and-pigments-in-candles-dosage-clogging-and-colour-fade), a pigment load that burns cleanly at 6% fragrance may clog the wick at 10% fragrance.

## Step 2: Two-Level Factorial Test (2³ DOE)

A **two-level factorial design** tests factors together at Low (`-`) and High (`+`) levels. With 3 factors—Pour Temperature (`A`: 55 °C vs 68 °C), Fragrance Load (`B`: 6% vs 10%), and Cure Time (`C`: 3 vs 14 days)—you pour **2 × 2 × 2 = 8 jars** from one master melt. Confirm your High load and pour range match your supplier's TDS, and verify blend weights with the [Fragrance Load Calculator](/tools/fragrance-load-calculator).

| Run | Pour Temp (A) | Fragrance (B) | Cure (C) | Defect (0–3) | Throw (1–5) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | 55 °C (`-`) | 6% (`-`) | 3 d (`-`) | 0 (smooth) | 2 |
| 2 | 68 °C (`+`) | 6% (`-`) | 3 d (`-`) | 2 (sinkhole) | 2 |
| 3 | 55 °C (`-`) | 10% (`+`) | 3 d (`-`) | 1 (light frost) | 3 |
| 4 | 68 °C (`+`) | 10% (`+`) | 3 d (`-`) | 3 (sweat + crack) | 3 |
| 5 | 55 °C (`-`) | 6% (`-`) | 14 d (`+`) | 0 (smooth) | 3 |
| 6 | 68 °C (`+`) | 6% (`-`) | 14 d (`+`) | 2 (sinkhole) | 3 |
| 7 | 55 °C (`-`) | 10% (`+`) | 14 d (`+`) | 1 (light frost) | 5 |
| 8 | 68 °C (`+`) | 10% (`+`) | 14 d (`+`) | 3 (sweat + crack) | 4 |

Score defects (`0` = none, `1` = frost <25%, `2` = sinkhole >2 mm or frost >25%, `3` = crack or oil sweating) and rate **hot throw** (scent strength in a closed 12 m² room after a 3-hour burn) from `1` to `5`. See wax cooling behaviour in our [Candle Waxes and Additives Guide](/guides/candle-waxes-additives).

## Reading Main Effects and Interactions

Calculate each **main effect** by subtracting the Low (`-`) average from the High (`+`) average:

- **Pour Temp on Defects:** High `(2+3+2+3)/4 = 2.50` minus Low `(0+1+0+1)/4 = 0.50` = **+2.00**. High pour heat drives defects.
- **Fragrance Load on Hot Throw:** High `(3+3+5+4)/4 = 3.75` minus Low `(2+2+3+3)/4 = 2.50` = **+1.25**.
- **Cure Time on Hot Throw:** High `(3+3+5+4)/4 = 3.75` minus Low `(2+2+3+3)/4 = 2.50` = **+1.25**.

Comparing Runs 7 and 8 reveals the **interaction**: Run 7 (`55 °C`, `10%`, `14 d`) hits `5/5` hot throw with minimal frost (`1`), while Run 8 (`68 °C`, `10%`, `14 d`) sweats oil (`3`) and drops throw to `4` because excess heat flashes off top notes.

## Worked Example: 8-Jar Soy Factorial Batch

Using Ekora Bazaar's [Candle Waxes and Additives](/wholesale/candle-waxes-additives) rates, here is the budget for eight 100 g test candles (800 g blend):

- **464 Soy Wax Granules** (₹320/kg = ₹0.32/g): 4 × 94 g + 4 × 90 g = **736 g** = **₹235.52**
- **Candle Fragrance Oil** (50ml at ₹200 = ₹4.00/ml): 4 × 6 g + 4 × 10 g = **64 g** (~70 ml at 0.92 g/ml; buy two 50ml bottles = ₹400, consumed = **₹280.00**)
- **120ml Frosted Glass Jars** (₹55 each): 8 jars = **₹440.00**
- **40-Strand Braided Wicks 80mm** (₹140/20 pcs = ₹7.00/pc): 8 wicks = **₹56.00**
- **Wick Stickers** (₹100/80 drops = ₹1.25/drop): 8 drops = **₹10.00**

Total consumable cost is **₹1,021.52** (**₹127.69/jar**), excluding a reusable Digital Scale (₹320) and Digital Thermometer (₹310).

## Frequently Asked Questions

### How many candles do I need for a basic two-level factorial candle experiment?
A full two-level factorial test with 3 variables (such as pour temperature, fragrance load, and cure time) requires 2 × 2 × 2 = 8 jars. If your budget is tight, a 4-jar half-fraction design screens main effects first, though it cannot separate two-factor interactions.

### Why did changing pour temperature fix sinkholes in winter (18 °C) but fail in summer (34 °C)?
Ambient room temperature directly controls cooling speed, which interacts with pour temperature and wax shrinkage. When room temperature rises by 16 °C, a 65 °C pour cools much more slowly, so always log ambient °C and relative humidity (%) alongside every test run.

### What is the maximum fragrance load I should test in 464 soy wax?
Set your High test level at 8% to 10% (8–10 g fragrance per 100 g total blend) and never exceed the ceiling stated on your supplier's Technical Data Sheet (TDS). Testing above the TDS limit risks oil sweating, clogged wicks, and smoky flames regardless of pour temperature.

### Can I test dyes and fragrance changes in the same 8-jar factorial run?
You can add dye dosage (for example, 0% vs 0.1% liquid dye) as a fourth variable, but a full four-factor factorial expands to 16 jars. To stay at 8 jars, lock colourant dosage at zero or a single fixed level and test dye changes in a separate 3-jar OFAT trial.

## What to Read Next

- **Recommended next (Deep Dive):** [Why Your Candle Has Frosting, Wet Spots, Sinkholes or Tunnelling](/blog/why-your-candle-has-frosting-wet-spots-sinkholes-or-tunnelling)
- **Recommended next (Deep Dive):** [Dyes, Mica and Pigments in Candles: Dosage, Clogging and Colour Fade](/blog/dyes-mica-and-pigments-in-candles-dosage-clogging-and-colour-fade)
- **Beginner Track:** [Which Jars Are Safe for Candles? Glass, Tin, Ceramic and Concrete Compared](/blog/which-jars-are-safe-for-candles-glass-tin-ceramic-and-concrete-compared)
- **Intermediate Track:** [Dyes, Mica and Pigments in Candles: Dosage, Clogging and Colour Fade](/blog/dyes-mica-and-pigments-in-candles-dosage-clogging-and-colour-fade)
- **Expert Track:** [Root-Cause Analysis for Candle Defects Using Designed Experiments](/blog/root-cause-analysis-for-candle-defects-using-designed-experiments)
- **Category Buying Hub:** [How to Choose Candle Making](/guides/candle-waxes-additives)
