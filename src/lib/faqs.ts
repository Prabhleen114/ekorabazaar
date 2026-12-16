export interface FaqItem {
  question: string;
  answer: string;
  tag?: string;
}

export const HOMEPAGE_FAQS: FaqItem[] = [
  {
    question: "What is Ekora Bazaar?",
    answer:
      "Ekora Bazaar is a B2B marketplace for wholesale craft supplies and raw materials. We connect businesses, studio creators, and bulk buyers directly with verified Indian manufacturers and distilleries, specializing in candle-making waxes, soap bases, IFRA fragrance oils, and precision silicone moulds.",
    tag: "Entity Overview"
  },
  {
    question: "Does Ekora Bazaar support bulk buying?",
    answer:
      "Yes. Products with available wholesale tiers feature transparent volume discounts directly on the product page (e.g. 12+ and 52+ units). Minimum Order Quantities (MOQ) and tiered savings are calculated automatically with no gatekept quotes needed.",
    tag: "Wholesale & B2B"
  },
  {
    question: "Does Ekora Bazaar offer returns on wholesale/raw-material orders?",
    answer:
      "To preserve batch purity and prevent contamination, standard wholesale and chemical/raw-material orders do not support returns or exchanges. Buyers can review technical data sheets (TDS), certificates of analysis (COA), and sample sizes before ordering volume slabs. Transit damage or leakages reported with continuous unboxing video within 48 hours of delivery are replaced promptly.",
    tag: "Commercial Policy"
  },
  {
    question: "How is delivery charged for bulk and international orders?",
    answer:
      "Ekora Bazaar calculates shipping transparently by total order weight in 500g slabs: ₹90 up to 1 kg (+₹25 per additional 500g) for Domestic Standard, ₹200/kg for Domestic Express, and ₹2,000/kg for International air shipping (destination customs duties payable by the customer).",
    tag: "Shipping Rate"
  },
  {
    question: "Can I get a GST tax invoice with Input Tax Credit (ITC) for business purchases?",
    answer:
      "Yes. Every purchase on Ekora Bazaar generates a compliant B2B GST tax invoice containing your company name, GSTIN, and product HSN/SAC codes for 100% Input Tax Credit (ITC) claiming. Enter your GST number during checkout to receive the tax invoice automatically upon order confirmation.",
    tag: "Tax & Compliance"
  },
  {
    question: "How are liquid raw materials and aroma chemicals packed to prevent transit leaks?",
    answer:
      "All liquid raw materials, including IFRA fragrance oils, pure essential oils, and cosmetic chemicals, are packed in chemical-resistant amber glass bottles or HDPE carboys with induction-sealed tamper-evident caps, protected by multi-layer bubble wrap and reinforced corrugated outer cartons.",
    tag: "Packaging & Safety"
  },
  {
    question: "What is the dispatch timeframe and tracking process for wholesale orders?",
    answer:
      "Standard orders dispatch within 24 to 48 business hours from our fulfillment hub in Muzaffarpur, Bihar. Real-time courier tracking numbers (Bluedart, Delhivery, DTDC) are sent automatically via SMS and WhatsApp upon handover to logistics partners.",
    tag: "Dispatch & Tracking"
  },
  {
    question: "Where does Ekora Bazaar source its raw materials?",
    answer:
      "Ekora Bazaar sources directly from verified Indian distilleries, botanical extraction facilities, and ISO/GMP-certified chemical refineries. Eliminating secondary brokers guarantees unadulterated batch purity, transparent Certificates of Analysis (COA), and competitive factory-direct pricing.",
    tag: "Sourcing & Purity"
  }
];

export function getCategoryFaqs(productName: string, category: string): FaqItem[] {
  const cat = (category || "").toLowerCase();
  const name = productName || "this raw material";
  const lowerName = name.toLowerCase();
  const combined = `${cat} ${lowerName}`;

  const isMold = /\bmoulds?|\bmolds?/i.test(combined);
  const isVesselOrPackaging =
    /\b(jars?|bottles?|containers?|tins?|box(?:es)?|mailers?|lids?|caps?|closures?|bags?|pouches|stickers?|labels?|urli|packaging)\b/i.test(
      combined
    );
  const isToolOrHardware =
    /\b(wicks?|cutters?|spatulas?|thermometers?|scales?|bevelers?|melters?|pots?|tools?|equipment|keychains?|rings?)\b/i.test(
      combined
    );

  if (isMold && !isVesselOrPackaging) {
    return [
      {
        question: `What is the temperature resistance of this silicone mould?`,
        answer: `Our precision studio moulds are manufactured from high-tear vulcanized food and craft grade silicone rated from -40°C to 230°C (-40°F to 446°F). They withstand direct molten wax, hot soap batter, and exothermic resin reactions.`,
        tag: "Material Specs"
      },
      {
        question: `Is this mould reusable and compatible with epoxy resin and Jesmonite?`,
        answer: `Yes. Engineered with micro-mirror internal polishing, castings release cleanly with zero distortion. Compatible with eco-resin (Jesmonite/acrylic composite), polyurethane resin, paraffin, soy wax, and melt & pour soap.`,
        tag: "Casting Compatibility"
      },
      {
        question: `How should I clean and preserve this mould for studio production?`,
        answer: `Wash with mild warm water and liquid dish soap. Avoid abrasive sponges, caustic solvents, or sharp fingernails. Store flat in dust-free containers away from direct UV sunlight to prevent silicone embrittlement.`,
        tag: "Studio Maintenance"
      }
    ];
  }

  if (lowerName.includes("ethanol") || lowerName.includes("alcohol")) {
    return [
      {
        question: `Is this alcohol safe for candle making?`,
        answer: `No. Ethanol sold as perfumer’s alcohol is highly flammable and is NOT recommended for candle wicks or heated applications. Use only for cold fragrance blending, perfumery, or room sprays.`,
        tag: "Safety"
      },
      {
        question: `What is the purity level of this solvent?`,
        answer: `This is 99% pure perfumer's grade alcohol, denatured specifically for cosmetic and fragrance blending. It ensures completely clear solutions with no cloudiness when mixing with aroma chemicals or essential oils.`,
        tag: "Purity & Usage"
      },
      {
        question: `Can I get an official Certificate of Analysis (COA) and MSDS sheet for this batch?`,
        answer: `Yes. Full batch-specific Certificate of Analysis (COA) and Material Safety Data Sheet (MSDS) reports are available for instant public download directly on this product page.`,
        tag: "Documentation"
      },
      {
        question: `What wholesale volume packaging is available for small businesses?`,
        answer: `We supply in 500ml, 1 Liter, 5 Liter, and bulk carboys sealed with tamper-evident caps. Tier discounts apply automatically when ordering higher volumes with a verified GST tax invoice.`,
        tag: "Wholesale & B2B"
      }
    ];
  }

  if (cat.includes("essential") || lowerName.includes("essential oil")) {
    return [
      {
        question: `How can I evaluate purity when sourcing ${name}?`,
        answer: `Look for unblended steam-distilled or cold-pressed essential oils stored in sealed amber glass or HDPE containers, and request available Certificate of Analysis (COA) or Gas Chromatography (GC-MS) data for commercial cosmetic production batches.`,
        tag: "Botanical Purity"
      },
      {
        question: `What is the recommended safe dermal dilution rate?`,
        answer: `For leave-on topical formulations (body oils, lotions), dilute conservatively between 0.5% and 2.0% in an approved carrier oil (such as Jojoba, Sweet Almond, or Fractionated Coconut Oil), verifying citrus phototoxicity and sensitizer limits. For wash-off products, check IFRA Category 9 limits.`,
        tag: "Skin Safety"
      },
      {
        question: `Can I use ${name} in scented candles and aromatherapy diffusers?`,
        answer: `Yes, though essential oils evaporate faster than synthetic candle fragrance oils due to volatile terpenes. Cool soy or beeswax before stirring essential oils to protect top notes, and always run wick and hot-throw tests.`,
        tag: "Application Guidance"
      }
    ];
  }

  if (cat.includes("fragrance") || cat.includes("scent") || lowerName.includes("fragrance") || lowerName.includes("aroma")) {
    return [
      {
        question: `What is the flash point of ${name}?`,
        answer: `Concentrated candle fragrance oils typically have flash points above 93°C (200°F) for warm wax pouring, whereas pure essential oils and solvent blends vary widely (for example, citrus essential oils can range from 45°C to 55°C). Always consult the product's Safety Data Sheet (SDS) or batch specifications before high-heat processing.`,
        tag: "Safety & Flash Point"
      },
      {
        question: `How can I verify IFRA usage limits for ${name}?`,
        answer: `Ask for or review the batch IFRA Certificate of Conformity when formulating skin-contact products such as soaps, lotions, roll-on perfumes, or lip balms. Category limits depend on whether the finished product is rinsed off (soap, wash), left on the skin (lotion, EDP), or burned in a candle.`,
        tag: "Regulatory Compliance"
      },
      {
        question: `Does this fragrance cause vanilla discoloration or ricing in cold process soap?`,
        answer: `Fragrances with vanillin content exceeding 1% may naturally oxidize to tan or brown in high pH environments. Review our technical notes above or use an approved vanilla color stabilizer when soap making.`,
        tag: "Soap Formulation"
      },
      {
        question: `Can I purchase sample vials before ordering 1 Liter or 5 Liter bulk carboys?`,
        answer: `Yes. We provide 30ml, 100ml, 500ml, and 1kg trial containers so studio perfumers and makers can evaluate cold and hot scent throws before committing to bulk manufacturing tiers.`,
        tag: "Sampling & Scale"
      }
    ];
  }

  if ((cat.includes("wax") || lowerName.includes("wax")) && !isVesselOrPackaging && !isToolOrHardware && !isMold) {
    return [
      {
        question: `What is the recommended fragrance oil load percentage for ${name}?`,
        answer: `For ${name}, the recommended fragrance load is between 6% and 10% by wax weight (approx. 60g to 100g per 1kg of melted wax). For optimal hot throw, heat wax to 80°C–85°C, add fragrance oil at 70°C–75°C, stir gently for 2 full minutes, and pour into pre-warmed vessels at 55°C–65°C.`,
        tag: "Technical Formulation"
      },
      {
        question: `What are the melting point and pouring temperature guidelines?`,
        answer: `Melting starts at approximately 48°C–52°C. Never exceed 90°C to prevent discoloration and thermal degradation of natural triglycerides. Recommended pouring temperature is between 58°C and 65°C depending on ambient room temperature and container material.`,
        tag: "Processing"
      },
      {
        question: `Is ${name} batch-tested and free from paraffin adulteration?`,
        answer: `Yes. Every production batch of ${name} on Ekora Bazaar undergoes certified laboratory gas chromatography (GC-MS) verification to guarantee 100% plant-based purity, zero toxic phthalates, and zero paraffin or petroleum waxes.`,
        tag: "Quality & Compliance"
      },
      {
        question: `Which candle wicks pair best with this wax?`,
        answer: `Cotton braided wicks (ECO and CD series) or natural untreated booster wooden wicks offer the cleanest burn pool with minimal mushrooming. Always conduct single-pour test burns for your specific vessel diameter.`,
        tag: "Wick Sizing"
      },
      {
        question: `Can I purchase bulk sacks (25kg carton / sack) with a GST invoice for small businesses?`,
        answer: `Yes. We provide automatic wholesale volume tier discounts (up to 20% off) at 12+ and 52+ units. Valid B2B GST tax invoices with input tax credit (ITC) are automatically generated with every order.`,
        tag: "Wholesale & B2B"
      }
    ];
  }

  if ((cat.includes("soap base") || lowerName.includes("soap base")) && !isVesselOrPackaging && !isToolOrHardware && !isMold) {
    return [
      {
        question: `What is the melting temperature for this soap base?`,
        answer: `Melt slowly between 55°C and 65°C using a double boiler or microwave in 15-second bursts. Avoid boiling the soap base, as excessive heat evaporates natural moisture and causes surface sweating or rubbery textures.`,
        tag: "Melting Guide"
      },
      {
        question: `Does this soap base sweat in humid Indian weather?`,
        answer: `Our ultra-clear and goat milk soap bases are formulated with low-sweat moisture balancing ingredients. To prevent glycerin sweating during monsoon season, wrap cured bars tightly in airtight shrink wrap within 45 minutes of unmoulding.`,
        tag: "Climate & Storage"
      },
      {
        question: `What percentage of additives, clays, and fragrance can I incorporate?`,
        answer: `Add up to 1% to 2% fragrance or essential oil, 0.5% botanical extracts or clays, and cosmetic mica as needed. Add ingredients when the melted base cools to 50°C–52°C before pouring to maintain clarity and suspend botanicals evenly.`,
        tag: "Formulation Limits"
      },
      {
        question: `Is this soap base SLS, SLES, and paraben-free?`,
        answer: `Yes. All artisan melt-and-pour bases on Ekora Bazaar are 100% free from harsh sodium lauryl sulfate (SLS), sodium laureth sulfate (SLES), parabens, and animal cruelty.`,
        tag: "Safety & Purity"
      }
    ];
  }

  if ((cat.includes("butter") || cat.includes("carrier oil") || lowerName.includes("butter") || lowerName.includes("carrier oil")) && !isVesselOrPackaging && !isToolOrHardware && !isMold) {
    return [
      {
        question: `Is this raw butter/carrier oil cold-pressed and unrefined?`,
        answer: `We supply pure, mechanical cold-pressed and expeller-pressed botanical oils and unrefined/deodorized cosmetic butters. Check the product certificate of analysis (COA) on this page for exact extraction method and fatty acid profiles.`,
        tag: "Extraction & Purity"
      },
      {
        question: `How should I store this botanical butter or oil to prevent rancidity?`,
        answer: `Store in airtight containers below 22°C away from moisture, oxygen, and direct sunlight. Unrefined butters and oils with high polyunsaturated fatty acid content benefit from refrigeration or addition of 0.1% Vitamin E (Tocopherol) antioxidant.`,
        tag: "Shelf Life & Storage"
      },
      {
        question: `Can I use this butter/oil directly in leave-on skincare formulations?`,
        answer: `Yes. Our raw cosmetic-grade butters and carrier oils are 100% skin safe and commonly formulated into body lotions, lip balms, hair masks, and cold-process soap bars.`,
        tag: "Topical Application"
      }
    ];
  }

  if (cat.includes("preservative") || lowerName.includes("preservative")) {
    return [
      {
        question: `What is the recommended dosage percentage for this cosmetic preservative?`,
        answer: `Most broad-spectrum preservatives in our catalog (such as Phenoxyethanol + Ethylhexylglycerin blends or Liquid Germall Plus) are formulated at 0.5% to 1.0% of the total batch weight. Always add during the cool-down phase below 45°C.`,
        tag: "Usage Rate"
      },
      {
        question: `What is the effective pH operating range?`,
        answer: `Check the technical data sheet on this page for the exact batch pH range. Most organic acid-based eco preservatives require a pH below 5.5, while paraben-free broad-spectrum blends operate effectively across pH 3.0 to 8.0.`,
        tag: "pH Stability"
      },
      {
        question: `Is this preservative formaldehyde-free and paraben-free?`,
        answer: `Yes. All cosmetic preservatives listed on Ekora Bazaar are modern, consumer-safe, formaldehyde-free, and paraben-free formulations compliant with EU and Indian cosmetic standards.`,
        tag: "Regulatory Standards"
      }
    ];
  }

  // General Raw Material Fallback
  return [
    {
      question: `Is ${name} suitable for commercial studio production?`,
      answer: `Yes. ${name} on Ekora Bazaar is sourced from verified suppliers for consistent performance from single-unit trials to bulk studio batches.`,
      tag: "Quality Control"
    },
    {
      question: `Are batch documents (COA/TDS) available when needed?`,
      answer: `When provided by the manufacturer for a batch, Certificate of Analysis (COA) and Technical Data Sheet (TDS) documents can be downloaded directly from this product page or requested via our sourcing desk.`,
      tag: "Documentation"
    },
    {
      question: `What wholesale discounts are available for small businesses?`,
      answer: `We provide automatic tier discounts on eligible bulk quantities. Valid B2B GST tax invoices with Input Tax Credit (ITC) eligibility are generated automatically at checkout.`,
      tag: "B2B Pricing"
    },
    {
      question: `What is the delivery turnaround timeline and shipping rate across India?`,
      answer: `We dispatch within 24 to 48 hours via express couriers (Bluedart, Delhivery, DTDC). Expected delivery is 4–7 days for Standard (₹90 up to 1 kg, +₹25/500g) and 2–3 days for Express (₹200/kg). International shipping is ₹2,000/kg with destination customs payable by the customer.`,
      tag: "Shipping"
    }
  ];
}

export function getWholesaleCategoryFaqs(categoryLabel: string): FaqItem[] {
  const norm = (categoryLabel || "").toLowerCase();

  // 1. Moulds first (catches "Candle & Pillar Moulds", "Soap & Bar Moulds", etc. before wax/soap)
  if (norm.includes("mould") || norm.includes("mold")) {
    return [
      {
        question: `What material are Ekora Bazaar wholesale ${categoryLabel} made from?`,
        answer: `Our moulds are precision-engineered from high-tear platinum and craft-grade silicone capable of withstanding temperatures from -40°C to 230°C. They feature mirror-smooth internal finishes for glossy, bubble-free demoulding.`
      },
      {
        question: `Are these moulds reusable for resin, Jesmonite, concrete, and candle wax?`,
        answer: `Yes. The durable silicone elasticity is multi-medium compatible. They can be reused for hundreds of casting cycles with epoxy resin, acrylic composites, soy wax, beeswax, and soap.`
      },
      {
        question: `How do I care for and store studio silicone moulds?`,
        answer: `Wash with warm soapy water after every casting cycle. Never use sharp metal tools or abrasive pads. Store flat in cool, dust-free containers away from direct UV sunlight to prevent silicone warping.`
      },
      {
        question: `Can I order sample moulds before bulk wholesale cartons?`,
        answer: `Yes. Single-unit trial orders ship pan-India from ₹90 Standard (up to 1 kg, +₹25/500g) or ₹200/kg (Express) with automatic GST invoicing and bulk tier discounts on studio restocks.`
      }
    ];
  }

  // 2. Vessels, Containers & Packaging (catches "Candle Jars & Containers" before candle/wax)
  if (
    /\b(jars?|bottles?|containers?|tins?|box(?:es)?|mailers?|lids?|caps?|closures?|bags?|pouches|stickers?|labels?|packaging)\b/i.test(
      norm
    )
  ) {
    return [
      {
        question: `How do I buy wholesale ${categoryLabel} on Ekora Bazaar?`,
        answer: `Browse our ${categoryLabel} catalog above with transparent INR unit and carton pricing. Order single trial pieces or scale to wholesale bulk packs with weight-based shipping (Standard ₹90 up to 1 kg + ₹25/500g, Express ₹200/kg) and automatic B2B GST invoicing.`
      },
      {
        question: `Are glass jars, bottles, and tins packed safely for transit across India?`,
        answer: `Yes. Fragile glass vessels, amber bottles, and metal tins are packed in partitioned corrugated cartons with protective cushioning. Any transit breakage reported with a continuous unboxing video within 48 hours is replaced promptly.`
      },
      {
        question: `Are candle jars thermal-shock resistant and compatible with soy/paraffin pours?`,
        answer: `Our candle vessels are selected for thick wall uniformity and safe heat tolerance during candle pouring and burning. Always pre-warm glass jars slightly in winter and match wick diameter to vessel width.`
      },
      {
        question: `Can I get a GST Input Tax Credit (ITC) invoice for bulk packaging orders?`,
        answer: `Yes. Enter your GSTIN at checkout to receive a compliant B2B GST tax invoice with itemized HSN codes for 100% Input Tax Credit (ITC).`
      }
    ];
  }

  // 3b. Fine Fragrances (Masculine / Feminine / Unisex / Seasonal / Designer / Oriental)
  if (norm.includes("fine fragrance")) {
    return [
      {
        question: `How can I filter Fine Fragrances on Ekora Bazaar?`,
        answer: `Every fragrance in our Fine Fragrances catalog carries one primary profile (Masculine, Feminine, or Unisex), overlapping seasonal tags (Spring, Summer, Autumn, Winter), and collection tags (Designer or Oriental) so you can quickly narrow down scents in the shop.`
      },
      {
        question: `What pack sizes are available for Fine Fragrances?`,
        answer: `All 404 Fine Fragrance Oils are available in 100 g trial packs and 1 Kg bulk studio containers with transparent INR pricing and GST invoicing.`
      },
      {
        question: `What does "(Inspired)" mean on designer-style fragrance oils?`,
        answer: `Inspired-by oils are independently formulated concentrated fragrance compounds referencing familiar olfactory profiles for perfumery and personal-care brands. They are not original trademarked perfumes or affiliated with any designer house.`
      },
      {
        question: `Can I pair Fine Fragrances with Ekora Bazaar Perfume Bases?`,
        answer: `Yes. Pair them with our unscented Pure Natural Attar Base, Reed Diffuser Base, Car Freshener Base, DPG, or Premium Alcohol Base with Fixatives Added — or message us on WhatsApp (+91 9041500605) for custom formulations.`
      }
    ];
  }

  // 3. Perfume Fragrance Oils (intent-specific)
  if (norm.includes("perfume fragrance oils")) {
    return [
      {
        question: `What oils and carriers do I need to make Eau de Parfum (EDP) or roll-on attars?`,
        answer: `Fine perfume formulation pairs concentrated skin-safe fragrance oils or pure essential oils with either Perfumer's Alcohol (99% denatured ethanol) for sprayable EDP/EDT scents (15%–25% fragrance oil) or odourless Dipropylene Glycol (DPG) / carrier oils for non-alcoholic roll-on attars.`
      },
      {
        question: `How do IFRA limits apply to perfume oils vs skin-contact mists?`,
        answer: `Alcohol-based fine perfumes and body oils fall under IFRA Category 4. Always confirm the batch IFRA documentation for maximum safe concentration before blending 20%+ extrait formulations.`
      },
      {
        question: `What bottle sizes are available for perfume fragrance oils on Ekora Bazaar?`,
        answer: `Fragrance oils and perfumery solvents are available from 15ml–100ml trial bottles up to 500ml and 1 Litre studio packs, alongside 8ml–100ml roll-on attar vials and glass EDP spray bottles.`
      },
      {
        question: `Do you provide GST invoices for commercial perfumery brands?`,
        answer: `Yes. Every domestic order includes an itemized GST tax invoice with your company GSTIN when entered at checkout, with weight-based shipping from ₹90.`
      }
    ];
  }

  // 4. Aromatherapy Oils
  if (norm.includes("aromatherapy")) {
    return [
      {
        question: `Which oils on Ekora Bazaar are best suited for aromatherapy diffusers and spa blends?`,
        answer: `Our Essential Oils and Hydrosols & Floral Waters collections feature single-botanical oils such as Lavender, Eucalyptus, Peppermint, Tea Tree, Frankincense, Neroli, Mandarin, and Vetiver suited for ultrasonic diffusers, steam inhalation blends, and massage carrier dilutions.`
      },
      {
        question: `How should I dilute pure essential oils for massage or topical skincare?`,
        answer: `Always dilute pure essential oils into a cold-pressed carrier oil (sweet almond, jojoba, coconut, or grapeseed) rather than applying neat to skin—typically 0.5% to 2% for adult body oils, while observing extra caution with potent oils like cinnamon, clove, and phototoxic citrus peels.`
      },
      {
        question: `How should aromatherapy oils be stored in warm Indian climates?`,
        answer: `Keep bottles tightly sealed in amber glass below 22°C away from UV light and moisture. Citrus essential oils oxidize fastest and stay freshest when stored cool and used within 6–12 months of opening.`
      },
      {
        question: `Can studios order trial sizes before bulk 1 Litre bottles?`,
        answer: `Yes. Most essential oils and floral hydrosols offer small sampling sizes alongside bulk studio volumes, shipped pan-India from ₹90 Standard (up to 1 kg, +₹25/500g) or ₹200/kg Express.`
      }
    ];
  }

  // 5. Fragrance, Skin-Safe Scents & Flavor Oils (catches "Candle Fragrance Oils" & "Soap Making Fragrance Oils" before wax/soap)
  if (norm.includes("fragrance") || norm.includes("scent") || norm.includes("flavor")) {
    return [
      {
        question: `How do IFRA safety limits apply to Ekora Bazaar fragrance oils?`,
        answer: `IFRA limits define the maximum safe percentage of a fragrance oil by product type—for example, candles (Category 12), rinse-off soap bars (Category 9), leave-on body lotions (Category 5A), and fine perfumes (Category 4). Check available batch documentation or contact support for the specific IFRA category limits of your chosen SKU before commercial skin-contact use.`
      },
      {
        question: `What is the difference between candle fragrance oils and skin-safe soap fragrance oils?`,
        answer: `Candle-grade fragrance oils are tuned for high-temperature wax binding and strong room projection. Skin-safe and cold-process stable fragrances are curated for soaps, bath scrubs, lotions, and personal care—always verify vanillin content, acceleration notes, and safe usage levels in test batches.`
      },
      {
        question: `How are liquid fragrance oils packed to prevent leaking during shipping?`,
        answer: `Concentrated fragrance oils are filled in sealed amber bottles or durable HDPE containers with protective cushioning and pan-India courier tracking (₹90 up to 1 kg + ₹25/500g Standard, ₹200/kg Express; ₹2,000/kg International).`
      },
      {
        question: `Can I buy trial samples before ordering 500ml or 1 Litre packs?`,
        answer: `Yes. Many fragrance oils offer 15ml, 30ml, 50ml, and 100ml trial sizes alongside 500ml and 1 Litre studio packs so makers can run test burns and curing trials first.`
      }
    ];
  }

  // 5c. Ready-to-Use Scented Reed Diffuser Bases, Car Diffuser Bases & Ready-to-Use Attars
  if (norm.includes("scented reed diffuser base") || norm.includes("car diffuser base") || norm.includes("ready-to-use attar")) {
    return [
      {
        question: `Are these ${categoryLabel} ready to use out of the bottle?`,
        answer: `Yes. Every blend in our ${categoryLabel} collection is pre-formulated and ready to bottle directly — no additional mixing or dilution is required.`
      },
      {
        question: `What pack sizes and pricing are available?`,
        answer: `Ready-to-Use Scented Reed Diffuser Bases come in 100 ml (₹300), 500 ml (₹1,200), and 1 Litre (₹2,000). Ready-to-Use Car Diffuser Bases come in 50 ml (₹200), 100 ml (₹350), 500 ml (₹1,500), and 1 Litre (₹2,800). Ready-to-Use Attars come in 50 ml (₹250), 100 ml (₹400), 500 ml (₹2,000), and 1 Litre (₹3,500).`
      },
      {
        question: `Can I request a custom fragrance or base formulation?`,
        answer: `Yes. For custom formulations, private-label scent matching, or bulk manufacturing runs, message our studio team directly on WhatsApp (+91 9041500605).`
      },
      {
        question: `Do you issue GST tax invoices for wholesale orders?`,
        answer: `Yes. Enter your GSTIN at checkout to receive a compliant B2B GST invoice with itemized HSN codes.`
      }
    ];
  }

  // 5b. Perfume Bases (reed base, DPG, perfumer's base, ethanol)
  if (norm.includes("perfume base")) {
    return [
      {
        question: `What products are included under Ekora Bazaar Perfume Bases?`,
        answer: `Our Perfume Bases collection brings together core perfumery and diffuser carriers — including alcohol-free Reed Diffuser Base, high-purity Dipropylene Glycol (DPG), Perfumer's Base, and 99% Perfumer's Alcohol (Denatured Ethanol) — for fine fragrance, reed diffusers, and car hanging diffusers.`
      },
      {
        question: `What is the difference between Reed Diffuser Base, DPG, and Perfumer's Alcohol (Ethanol)?`,
        answer: `Reed Diffuser Base is tuned for steady capillary wick draw and clean room evaporation. DPG (Dipropylene Glycol) is an odourless, low-volatility solvent commonly used for fragrance oil dilution and non-alcoholic applications. Perfumer's Alcohol (99% denatured ethanol) is engineered for fine spray perfumes (EDP/EDT) and fast-evaporating room mists.`
      },
      {
        question: `Can I order small trial bottles before buying 1 Litre or bulk studio drums?`,
        answer: `Yes. Perfume bases and solvents are available across trial sizes (100 ml–500 ml) as well as 1 Litre, 5 Litre, and bulk commercial pack sizes with GST invoicing and weight-based shipping across India.`
      },
      {
        question: `Are batch safety documents (COA, TDS, MSDS) available?`,
        answer: `Yes. Available Certificates of Analysis (COA), Technical Data Sheets (TDS), and Safety Data Sheets (MSDS) can be downloaded directly from eligible product pages or requested via our sourcing desk.`
      }
    ];
  }

  // 6. Essential Oils & Hydrosols
  if (norm.includes("essential") || norm.includes("hydrosol")) {
    return [
      {
        question: `How do you ensure purity in wholesale ${categoryLabel}?`,
        answer: `Our botanical essential oils and steam-distilled hydrosols are sourced from verified distilleries with zero mineral-oil dilution. Review batch COA/GC-MS specifications where uploaded or request documentation for bulk commercial runs.`
      },
      {
        question: `What is the shelf life and proper storage condition for botanical distillates?`,
        answer: `Store essential oils in tightly capped amber glass below 22°C away from UV light (12–24 months typical shelf life; 6–12 months for citrus oils). Keep floral hydrosols cool and uncontaminated.`
      },
      {
        question: `What volume tiers are available for indie skincare and candle studios?`,
        answer: `Available from 15ml–100ml trial bottles up to 500ml, 1 Litre, and bulk studio drums with transparent INR pricing and B2B GST invoices.`
      }
    ];
  }

  // 7. Raw Butters & Carrier Oils
  if (norm.includes("butter") || norm.includes("carrier oil")) {
    return [
      {
        question: `Are your wholesale botanical oils and butters unadulterated?`,
        answer: `Yes. We supply cold-pressed carrier oils and cosmetic-grade plant butters with zero mineral oil fillers. Check product specifications or request batch Certificate of Analysis (COA) documentation for commercial skincare runs.`
      },
      {
        question: `What is the shelf life and proper storage condition?`,
        answer: `Most cold-pressed carrier oils and raw butters have a shelf life of 12 to 24 months when stored below 22°C in a dry, dark place. Tightly sealed amber glass or HDPE packaging helps prevent oxidation.`
      },
      {
        question: `What volume tiers are available for cosmetic brands?`,
        answer: `Butters and carrier oils are available from 100g/100ml trial packs up to 5kg, 25kg, and commercial bulk tiers with GST invoicing and ₹90 base pan-India delivery (up to 1 kg, +₹25/500g).`
      }
    ];
  }

  // 8. Candle Waxes & Additives (strictly wax categories)
  if (norm.includes("wax")) {
    return [
      {
        question: `How do I buy wholesale candle waxes and additives on Ekora Bazaar?`,
        answer: `Browse our verified Indian wax suppliers above. Volume tiers (e.g. 1kg, 5kg slabs, and 25kg master cartons) with automatic wholesale pricing are clearly shown on every product page. Place your order online with transparent ₹90 base pan-India shipping (+₹25/500g above 1 kg, ₹200/kg Express) and automatic GST input tax credit (ITC) invoices.`
      },
      {
        question: `What is the difference between container soy wax and pillar soy wax?`,
        answer: `Container soy wax has a lower melting point (48°C–52°C) designed to adhere smoothly to glass jars without shrinking away. Pillar soy wax or beeswax blends have a higher melting point (58°C–65°C) and contract upon cooling, allowing easy release from silicone and polycarbonate moulds.`
      },
      {
        question: `Are your wholesale waxes tested for paraffin and pesticide adulteration?`,
        answer: `Yes. All natural soy wax flakes and beeswax supplied through Ekora Bazaar undergo gas chromatography (GC-MS) verification to ensure 100% botanical/natural origin, zero paraffin blending, and zero toxic heavy metals.`
      },
      {
        question: `What are the minimum order quantities (MOQ) for bulk candle waxes?`,
        answer: `Standard catalog MOQs start as low as 1 unit (1kg trial slab) so small businesses can conduct test burns before scaling to 12+ or 52+ carton wholesale tiers with up to 20% discount.`
      },
      {
        question: `What is the shipping cost for heavy 25kg bulk wax cartons?`,
        answer: `Ekora Bazaar calculates shipping by total order weight: ₹90 up to 1 kg (+₹25/500g) for Domestic Standard, ₹200/kg for Domestic Express, and ₹2,000/kg for International air shipping (customs payable by the customer).`
      }
    ];
  }

  // 9. Artisan Soap Bases (strictly soap base category, excluding tools/moulds/fragrances)
  if (norm.includes("soap base")) {
    return [
      {
        question: `What wholesale soap bases are available on Ekora Bazaar?`,
        answer: `We offer premium melt-and-pour bases including Ultra-Clear Glycerin, Goat Milk, Shea Butter, Aloe Vera, and African Black Soap bases. All bases are 100% SLS-free, SLES-free, and paraben-free.`
      },
      {
        question: `Do these melt-and-pour soap bases sweat in Indian humidity?`,
        answer: `Our soap bases are formulated with low-sweat vegetable glycerin balances. During high-humidity monsoon seasons, unmoulded bars should be shrink-wrapped within 45 minutes of cooling to lock in freshness and prevent moisture condensation.`
      },
      {
        question: `What fragrance and essential oil ratio can I add to melted soap base?`,
        answer: `The recommended fragrance load is 1% to 2% (approx. 10g to 20g per 1kg of soap base). Incorporate fragrance oils when the melted base has cooled down to 50°C–52°C to prevent aromatic evaporation.`
      },
      {
        question: `What are the wholesale volume tiers for soap manufacturers?`,
        answer: `Soap bases are available in 1kg blocks, 10kg cartons, and 50kg production batches with automatic volume tier discounts configured directly on the platform.`
      }
    ];
  }

  // General Wholesale Category Fallback
  return [
    {
      question: `How do I buy ${categoryLabel} in bulk on Ekora Bazaar?`,
      answer: `You can purchase ${categoryLabel} directly online through Ekora Bazaar. Browse our verified manufacturers above, review their automated wholesale tiers and minimum order quantities (MOQ), and checkout securely with weight-based pan-India shipping (₹90 up to 1 kg + ₹25/500g Standard, ₹200/kg Express).`
    },
    {
      question: `Are batch documents and quality specifications available?`,
      answer: `Every supplier on Ekora Bazaar undergoes verification. Available Certificates of Analysis (COA), Technical Data Sheets (TDS), and IFRA documentation can be downloaded from eligible product pages or requested before commercial runs.`
    },
    {
      question: `Can I get a GST Input Tax Credit (ITC) invoice?`,
      answer: `Yes. Valid B2B GST tax invoices with itemized HSN/SAC codes are generated automatically with every order. Enter your company GSTIN during checkout to receive your invoice instantly.`
    },
    {
      question: `What is the standard delivery timeframe across India?`,
      answer: `Wholesale orders dispatch within 24 to 48 hours from our fulfillment hub in Muzaffarpur, Bihar. Delivery typically takes 4–6 business days for metro locations and 6–8 days for regional destinations.`
    }
  ];
}

export function getToolFaqs(): FaqItem[] {
  return [
    {
      question: "What is the formula to calculate candle fragrance oil percentage?",
      answer:
        "The standard formula used by professional candlemakers is: Fragrance Oil Weight (grams) = Wax Weight (grams) × (Desired Fragrance Load % / 100). For example, for 500 grams of melted soy wax at an 8% fragrance load: 500 × 0.08 = 40 grams of fragrance oil."
    },
    {
      question: "What is the recommended fragrance load for 100% soy wax candles?",
      answer:
        "For 100% soy wax (such as Golden Wax 464 or pure soy flakes), the recommended fragrance load is between 6% and 10% (optimal hot throw is usually achieved at 8%–9%). Exceeding 10% may cause oil sweating, wick drowning, flame soot, or surface frosting."
    },
    {
      question: "At what temperature should fragrance oil be added to melted wax?",
      answer:
        "Heat soy wax to 80°C–85°C to break crystalline memory. Cool the wax to 70°C–75°C before adding fragrance oil. Stir gently and continuously for 2 full minutes to ensure thorough binding of aroma chemicals without burning off volatile top notes."
    },
    {
      question: "Why does fragrance oil flash point matter in candle making?",
      answer:
        "The flash point is the lowest temperature at which fragrance vapors can ignite in the presence of an open spark. Adding fragrance oil below its flash point (or keeping wax below 85°C) ensures safety and prevents delicate aromatic compounds from flashing off into the studio air."
    },
    {
      question: "How long should soy candles cure before testing hot scent throw?",
      answer:
        "Soy wax candles require a minimum of 7 to 14 days of curing at room temperature. Natural vegetable triglycerides need time to complete polymorphic crystal reorganization and fully trap fragrance oil molecules for maximum hot throw."
    }
  ];
}

export function getFormulationFaqs(title: string, excerpt: string): FaqItem[] {
  return [
    {
      question: `What is the recommended pH target for ${title}?`,
      answer: `For stable cosmetic performance, the ideal pH is between 5.0 and 5.5 for barrier and brightening serums, or 5.5 to 6.5 for hair vitality and rinse-off washes. Always test and adjust using a calibrated digital pH meter or high-accuracy test strips.`
    },
    {
      question: `Which broad-spectrum preservative is recommended for this water-containing recipe?`,
      answer: `Any aqueous cosmetic formulation requires broad-spectrum preservation against bacteria, yeast, and mold. We recommend 0.5%–1.0% Phenoxyethanol + Ethylhexylglycerin (PHEHG) or Liquid Germall Plus, incorporated during the cool-down phase below 45°C.`
    },
    {
      question: `What is the expected shelf life of this finished formulation?`,
      answer: `When prepared under sanitized studio conditions with distilled water and an approved broad-spectrum preservative at proper pH, the typical shelf life is 12 to 18 months stored in airtight pump bottles below 25°C.`
    },
    {
      question: `Can this formulation recipe be scaled up for commercial batch manufacturing?`,
      answer: `Yes. All formulation percentages are calibrated to 100% batch weight. To scale from a 100g test sample to a 10kg or 50kg production run, multiply each ingredient weight proportionally while maintaining temperature controls and high-shear blending.`
    }
  ];
}
