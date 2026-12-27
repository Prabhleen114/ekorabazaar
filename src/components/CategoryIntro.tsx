import React from "react";
import Link from "next/link";

/**
 * CategoryIntro: 200-300 word descriptions for each wholesale category.
 * REVIEW_CLAIMS.md lists all claims flagged for human verification.
 * [VERIFY] comments are in code only — none rendered to users.
 */

interface CategoryIntroProps {
  categoryLabel: string;
}

export default function CategoryIntro({ categoryLabel }: CategoryIntroProps) {
  const content = INTROS[categoryLabel];
  if (!content) return null;

  return (
    <section className="mt-16 bg-white p-8 md:p-10 rounded-3xl border border-brand-linen prose prose-stone max-w-none">
      {content}
    </section>
  );
}

const INTROS: Record<string, React.ReactNode> = {

  "Perfume Fragrance Oils": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Formulating with Perfume Fragrance Oils, Solvents &amp; Attar Bases in India
      </h2>
      <p className="mb-4">
        Whether you are crafting concentrated non-alcoholic roll-on attars, oil-based skin perfumes,
        or alcohol-based Eau de Parfum (EDP) sprays, selecting concentrated perfume fragrance oils
        paired with the right carrier solvent dictates projection, skin longevity, and clarity.
      </p>
      <p className="mb-4">
        For sprayable fine fragrances, blend skin-safe fragrance oils at 15%–20% into perfumer&apos;s
        denatured ethanol (99% alcohol base) and allow the batch to macerate in amber or flint glass
        bottles. For traditional alcohol-free attars and roll-on oils, dilute concentrated fragrance
        blends in clear, low-odor Dipropylene Glycol (DPG) or light botanical carrier oils.
      </p>
      <p className="mb-4">
        Always review IFRA Category 4 concentration guidelines for fine fragrances before bottling for
        retail sale, and test batch stability across temperature swings.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related resources:{" "}
        <Link href="/wholesale/attar-perfume-bottles" className="underline hover:text-brand-orange">Attar &amp; Perfume Bottles</Link>
        {" · "}
        <Link href="/wholesale/skin-safe-fragrances" className="underline hover:text-brand-orange">Skin Safe Fragrances</Link>
        {" · "}
        <Link href="/blog/understanding-perfume-fragrance-oils" className="underline hover:text-brand-orange">Guide to Perfume Fragrance Oils</Link>
      </p>
    </>
  ),

  "Candle Fragrance Oils": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Choosing Fragrance Oils for Soy, Beeswax &amp; Paraffin Candle Making
      </h2>
      <p className="mb-4">
        Candle performance hinges on pairing the right fragrance oil chemistry with your wax matrix
        and wick size. Concentrated candle fragrance oils are formulated to bind smoothly into soy,
        coconut-soy, and paraffin waxes at 6% to 10% load without phase separation or smoking.
      </p>
      <p className="mb-4">
        Always run test pours in small trial jars before committing to bulk production cartons. Stir
        fragrance oil into wax cooled to around 70°C–75°C (check your specific wax and oil specs),
        stir gently for two minutes, and allow soy candles to cure for 7–14 days before evaluating
        hot throw. Use our free{" "}
        <Link href="/tools/fragrance-load-calculator" className="underline hover:text-brand-orange">Candle Fragrance Load Calculator</Link>
        {" "}to measure exact gram weights.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related resources:{" "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
        {" · "}
        <Link href="/wholesale/wick-systems-hardware" className="underline hover:text-brand-orange">Wick Systems &amp; Hardware</Link>
        {" · "}
        <Link href="/blog/choosing-candle-fragrance-oils" className="underline hover:text-brand-orange">How to Choose Candle Fragrance Oils</Link>
      </p>
    </>
  ),

  "Soap Making Fragrance Oils": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Sourcing Skin-Safe &amp; Cold-Process Stable Fragrance Oils for Soap
      </h2>
      <p className="mb-4">
        Handmade soaps place demanding chemical requirements on fragrances. Cold-process (CP) soap
        batches reach high alkaline pH levels during saponification, meaning untested oils can accelerate
        trace, cause ricing, or oxidize brown due to vanillin content. For melt-and-pour glycerin soap
        bases, lighter dosages (typically 1% to 3%) keep bars clear and free of fragrance weeping.
      </p>
      <p className="mb-4">
        Choose skin-safe and CP-stable fragrance oils rated for cosmetic use, verify Category 9 rinse-off
        usage limits against available documentation, and always run a 100g test bar batch before
        scaling up to 1kg+ soap loaves.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related resources:{" "}
        <Link href="/wholesale/artisan-soap-bases" className="underline hover:text-brand-orange">Artisan Soap Bases</Link>
        {" · "}
        <Link href="/wholesale/soap-bar-moulds" className="underline hover:text-brand-orange">Soap &amp; Bar Moulds</Link>
        {" · "}
        <Link href="/blog/fragrance-oils-for-soap-manufacturing" className="underline hover:text-brand-orange">Soap Fragrance Manufacturing Guide</Link>
      </p>
    </>
  ),

  "Aromatherapy Oils": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Sourcing Pure Essential Oils &amp; Distillates for Aromatherapy Studios
      </h2>
      <p className="mb-4">
        Aromatherapy practitioners, spas, and natural formulation brands rely on concentrated plant
        distillates—steam-distilled herbs, flowers, woods, and cold-pressed citrus oils—alongside
        botanical floral hydrosols. Selecting authentic single-origin oils ensures consistent scent
        profiles for ultrasonic diffusers, inhalers, bath salts, and diluted massage oil blends.
      </p>
      <p className="mb-4">
        Store delicate botanical oils in sealed amber bottles in cool, dark studio cabinets away from
        humidity and UV light, and consult carrier dilution guidelines before preparing topical blends.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related resources:{" "}
        <Link href="/wholesale/essential-oils" className="underline hover:text-brand-orange">All Essential Oils</Link>
        {" · "}
        <Link href="/wholesale/hydrosols-floral-waters" className="underline hover:text-brand-orange">Hydrosols &amp; Floral Waters</Link>
        {" · "}
        <Link href="/wholesale/raw-butters-carrier-oils" className="underline hover:text-brand-orange">Carrier Oils &amp; Butters</Link>
        {" · "}
        <Link href="/blog/essential-oils-applications-guide" className="underline hover:text-brand-orange">Essential Oils Applications Guide</Link>
      </p>
    </>
  ),

  "Candle Waxes & Additives": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Choosing Candle Waxes & Additives for Your Studio
      </h2>
      <p className="mb-4">
        Wax selection is arguably the most consequential decision a candle maker makes.
        Different wax types behave differently in terms of melt point, fragrance load capacity,
        adhesion to glass, and surface finish, so matching the right wax to your product is
        essential before you scale. Paraffin wax has long been the industry standard for its
        consistent melt behaviour and compatibility with most fragrance oils, and it remains
        popular for pillar and taper candles. Soy-based waxes — derived from hydrogenated soybean
        oil — offer a lower melt point and are widely used for container candles.
        {/* [VERIFY]: natural/eco claims about soy wax — confirm with supplier COA */}
        Coconut wax and beeswax occupy premium segments valued for their distinct scent profiles and aesthetic finishes.
      </p>
      <p className="mb-4">
        Additives allow makers to fine-tune their formulation. Stearic acid is commonly added to
        paraffin to increase opacity and hardness. Vybar and other polymer additives can improve
        fragrance retention and reduce bleeding in pillar applications. When sourcing additives,
        request the technical data sheet (TDS) from the supplier to understand recommended usage
        rates — excess additive can negatively affect scent throw or cause surface cracking.
      </p>
      <p className="mb-4">
        For beginners, start with a single-wax, single-wick container candle and record every
        variable: pour temperature, fragrance load percentage, cure time, and ambient conditions.
        Reproducibility matters more than perfection on the first attempt. Once you have a stable
        baseline, introduce one change at a time.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/wick-systems-hardware" className="underline hover:text-brand-orange">Wick Systems &amp; Hardware</Link>
        {" · "}
        <Link href="/wholesale/candle-jars-containers" className="underline hover:text-brand-orange">Candle Jars &amp; Containers</Link>
        {" · "}
        <Link href="/wholesale/fragrance-oils" className="underline hover:text-brand-orange">Fragrance Oils</Link>
      </p>
    </>
  ),

  "Artisan Soap Bases": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Choosing the Right Soap Base for Your Product Line
      </h2>
      <p className="mb-4">
        Melt-and-pour (M&P) soap bases are pre-saponified and ready to melt, colour, scent, and
        mould, making them a practical entry point for artisan soap brands. The base determines
        the finished bar&apos;s lather quality, clarity, skin feel, and shelf stability, so
        selecting the right formulation before you scale production saves significant rework time.
      </p>
      <p className="mb-4">
        Glycerin-based transparent bases produce a jewel-like, clear bar that showcases embedded
        botanicals or mica swirls. Opaque white bases typically contain a higher proportion of
        oils such as coconut or palm, producing a denser lather. Goat milk and honey bases
        introduce additional compounds that affect texture and colour — always request a sample
        batch to assess consistency before placing a large wholesale order.
        {/* [VERIFY]: specific skin feel claims — these are widely documented but confirm with supplier's product spec */}
      </p>
      <p className="mb-4">
        When choosing a base for professional production, consider fragrance compatibility (some
        bases accelerate trace with certain synthetic fragrance notes), colourant uptake, and
        minimum pour temperature. If your market favours a particular positioning, look for bases
        where the supplier provides documentation of ingredients and applicable certifications.
      </p>
      <p className="mb-4">
        Storage is straightforward: keep bases in sealed packaging away from direct sunlight and
        high humidity to prevent glycerin from drawing ambient moisture and developing surface sweating.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/skin-safe-fragrances" className="underline hover:text-brand-orange">Skin Safe Fragrances</Link>
        {" · "}
        <Link href="/wholesale/micas-pigments" className="underline hover:text-brand-orange">Micas &amp; Pigments</Link>
        {" · "}
        <Link href="/wholesale/soap-bar-moulds" className="underline hover:text-brand-orange">Soap &amp; Bar Moulds</Link>
      </p>
    </>
  ),

  "Skincare & Body Bases": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Formulating with Skincare & Body Bases
      </h2>
      <p className="mb-4">
        Ready-to-formulate skincare bases — including lotions, creams, serums, and body butters —
        let small-batch brands move faster from concept to product without building a full
        formulation lab. These bases typically contain a pre-blended emulsifier system, humectants,
        and a preservative system, and are designed to accept active ingredient additions, fragrances,
        and colourants at defined percentages.
      </p>
      <p className="mb-4">
        Before selecting a base, identify your target product format and the actives you intend
        to incorporate. A lightweight serum base behaves very differently from a heavy cream base
        in terms of viscosity, pH window, and active compatibility. Always review the supplier&apos;s
        technical data sheet for recommended addition rates and incompatible ingredients.
        {/* [VERIFY]: claims about specific preservative systems — confirm with supplier TDS */}
      </p>
      <p className="mb-4">
        Regulatory compliance is the single most important consideration for skincare brands in
        India. Products marketed with cosmetic claims must comply with BIS or applicable standards,
        and any therapeutic claims require separate licensing. It is strongly advisable to work with
        a qualified cosmetic formulator or regulatory consultant when bringing a labelled skincare
        product to market.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/raw-butters-carrier-oils" className="underline hover:text-brand-orange">Raw Butters &amp; Carrier Oils</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-preservatives-chemicals" className="underline hover:text-brand-orange">Cosmetic Preservatives</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-jars-bottles" className="underline hover:text-brand-orange">Cosmetic Jars &amp; Bottles</Link>
      </p>
    </>
  ),

  "Body & Facial Scrubs": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Body & Facial Scrub Bases: What to Look For
      </h2>
      <p className="mb-4">
        Scrub bases come in two broad categories: oil-based and water-based (also called
        emulsified scrubs). Oil-based scrubs — typically a blend of sugar or salt in a carrier
        oil medium — have a longer shelf life but may require a water-resistant labelling statement.
        Emulsified scrub bases rinse cleaner from the skin and packaging, which makes them popular
        for retail gifting products.
      </p>
      <p className="mb-4">
        The exfoliant particle size and hardness determines how aggressive the product feels in
        use. Fine sugar granules are gentle enough for most facial applications. Medium salt
        crystals work well for body scrubs. Larger walnut shell or apricot kernel powders provide
        a more vigorous exfoliation suited to foot scrubs or body polishes.
        {/* [VERIFY]: skin sensitivity claims — particle size guidance is widely documented but consult a formulator for clinical claims */}
      </p>
      <p className="mb-4">
        For wholesale buyers, confirm the base&apos;s preservative system and water activity to
        understand shelf life. Products containing water require an effective preservative to
        prevent microbial growth. Request a challenge test or stability data from the supplier if
        you plan to sell under your own brand.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/skincare-body-bases" className="underline hover:text-brand-orange">Skincare &amp; Body Bases</Link>
        {" · "}
        <Link href="/wholesale/raw-butters-carrier-oils" className="underline hover:text-brand-orange">Raw Butters &amp; Carrier Oils</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-jars-bottles" className="underline hover:text-brand-orange">Cosmetic Jars &amp; Bottles</Link>
      </p>
    </>
  ),

  "Haircare & Wash Bases": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Haircare & Wash Bases for Private Label Production
      </h2>
      <p className="mb-4">
        Shampoo, conditioner, and body wash bases are complex formulations that balance cleansing
        efficacy, foam profile, viscosity, and mildness. For brands that want to launch without
        a full cosmetic laboratory, starting with a professionally formulated base significantly
        reduces development time and risk.
      </p>
      <p className="mb-4">
        When evaluating a shampoo base, the surfactant system is the key variable. High-foaming
        systems built around sodium lauryl sulfate (SLS) produce copious lather but can be drying
        with frequent use. Sulfate-free systems use alternatives such as sodium cocoyl isethionate
        (SCI), decyl glucoside, or betaine-based blends to deliver a gentler cleanse.
        {/* [VERIFY]: specific surfactant dryness claims — well-documented in cosmetic literature but confirm with supplier */}
        Review the ingredient list and request the INCI nomenclature from the supplier to ensure
        your finished product labelling is accurate.
      </p>
      <p className="mb-4">
        Conditioner bases are generally emulsion systems containing cationic conditioning agents.
        They can be harder to customise than shampoo bases without affecting the electrostatic
        balance. Additions of heavy oils or butters at high rates may destabilise the emulsion.
        Always conduct small-scale stability tests before committing to full-batch production.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/artisan-soap-bases" className="underline hover:text-brand-orange">Artisan Soap Bases</Link>
        {" · "}
        <Link href="/wholesale/raw-butters-carrier-oils" className="underline hover:text-brand-orange">Raw Butters &amp; Carrier Oils</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-preservatives-chemicals" className="underline hover:text-brand-orange">Cosmetic Preservatives</Link>
      </p>
    </>
  ),

  "Raw Butters & Carrier Oils": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Selecting Raw Butters & Carrier Oils for Your Formulations
      </h2>
      <p className="mb-4">
        Carrier oils and raw butters are the fatty phase in most cosmetic formulations — they
        carry active ingredients into the product, contribute to skin feel and occlusion, and
        affect oxidative stability. Choosing the right combination for your application requires
        understanding fatty acid composition, comedogenic rating, and oxidative stability.
      </p>
      <p className="mb-4">
        Lighter oils such as sweet almond, jojoba (technically a liquid wax), and grapeseed are
        absorbed quickly and are well-suited to face and body serums. Heavier oils such as
        castor and avocado have a slower absorption profile and a richer, more emollient texture.
        Butters — shea, cocoa, mango seed — are solid at room temperature and provide the
        occlusive, protective element in body butters and lip balms.
        {/* [VERIFY]: comedogenic ratings vary by source — do not publish exact comedogenic scores without citing reference */}
      </p>
      <p className="mb-4">
        For wholesale buyers, the most important documentation to request is a certificate of
        analysis (COA) confirming fatty acid profile and peroxide value (PV). A high peroxide
        value indicates oxidation has already begun, which will shorten the finished product&apos;s
        shelf life. Store all oils and butters in a cool, dark location and use within their
        indicated shelf life.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/skincare-body-bases" className="underline hover:text-brand-orange">Skincare &amp; Body Bases</Link>
        {" · "}
        <Link href="/wholesale/essential-oils" className="underline hover:text-brand-orange">Essential Oils</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-preservatives-chemicals" className="underline hover:text-brand-orange">Cosmetic Preservatives</Link>
      </p>
    </>
  ),

  "Cosmetic Preservatives & Chemicals": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Understanding Cosmetic Preservatives & Functional Chemicals
      </h2>
      <p className="mb-4">
        Any cosmetic product that contains water — including emulsions, hydrosols, aloe vera gel,
        and shampoos — requires an effective preservative system to prevent microbial contamination.
        Choosing the right preservative is both a formulation and a regulatory decision.
      </p>
      <p className="mb-4">
        Broad-spectrum preservatives protect against bacteria, yeast, and mould simultaneously.
        Common systems include phenoxyethanol (often combined with ethylhexylglycerin), optiphen
        blends, and Leucidal (based on lactobacillus ferment). Usage rates and pH windows vary
        by system — always follow the supplier&apos;s technical guidance and conduct a challenge
        test (or commission one from a third-party lab) before finalising your formula.
        {/* [VERIFY]: specific preservative efficacy claims — confirmed by regulatory literature; always verify with your formulator */}
      </p>
      <p className="mb-4">
        Functional chemicals such as emulsifiers, thickeners (carbomer, xanthan, cetyl alcohol),
        and pH adjusters are equally important. These ingredients affect texture, stability, and
        performance, not just preservation. Sourcing these with accurate INCI documentation is
        essential for compliant labelling in India and for export markets.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/skincare-body-bases" className="underline hover:text-brand-orange">Skincare &amp; Body Bases</Link>
        {" · "}
        <Link href="/wholesale/raw-butters-carrier-oils" className="underline hover:text-brand-orange">Raw Butters &amp; Carrier Oils</Link>
        {" · "}
        <Link href="/wholesale/haircare-wash-bases" className="underline hover:text-brand-orange">Haircare &amp; Wash Bases</Link>
      </p>
    </>
  ),

  "Fragrance Oils": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Buying Fragrance Oils in Bulk: A Practical Guide
      </h2>
      <p className="mb-4">
        Fragrance oils are blended aroma compounds designed for use in candles, wax melts, reed
        diffusers, and other home fragrance products. Unlike essential oils, fragrance oils
        contain both natural and synthetic aroma molecules, which gives perfumers greater control
        over scent longevity, consistency, and cost.
      </p>
      <p className="mb-4">
        The single most important specification for candle fragrance oils is the recommended
        usage rate — the maximum percentage of fragrance oil relative to wax weight. Exceeding
        this rate does not necessarily improve scent throw; it can cause seepage, poor adhesion
        to the container, or wick performance issues. Most candle fragrance oils are dosed between
        6% and 10% by weight. Test at the lower end of the recommended range first.
      </p>
      <p className="mb-4">
        When evaluating fragrance oils for reed diffusers, check the carrier solvent compatibility.
        Diffuser fragrances typically require a thin carrier oil (such as dipropylene glycol, DPG)
        for optimal reed wicking. Some fragrance concentrations are formulated specifically for
        diffusers and should not be substituted directly into candle applications without separate
        testing.
      </p>
      <p className="mb-4">
        For any product category, ask suppliers for a safety data sheet (SDS) and confirm the
        fragrance is appropriate for your intended application.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/skin-safe-fragrances" className="underline hover:text-brand-orange">Skin Safe Fragrances</Link>
        {" · "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
        {" · "}
        <Link href="/wholesale/diffuser-bottles-reed-sticks" className="underline hover:text-brand-orange">Diffuser Bottles &amp; Reed Sticks</Link>
      </p>
    </>
  ),

  "Skin Safe Fragrances": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        How to Source Skin-Safe Fragrances for Cosmetics
      </h2>
      <p className="mb-4">
        Skin-safe fragrance oils are formulated for use in products that come into direct or
        prolonged contact with skin — soaps, body lotions, bath products, and personal care items.
        The key distinction from standard candle fragrance oils is that skin-safe grades are
        formulated within usage limits suitable for leave-on or rinse-off cosmetic applications.
      </p>
      <p className="mb-4">
        When sourcing skin-safe fragrances for cosmetic use, always request the supplier&apos;s
        safety documentation. Usage rate guidance for cosmetic applications differs by product
        type — rinse-off products such as shampoo and soap allow higher fragrance concentrations
        than leave-on applications such as body lotion. Review the fragrance supplier&apos;s
        usage rate chart for each product category.
        {/* [VERIFY]: IFRA compliance — confirm each specific fragrance purchased has IFRA documentation before making marketing claims */}
      </p>
      <p className="mb-4">
        Fragrance allergens are regulated in many markets. If you sell in the EU or to customers
        with known sensitivities, review the fragrance&apos;s ingredient disclosure and check
        whether any listed allergens require on-label disclosure under applicable regulations.
        In India, current cosmetic regulations are less prescriptive on allergen labelling, but
        best practice is to follow international guidance.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/fragrance-oils" className="underline hover:text-brand-orange">Fragrance Oils</Link>
        {" · "}
        <Link href="/wholesale/essential-oils" className="underline hover:text-brand-orange">Essential Oils</Link>
        {" · "}
        <Link href="/wholesale/artisan-soap-bases" className="underline hover:text-brand-orange">Artisan Soap Bases</Link>
      </p>
    </>
  ),

  "Essential Oils": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Buying Essential Oils in Bulk: Quality, Storage & Use
      </h2>
      <p className="mb-4">
        Essential oils are concentrated aromatic extracts obtained from plant material through
        steam distillation, cold pressing, or CO₂ extraction. They are used in aromatherapy,
        cosmetics, candles, and personal care products, and their performance depends heavily
        on botanical origin, extraction method, and post-harvest processing.
      </p>
      <p className="mb-4">
        When purchasing essential oils at wholesale volume, the most reliable quality indicator
        is a gas chromatography/mass spectrometry (GC/MS) report, which shows the chemical
        composition of the oil and whether it has been adulterated with synthetic substitutes
        or cheaper carrier oils. Reputable bulk suppliers will provide GC/MS data on request
        or include it with the product documentation.
        {/* [VERIFY]: confirm GC/MS availability from specific suppliers on the platform before marketing this claim */}
      </p>
      <p className="mb-4">
        Storage significantly affects shelf life. Most essential oils should be kept in amber
        or dark glass, tightly sealed, in a cool space away from light and heat. Citrus oils in
        particular oxidise quickly and typically have a shelf life of 6–12 months once opened.
        Heavier, resinous oils such as patchouli, vetiver, and sandalwood generally have longer
        stability profiles.
      </p>
      <p className="mb-4">
        Essential oils are potent and should always be handled with appropriate care. For
        any cosmetic use, follow established dilution guidelines and conduct patch testing on
        small batches before large-scale production.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/skin-safe-fragrances" className="underline hover:text-brand-orange">Skin Safe Fragrances</Link>
        {" · "}
        <Link href="/wholesale/raw-butters-carrier-oils" className="underline hover:text-brand-orange">Carrier Oils</Link>
        {" · "}
        <Link href="/wholesale/diffuser-bottles-reed-sticks" className="underline hover:text-brand-orange">Diffuser Bottles &amp; Reed Sticks</Link>
      </p>
    </>
  ),

  "Food-Grade Flavor Oils": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Food-Grade Flavor Oils for Confectionery & Bakery
      </h2>
      <p className="mb-4">
        Food-grade flavour oils are concentrated oil-soluble flavour compounds approved for use
        in food applications such as chocolate, confectionery, baked goods, and beverages.
        They differ from cosmetic or candle fragrance oils in their regulatory status and
        ingredient specifications — the two categories are not interchangeable.
      </p>
      <p className="mb-4">
        Oil-soluble flavour oils are particularly suited to chocolate, hard candy, and fat-based
        applications where water-based flavours would cause seizing or texture issues.
        Usage rates in confectionery are typically very low — often between 0.5% and 2% by
        weight — because these concentrates are highly potent. Always start at the lower
        end of the recommended dosage range and adjust from there.
        {/* [VERIFY]: specific usage rate ranges — widely documented in flavour industry; confirm with your supplier's TDS for each SKU */}
      </p>
      <p className="mb-4">
        When sourcing food-grade flavours in bulk, request the supplier&apos;s certificate of
        conformity and safety documentation. For any product you intend to sell as food in India,
        compliance with FSSAI regulations is mandatory. Consult a food regulatory consultant
        to understand your labelling and licensing requirements.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/culinary-fondant-moulds" className="underline hover:text-brand-orange">Culinary &amp; Fondant Moulds</Link>
        {" · "}
        <Link href="/wholesale/fragrance-oils" className="underline hover:text-brand-orange">Fragrance Oils</Link>
      </p>
    </>
  ),

  "Hydrosols & Floral Waters": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Using Hydrosols & Floral Waters in Cosmetic Formulations
      </h2>
      <p className="mb-4">
        Hydrosols — also called floral waters or distillates — are the aqueous co-product of
        essential oil steam distillation. They contain a small percentage of dissolved aromatic
        compounds and offer a light, delicate aroma suited to applications where essential oil
        concentrations would be too intense or inappropriate.
      </p>
      <p className="mb-4">
        In cosmetic formulations, hydrosols can function as the water phase in emulsions,
        as standalone facial toners, or as a fragrant base for linen sprays and room mists.
        They are generally lower in active aroma compounds than essential oils and are typically
        used undiluted or at high percentages.
      </p>
      <p className="mb-4">
        Preservation is the main technical challenge. Because hydrosols are water-based with no
        inherent preservative barrier, they are susceptible to microbial contamination. Products
        containing hydrosols must include an effective broad-spectrum preservative unless they
        are produced and sold immediately under strictly controlled conditions. Store bulk hydrosols
        in a cool, dark environment and check for turbidity or off-odour before use.
        {/* [VERIFY]: specific preservation requirements — well-established in cosmetic literature; confirm with formulator */}
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/essential-oils" className="underline hover:text-brand-orange">Essential Oils</Link>
        {" · "}
        <Link href="/wholesale/skincare-body-bases" className="underline hover:text-brand-orange">Skincare &amp; Body Bases</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-preservatives-chemicals" className="underline hover:text-brand-orange">Cosmetic Preservatives</Link>
      </p>
    </>
  ),

  "Micas & Pigments": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Micas & Pigments: Selecting Colours for Soap, Wax & Resin
      </h2>
      <p className="mb-4">
        Cosmetic-grade micas are naturally occurring mineral pigments coated with titanium
        dioxide or iron oxides to produce pearlescent and metalite colours. They are widely
        used in soap, candles, resin art, and cosmetics, and their fine particle size allows
        them to disperse evenly in most media.
      </p>
      <p className="mb-4">
        When selecting micas for your application, check whether they are labelled for cosmetic
        use if you intend to use them in lip, eye, or face products. Cosmetic-grade micas carry
        a stricter regulatory specification than those sold for industrial applications such as
        resin or cement colouring. Using an incorrectly graded mica in a cosmetic product is a
        compliance risk.
      </p>
      <p className="mb-4">
        For soap applications, test whether the mica is "soap-stable" — some pigments shift
        colour in the high-pH environment of cold-process soap, which is irreversible. Candle
        pigments are a separate category from soap or cosmetic micas; candle dyes are designed
        for wax dispersion rather than water or oil-based systems. Using the wrong type will
        cause poor dispersion or clogged wicks. For resin art, alcohol inks, fluid pigments,
        and dry micas all offer different aesthetic effects — experiment with quantity and
        mixing technique on small test pours before committing to a large batch.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/artisan-soap-bases" className="underline hover:text-brand-orange">Artisan Soap Bases</Link>
        {" · "}
        <Link href="/wholesale/eco-resin-stone-moulds" className="underline hover:text-brand-orange">Eco-Resin &amp; Stone Moulds</Link>
        {" · "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
      </p>
    </>
  ),

  "Candle & Pillar Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Candle & Pillar Moulds: Silicone, Polycarbonate & Metal
      </h2>
      <p className="mb-4">
        The mould you choose determines the shape, surface quality, and dimensional consistency
        of your finished candle. Three main materials are commonly available: silicone, polycarbonate,
        and metal (aluminium or tin). Each has different performance characteristics at higher
        pour temperatures.
      </p>
      <p className="mb-4">
        Silicone moulds are flexible, which makes demoulding easy without seam lines on the
        finished candle. They are suitable for pillar candles and intricate sculptural shapes.
        However, silicone conducts heat slowly, which can affect how the wax contracts and sets
        around the wick. Higher-durometer silicone moulds hold fine surface detail better than
        soft-mould variants.
      </p>
      <p className="mb-4">
        Polycarbonate moulds are common for pillar candles and offer excellent surface clarity
        on the finished product, which is useful for translucent wax blends. They have defined
        temperature limits and should not be used above the manufacturer&apos;s recommended
        pour temperature. Metal moulds are the most durable option for production environments
        and handle repeated high-temperature pours well, but they require a mould release agent
        and produce a distinct seam line that must be finished.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
        {" · "}
        <Link href="/wholesale/wick-systems-hardware" className="underline hover:text-brand-orange">Wick Systems &amp; Hardware</Link>
        {" · "}
        <Link href="/wholesale/general-silicone-moulds" className="underline hover:text-brand-orange">General Silicone Moulds</Link>
      </p>
    </>
  ),

  "Soap & Bar Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Soap & Bar Moulds for M&P and Cold Process Production
      </h2>
      <p className="mb-4">
        Soap moulds are designed for two very different production methods that require different
        material properties. Melt-and-pour (M&P) soap sets at a much lower temperature than
        cold-process (CP) soap and generates no heat during saponification, so M&P moulds can
        be made of silicone, acrylic, or plastic. Cold-process soap generates significant heat
        during the gel phase, so mould material tolerance is important.
      </p>
      <p className="mb-4">
        Individual cavity silicone moulds are ideal for M&P production — they produce uniform
        bars and enable embedding botanicals or mica layers cleanly. Loaf moulds in silicone or
        wood-lined with freezer paper are the workhorses of small-batch CP production because
        they allow efficient cutting into consistent bars. For medium-scale production, multi-bar
        silicone slab moulds or acrylic log moulds with push-through cutters improve throughput.
      </p>
      <p className="mb-4">
        When selecting moulds for wholesale buying, consider cleaning ease, storage
        footprint, and durability over multiple production cycles. Flexible silicone moulds
        are easier to clean than rigid plastic but may distort if stored improperly over time.
        Acrylic moulds are dimensionally stable but require care to avoid cracking.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/artisan-soap-bases" className="underline hover:text-brand-orange">Artisan Soap Bases</Link>
        {" · "}
        <Link href="/wholesale/micas-pigments" className="underline hover:text-brand-orange">Micas &amp; Pigments</Link>
        {" · "}
        <Link href="/wholesale/dry-flowers-and-clays" className="underline hover:text-brand-orange">Dry Flowers and Clays</Link>
      </p>
    </>
  ),

  "Eco-Resin & Stone Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Eco-Resin & Stone Moulds for Art and Functional Casting
      </h2>
      <p className="mb-4">
        Moulds for eco-resin, Jesmonite, and gypsum casting are designed to hold fine surface
        detail over multiple pours without degrading. The two most common mould materials for
        these applications are silicone and plastic (ABS or polypropylene). Each offers a
        different balance of detail reproduction, longevity, and release performance.
      </p>
      <p className="mb-4">
        Silicone moulds are the default choice for resin art because their non-stick surface
        releases fully cured resin without a release agent, and they reproduce fine surface
        texture well. For production use, higher-durometer silicone (more rigid) retains
        dimensional accuracy longer than ultra-soft silicone, which can distort under the
        weight of a large pour.
      </p>
      <p className="mb-4">
        Plastic moulds are suitable for Jesmonite and gypsum but usually require a release
        agent such as a furniture polish or petroleum jelly. They are generally more rigid
        and dimensionally consistent than silicone, which is useful for flat-bottomed forms
        like coasters and trays that need to be perfectly level. Always cure in a level
        environment and mix your resin or mineral compound according to the manufacturer&apos;s
        exact ratios — incorrect ratios are the most common cause of soft or tacky finished pieces.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/micas-pigments" className="underline hover:text-brand-orange">Micas &amp; Pigments</Link>
        {" · "}
        <Link href="/wholesale/general-silicone-moulds" className="underline hover:text-brand-orange">General Silicone Moulds</Link>
        {" · "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes</Link>
      </p>
    </>
  ),

  "Resin Art & Casting Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Resin Art &amp; Casting Moulds for Glossy Epoxy Projects
      </h2>
      <p className="mb-4">
        Mirror-finish silicone moulds engineered for clear and pigmented epoxy resin casting.
        Ideal for coasters, keychains, bookmarks, chess and domino sets, pyramids, jewellery
        bezels, phone stands, combs, and shaker charms where a glass-like release matters.
      </p>
      <p className="mb-4">
        Unlike thick matte moulds built for concrete, gypsum, or Jesmonite planters, epoxy resin
        art moulds feature high-gloss interior cavities so cured pieces demould with minimal
        sanding or polishing. Keep moulds flat, dust-free, and out of direct UV light between pours
        to prolong cavity clarity and tear resistance.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/eco-resin-stone-moulds" className="underline hover:text-brand-orange">Eco-Resin &amp; Stone Moulds</Link>
        {" · "}
        <Link href="/wholesale/micas-pigments" className="underline hover:text-brand-orange">Micas &amp; Pigments</Link>
      </p>
    </>
  ),

  "Culinary & Fondant Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Culinary & Fondant Moulds for Confectionery Production
      </h2>
      <p className="mb-4">
        Culinary moulds for chocolate, fondant, and confectionery come in two primary materials:
        polycarbonate and food-grade silicone. Each has specific performance characteristics
        that make it better suited to certain applications.
      </p>
      <p className="mb-4">
        Polycarbonate chocolate moulds are the professional standard for chocolate bars and
        bonbons. The hard, smooth surface allows tempered chocolate to release with a high-gloss
        finish that silicone cannot replicate. They require correct tempering technique and
        proper temperature management during filling and setting. Polycarbonate moulds must
        not be cleaned with abrasive materials or placed in a dishwasher, as scratches will
        damage the release surface and dull the finished chocolate.
      </p>
      <p className="mb-4">
        Silicone moulds are better suited to gummies, fondant, marzipan, and confectionery
        that does not require a high-gloss finish. Their flexibility allows easy demoulding
        without cracking or breaking delicate pieces. Food-grade silicone is heat-stable
        and can be used in oven applications for moulded baked goods as well as cold-set
        confectionery, which gives it versatility in a production kitchen.
        {/* [VERIFY]: specific temperature tolerance — confirm with supplier spec sheet for each mould */}
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/food-grade-flavor-oils" className="underline hover:text-brand-orange">Food-Grade Flavor Oils</Link>
        {" · "}
        <Link href="/wholesale/general-silicone-moulds" className="underline hover:text-brand-orange">General Silicone Moulds</Link>
      </p>
    </>
  ),

  "General Silicone Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        General-Purpose Silicone Moulds: A Buyer's Guide
      </h2>
      <p className="mb-4">
        General silicone moulds cover a broad range of shapes and sizes that don't fall into
        a single craft speciality — geometric forms, botanical embeds, abstract shapes, trays,
        and novelty designs. They are used across candle making, resin art, soap, wax melts,
        and even concrete casting, which makes them one of the more versatile categories on
        the platform.
      </p>
      <p className="mb-4">
        The most useful specification to check before buying is shore hardness (also called
        durometer). Softer silicone (lower shore A rating) is easier to flex for demoulding
        but may distort under the weight of a large pour or lose its shape over many production
        cycles. Firmer silicone holds detail well and lasts longer in high-volume production,
        but may require a slight bend to release complex shapes.
      </p>
      <p className="mb-4">
        For bulk buyers, consider mould footprint and stacking efficiency, since silicone
        moulds can be storage-intensive. Flat tray designs stack easily; individual novelty
        moulds require more care to avoid permanent deformation. Clean silicone moulds with
        warm water and a mild detergent only — solvents will degrade the silicone over time
        and affect the release performance of subsequent pours.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/candle-pillar-moulds" className="underline hover:text-brand-orange">Candle &amp; Pillar Moulds</Link>
        {" · "}
        <Link href="/wholesale/soap-bar-moulds" className="underline hover:text-brand-orange">Soap &amp; Bar Moulds</Link>
        {" · "}
        <Link href="/wholesale/eco-resin-stone-moulds" className="underline hover:text-brand-orange">Eco-Resin &amp; Stone Moulds</Link>
      </p>
    </>
  ),

  "Candle Jars & Containers": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Selecting Candle Jars & Containers for Your Brand
      </h2>
      <p className="mb-4">
        The jar is as much a part of your candle brand as the scent or the label. Customers
        often keep and repurpose quality containers, which means your vessel continues to
        represent your brand long after the candle is finished. The choice of material, size,
        and neck diameter affects both the functional performance of the candle and the
        perceived quality of the product.
      </p>
      <p className="mb-4">
        Glass is the dominant material for premium container candles because it withstands the
        heat cycle without off-gassing and showcases the wax colour and texture. Consider
        wall thickness when buying wholesale — thinner glass may not handle the full burn
        cycle without risk of thermal stress. For safety, always specify containers that have
        been tested for the intended candle application. Tin containers are a compact, spill-
        resistant alternative widely used for travel and gift candles.
      </p>
      <p className="mb-4">
        Neck diameter determines which wick sizes will work correctly — too narrow and the
        wax pool cannot form fully; too wide and a single wick may not produce enough heat to
        reach the container walls, leaving unburned wax on the sides. Match your container
        diameter to your wick selection charts and conduct full burn tests from the first light
        to the last.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
        {" · "}
        <Link href="/wholesale/wick-systems-hardware" className="underline hover:text-brand-orange">Wick Systems &amp; Hardware</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-jars-bottles" className="underline hover:text-brand-orange">Cosmetic Jars &amp; Bottles</Link>
      </p>
    </>
  ),

  "Attar & Perfume Bottles": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Attar & Perfume Bottles: Packaging Your Fragrance Brand
      </h2>
      <p className="mb-4">
        The perfume or attar bottle is the first physical touchpoint with your customer, and
        in a category where emotional connection drives purchase decisions, presentation matters
        enormously. Attar bottles — small, often ornate glass vials with a dauber or roll-on
        applicator — have a strong cultural association with traditional Indian perfumery and
        are well-suited to oil-based attars, concentrated perfume oils, and natural fragrance
        blends.
      </p>
      <p className="mb-4">
        When selecting bottles for wholesale, consider the compatibility between the bottle
        material, the cap/closure, and the fragrance formula. Alcohol-based perfumes can
        interact with certain plastic cap liners over time, causing odour contamination.
        Oil-based attars are less reactive but can deposit residue on glass threads, making
        a tight-fitting metal cap preferable for long shelf life.
      </p>
      <p className="mb-4">
        Roll-on vials are particularly practical for concentrated perfume oils and attars,
        allowing controlled application. The ball applicator material (usually stainless steel
        or glass) should be specified when ordering, as different materials offer different
        roll-on smoothness and are suitable for different viscosities.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/fragrance-oils" className="underline hover:text-brand-orange">Fragrance Oils</Link>
        {" · "}
        <Link href="/wholesale/essential-oils" className="underline hover:text-brand-orange">Essential Oils</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-jars-bottles" className="underline hover:text-brand-orange">Cosmetic Jars &amp; Bottles</Link>
      </p>
    </>
  ),

  "Diffuser Bottles & Reed Sticks": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Diffuser Bottles &amp; Reed Sticks: Setting Up Your Home Fragrance Range
      </h2>
      <p className="mb-4">
        Reed diffusers are a low-complexity entry point for home fragrance brands because they
        require no flame, no electricity, and minimal user interaction. A complete diffuser
        product consists of three components: the vessel, the fragrance and carrier blend,
        and the reed sticks. The performance of the product depends on all three working together.
      </p>
      <p className="mb-4">
        Vessel neck diameter directly controls diffusion rate — a wider neck allows more reeds
        and higher evaporation. For most room sizes, a medium-diameter bottle (approximately
        2–3 cm) with 6–8 reed sticks provides a balanced throw. Very wide-mouth vessels may
        evaporate the fragrance too quickly, increasing cost of use and requiring frequent refills.
      </p>
      <p className="mb-4">
        Reed quality affects fragrance release considerably. Rattan reeds are the industry
        standard and offer consistent wicking. Fibre reeds (synthetic alternatives) often wick
        more aggressively and may be better suited to thicker carrier blends. Bamboo skewers
        are occasionally sold as a lower-cost alternative but do not wick fragrance effectively
        and should be avoided. When sourcing accessories, buy a small sample batch of reeds
        and test them with your specific carrier blend before committing to a large order.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/fragrance-oils" className="underline hover:text-brand-orange">Fragrance Oils</Link>
        {" · "}
        <Link href="/wholesale/car-hanging-diffusers" className="underline hover:text-brand-orange">Car Hanging Diffusers</Link>
        {" · "}
        <Link href="/wholesale/attar-perfume-bottles" className="underline hover:text-brand-orange">Attar &amp; Perfume Bottles</Link>
      </p>
    </>
  ),

  "Car Hanging Diffusers": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Car Hanging Diffusers: Refillable Glass Pendants &amp; Vent Clips
      </h2>
      <p className="mb-4">
        Car hanging diffusers pair compact 5ml–13ml thick-walled glass bottles with porous wooden
        caps and braided hanging cords so fragrance oils evaporate gradually as the cap absorbs
        the scent blend. They are a fast-moving gifting and automotive fragrance SKU for studio
        brands across India.
      </p>
      <p className="mb-4">
        Every hanging bottle relies on a snug inner plastic stopper plug during transit and
        storage. Instruct end buyers to remove the inner stopper briefly, invert the bottle for
        2–3 seconds to saturate the wooden cap, and re-insert the plug if driving on rough
        roads to prevent spills inside warm vehicles.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/diffuser-bottles-reed-sticks" className="underline hover:text-brand-orange">Diffuser Bottles &amp; Reed Sticks</Link>
        {" · "}
        <Link href="/wholesale/fragrance-oils" className="underline hover:text-brand-orange">Fragrance Oils</Link>
        {" · "}
        <Link href="/wholesale/attar-perfume-bottles" className="underline hover:text-brand-orange">Attar &amp; Perfume Bottles</Link>
      </p>
    </>
  ),

  "Cosmetic Jars & Bottles": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Cosmetic Jars & Bottles for Skincare and Beauty Products
      </h2>
      <p className="mb-4">
        Packaging for cosmetics serves two functions: protecting the product from contamination
        and oxidation, and communicating the brand positioning at the moment of purchase. The
        right cosmetic container depends on your product&apos;s viscosity, preservative system,
        and intended customer experience.
      </p>
      <p className="mb-4">
        Glass jars are well-suited to premium face creams and balms where material quality
        signals luxury. However, glass adds weight and breakage risk in shipping, which affects
        fulfillment costs. PET and HDPE plastic containers offer lighter, break-resistant
        alternatives and are compatible with most emulsified and oil-based cosmetic formulas.
        Always confirm compatibility between your formula and the container material — some
        essential oils and fragrance concentrates are aggressive against certain plastics.
      </p>
      <p className="mb-4">
        Airless pump bottles are particularly useful for serums and emulsions that contain
        actives sensitive to air oxidation, as they reduce the oxygen headspace above the
        product with each pump stroke. Disc-bottom pumps or vacuum airless systems are
        more expensive but can meaningfully extend the active stability of your formulation.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/skincare-body-bases" className="underline hover:text-brand-orange">Skincare &amp; Body Bases</Link>
        {" · "}
        <Link href="/wholesale/lids-caps-closures" className="underline hover:text-brand-orange">Lids, Caps &amp; Closures</Link>
        {" · "}
        <Link href="/wholesale/packaging-boxes-mailers" className="underline hover:text-brand-orange">Packaging Boxes</Link>
      </p>
    </>
  ),

  "Metal Containers & Tins": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Metal Tins & Containers for Candles, Balms & Gifting
      </h2>
      <p className="mb-4">
        Metal tins are a versatile packaging option used across candle making, lip balm
        production, solid perfume, and gift sets. Their durability and recyclability make
        them appealing for brands with sustainability messaging, and the printable lid
        surface offers branding flexibility without a separate label application step.
      </p>
      <p className="mb-4">
        For candle applications, tin containers must be rated for heat exposure at the
        temperatures generated by a burning candle wick. Most standard tinplate containers
        handle this without issue, but very thin-walled decorative tins may deform at
        the base if the wax pool is shallow and the flame burns close to the bottom.
        Always conduct a full burn test on a representative sample before going to production.
      </p>
      <p className="mb-4">
        Interior coating matters for product compatibility. Uncoated tinplate may react with
        certain acidic formulas over time. If you are filling tins with products that contain
        a significant water or acid content, check whether a food-grade or cosmetic-grade
        lacquer-lined interior is available. For dry products and solid wax formulas, plain
        tinplate is generally suitable.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
        {" · "}
        <Link href="/wholesale/candle-jars-containers" className="underline hover:text-brand-orange">Candle Jars &amp; Containers</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-jars-bottles" className="underline hover:text-brand-orange">Cosmetic Jars &amp; Bottles</Link>
      </p>
    </>
  ),

  "Wick Systems & Hardware": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wick Systems & Hardware: Matching Wicks to Your Candle
      </h2>
      <p className="mb-4">
        Wick selection is one of the most technically demanding aspects of candle development.
        A correctly sized wick produces a full melt pool, minimal mushrooming, acceptable
        flame height, and complete wax consumption. An undersized wick will tunnel through
        the centre of the candle; an oversized wick produces excessive soot, a high flame,
        and possible container cracking.
      </p>
      <p className="mb-4">
        Wick sizing depends on four variables: container diameter, wax type, fragrance load
        percentage, and additive content. Most wick manufacturers publish sizing charts
        organised by container diameter and wax type. These are starting points, not
        definitive answers — your specific fragrance oil and formulation will affect
        performance, so multiple wick types and sizes should always be tested against the
        actual finished formula.
      </p>
      <p className="mb-4">
        Wick hardware — sustainers (metal tabs), wick centring bars, and wick stickers —
        are simple tools that improve production consistency. A properly crimped sustainer
        holds the wick upright at the exact bottom centre of the container throughout the
        pour and cooling cycle. Wick centring bars prevent wick drift in wide-diameter containers.
        Buying these as a bundled system from a single supplier simplifies inventory management.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
        {" · "}
        <Link href="/wholesale/candle-jars-containers" className="underline hover:text-brand-orange">Candle Jars &amp; Containers</Link>
        {" · "}
        <Link href="/wholesale/candle-pillar-moulds" className="underline hover:text-brand-orange">Candle &amp; Pillar Moulds</Link>
      </p>
    </>
  ),

  "Soap Making Tools": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Soap Making Tools for Consistent Batch Production
      </h2>
      <p className="mb-4">
        Consistent soap production at any scale depends on accurate measurement, controlled
        temperatures, and reliable mixing and cutting equipment. While soap making can begin
        with basic kitchen utensils, scaling to a production environment requires tools built
        for repeated use, easy cleaning, and dimensional accuracy.
      </p>
      <p className="mb-4">
        For cold-process soap, the most critical tool investments are a calibrated digital
        scale, a stick blender for emulsification, and a reliable thermometer for lye and
        oil temperatures. For melt-and-pour production, a pour pot with a handle and a
        pouring spout significantly reduces mess and improves accuracy when filling individual
        cavity moulds. Soap cutters — wire, mitre, or multi-bar guillotine types — produce
        bars with straight, consistent cuts and are essential for retail-quality presentation.
      </p>
      <p className="mb-4">
        Safety equipment is non-negotiable for cold-process production, which involves
        handling sodium hydroxide (NaOH). Gloves, goggles, and a dedicated lye mixing
        container are the minimum requirements. Never mix lye in aluminium containers,
        as the reaction will release hydrogen gas.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/artisan-soap-bases" className="underline hover:text-brand-orange">Artisan Soap Bases</Link>
        {" · "}
        <Link href="/wholesale/soap-bar-moulds" className="underline hover:text-brand-orange">Soap &amp; Bar Moulds</Link>
        {" · "}
        <Link href="/wholesale/dry-flowers-and-clays" className="underline hover:text-brand-orange">Dry Flowers and Clays</Link>
      </p>
    </>
  ),

  "Dry Flowers and Clays": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Dry Flowers and Clays for Soap, Candles & Retail Presentation
      </h2>
      <p className="mb-4">
        Dried botanicals — flowers, herbs, citrus slices, seed pods, and plant material —
        are used as embedded decorative elements in soaps and wax products, as surface
        garnishes, and as visual merchandising components in gift packaging. Their primary
        function in finished products is aesthetic.
      </p>
      <p className="mb-4">
        In soap applications, botanical embeds will eventually brown or discolour during
        the alkaline saponification process in cold-process soap, or oxidise over the
        product shelf life. This is an inherent characteristic of natural plant material
        in an alkaline environment and is not a defect. For melt-and-pour soap, the lower
        pH and short processing time preserves botanical colour better, though surface
        flowers should still be expected to fade over time.
      </p>
      <p className="mb-4">
        In candle applications, botanicals placed on the wax surface are a fire safety
        consideration. Only use non-combustible botanicals (coated or pressed herb fronds,
        dried citrus, crystals) and never embed botanicals deeply in the wax near the wick.
        Always conduct burn tests with botanicals in place and follow relevant fire safety
        guidelines for your market. For packaging and gifting applications, dried botanicals
        present no combustion risk and can be used freely.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/artisan-soap-bases" className="underline hover:text-brand-orange">Artisan Soap Bases</Link>
        {" · "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes</Link>
        {" · "}
        <Link href="/wholesale/gift-bags-pouches" className="underline hover:text-brand-orange">Gift Bags &amp; Pouches</Link>
      </p>
    </>
  ),

  "Urli Bowls & Diya Decor": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Sourcing Wholesale Urli Bowls &amp; Diyas for Festive &amp; Corporate Gifting
      </h2>
      <p className="mb-4">
        Metal urli bowls, lotus diyas, and floating tea-light holders anchor high-value Diwali hampers,
        wedding welcome kits, and hospitality table styling across India. Buying directly from wholesale
        stock lets gifting brands, event planners, and candle studios pair decorative vessels cleanly with
        scented wax fills, floral petals, and rigid gift boxes without distributor mark-ups.
      </p>
      <p className="mb-4">
        Before placing bulk seasonal orders, confirm bowl diameter, finish durability, and base stability
        with a single trial piece. If pouring wax directly into metal vessels, perform a full burn test
        to verify heat transfer across the resting surface and specify wick sizes calibrated to wide
        openings.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/metal-containers-tins" className="underline hover:text-brand-orange">Metal Containers &amp; Tins</Link>
        {" · "}
        <Link href="/wholesale/candle-jars-containers" className="underline hover:text-brand-orange">Candle Jars &amp; Containers</Link>
        {" · "}
        <Link href="/wholesale/gift-bags-pouches" className="underline hover:text-brand-orange">Gift Bags &amp; Pouches</Link>
        {" · "}
        <Link href="/wholesale/packaging-boxes-mailers" className="underline hover:text-brand-orange">Packaging Boxes &amp; Mailers</Link>
      </p>
    </>
  ),

  "Devotional & Idol Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Casting Devotional Idols &amp; Temple Decor with Silicone Moulds
      </h2>
      <p className="mb-4">
        Devotional motifs—including Ganesh, Lakshmi, Buddha, Shivling, and carved diya forms—experience
        strong year-round demand for festive gifting, pooja hampers, and home-altar decor. Fine relief
        detail requires flexible silicone moulds capable of releasing intricate undercuts cleanly without
        tearing edges or losing facial crispness.
      </p>
      <p className="mb-4">
        For dense plaster, gypsum, or cement idols, vibrate or tap filled moulds gently to purge trapped
        air bubbles around crowns and hands, and let pieces reach green strength before demoulding. For
        decorative wax idols, keep pour temperatures moderate to avoid frosting and shrinkage cavities.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/eco-resin-stone-moulds" className="underline hover:text-brand-orange">Eco-Resin &amp; Stone Moulds</Link>
        {" · "}
        <Link href="/wholesale/festive-holiday-molds" className="underline hover:text-brand-orange">Festive &amp; Holiday Molds</Link>
        {" · "}
        <Link href="/wholesale/micas-pigments" className="underline hover:text-brand-orange">Micas &amp; Pigments</Link>
      </p>
    </>
  ),

  "Tray, Dish & Coaster Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Choosing Tray, Trinket Dish &amp; Coaster Moulds for Eco-Resin &amp; Stoneware
      </h2>
      <p className="mb-4">
        Oval ripple trays, scalloped vanity dishes, and interlocking coaster moulds are among the fastest-moving
        homeware SKUs for Jesmonite, mineral casting powder, cement, and epoxy resin brands. Because flat
        bases expose warping immediately, choose moulds resting on a level workbench with uniform wall
        thickness so cured sets sit flush without rocking.
      </p>
      <p className="mb-4">
        Pair matte silicone cavities with mineral pigments and stone chips for terrazzo finishes, or use
        high-gloss casting moulds when aiming for glass-like epoxy coasters. Rinse with mild soap and air
        dry flat to extend cavity service life across repeated production runs.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/storage-trays" className="underline hover:text-brand-orange">Storage &amp; Trays</Link>
        {" · "}
        <Link href="/wholesale/vase-planter-holder-moulds" className="underline hover:text-brand-orange">Vase &amp; Planter Moulds</Link>
        {" · "}
        <Link href="/wholesale/resin-concrete-craft" className="underline hover:text-brand-orange">Resin &amp; Concrete Craft</Link>
      </p>
    </>
  ),

  "Vase, Planter & Holder Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Scaling Vessel, Planter &amp; Candle Holder Production with Silicone Moulds
      </h2>
      <p className="mb-4">
        Architectural vases, fluted planters, lidded trinket jars, and tea-light holders command higher
        retail price points than flat embeds. Thick-walled casting moulds preserve cylindrical symmetry
        under the heavier weight of wet concrete, gypsum, or Jesmonite, while letting makers launch
        cohesive tabletop collections with minimal tooling investment.
      </p>
      <p className="mb-4">
        For cement and plaster candle holders, seal cured interiors with a heat-appropriate mineral sealer
        before pouring wax, and test-burn finished vessels thoroughly. Support tall narrow moulds upright
        in a tray or rice bed during pours to prevent leaning rims.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/tray-coaster-moulds" className="underline hover:text-brand-orange">Tray &amp; Coaster Moulds</Link>
        {" · "}
        <Link href="/wholesale/eco-resin-stone-moulds" className="underline hover:text-brand-orange">Eco-Resin &amp; Stone Moulds</Link>
        {" · "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
      </p>
    </>
  ),

  "Floral & Botanical Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Flower, Peony, Rose &amp; Botanical Silicone Moulds
      </h2>
      <p className="mb-4">
        Floral silhouettes—peonies, roses, lotus blossoms, daisies, tulips, and botanical leaves—are
        cornerstones of bouquet candles, scented wax sachets, wedding favours, and decorative soap bars.
        Deep petal undercuts demand soft yet tear-resistant silicone so finished petals pop out intact
        without snapping delicate tips.
      </p>
      <p className="mb-4">
        When pouring wax bouquets, allow castings to cool completely at ambient room temperature before
        unmoulding; chilling thin petals too rapidly can cause surface fractures or frosting. Keep moulds
        stored unstacked in dust-free bins so petal rims retain their circular profile.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/candle-pillar-moulds" className="underline hover:text-brand-orange">Candle &amp; Pillar Moulds</Link>
        {" · "}
        <Link href="/wholesale/heart-wedding-moulds" className="underline hover:text-brand-orange">Heart &amp; Wedding Moulds</Link>
        {" · "}
        <Link href="/wholesale/fragrance-oils" className="underline hover:text-brand-orange">Fragrance Oils</Link>
      </p>
    </>
  ),

  "Jewellery & Keychain Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Precision Moulds for Epoxy Resin Jewellery, Charms &amp; Keychains
      </h2>
      <p className="mb-4">
        Small-format jewellery moulds—earrings, pendants, alphabet keychains, rings, and bezel charms—let
        independent accessory brands turn modest resin volumes into high-margin retail lines. Glossy
        interior finishes reduce post-cure sanding and buffing so pieces emerge ready for hardware drilling,
        jump rings, and tassel assembly.
      </p>
      <p className="mb-4">
        Work in a low-humidity space, measure resin and hardener strictly by the supplier&apos;s weight
        or volume ratio, and degas micro-bubbles before filling shallow cavities. Replace heavily etched
        moulds periodically once resin gloss begins to cloud.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/resin-art-casting-moulds" className="underline hover:text-brand-orange">Resin Art &amp; Casting Moulds</Link>
        {" · "}
        <Link href="/wholesale/micas-pigments" className="underline hover:text-brand-orange">Micas &amp; Pigments</Link>
        {" · "}
        <Link href="/wholesale/dry-flowers-and-clays" className="underline hover:text-brand-orange">Dry Flowers and Clays</Link>
      </p>
    </>
  ),

  "Chocolate & Candy Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Sourcing Wholesale Chocolate Bar, Bonbon &amp; Confectionery Moulds
      </h2>
      <p className="mb-4">
        Boutique chocolatiers, dessert studios, and festival hamper makers depend on clean cavity geometry
        for uniform piece weights, snap, and box fit. Rigid polycarbonate moulds excel at glossy tempered
        chocolate shells, while flexible silicone sheets streamline release for caramels, gummies, fondant
        toppers, and sculpted bars.
      </p>
      <p className="mb-4">
        Confirm food-contact suitability and temperature tolerance per individual SKU before commercial
        kitchen deployment, and avoid abrasive scrubbers that dull shiny interior walls. Store cleaned
        moulds fully dry inside lidded food-safe trays.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/culinary-fondant-moulds" className="underline hover:text-brand-orange">Culinary &amp; Fondant Moulds</Link>
        {" · "}
        <Link href="/wholesale/cake-chocolate-decorating" className="underline hover:text-brand-orange">Cake &amp; Chocolate Decorating</Link>
        {" · "}
        <Link href="/wholesale/food-grade-flavor-oils" className="underline hover:text-brand-orange">Food-Grade Flavor Oils</Link>
      </p>
    </>
  ),

  "Herbal Powders & Plant Botanicals": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Herbal Powders &amp; Dried Botanicals for Formulation Studios
      </h2>
      <p className="mb-4">
        Finely milled plant powders—sandalwood, rose petal, hibiscus, neem, multani mitti, orange peel,
        and ubtan blends—bring natural texture, gentle cleansing, and distinctive regional identity to
        artisan soaps, clay masks, hair cleansers, and bath soaks. Consistent mesh size prevents gritty
        streaking in facial formulations and reduces clumping in dry sachets.
      </p>
      <p className="mb-4">
        Keep botanical powders tightly sealed in moisture-barrier pouches away from steam and direct
        sunlight, and request batch documentation (COA or specification sheet) when formulating regulated
        cosmetic products for retail sale in India.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/dry-flowers-and-clays" className="underline hover:text-brand-orange">Dry Flowers and Clays</Link>
        {" · "}
        <Link href="/wholesale/botanical-extracts" className="underline hover:text-brand-orange">Botanical Extracts</Link>
        {" · "}
        <Link href="/wholesale/artisan-soap-bases" className="underline hover:text-brand-orange">Artisan Soap Bases</Link>
      </p>
    </>
  ),

  "Botanical Extracts Wholesale": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Formulating Skincare &amp; Haircare with Wholesale Botanical Extracts
      </h2>
      <p className="mb-4">
        Concentrated botanical extracts let skincare, haircare, and body-wash brands add plant-derived
        positioning to serums, creams, shampoos, and cleansers without brewing unstable whole-plant
        infusions in-house. Confirm solubility (water-soluble versus oil-soluble), recommended usage
        percentage, and pH stability window before blending into an emulsion or surfactant base.
      </p>
      <p className="mb-4">
        Any aqueous finished product incorporating extracts requires an appropriate broad-spectrum
        preservative system and stability check prior to commercial launch. Avoid making therapeutic or
        drug claims unless separately licensed under Indian regulations.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/skincare-body-bases" className="underline hover:text-brand-orange">Skincare &amp; Body Bases</Link>
        {" · "}
        <Link href="/wholesale/haircare-wash-bases" className="underline hover:text-brand-orange">Haircare &amp; Wash Bases</Link>
        {" · "}
        <Link href="/wholesale/cosmetic-preservatives-chemicals" className="underline hover:text-brand-orange">Cosmetic Preservatives</Link>
      </p>
    </>
  ),

  "Mixing, Filling & Pouring Tools": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Studio Mixing, Measuring &amp; Pouring Tools for Repeatable Batches
      </h2>
      <p className="mb-4">
        Clean batch reproducibility starts with accurate volumetric and gravimetric handling tools.
        Graduated silicone measuring cups, narrow-spout pouring pitchers, funnels, and pipettes cut
        spillage, simplify colour and fragrance dosing, and speed up line changeovers between candle,
        soap, fragrance, and epoxy resin runs.
      </p>
      <p className="mb-4">
        Dedicate separate pouring jugs for food, cosmetic, fragrance, and resin workflows to prevent
        cross-contamination. Pair measuring vessels with our free{" "}
        <Link href="/tools/fragrance-load-calculator" className="underline hover:text-brand-orange">Fragrance Load Calculator</Link>{" "}
        and{" "}
        <Link href="/tools/batch-cost-and-test-log" className="underline hover:text-brand-orange">Batch Cost &amp; Test Log</Link>{" "}
        to track exact gram yields.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/studio-equipment" className="underline hover:text-brand-orange">Studio Equipment</Link>
        {" · "}
        <Link href="/wholesale/soap-making-tools" className="underline hover:text-brand-orange">Soap Making Tools</Link>
        {" · "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
      </p>
    </>
  ),

  "Heart & Wedding Favour Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Heart, Bridal &amp; Wedding Return-Gift Silicone Moulds
      </h2>
      <p className="mb-4">
        Heart clusters, bow ornaments, bridal silhouettes, and romantic relief plaques fuel high-volume
        orders for Indian weddings, engagement hampers, baby announcements, and Valentine collections.
        Multi-cavity layouts cut per-piece pouring time dramatically when fulfilling 100 to 1,000+
        return gifts on tight event timelines.
      </p>
      <p className="mb-4">
        Pair finished wax or soap favours with organza pouches, jute potli bags, and custom printed
        thank-you stickers to increase average gift-box value without sourcing from multiple vendors.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/floral-botanical-moulds" className="underline hover:text-brand-orange">Floral &amp; Botanical Moulds</Link>
        {" · "}
        <Link href="/wholesale/gift-bags-pouches" className="underline hover:text-brand-orange">Gift Bags &amp; Pouches</Link>
        {" · "}
        <Link href="/wholesale/stickers-labels" className="underline hover:text-brand-orange">Stickers &amp; Labels</Link>
      </p>
    </>
  ),

  "Animal & Nature Moulds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Animal, Teddy &amp; Butterfly Casting Moulds
      </h2>
      <p className="mb-4">
        Sculpted teddy bears, butterflies, bees, owls, bunnies, and marine creatures perform strongly
        across baby-shower hampers, kids&apos; party favours, seasonal gifting, and decorative tabletop
        candles. Rounded multi-angle cavities require flexible demoulding so ears, wings, and whiskers
        release cleanly from wax, glycerin soap, plaster, or resin.
      </p>
      <p className="mb-4">
        For intricate standing figurines, tap filled cavities lightly and allow extra cure time before
        peeling sidewalls outward gradually. Keep finished gift sets packed in cushioned boxes to protect
        fine extremities during courier transit.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/soap-bar-moulds" className="underline hover:text-brand-orange">Soap &amp; Bar Moulds</Link>
        {" · "}
        <Link href="/wholesale/candle-pillar-moulds" className="underline hover:text-brand-orange">Candle &amp; Pillar Moulds</Link>
        {" · "}
        <Link href="/wholesale/packaging-boxes-mailers" className="underline hover:text-brand-orange">Packaging Boxes &amp; Mailers</Link>
      </p>
    </>
  ),

  "Fine Fragrances": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Sourcing Concentrated Fine Fragrance Oils for Perfume Brands in India
      </h2>
      <p className="mb-4">
        Concentrated fine fragrance oils let indie perfume labels, attar houses, and personal-care brands
        build Masculine, Feminine, and Unisex Eau de Parfum (EDP), Eau de Toilette (EDT), and roll-on
        lines without maintaining a full compounding laboratory. Compare olfactory families across seasonal
        editions, designer-inspired references, and Oriental or Oud profiles before committing to 1 Kg packs.
      </p>
      <p className="mb-4">
        Always macerate test batches in sealed amber or clear glass vials alongside your chosen denatured
        ethanol or DPG carrier, and review IFRA Category 4 concentration limits on commercial batches.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/perfume-bases" className="underline hover:text-brand-orange">Perfume Bases</Link>
        {" · "}
        <Link href="/wholesale/attar-perfume-bottles" className="underline hover:text-brand-orange">Attar &amp; Perfume Bottles</Link>
        {" · "}
        <Link href="/wholesale/perfume-fragrance-oils" className="underline hover:text-brand-orange">Perfume Fragrance Oils</Link>
      </p>
    </>
  ),

  "Perfume Bases": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Unscented Perfume Bases, Diffuser Carriers &amp; Perfumery Solvents
      </h2>
      <p className="mb-4">
        Unscented carrier bases govern fragrance lift, evaporation speed, skin feel, and clarity across
        fine perfumes, non-alcoholic attars, reed diffusers, and hanging car fresheners. Source Dipropylene
        Glycol (DPG), perfumer&apos;s alcohol with fixatives, pure natural attar bases, and ready-to-blend
        diffuser bases in studio and bulk sizes.
      </p>
      <p className="mb-4">
        Run small solubility trials whenever pairing heavy resinous or vanilla oils with alcohol-based or
        diffuser carriers, and store tightly capped in cool dark cabinets to limit solvent evaporation.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/fine-fragrances" className="underline hover:text-brand-orange">Fine Fragrances</Link>
        {" · "}
        <Link href="/wholesale/scented-reed-diffuser-bases" className="underline hover:text-brand-orange">Scented Reed Diffuser Bases</Link>
        {" · "}
        <Link href="/wholesale/car-diffuser-bases" className="underline hover:text-brand-orange">Car Diffuser Bases</Link>
      </p>
    </>
  ),

  "Scented Reed Diffuser Bases": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        House of Ekora Ready-to-Pour Scented Reed Diffuser Bases
      </h2>
      <p className="mb-4">
        Pre-formulated scented reed diffuser bases streamline production for boutique gifting and home
        fragrance brands: verify lot release status, decant into heavy-base glass bottles, insert porous
        rattan or fibre reeds, and apply your brand label. Inventory is strictly tied to physical studio
        lots so held batches are transparently labeled until QC release.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/diffuser-bottles-reed-sticks" className="underline hover:text-brand-orange">Diffuser Bottles &amp; Reed Sticks</Link>
        {" · "}
        <Link href="/wholesale/perfume-bases" className="underline hover:text-brand-orange">Perfume Bases</Link>
      </p>
    </>
  ),

  "Car Diffuser Bases": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        House of Ekora Ready-to-Fill Car Diffuser Bases
      </h2>
      <p className="mb-4">
        Engineered for refillable wooden-cap hanging glass car perfume bottles, ready-to-fill car diffuser
        blends deliver controlled cap saturation and balanced cabin projection without manual compounding.
        Available lots follow strict physical QC gating before dispatch across India.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/car-hanging-diffusers" className="underline hover:text-brand-orange">Car Hanging Diffusers</Link>
        {" · "}
        <Link href="/wholesale/perfume-bases" className="underline hover:text-brand-orange">Perfume Bases</Link>
      </p>
    </>
  ),

  "Ready-to-Use Attars": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        House of Ekora Ready-to-Use Non-Alcoholic Fine Attars
      </h2>
      <p className="mb-4">
        Pre-blended alcohol-free attars help fragrance entrepreneurs launch traditional and modern roll-on
        lines quickly. Match blends directly with 6 ml to 12 ml roll-on glass vials and decorative potli
        pouches for gifting readiness. All active lots are reconciled against studio QC release records.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/attar-perfume-bottles" className="underline hover:text-brand-orange">Attar &amp; Perfume Bottles</Link>
        {" · "}
        <Link href="/wholesale/gift-bags-pouches" className="underline hover:text-brand-orange">Gift Bags &amp; Pouches</Link>
      </p>
    </>
  ),

  "Packaging Boxes & Mailers": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Packaging Boxes &amp; Mailers for Safe Pan-India Shipping
      </h2>
      <p className="mb-4">
        Rigid mono-cartons, corrugated mailers, and windowed gift boxes protect glass candle jars,
        perfume flacons, and handmade soaps from transit crushing while elevating unboxing presentation.
        Verify interior length, width, and height tolerances with your filled jars plus cushioning inserts
        before ordering high-volume cartons.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/stickers-labels" className="underline hover:text-brand-orange">Stickers &amp; Labels</Link>
        {" · "}
        <Link href="/wholesale/gift-bags-pouches" className="underline hover:text-brand-orange">Gift Bags &amp; Pouches</Link>
        {" · "}
        <Link href="/wholesale/candle-jars-containers" className="underline hover:text-brand-orange">Candle Jars &amp; Containers</Link>
      </p>
    </>
  ),

  "Gift Bags & Pouches": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Gift Bags, Organza &amp; Jute Potli Pouches
      </h2>
      <p className="mb-4">
        Drawstring jute potli pouches, cotton bags, and organza sachets provide reusable, low-weight
        retail packaging for attar roll-ons, car hanging diffusers, wax sachets, jewellery, and wedding
        favours. Compare usable inner dimensions (excluding drawstring seam allowance) to ensure bottles
        close effortlessly.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/attar-perfume-bottles" className="underline hover:text-brand-orange">Attar &amp; Perfume Bottles</Link>
        {" · "}
        <Link href="/wholesale/car-hanging-diffusers" className="underline hover:text-brand-orange">Car Hanging Diffusers</Link>
        {" · "}
        <Link href="/wholesale/heart-wedding-moulds" className="underline hover:text-brand-orange">Heart &amp; Wedding Moulds</Link>
      </p>
    </>
  ),

  "Stickers & Labels": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Product Stickers, Thank-You Seals &amp; Caution Labels
      </h2>
      <p className="mb-4">
        Tamper-evident seals, thank-you stickers, candle warning labels, and decorative brand tags give
        small-batch products retail polish straight out of the studio. Check adhesive compatibility on
        matte frosted glass, tinplate lids, and kraft boxes before bulk application.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/packaging-boxes-mailers" className="underline hover:text-brand-orange">Packaging Boxes &amp; Mailers</Link>
        {" · "}
        <Link href="/wholesale/candle-jars-containers" className="underline hover:text-brand-orange">Candle Jars &amp; Containers</Link>
      </p>
    </>
  ),

  "Studio Equipment": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Essential Workshop &amp; Production Equipment for Craft Studios
      </h2>
      <p className="mb-4">
        Reliable studio tools—pouring jugs, wax melters, thermometers, heat guns, scales, and silicone
        mats—improve temperature control, batch speed, and workplace safety across candle, soap, resin,
        and fragrance production. Source durable tools sized to your actual weekly output before scaling
        into automated machinery.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/mixing-pouring-tools" className="underline hover:text-brand-orange">Mixing &amp; Pouring Tools</Link>
        {" · "}
        <Link href="/wholesale/soap-making-tools" className="underline hover:text-brand-orange">Soap Making Tools</Link>
      </p>
    </>
  ),

  "Festive & Holiday Molds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Festive, Diwali, Christmas &amp; Seasonal Silicone Moulds
      </h2>
      <p className="mb-4">
        Plan seasonal drops early with Diwali diya moulds, Christmas tree and Santa forms, Easter eggs,
        Rakhi silhouettes, and Valentine hearts. Stocking flexible multi-cavity silicone moulds ahead of
        peak gifting windows protects dispatch timelines and unit margins during festive demand spikes.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/devotional-idol-moulds" className="underline hover:text-brand-orange">Devotional &amp; Idol Moulds</Link>
        {" · "}
        <Link href="/wholesale/urli-diya-decor" className="underline hover:text-brand-orange">Urli Bowls &amp; Diyas</Link>
        {" · "}
        <Link href="/wholesale/heart-wedding-moulds" className="underline hover:text-brand-orange">Heart &amp; Wedding Moulds</Link>
      </p>
    </>
  ),

  "Storage & Trays": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Storage Box, Trinket Jar &amp; Tray Casting Moulds
      </h2>
      <p className="mb-4">
        Stackable trinket boxes, ribbed storage jars with lids, and shallow catch-all trays are staple
        products for Jesmonite, cement, gypsum, and epoxy resin decor brands. Always verify lid-to-base
        dimensional fit across your first test cast before ramping up multi-piece gift sets.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/tray-coaster-moulds" className="underline hover:text-brand-orange">Tray &amp; Coaster Moulds</Link>
        {" · "}
        <Link href="/wholesale/vase-planter-holder-moulds" className="underline hover:text-brand-orange">Vase &amp; Planter Moulds</Link>
      </p>
    </>
  ),

  "Cake & Chocolate Decorating": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Cake, Fondant &amp; Chocolate Decorating Supplies
      </h2>
      <p className="mb-4">
        Lace texture mats, fondant embossing moulds, and decorative toppers help bakeries and home pastry
        creators standardize intricate finishing details quickly. Confirm food-contact documentation and
        care temperature limits per SKU before commercial baking use.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/chocolate-candy-moulds" className="underline hover:text-brand-orange">Chocolate &amp; Candy Moulds</Link>
        {" · "}
        <Link href="/wholesale/culinary-fondant-moulds" className="underline hover:text-brand-orange">Culinary &amp; Fondant Moulds</Link>
      </p>
    </>
  ),

  "Silicone & Baking Molds": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Versatile Silicone Moulds for Craft Casting &amp; Studio Work
      </h2>
      <p className="mb-4">
        Flexible multi-cavity silicone moulds simplify repeatable casting across waxes, soaps, plaster,
        resin, and decorative toppers. Keep dedicated moulds assigned per medium—never share moulds used
        for wax, fragrance, or resin with kitchen or edible preparations.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/floral-botanical-moulds" className="underline hover:text-brand-orange">Floral &amp; Botanical Moulds</Link>
        {" · "}
        <Link href="/wholesale/animal-nature-moulds" className="underline hover:text-brand-orange">Animal &amp; Nature Moulds</Link>
      </p>
    </>
  ),

  "Lids, Caps & Closures": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Bottle Caps, Droppers, Mist Pumps &amp; Jar Lids
      </h2>
      <p className="mb-4">
        Proper neck-finish compatibility prevents leakage during courier transit and preserves volatile
        fragrances and skincare actives. Match neck diameters (e.g., 18/410, 20/410, 24/410) against your
        bottle specs before ordering pumps, sprayers, droppers, wooden lids, or screw closures in bulk.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/cosmetic-jars-bottles" className="underline hover:text-brand-orange">Cosmetic Jars &amp; Bottles</Link>
        {" · "}
        <Link href="/wholesale/attar-perfume-bottles" className="underline hover:text-brand-orange">Attar &amp; Perfume Bottles</Link>
      </p>
    </>
  ),

  "Packaging & Containers": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Packaging Vessels &amp; Protective Studio Containers
      </h2>
      <p className="mb-4">
        Consolidate jars, tins, outer boxes, and accessories in one pan-India wholesale supply chain to
        keep brand finishes consistent and lower inbound freight spend across small-batch launches.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/packaging-boxes-mailers" className="underline hover:text-brand-orange">Packaging Boxes &amp; Mailers</Link>
        {" · "}
        <Link href="/wholesale/metal-containers-tins" className="underline hover:text-brand-orange">Metal Containers &amp; Tins</Link>
      </p>
    </>
  ),

  "Candle & Soap Making": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Multi-Use Candle &amp; Soap Making Supplies Wholesale India
      </h2>
      <p className="mb-4">
        Source cross-studio essentials—decorative vessels, embeds, fragrance blends, and shaping tools—that
        support both handmade candle pouring and melt-and-pour soap ateliers with transparent INR pricing
        and GST billing.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/candle-waxes-additives" className="underline hover:text-brand-orange">Candle Waxes &amp; Additives</Link>
        {" · "}
        <Link href="/wholesale/artisan-soap-bases" className="underline hover:text-brand-orange">Artisan Soap Bases</Link>
      </p>
    </>
  ),

  "Resin & Concrete Craft": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Resin Art, Jesmonite &amp; Concrete Casting Supplies
      </h2>
      <p className="mb-4">
        Build modern home decor lines with mineral casting accessories, shells, terrazzo aggregates,
        pigments, and casting forms tailored for epoxy resin, Jesmonite, plaster of Paris, and cement
        studios across India.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/eco-resin-stone-moulds" className="underline hover:text-brand-orange">Eco-Resin &amp; Stone Moulds</Link>
        {" · "}
        <Link href="/wholesale/tray-coaster-moulds" className="underline hover:text-brand-orange">Tray &amp; Coaster Moulds</Link>
        {" · "}
        <Link href="/wholesale/vase-planter-holder-moulds" className="underline hover:text-brand-orange">Vase &amp; Planter Moulds</Link>
      </p>
    </>
  ),

  "Decor & Accessories": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Metal Urli Bowls, Candle Holders &amp; Decorative Accessories
      </h2>
      <p className="mb-4">
        Complete festive hampers, boutique candle lines, and resin art inlays with finished metal urli
        vessels, brass-finish diya holders, tealight stands, natural agate stones, and sea shells.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/wholesale/candle-jars-containers" className="underline hover:text-brand-orange">Candle Jars &amp; Containers</Link>
        {" · "}
        <Link href="/wholesale/resin-concrete-craft" className="underline hover:text-brand-orange">Resin &amp; Concrete Craft</Link>
      </p>
    </>
  ),

  "DIY & Starter Kits": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale DIY Casting Kits &amp; Creative Activity Sets
      </h2>
      <p className="mb-4">
        Launch workshop kits, creative gift hampers, and beginner maker packs with curated casting,
        painting, and candle-making starter sets at transparent wholesale INR rates.
      </p>
      <p className="text-sm text-brand-charcoal/60">
        Related categories:{" "}
        <Link href="/samples" className="underline hover:text-brand-orange">Sample &amp; Trial Packs</Link>
        {" · "}
        <Link href="/wholesale/eco-resin-stone-moulds" className="underline hover:text-brand-orange">Eco-Resin &amp; Stone Moulds</Link>
      </p>
    </>
  ),

  "Formulation Actives, Emulsifiers & Preservatives": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Cosmetic Actives, Surfactants, Emulsifiers &amp; Preservatives
      </h2>
      <p className="mb-4">
        Formulate stable lotions, cleansers, serums, and shampoos with vetted emulsifying waxes,
        mild surfactants, rheology thickeners, humectants, and broad-spectrum preservatives from verified lots.
      </p>
    </>
  ),

  "Micas, Dyes, Pigments & Foil Finishes": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Candle Dyes, Mica Pigments &amp; Surface Finishes
      </h2>
      <p className="mb-4">
        Colour candles, melt-and-pour soaps, epoxy resin, and eco-casting pieces with liquid and block dyes,
        pearlescent mica pigments, glow powders, and leafing foils.
      </p>
    </>
  ),

  "Candle Making Raw Materials & Hardware": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Candle Waxes, Wicks &amp; Candle-Making Containers
      </h2>
      <p className="mb-4">
        Source soy, beeswax, coconut, and paraffin blends paired with pre-tabbed cotton and wooden wicks,
        heat-tested glass jars, tins, and casting vessels across India.
      </p>
    </>
  ),

  "Fine Perfumery & Attar Raw Materials": (
    <>
      <h2 className="text-2xl font-bold font-serif text-brand-charcoal mb-4">
        Wholesale Fine Fragrances, Attar Bases &amp; Perfumery Flacons
      </h2>
      <p className="mb-4">
        Pair fine fragrance concentrates and non-alcoholic attar compounds with DPG, fixative alcohol bases,
        roll-on vials, and crimp atomizers in one integrated supply chain.
      </p>
    </>
  ),
};
