# Ekorabazaar V3 Navigation & Catalogue Reconciliation Report

**Branch:** `feat/v3-navbar-reconciliation`  
**Catalogue Baseline:** `6,278` published SKUs (`src/lib/data/products.json` + Railway PostgreSQL)  
**Zero / Broken Public Destinations:** `0` (`332` `live` + `8` `resource` + `2` `enquiry_only` = `342` active destinations; `10` `awaiting_stock` preserved in config and hidden publicly)  

---

## 1. Exact V3 Header & Department Summary

- **Layer 1 (Utility Navigation):** `New Arrivals` (`/shop?sort=newest`), `Sample Packs` (`/samples`), `Starter Kits` (`/wholesale/diy-starter-kits`), `Academy` (interactive rich dropdown for `/guides`, `/tools/*`, `/formulations`, `/blog`, `/faq`), `Bulk Orders` (`/shop?inStockOnly=true`), plus `All Catalogue` (`/shop`).
- **Layer 2 (Main Header):** Preserved Ekorabazaar `BrandLogo`, `NavbarSearchBox` (enhanced with B2B synonym & house alias matching), `Account`, `CartIcon`, and mobile menu trigger.
- **Layer 3 (Primary Departments — 8 Total, 45 Dedicated Second-Level Submenus):**

| # | Primary Department | Dedicated Interactive Submenus | Primary Destination |
|---:|---|---:|---|
| 1 | Candle Making | 6 | `/wholesale/candle-making-supplies` |
| 2 | Soap Making | 4 | `/wholesale/artisan-soap-bases` |
| 3 | Personal Care | 7 | `/wholesale/skincare-body-bases` |
| 4 | Ingredients | 8 | `/wholesale/cosmetic-formulation-actives` |
| 5 | Fragrance & Perfumery | 7 | `/wholesale/perfumery-raw-materials` |
| 6 | Moulds & Casting | 4 | `/wholesale/silicone-baking-molds` |
| 7 | Packaging | 4 | `/wholesale/packaging-containers` |
| 8 | Tools & Machinery | 5 | `/wholesale/studio-equipment` |
| **Total** | **8 Primary Departments** | **45 Submenus** | **All Active Routes Verified (`0` Empty)** |

---

## 2. Unpublished Destinations Awaiting Genuine Catalogue Stock (`10` Items)

These V3 taxonomy slots are defined in `src/lib/v3-navigation.ts` with `status: "awaiting_stock"` and filtered out of public navigation via `getPublicSubmenuGroups()` so no misleading empty collections or unverified technical claims are exposed:

- Soap Making > Melt & Pour > Tools & packaging > Shrink wraps (No standalone shrink wrap film/bag SKUs in current catalogue)
- Soap Making > Hot Process > Additives > Verified HP-compatible fragrances (No explicitly hot-process-tested fragrance oils in current catalogue; avoids unverified claims)
- Personal Care > Body Butter > Ready-made bases > Whipped butter bases (No dedicated whipped butter base SKU currently listed; foaming bath butter available separately)
- Personal Care > Lip Care > Raw ingredients > Lip-compatible colours (No colourants in the current catalogue declare explicit lip-safe suitability)
- Fragrance & Perfumery > Functional Fragrance Oils > Soap compatibility > HP-tested fragrances (No verified HP-tested fragrances currently tagged)
- Fragrance & Perfumery > Functional Fragrance Oils > Soap compatibility > Vanillin-free fragrances (No verified vanillin-free disclosures available yet; avoids unverified skin/soap claims)
- Fragrance & Perfumery > Car Fragrance > Diffuser formats > Vent clip diffusers (No dedicated vent-clip car diffuser hardware currently listed)
- Packaging > Pouches & Wraps > Pouches > Aluminium pouches (No dedicated foil/aluminium pouch SKUs currently listed)
- Packaging > Pouches & Wraps > Wraps > Shrink wraps (No shrink wrap film/sleeve SKUs in current catalogue)
- Packaging > Pouches & Wraps > Wraps > Sealing films (No standalone sealing film SKUs in current catalogue)

---

## 3. Complete Active V3 Destination Reconciliation Matrix (`342` Verified Links Across `45` Submenus)

| Department > Submenu > Product Group | Label | Status | Verified Destination | SKU / Resource Scope |
|---|---|---|---|---|
| Candle Making > Wax & Additives > Types of wax | Soy wax | `live` | `/shop?subdomain=Soy%20waxes` | `9` |
| Candle Making > Wax & Additives > Types of wax | Paraffin wax | `live` | `/shop?subdomain=Paraffin%20waxes` | `2` |
| Candle Making > Wax & Additives > Types of wax | Beeswax | `live` | `/shop?subdomain=Beeswax` | `5` |
| Candle Making > Wax & Additives > Types of wax | Coconut wax | `live` | `/shop?subdomain=Coconut%20waxes` | `1` |
| Candle Making > Wax & Additives > Types of wax | Gel wax | `live` | `/shop?subdomain=Gel%20waxes` | `3` |
| Candle Making > Wax & Additives > Types of wax | Wax blends | `live` | `/shop?subdomain=Soy%20wax%20blends` | `1` |
| Candle Making > Wax & Additives > Additives & finishes | Wax additives | `live` | `/wholesale/candle-waxes-additives` | `31` |
| Candle Making > Wax & Additives > Additives & finishes | Candle dyes | `live` | `/shop?subdomain=Candle%20dyes` | `12` |
| Candle Making > Wax & Additives > Additives & finishes | Decorative finishes | `live` | `/shop?subdomain=Candle%20decorative%20finishes` | `1` |
| Candle Making > Wax & Additives > By application | Container candles | `live` | `/shop?cue=Candle%20making&subdomain=Soy%20waxes` | `3` |
| Candle Making > Wax & Additives > By application | Pillar candles | `live` | `/shop?cue=Candle%20making&subdomain=Paraffin%20waxes` | `1` |
| Candle Making > Wax & Additives > By application | Wax melts | `live` | `/shop?auditDomain=Candle%20making&q=melt` | `38` |
| Candle Making > Wax & Additives > By application | Tealights | `live` | `/shop?subdomain=Tealight%20cups%20%26%20vessels` | `4` |
| Candle Making > Wicks & Accessories > Wicks | Cotton wicks | `live` | `/shop?subdomain=Cotton%20braided%20wicks` | `2` |
| Candle Making > Wicks & Accessories > Wicks | Wooden wicks | `live` | `/shop?category=Wick%20Systems%20%26%20Hardware&q=wooden` | `19` |
| Candle Making > Wicks & Accessories > Wicks | Pre-tabbed wicks | `live` | `/shop?category=Wick%20Systems%20%26%20Hardware&q=wick` | `34` |
| Candle Making > Wicks & Accessories > Accessories | Wick holders | `live` | `/shop?category=Wick%20Systems%20%26%20Hardware&q=holder` | `5` |
| Candle Making > Wicks & Accessories > Accessories | Wick stickers | `live` | `/shop?category=Wick%20Systems%20%26%20Hardware&q=sticker` | `5` |
| Candle Making > Wicks & Accessories > Accessories | Wick tabs | `live` | `/shop?category=Wick%20Systems%20%26%20Hardware&q=tab` | `17` |
| Candle Making > Wicks & Accessories > Accessories | Wick centring tools | `live` | `/shop?subdomain=Wick%20centering%20tools` | `2` |
| Candle Making > Candle Fragrances > Fragrance oils | All candle fragrance oils | `live` | `/wholesale/candle-fragrance-oils` | `284` |
| Candle Making > Candle Fragrances > Fragrance oils | Wax melt fragrances | `live` | `/shop?category=Fragrance%20Oils&cue=Candle%20making` | `270` |
| Candle Making > Candle Fragrances > By scent | Floral | `live` | `/shop?category=Fragrance%20Oils&scentFamily=Floral` | `62` |
| Candle Making > Candle Fragrances > By scent | Fruity | `live` | `/shop?category=Fragrance%20Oils&scentFamily=Fruity` | `35` |
| Candle Making > Candle Fragrances > By scent | Gourmand | `live` | `/shop?category=Fragrance%20Oils&scentFamily=Gourmand` | `33` |
| Candle Making > Candle Fragrances > By scent | Woody | `live` | `/shop?category=Fragrance%20Oils&scentFamily=Woody` | `18` |
| Candle Making > Candle Fragrances > By scent | Fresh | `live` | `/shop?category=Fragrance%20Oils&scentFamily=Fresh` | `41` |
| Candle Making > Candle Fragrances > Resources | Fragrance load calculator | `resource` | `/tools/fragrance-load-calculator` | `Static / Guide` |
| Candle Making > Candle Fragrances > Resources | Fragrance oil guide | `resource` | `/guides/fragrance-oils` | `Static / Guide` |
| Candle Making > Candle Vessels > Glass vessels | Glass candle jars | `live` | `/shop?subdomain=Glass%20candle%20jars` | `30` |
| Candle Making > Candle Vessels > Glass vessels | Decorative glass jars | `live` | `/wholesale/candle-jars-containers` | `120` |
| Candle Making > Candle Vessels > Glass vessels | Jars with lids | `live` | `/shop?category=Candle%20Jars%20%26%20Containers&q=lid` | `45` |
| Candle Making > Candle Vessels > Other vessels | Metal tins | `live` | `/wholesale/metal-containers-tins` | `28` |
| Candle Making > Candle Vessels > Other vessels | Wooden bowls | `live` | `/shop?subdomain=Wooden%20vessels` | `20` |
| Candle Making > Candle Vessels > Other vessels | Urlis | `live` | `/wholesale/urli-diya-decor` | `58` |
| Candle Making > Candle Vessels > Other vessels | Tealight cups | `live` | `/shop?subdomain=Tealight%20cups%20%26%20vessels` | `4` |
| Candle Making > Candle Moulds > By shape | Pillar moulds | `live` | `/shop?subdomain=Pillars%20%26%20geometric%20shapes` | `549` |
| Candle Making > Candle Moulds > By shape | Floral moulds | `live` | `/wholesale/floral-botanical-moulds` | `766` |
| Candle Making > Candle Moulds > By shape | Geometric moulds | `live` | `/shop?category=Candle%20%26%20Pillar%20Moulds&subdomain=Pillars%20%26%20geometric%20shapes` | `272` |
| Candle Making > Candle Moulds > By shape | Devotional moulds | `live` | `/wholesale/devotional-idol-moulds` | `81` |
| Candle Making > Candle Moulds > By application | Wax melt moulds | `live` | `/shop?category=Candle%20%26%20Pillar%20Moulds%2CSilicone%20%26%20Baking%20Molds&q=wax%20melt` | `117` |
| Candle Making > Candle Moulds > By application | Sachet moulds | `live` | `/shop?category=Candle%20%26%20Pillar%20Moulds%2CSilicone%20%26%20Baking%20Molds&q=sachet` | `28` |
| Candle Making > Candle Moulds > By application | Decorative candle moulds | `live` | `/wholesale/candle-pillar-moulds` | `767` |
| Candle Making > Equipment > Machinery | Wax melters | `live` | `/shop?subdomain=Wax%20and%20soap%20melters` | `1` |
| Candle Making > Equipment > Machinery | Induction cooktops | `live` | `/shop?category=Studio%20Equipment&q=induction` | `3` |
| Candle Making > Equipment > Machinery | Heat guns | `live` | `/shop?subdomain=Heating%20tools` | `16` |
| Candle Making > Equipment > Tools | Pouring pitchers | `live` | `/wholesale/mixing-pouring-tools` | `29` |
| Candle Making > Equipment > Tools | Thermometers | `live` | `/shop?subdomain=Scales%20%26%20thermometers` | `7` |
| Candle Making > Equipment > Tools | Weighing scales | `live` | `/shop?category=Studio%20Equipment&q=scale` | `92` |
| Candle Making > Equipment > Tools | Wick trimmers | `live` | `/shop?subdomain=Wick%20tools%20%26%20lighting` | `4` |
| Soap Making > Melt & Pour > Soap bases | Transparent glycerin bases | `live` | `/shop?category=Artisan%20Soap%20Bases&q=transparent` | `6` |
| Soap Making > Melt & Pour > Soap bases | Goat milk bases | `live` | `/shop?category=Artisan%20Soap%20Bases&q=goat` | `9` |
| Soap Making > Melt & Pour > Soap bases | Shea butter bases | `live` | `/shop?category=Artisan%20Soap%20Bases&q=shea` | `10` |
| Soap Making > Melt & Pour > Soap bases | Aloe vera bases | `live` | `/shop?category=Artisan%20Soap%20Bases&q=aloe` | `9` |
| Soap Making > Melt & Pour > Soap bases | Speciality soap bases | `live` | `/wholesale/artisan-soap-bases` | `73` |
| Soap Making > Melt & Pour > Fragrance & additives | Soap fragrance oils | `live` | `/wholesale/soap-making-fragrance-oils` | `284` |
| Soap Making > Melt & Pour > Fragrance & additives | Cosmetic colours | `live` | `/shop?subdomain=Soap%20%26%20cosmetic%20colours` | `7` |
| Soap Making > Melt & Pour > Fragrance & additives | Botanical powders | `live` | `/wholesale/herbal-powders-botanicals` | `62` |
| Soap Making > Melt & Pour > Fragrance & additives | Clays | `live` | `/shop?subdomain=Clays%20%26%20mineral%20powders` | `27` |
| Soap Making > Melt & Pour > Tools & packaging | Soap moulds | `live` | `/wholesale/soap-bar-moulds` | `165` |
| Soap Making > Melt & Pour > Tools & packaging | Soap cutters | `live` | `/wholesale/soap-making-tools` | `23` |
| Soap Making > Melt & Pour > Tools & packaging | Soap boxes | `live` | `/shop?subdomain=Soap%20boxes` | `1` |
| Soap Making > Cold Process > Oils & butters | Coconut oil | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=coconut` | `8` |
| Soap Making > Cold Process > Oils & butters | Olive oil | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=olive` | `3` |
| Soap Making > Cold Process > Oils & butters | Castor oil | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=castor` | `3` |
| Soap Making > Cold Process > Oils & butters | Shea butter | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=shea` | `5` |
| Soap Making > Cold Process > Oils & butters | Cocoa butter | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=cocoa` | `4` |
| Soap Making > Cold Process > Formulation ingredients | Soapmaking alkalis | `live` | `/shop?subdomain=pH%20adjusters%20%26%20alkalis` | `8` |
| Soap Making > Cold Process > Formulation ingredients | Clays | `live` | `/shop?subdomain=Clays%20%26%20mineral%20powders` | `27` |
| Soap Making > Cold Process > Formulation ingredients | Botanical additives | `live` | `/wholesale/herbal-powders-botanicals` | `62` |
| Soap Making > Cold Process > Formulation ingredients | Suitable pigments | `live` | `/shop?subdomain=Soap%20%26%20cosmetic%20colours` | `7` |
| Soap Making > Cold Process > Fragrance & equipment | CP-tested fragrance oils | `live` | `/shop?compat=cp-tested` | `343` |
| Soap Making > Cold Process > Fragrance & equipment | Loaf moulds | `live` | `/shop?category=Soap%20%26%20Bar%20Moulds&q=loaf` | `119` |
| Soap Making > Cold Process > Fragrance & equipment | Soap cutters | `live` | `/wholesale/soap-making-tools` | `23` |
| Soap Making > Cold Process > Fragrance & equipment | Weighing scales | `live` | `/shop?category=Studio%20Equipment&q=scale` | `92` |
| Soap Making > Cold Process > Fragrance & equipment | Safety equipment | `live` | `/shop?subdomain=Protective%20equipment` | `6` |
| Soap Making > Hot Process > Raw ingredients | Carrier oils | `live` | `/shop?subdomain=Carrier%20oils` | `71` |
| Soap Making > Hot Process > Raw ingredients | Plant butters | `live` | `/shop?subdomain=Plant%20butters` | `15` |
| Soap Making > Hot Process > Raw ingredients | Soapmaking alkalis | `live` | `/shop?subdomain=pH%20adjusters%20%26%20alkalis` | `8` |
| Soap Making > Hot Process > Additives | Clays | `live` | `/shop?subdomain=Clays%20%26%20mineral%20powders` | `27` |
| Soap Making > Hot Process > Additives | Botanical powders | `live` | `/wholesale/herbal-powders-botanicals` | `62` |
| Soap Making > Hot Process > Additives | Suitable colours | `live` | `/shop?subdomain=Soap%20%26%20cosmetic%20colours` | `7` |
| Soap Making > Hot Process > Production tools | Heating equipment | `live` | `/shop?subdomain=Wax%20and%20soap%20melters` | `1` |
| Soap Making > Hot Process > Production tools | Mixing tools | `live` | `/wholesale/mixing-pouring-tools` | `29` |
| Soap Making > Hot Process > Production tools | Soap moulds | `live` | `/wholesale/soap-bar-moulds` | `165` |
| Soap Making > Hot Process > Production tools | Soap cutters | `live` | `/wholesale/soap-making-tools` | `23` |
| Soap Making > Bath & Cleansing > Ready-made bases | Body wash bases | `live` | `/shop?subdomain=Hand%20%26%20body%20wash%20bases` | `6` |
| Soap Making > Bath & Cleansing > Ready-made bases | Hand wash bases | `live` | `/shop?subdomain=Hand%20%26%20body%20wash%20bases&q=hand` | `6` |
| Soap Making > Bath & Cleansing > Ready-made bases | Foaming bath butter | `live` | `/shop?subdomain=Foaming%20bath%20%26%20whipped%20soap%20bases` | `1` |
| Soap Making > Bath & Cleansing > Bath products | Bath salts | `live` | `/shop?subdomain=Bath%20salts` | `4` |
| Soap Making > Bath & Cleansing > Bath products | Loofahs | `live` | `/shop?subdomain=Bath%20accessories` | `8` |
| Soap Making > Bath & Cleansing > Bath products | Soap saver bags | `live` | `/shop?subdomain=Soap%20saver%20bags` | `1` |
| Personal Care > Skincare > Facial care | Face wash bases | `live` | `/shop?subdomain=Facial%20cleanser%20bases` | `2` |
| Personal Care > Skincare > Facial care | Cleansing milk | `live` | `/shop?category=Skincare%20%26%20Body%20Bases&q=milk` | `2` |
| Personal Care > Skincare > Facial care | Facial gels | `live` | `/shop?subdomain=Gels` | `14` |
| Personal Care > Skincare > Facial care | Face masks | `live` | `/shop?subdomain=Masks` | `7` |
| Personal Care > Skincare > Treatments | Serum bases | `live` | `/shop?subdomain=Serum%20bases` | `8` |
| Personal Care > Skincare > Treatments | Facial oils | `live` | `/shop?subdomain=Facial%20oils%20%26%20blends` | `1` |
| Personal Care > Skincare > Treatments | Cosmetic actives | `live` | `/shop?subdomain=Functional%20actives` | `22` |
| Personal Care > Skincare > Moisturising | Cream bases | `live` | `/shop?category=Skincare%20%26%20Body%20Bases&q=cream` | `76` |
| Personal Care > Skincare > Moisturising | Lotion bases | `live` | `/shop?category=Skincare%20%26%20Body%20Bases&q=lotion` | `51` |
| Personal Care > Skincare > Moisturising | Emulsifiers | `live` | `/shop?subdomain=Emulsifiers%20%26%20structurants` | `9` |
| Personal Care > Skincare > Moisturising | Preservatives | `live` | `/shop?subdomain=Preservatives` | `20` |
| Personal Care > Body Butter > Raw butters | Shea butter | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=shea` | `5` |
| Personal Care > Body Butter > Raw butters | Cocoa butter | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=cocoa` | `4` |
| Personal Care > Body Butter > Raw butters | Mango butter | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=mango` | `2` |
| Personal Care > Body Butter > Raw butters | Other plant butters | `live` | `/shop?subdomain=Plant%20butters` | `15` |
| Personal Care > Body Butter > Ready-made bases | Body butter bases | `live` | `/shop?category=Skincare%20%26%20Body%20Bases&q=butter` | `611` |
| Personal Care > Body Butter > Ready-made bases | Foaming bath butter | `live` | `/shop?subdomain=Foaming%20bath%20%26%20whipped%20soap%20bases` | `1` |
| Personal Care > Body Butter > Formulation & packaging | Carrier oils | `live` | `/shop?subdomain=Carrier%20oils` | `71` |
| Personal Care > Body Butter > Formulation & packaging | Emollients | `live` | `/shop?subdomain=Emollients` | `5` |
| Personal Care > Body Butter > Formulation & packaging | Cosmetic fragrances | `live` | `/wholesale/skin-safe-fragrances` | `52` |
| Personal Care > Body Butter > Formulation & packaging | Body butter jars | `live` | `/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=jar` | `38` |
| Personal Care > Lip Care > Ready-made bases | Lip balm bases | `live` | `/shop?subdomain=Lip%20balm%20bases` | `1` |
| Personal Care > Lip Care > Ready-made bases | Lip gloss bases | `live` | `/shop?subdomain=Lip%20gloss%20bases` | `1` |
| Personal Care > Lip Care > Raw ingredients | Beeswax | `live` | `/shop?subdomain=Beeswax` | `5` |
| Personal Care > Lip Care > Raw ingredients | Plant butters | `live` | `/shop?subdomain=Plant%20butters` | `15` |
| Personal Care > Lip Care > Raw ingredients | Carrier oils | `live` | `/shop?subdomain=Carrier%20oils` | `71` |
| Personal Care > Lip Care > Flavours & packaging | Lip flavour oils | `live` | `/shop?subdomain=Lip%20flavour%20oils` | `10` |
| Personal Care > Lip Care > Flavours & packaging | Lip balm tubes | `live` | `/shop?subdomain=Lip%20balm%20containers` | `4` |
| Personal Care > Lip Care > Flavours & packaging | Lip gloss containers | `live` | `/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=lip` | `6` |
| Personal Care > Haircare & Shampoo > Cleansing | Shampoo bases | `live` | `/shop?subdomain=Shampoo%20bases` | `11` |
| Personal Care > Haircare & Shampoo > Cleansing | Surfactants | `live` | `/shop?subdomain=Surfactants` | `14` |
| Personal Care > Haircare & Shampoo > Conditioning | Conditioner bases | `live` | `/shop?subdomain=Conditioner%20%26%20hair%20mask%20bases` | `2` |
| Personal Care > Haircare & Shampoo > Conditioning | Hair mask bases | `live` | `/shop?subdomain=Conditioner%20%26%20hair%20mask%20bases&q=mask` | `2` |
| Personal Care > Haircare & Shampoo > Conditioning | Conditioning agents | `live` | `/shop?subdomain=Conditioning%20agents` | `4` |
| Personal Care > Haircare & Shampoo > Treatments | Hair serum bases | `live` | `/shop?subdomain=Hair%20serum%20bases` | `5` |
| Personal Care > Haircare & Shampoo > Treatments | Hair oils | `live` | `/shop?subdomain=Hair%20oils%20%26%20blends` | `1` |
| Personal Care > Haircare & Shampoo > Treatments | Herbal powders | `live` | `/wholesale/herbal-powders-botanicals` | `62` |
| Personal Care > Haircare & Shampoo > Treatments | Hair oil applicators | `live` | `/shop?subdomain=Hair%20oil%20applicator%20bottles` | `1` |
| Personal Care > Scrubs & Exfoliation > Scrub products | Body scrubs | `live` | `/shop?category=Body%20%26%20Facial%20Scrubs&q=body` | `20` |
| Personal Care > Scrubs & Exfoliation > Scrub products | Facial scrubs | `live` | `/shop?category=Body%20%26%20Facial%20Scrubs&q=face` | `1` |
| Personal Care > Scrubs & Exfoliation > Scrub products | Ubtan | `live` | `/shop?subdomain=Scrubs%20%26%20ubtan` | `16` |
| Personal Care > Scrubs & Exfoliation > Raw ingredients | Botanical powders | `live` | `/wholesale/herbal-powders-botanicals` | `62` |
| Personal Care > Scrubs & Exfoliation > Raw ingredients | Clays | `live` | `/shop?subdomain=Clays%20%26%20mineral%20powders` | `27` |
| Personal Care > Scrubs & Exfoliation > Raw ingredients | Exfoliating ingredients | `live` | `/wholesale/body-facial-scrubs` | `20` |
| Personal Care > Scrubs & Exfoliation > Accessories | Cosmetic jars | `live` | `/wholesale/cosmetic-jars-bottles` | `38` |
| Personal Care > Scrubs & Exfoliation > Accessories | Spatulas | `live` | `/shop?category=Soap%20Making%20Tools%2CStudio%20Equipment&q=spatula` | `19` |
| Personal Care > Sun Care > Sun care formulation | Sunscreen base candidates | `live` | `/shop?category=Skincare%20%26%20Body%20Bases&q=sunscreen` | `3` |
| Personal Care > Sun Care > Sun care formulation | UV-protection base candidates | `live` | `/shop?category=Skincare%20%26%20Body%20Bases&q=spf` | `4` |
| Personal Care > Sun Care > Supporting ingredients | Emulsifiers | `live` | `/shop?subdomain=Emulsifiers%20%26%20structurants` | `9` |
| Personal Care > Sun Care > Supporting ingredients | Emollients | `live` | `/shop?subdomain=Emollients` | `5` |
| Personal Care > Sun Care > Supporting ingredients | Preservatives | `live` | `/shop?subdomain=Preservatives` | `20` |
| Personal Care > Bath & Body > Wash & cleansing | Body wash bases | `live` | `/shop?subdomain=Hand%20%26%20body%20wash%20bases` | `6` |
| Personal Care > Bath & Body > Wash & cleansing | Shower gel bases | `live` | `/shop?category=Haircare%20%26%20Wash%20Bases&q=shower` | `6` |
| Personal Care > Bath & Body > Wash & cleansing | Hand wash bases | `live` | `/shop?subdomain=Hand%20%26%20body%20wash%20bases&q=hand` | `6` |
| Personal Care > Bath & Body > Bath products | Bath salts | `live` | `/shop?subdomain=Bath%20salts` | `4` |
| Personal Care > Bath & Body > Bath products | Foaming bath bases | `live` | `/shop?subdomain=Foaming%20bath%20%26%20whipped%20soap%20bases` | `1` |
| Personal Care > Bath & Body > Bath products | Bath accessories | `live` | `/shop?subdomain=Bath%20accessories` | `8` |
| Ingredients > Oils & Butters > Carrier oils | Sweet almond oil | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=almond` | `4` |
| Ingredients > Oils & Butters > Carrier oils | Castor oil | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=castor` | `3` |
| Ingredients > Oils & Butters > Carrier oils | Coconut oil | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=coconut` | `8` |
| Ingredients > Oils & Butters > Carrier oils | Jojoba oil | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=jojoba` | `3` |
| Ingredients > Oils & Butters > Raw butters | Shea butter | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=shea` | `5` |
| Ingredients > Oils & Butters > Raw butters | Cocoa butter | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=cocoa` | `4` |
| Ingredients > Oils & Butters > Raw butters | Mango butter | `live` | `/shop?category=Raw%20Butters%20%26%20Carrier%20Oils&q=mango` | `2` |
| Ingredients > Oils & Butters > Raw butters | Speciality butters | `live` | `/shop?subdomain=Plant%20butters` | `15` |
| Ingredients > Oils & Butters > Other natural materials | Plant waxes | `live` | `/shop?subdomain=Plant%20waxes%20%26%20structurants` | `5` |
| Ingredients > Oils & Butters > Other natural materials | Infused oils | `live` | `/shop?subdomain=Carrier%20%26%20infused%20oils` | `1` |
| Ingredients > Botanicals & Extracts > Powders | Herbal powders | `live` | `/wholesale/herbal-powders-botanicals` | `62` |
| Ingredients > Botanicals & Extracts > Powders | Fruit powders | `live` | `/shop?category=Dry%20Flowers%20and%20Clays&q=fruit` | `1` |
| Ingredients > Botanicals & Extracts > Powders | Flower powders | `live` | `/shop?category=Dry%20Flowers%20and%20Clays&q=rose` | `16` |
| Ingredients > Botanicals & Extracts > Powders | Root powders | `live` | `/shop?category=Dry%20Flowers%20and%20Clays&q=root` | `3` |
| Ingredients > Botanicals & Extracts > Botanical extracts | Water-soluble extracts | `live` | `/wholesale/botanical-extracts` | `41` |
| Ingredients > Botanicals & Extracts > Botanical extracts | Oil-soluble extracts | `live` | `/shop?subdomain=Botanical%20extracts` | `41` |
| Ingredients > Botanicals & Extracts > Dried botanicals | Flowers | `live` | `/shop?subdomain=Dried%20flowers%20%26%20herbs` | `29` |
| Ingredients > Botanicals & Extracts > Dried botanicals | Herbs | `live` | `/shop?subdomain=Plant%20powders%20%26%20herbs` | `62` |
| Ingredients > Botanicals & Extracts > Dried botanicals | Decorative botanicals | `live` | `/wholesale/dried-botanicals-additives` | `255` |
| Ingredients > Clays & Minerals > Clays | Kaolin clay | `live` | `/shop?category=Dry%20Flowers%20and%20Clays&q=kaolin` | `164` |
| Ingredients > Clays & Minerals > Clays | Bentonite clay | `live` | `/shop?category=Dry%20Flowers%20and%20Clays&q=bentonite` | `9` |
| Ingredients > Clays & Minerals > Clays | French green clay | `live` | `/shop?category=Dry%20Flowers%20and%20Clays&q=french%20green` | `2` |
| Ingredients > Clays & Minerals > Clays | Other cosmetic clays | `live` | `/shop?subdomain=Clays%20%26%20mineral%20powders` | `27` |
| Ingredients > Clays & Minerals > Minerals | Charcoal | `live` | `/shop?category=Dry%20Flowers%20and%20Clays%2CCosmetic%20Preservatives%20%26%20Chemicals&q=charcoal` | `3` |
| Ingredients > Clays & Minerals > Minerals | Mineral powders | `live` | `/shop?subdomain=Mineral%20formulation%20powders` | `4` |
| Ingredients > Clays & Minerals > Minerals | Bath salts | `live` | `/shop?subdomain=Bath%20salts` | `4` |
| Ingredients > Preservatives > Cosmetic preservatives | Preservative blends | `live` | `/shop?subdomain=Preservatives` | `20` |
| Ingredients > Preservatives > Cosmetic preservatives | Individual preservatives | `live` | `/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals&q=sorbate` | `5` |
| Ingredients > Preservatives > Supporting ingredients | Chelating agents | `live` | `/shop?subdomain=Chelating%20agents` | `1` |
| Ingredients > Preservatives > Supporting ingredients | pH adjusters | `live` | `/shop?subdomain=pH%20adjusters%20%26%20alkalis` | `8` |
| Ingredients > Preservatives > Discovery filters | Suitable formulation type | `live` | `/shop?subdomain=Preservatives&cue=Skin%20%26%20body` | `1` |
| Ingredients > Preservatives > Discovery filters | Solubility | `live` | `/shop?category=Cosmetic%20Preservatives%20%26%20Chemicals&q=sorbate` | `5` |
| Ingredients > Preservatives > Discovery filters | Supplier usage documentation | `resource` | `/guides/cosmetic-preservatives-chemicals` | `Static / Guide` |
| Ingredients > Functional Ingredients > Texture & stability | Emulsifiers | `live` | `/shop?subdomain=Emulsifiers%20%26%20structurants` | `9` |
| Ingredients > Functional Ingredients > Texture & stability | Thickeners | `live` | `/shop?subdomain=Thickeners%20%26%20rheology` | `7` |
| Ingredients > Functional Ingredients > Texture & stability | Structurants | `live` | `/shop?subdomain=Fatty%20acids%20and%20structurants` | `1` |
| Ingredients > Functional Ingredients > Performance | Functional actives | `live` | `/shop?subdomain=Functional%20actives` | `22` |
| Ingredients > Functional Ingredients > Performance | Humectants | `live` | `/shop?subdomain=Humectants%20%26%20moisturizers` | `10` |
| Ingredients > Functional Ingredients > Performance | Emollients | `live` | `/shop?subdomain=Emollients` | `5` |
| Ingredients > Functional Ingredients > Cleansing & conditioning | Surfactants | `live` | `/shop?subdomain=Surfactants` | `14` |
| Ingredients > Functional Ingredients > Cleansing & conditioning | Conditioning agents | `live` | `/shop?subdomain=Conditioning%20agents` | `4` |
| Ingredients > Functional Ingredients > Cleansing & conditioning | Silicones | `live` | `/shop?subdomain=Silicones` | `2` |
| Ingredients > Essential Oils & Hydrosols > Essential oils | Floral oils | `live` | `/shop?category=Essential%20Oils&scentFamily=Floral` | `6` |
| Ingredients > Essential Oils & Hydrosols > Essential oils | Citrus oils | `live` | `/shop?category=Essential%20Oils&scentFamily=Citrus` | `8` |
| Ingredients > Essential Oils & Hydrosols > Essential oils | Herbal oils | `live` | `/shop?category=Essential%20Oils&q=rosemary` | `1` |
| Ingredients > Essential Oils & Hydrosols > Essential oils | Woody oils | `live` | `/shop?category=Essential%20Oils&scentFamily=Woody` | `2` |
| Ingredients > Essential Oils & Hydrosols > Hydrosols | Floral waters | `live` | `/wholesale/hydrosols-floral-waters` | `77` |
| Ingredients > Essential Oils & Hydrosols > Hydrosols | Herbal distillates | `live` | `/shop?subdomain=Hydrosols%20%26%20distillates` | `77` |
| Ingredients > Colours & Pigments > Cosmetic colours | Micas | `live` | `/wholesale/micas-pigments` | `54` |
| Ingredients > Colours & Pigments > Cosmetic colours | Liquid colours | `live` | `/shop?subdomain=Soap%20%26%20cosmetic%20colours` | `7` |
| Ingredients > Colours & Pigments > Cosmetic colours | Cosmetic pigments | `live` | `/shop?subdomain=Micas%20%26%20pigments` | `4` |
| Ingredients > Colours & Pigments > Craft colours | Candle dyes | `live` | `/shop?subdomain=Candle%20dyes` | `12` |
| Ingredients > Colours & Pigments > Craft colours | Resin pigments | `live` | `/shop?subdomain=Casting%20colours` | `6` |
| Ingredients > Colours & Pigments > Craft colours | Metallic finishes | `live` | `/shop?subdomain=Metallic%20pigments` | `1` |
| Ingredients > Flavour Oils > Lip care | Lip flavour oils | `live` | `/shop?subdomain=Lip%20flavour%20oils` | `10` |
| Ingredients > Flavour Oils > Food applications | Verified food-grade flavour oils | `live` | `/wholesale/food-grade-flavor-oils` | `10` |
| Fragrance & Perfumery > Fine Fragrances > By profile | Masculine | `live` | `/shop?category=Fine%20Fragrances&audience=Masculine` | `122` |
| Fragrance & Perfumery > Fine Fragrances > By profile | Feminine | `live` | `/shop?category=Fine%20Fragrances&audience=Feminine` | `85` |
| Fragrance & Perfumery > Fine Fragrances > By profile | Unisex | `live` | `/shop?category=Fine%20Fragrances&audience=Unisex` | `197` |
| Fragrance & Perfumery > Fine Fragrances > By collection | Designer-inspired | `live` | `/shop?category=Fine%20Fragrances&style=Designer` | `265` |
| Fragrance & Perfumery > Fine Fragrances > By collection | Niche-inspired | `live` | `/shop?category=Fine%20Fragrances&style=Niche` | `60` |
| Fragrance & Perfumery > Fine Fragrances > By collection | Oriental | `live` | `/shop?category=Fine%20Fragrances&scentFamily=Oriental` | `165` |
| Fragrance & Perfumery > Fine Fragrances > By collection | Oud | `live` | `/shop?category=Fine%20Fragrances&scentFamily=Oud` | `42` |
| Fragrance & Perfumery > Fine Fragrances > By collection | Gourmand | `live` | `/shop?category=Fine%20Fragrances&scentFamily=Gourmand` | `6` |
| Fragrance & Perfumery > Fine Fragrances > By collection | Aquatic | `live` | `/shop?category=Fine%20Fragrances&scentFamily=Aquatic` | `9` |
| Fragrance & Perfumery > Fine Fragrances > By season | Spring | `live` | `/shop?category=Fine%20Fragrances&season=Spring` | `193` |
| Fragrance & Perfumery > Fine Fragrances > By season | Summer | `live` | `/shop?category=Fine%20Fragrances&season=Summer` | `158` |
| Fragrance & Perfumery > Fine Fragrances > By season | Monsoon | `live` | `/shop?category=Fine%20Fragrances&season=Autumn` | `270` |
| Fragrance & Perfumery > Fine Fragrances > By season | Winter | `live` | `/shop?category=Fine%20Fragrances&season=Winter` | `227` |
| Fragrance & Perfumery > Fine Fragrances > By season | All-season | `live` | `/wholesale/fine-fragrances` | `404` |
| Fragrance & Perfumery > Fine Fragrances > By reference house | Calvin Klein | `live` | `/shop?category=Fine%20Fragrances&house=Calvin%20Klein` | `3` |
| Fragrance & Perfumery > Fine Fragrances > By reference house | Bvlgari | `live` | `/shop?category=Fine%20Fragrances&house=Bvlgari` | `5` |
| Fragrance & Perfumery > Fine Fragrances > By reference house | Dior | `live` | `/shop?category=Fine%20Fragrances&house=Dior` | `9` |
| Fragrance & Perfumery > Fine Fragrances > By reference house | Gucci | `live` | `/shop?category=Fine%20Fragrances&house=Gucci` | `6` |
| Fragrance & Perfumery > Fine Fragrances > By reference house | Chanel | `live` | `/shop?category=Fine%20Fragrances&house=Chanel` | `4` |
| Fragrance & Perfumery > Fine Fragrances > By reference house | Burberry | `live` | `/shop?category=Fine%20Fragrances&house=Burberry` | `3` |
| Fragrance & Perfumery > Fine Fragrances > By reference house | View all houses | `live` | `/wholesale/fine-fragrances` | `404` |
| Fragrance & Perfumery > Functional Fragrance Oils > By application | Cosmetic fragrance oils | `live` | `/wholesale/skin-safe-fragrances` | `52` |
| Fragrance & Perfumery > Functional Fragrance Oils > By application | Candle fragrance oils | `live` | `/wholesale/candle-fragrance-oils` | `284` |
| Fragrance & Perfumery > Functional Fragrance Oils > By application | Soap fragrance oils | `live` | `/wholesale/soap-making-fragrance-oils` | `284` |
| Fragrance & Perfumery > Functional Fragrance Oils > Soap compatibility | CP-tested fragrances | `live` | `/shop?compat=cp-tested` | `343` |
| Fragrance & Perfumery > Functional Fragrance Oils > Discovery | Scent families | `live` | `/shop?category=Fragrance%20Oils` | `284` |
| Fragrance & Perfumery > Functional Fragrance Oils > Discovery | Fragrance samples | `resource` | `/samples` | `Static / Guide` |
| Fragrance & Perfumery > Perfume & Attar Bases > Perfumery bases | Perfumer’s alcohol | `live` | `/shop?category=Perfume%20Bases&q=alcohol` | `4` |
| Fragrance & Perfumery > Perfume & Attar Bases > Perfumery bases | Plain perfume bases | `live` | `/shop?subdomain=Perfume%20bases%20%26%20solvents` | `4` |
| Fragrance & Perfumery > Perfume & Attar Bases > Perfumery bases | DPG & solvents | `live` | `/shop?subdomain=Perfume%20solvents%20%26%20diluents` | `1` |
| Fragrance & Perfumery > Perfume & Attar Bases > Attars | Plain attar bases | `live` | `/shop?subdomain=Attar%20bases` | `1` |
| Fragrance & Perfumery > Perfume & Attar Bases > Attars | House of Ekora ready-to-use attars | `live` | `/wholesale/ready-to-use-attars` | `29` |
| Fragrance & Perfumery > Perfume & Attar Bases > Attars | Bulk attars | `live` | `/shop?category=Ready-to-Use%20Attars&inStockOnly=true` | `29` |
| Fragrance & Perfumery > Reed Diffusers > Bases & blends | Plain reed diffuser bases | `live` | `/shop?subdomain=Unscented%20diffuser%20bases` | `3` |
| Fragrance & Perfumery > Reed Diffusers > Bases & blends | Ready-to-use reed diffuser blends | `live` | `/shop?subdomain=Ready-to-use%20reed%20diffuser%20blends` | `6` |
| Fragrance & Perfumery > Reed Diffusers > Containers | Reed diffuser bottles | `live` | `/shop?subdomain=Reed%20vessels%20%26%20sets` | `5` |
| Fragrance & Perfumery > Reed Diffusers > Containers | Reed sticks | `live` | `/shop?subdomain=Reed%20sticks` | `6` |
| Fragrance & Perfumery > Reed Diffusers > Containers | Caps & plugs | `live` | `/wholesale/lids-caps-closures` | `1` |
| Fragrance & Perfumery > Car Fragrance > Bases & blends | Plain car diffuser bases | `live` | `/shop?subdomain=Unscented%20diffuser%20bases` | `3` |
| Fragrance & Perfumery > Car Fragrance > Bases & blends | Ready-to-use car diffuser blends | `live` | `/shop?subdomain=Ready-to-use%20car%20diffuser%20blends` | `6` |
| Fragrance & Perfumery > Car Fragrance > Diffuser formats | Hanging car diffusers | `live` | `/wholesale/car-hanging-diffusers` | `35` |
| Fragrance & Perfumery > Car Fragrance > Diffuser formats | Wooden diffusers | `live` | `/shop?subdomain=Passive%20wood%20diffusers` | `2` |
| Fragrance & Perfumery > Perfume Bottles > Spray bottles | Mini perfume bottles | `live` | `/shop?compat=mini-bottle` | `16` |
| Fragrance & Perfumery > Perfume Bottles > Spray bottles | Full-size perfume bottles | `live` | `/shop?compat=full-bottle` | `9` |
| Fragrance & Perfumery > Perfume Bottles > Attar bottles | Roll-on bottles | `live` | `/shop?subdomain=Attar%20%26%20roll-on%20bottles` | `46` |
| Fragrance & Perfumery > Perfume Bottles > Attar bottles | Decorative attar bottles | `live` | `/wholesale/attar-perfume-bottles` | `57` |
| Fragrance & Perfumery > Perfume Bottles > Accessories | Atomisers | `live` | `/shop?subdomain=Spray%20bottles` | `13` |
| Fragrance & Perfumery > Perfume Bottles > Accessories | Droppers | `live` | `/shop?subdomain=Droppers` | `3` |
| Fragrance & Perfumery > Perfume Bottles > Accessories | Filling tools | `live` | `/shop?subdomain=Pouring%20funnels` | `1` |
| Fragrance & Perfumery > Fragrance Resources > Discovery | Fragrance sample packs | `resource` | `/samples` | `Static / Guide` |
| Fragrance & Perfumery > Fragrance Resources > Discovery | Fragrance oil guide | `resource` | `/guides/fragrance-oils` | `Static / Guide` |
| Fragrance & Perfumery > Fragrance Resources > Formulation tools | Fragrance load calculator | `resource` | `/tools/fragrance-load-calculator` | `Static / Guide` |
| Fragrance & Perfumery > Fragrance Resources > Formulation tools | Formulation guides | `resource` | `/formulations` | `Static / Guide` |
| Fragrance & Perfumery > Fragrance Resources > Business solutions | Bulk fragrance sourcing | `enquiry_only` | `/private-label` | `Static / Guide` |
| Fragrance & Perfumery > Fragrance Resources > Business solutions | Custom formulation enquiries | `enquiry_only` | `/contact` | `Static / Guide` |
| Moulds & Casting > By Craft > Personal care & candles | Candle moulds | `live` | `/wholesale/candle-pillar-moulds` | `767` |
| Moulds & Casting > By Craft > Personal care & candles | Soap moulds | `live` | `/wholesale/soap-bar-moulds` | `165` |
| Moulds & Casting > By Craft > Personal care & candles | Wax melt moulds | `live` | `/shop?category=Candle%20%26%20Pillar%20Moulds%2CSilicone%20%26%20Baking%20Molds&q=wax%20melt` | `117` |
| Moulds & Casting > By Craft > Casting | Resin moulds | `live` | `/wholesale/resin-art-casting-moulds` | `64` |
| Moulds & Casting > By Craft > Casting | Concrete moulds | `live` | `/wholesale/eco-resin-stone-moulds` | `463` |
| Moulds & Casting > By Craft > Casting | Gypsum moulds | `live` | `/shop?auditDomain=Resin%20%26%20mineral%20casting` | `28` |
| Moulds & Casting > By Craft > Culinary | Chocolate moulds | `live` | `/wholesale/chocolate-candy-moulds` | `62` |
| Moulds & Casting > By Craft > Culinary | Fondant moulds | `live` | `/wholesale/culinary-fondant-moulds` | `490` |
| Moulds & Casting > By Craft > Culinary | Verified food-contact moulds | `live` | `/shop?compat=food-contact` | `957` |
| Moulds & Casting > By Shape > Nature | Floral | `live` | `/wholesale/floral-botanical-moulds` | `766` |
| Moulds & Casting > By Shape > Nature | Animals | `live` | `/wholesale/animal-nature-moulds` | `250` |
| Moulds & Casting > By Shape > Nature | Marine | `live` | `/shop?subdomain=Marine%20designs` | `69` |
| Moulds & Casting > By Shape > Nature | Fruit | `live` | `/shop?subdomain=Fruit%20shapes` | `96` |
| Moulds & Casting > By Shape > Geometry | Pillars | `live` | `/shop?subdomain=Pillars%20%26%20geometric%20shapes` | `549` |
| Moulds & Casting > By Shape > Geometry | Geometric | `live` | `/wholesale/candle-pillar-moulds` | `767` |
| Moulds & Casting > By Shape > Geometry | Bars | `live` | `/shop?subdomain=Bars%20%26%20simple%20shapes` | `96` |
| Moulds & Casting > By Shape > Geometry | Letters & numbers | `live` | `/shop?subdomain=Letters%20%26%20numbers` | `28` |
| Moulds & Casting > By Shape > Functional | Trays | `live` | `/wholesale/tray-coaster-moulds` | `207` |
| Moulds & Casting > By Shape > Functional | Coasters | `live` | `/shop?subdomain=Trays%2C%20dishes%20%26%20coasters` | `207` |
| Moulds & Casting > By Shape > Functional | Vessels | `live` | `/wholesale/vase-planter-holder-moulds` | `493` |
| Moulds & Casting > By Shape > Functional | Jewellery | `live` | `/wholesale/jewellery-keychain-moulds` | `43` |
| Moulds & Casting > Devotional & Festive > Devotional | Deities | `live` | `/wholesale/devotional-idol-moulds` | `81` |
| Moulds & Casting > Devotional & Festive > Devotional | Spiritual symbols | `live` | `/shop?subdomain=Devotional%20figures` | `81` |
| Moulds & Casting > Devotional & Festive > Devotional | Devotional figures | `live` | `/shop?subdomain=Devotional%20figures` | `81` |
| Moulds & Casting > Devotional & Festive > Occasions | Diwali | `live` | `/shop?category=Festive%20%26%20Holiday%20Molds&q=diwali` | `400` |
| Moulds & Casting > Devotional & Festive > Occasions | Christmas | `live` | `/shop?category=Festive%20%26%20Holiday%20Molds&q=christmas` | `534` |
| Moulds & Casting > Devotional & Festive > Occasions | Valentine’s | `live` | `/wholesale/heart-wedding-moulds` | `247` |
| Moulds & Casting > Devotional & Festive > Occasions | Weddings | `live` | `/shop?subdomain=Hearts%20%26%20weddings` | `247` |
| Moulds & Casting > Devotional & Festive > Occasions | Festive designs | `live` | `/wholesale/festive-holiday-molds` | `714` |
| Moulds & Casting > Casting Materials > Raw materials | Gypsum powder | `live` | `/shop?subdomain=Mineral%20casting%20powders` | `12` |
| Moulds & Casting > Casting Materials > Raw materials | Resins & hardeners | `live` | `/shop?subdomain=Resins%20%26%20hardeners` | `5` |
| Moulds & Casting > Casting Materials > Finishing | Sealers | `live` | `/shop?subdomain=Sealers%20%26%20finishes` | `5` |
| Moulds & Casting > Casting Materials > Finishing | Casting colours | `live` | `/shop?subdomain=Casting%20colours` | `6` |
| Moulds & Casting > Casting Materials > Finishing | Mould-making materials | `live` | `/shop?subdomain=Mould-making%20materials` | `5` |
| Packaging > Cosmetic Containers > Jars | Cream jars | `live` | `/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=cream` | `8` |
| Packaging > Cosmetic Containers > Jars | Body butter jars | `live` | `/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=jar` | `38` |
| Packaging > Cosmetic Containers > Jars | Cosmetic jars | `live` | `/shop?subdomain=Cosmetic%20containers` | `27` |
| Packaging > Cosmetic Containers > Bottles | PET bottles | `live` | `/shop?subdomain=Spray%20bottles` | `13` |
| Packaging > Cosmetic Containers > Bottles | Pump bottles | `live` | `/shop?category=Cosmetic%20Jars%20%26%20Bottles%2CPackaging%20%26%20Containers&q=pump` | `22` |
| Packaging > Cosmetic Containers > Bottles | Dropper bottles | `live` | `/shop?subdomain=Droppers` | `3` |
| Packaging > Cosmetic Containers > Lip packaging | Lip balm tubes | `live` | `/shop?subdomain=Lip%20balm%20containers` | `4` |
| Packaging > Cosmetic Containers > Lip packaging | Lip gloss containers | `live` | `/shop?category=Cosmetic%20Jars%20%26%20Bottles&q=lip` | `6` |
| Packaging > Pouches & Wraps > Pouches | Stand-up pouches | `live` | `/shop?category=Gift%20Bags%20%26%20Pouches%2CPackaging%20%26%20Containers&q=pouch` | `399` |
| Packaging > Pouches & Wraps > Pouches | Zip-lock pouches | `live` | `/wholesale/gift-bags-pouches` | `29` |
| Packaging > Pouches & Wraps > Wraps | Soap wraps | `live` | `/shop?subdomain=Soap%20wraps` | `1` |
| Packaging > Boxes & Shipping > Boxes | Product boxes | `live` | `/shop?subdomain=Product%20boxes%20%26%20wraps` | `12` |
| Packaging > Boxes & Shipping > Boxes | Soap boxes | `live` | `/shop?subdomain=Soap%20boxes` | `1` |
| Packaging > Boxes & Shipping > Boxes | Gift boxes | `live` | `/shop?subdomain=Window%20gift%20boxes` | `1` |
| Packaging > Boxes & Shipping > Shipping | Corrugated boxes | `live` | `/shop?subdomain=Boxes%20%26%20mailers` | `35` |
| Packaging > Boxes & Shipping > Shipping | Mailers | `live` | `/wholesale/packaging-boxes-mailers` | `48` |
| Packaging > Boxes & Shipping > Shipping | Protective fillers | `live` | `/shop?subdomain=Fillers%20%26%20protection` | `4` |
| Packaging > Labels & Branding > Branding | Product labels | `live` | `/shop?subdomain=Labels%20%26%20stickers` | `18` |
| Packaging > Labels & Branding > Branding | Stickers | `live` | `/wholesale/stickers-labels` | `44` |
| Packaging > Labels & Branding > Branding | Candle tags | `live` | `/shop?subdomain=Candle%20tags` | `1` |
| Packaging > Labels & Branding > Gifting | Gift bags | `live` | `/wholesale/gift-bags-pouches` | `29` |
| Packaging > Labels & Branding > Gifting | Ribbons | `live` | `/shop?subdomain=Gift%20wrap%20%26%20ribbon` | `11` |
| Packaging > Labels & Branding > Gifting | Gift wraps | `live` | `/shop?subdomain=Gift%20wrap%20%26%20ribbon` | `11` |
| Tools & Machinery > Heating Equipment > Melting | Wax melters | `live` | `/shop?subdomain=Wax%20and%20soap%20melters` | `1` |
| Tools & Machinery > Heating Equipment > Melting | Soap melters | `live` | `/shop?subdomain=Wax%20and%20soap%20melters` | `1` |
| Tools & Machinery > Heating Equipment > Melting | Double boilers | `live` | `/shop?category=Studio%20Equipment&q=double%20boiler` | `20` |
| Tools & Machinery > Heating Equipment > Heating tools | Induction cooktops | `live` | `/shop?category=Studio%20Equipment&q=induction` | `3` |
| Tools & Machinery > Heating Equipment > Heating tools | Heat guns | `live` | `/shop?subdomain=Heating%20tools` | `16` |
| Tools & Machinery > Cutting & Moulding > Soap tools | Soap cutters | `live` | `/shop?subdomain=Soap%20cutters` | `1` |
| Tools & Machinery > Cutting & Moulding > Soap tools | Multi-wire cutters | `live` | `/shop?category=Soap%20Making%20Tools&q=wire` | `20` |
| Tools & Machinery > Cutting & Moulding > Soap tools | Crinkle cutters | `live` | `/shop?category=Soap%20Making%20Tools&q=crinkle` | `13` |
| Tools & Machinery > Cutting & Moulding > Craft tools | Mould cutting tools | `live` | `/shop?subdomain=Soap%20%26%20wax%20cutting%20tools` | `14` |
| Tools & Machinery > Cutting & Moulding > Craft tools | Finishing tools | `live` | `/shop?subdomain=Mould%20care%20%26%20cutting` | `2` |
| Tools & Machinery > Mixing & Measuring > Measuring | Weighing scales | `live` | `/shop?category=Studio%20Equipment&q=scale` | `92` |
| Tools & Machinery > Mixing & Measuring > Measuring | Thermometers | `live` | `/shop?subdomain=Scales%20%26%20thermometers` | `7` |
| Tools & Machinery > Mixing & Measuring > Measuring | Measuring jugs | `live` | `/shop?subdomain=Mixing%20%26%20measuring` | `3` |
| Tools & Machinery > Mixing & Measuring > Filling | Pouring pitchers | `live` | `/wholesale/mixing-pouring-tools` | `29` |
| Tools & Machinery > Mixing & Measuring > Filling | Funnels | `live` | `/shop?subdomain=Pouring%20funnels` | `1` |
| Tools & Machinery > Mixing & Measuring > Filling | Dispensers | `live` | `/shop?subdomain=Mixing%2C%20filling%20%26%20pouring` | `29` |
| Tools & Machinery > Mixing & Measuring > Filling | Mixing tools | `live` | `/shop?subdomain=Mixing%20%26%20finishing%20aids` | `1` |
| Tools & Machinery > Casting Machinery > Equipment | Bubble removal machines | `live` | `/shop?category=Studio%20Equipment&q=vibrator` | `4` |
| Tools & Machinery > Casting Machinery > Equipment | Concrete vibrators | `live` | `/shop?category=Studio%20Equipment&q=vibrator` | `4` |
| Tools & Machinery > Casting Machinery > Equipment | Finishing equipment | `live` | `/shop?subdomain=Casting%20equipment` | `4` |
| Tools & Machinery > Workshop Essentials > Safety | Gloves | `live` | `/shop?subdomain=Protective%20equipment` | `6` |
| Tools & Machinery > Workshop Essentials > Safety | Protective equipment | `live` | `/shop?subdomain=Protective%20equipment` | `6` |
| Tools & Machinery > Workshop Essentials > Other tools | Glue guns | `live` | `/shop?subdomain=Adhesive%20tools` | `1` |
| Tools & Machinery > Workshop Essentials > Other tools | Craft accessories | `live` | `/shop?subdomain=Other%20workshop%20tools` | `33` |
| Tools & Machinery > Workshop Essentials > Other tools | Cleaning tools | `live` | `/shop?subdomain=Process%20solvents%20%26%20cleaners` | `2` |
