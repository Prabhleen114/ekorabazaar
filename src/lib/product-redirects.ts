/**
 * Authoritative Canonical Redirects for Confirmed Duplicate Products
 */

import duplicateProductRedirects from "./data/duplicate-product-redirects.json";

export interface ProductRedirect {
  deprecatedId: string;
  canonicalId: string;
  productName: string;
  category: string;
}

export const CONFIRMED_DUPLICATE_MAPPINGS: ProductRedirect[] = [
  {
    "deprecatedId": "399",
    "canonicalId": "375",
    "productName": "Mango Butter",
    "category": "Raw Butters & Carrier Oils"
  },
  {
    "deprecatedId": "2383",
    "canonicalId": "854",
    "productName": "464 Soy Wax Natural Soy Wax Granule for Candle Making",
    "category": "Candle Waxes & Additives"
  },
  {
    "deprecatedId": "2385",
    "canonicalId": "857",
    "productName": "Soy Butter Wax",
    "category": "Candle Waxes & Additives"
  },
  {
    "deprecatedId": "2390",
    "canonicalId": "862",
    "productName": "Soy Wax White Chunk AA+",
    "category": "Candle Waxes & Additives"
  },
  {
    "deprecatedId": "2388",
    "canonicalId": "932",
    "productName": "Natural Coconut Wax",
    "category": "Candle Waxes & Additives"
  },
  {
    "deprecatedId": "2401",
    "canonicalId": "1262",
    "productName": "Bees Wax Natural Yellow",
    "category": "Candle Waxes & Additives"
  },
  {
    "deprecatedId": "2399",
    "canonicalId": "1283",
    "productName": "100% Natural Pure Beeswax Pellets White",
    "category": "Candle Waxes & Additives"
  },
  {
    "deprecatedId": "2403",
    "canonicalId": "1285",
    "productName": "Raw Shea Butter (Organic Raw) From Africa",
    "category": "Raw Butters & Carrier Oils"
  }
];

export const MOULD_DUPLICATE_MAPPINGS: ProductRedirect[] = [
  {
    "deprecatedId": "2339",
    "canonicalId": "2254",
    "productName": "Large Bowl ARM364",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2340",
    "canonicalId": "2255",
    "productName": "Car Flower Planter Mold ARM363",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2341",
    "canonicalId": "2256",
    "productName": "Textured shape Mold ARM362",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "2342",
    "canonicalId": "2257",
    "productName": "Weaving Rope Mold ARM361",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "2343",
    "canonicalId": "2258",
    "productName": "Conch Trinket Dish ARM360",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2344",
    "canonicalId": "2259",
    "productName": "Double-Layer Round ARM359",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2345",
    "canonicalId": "2260",
    "productName": "Coaster Mold Round ARM358",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2346",
    "canonicalId": "2261",
    "productName": "Coaster Mold Oval ARM357",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2347",
    "canonicalId": "2262",
    "productName": "Snowflakes Keychain ARM128",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2348",
    "canonicalId": "2263",
    "productName": "Christmas Hanging Star ARM247",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2349",
    "canonicalId": "2264",
    "productName": "Christmas Hanging Heart ARM246",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2350",
    "canonicalId": "2265",
    "productName": "Christmas Decoration Mold ARM356",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "2351",
    "canonicalId": "2266",
    "productName": "Blossom Jar mold ARM355",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2352",
    "canonicalId": "2267",
    "productName": "Asymmetric Dish ARM354",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2353",
    "canonicalId": "2268",
    "productName": "Daisy Jar ARM353 - ARM401",
    "category": "Candle Jars & Containers"
  },
  {
    "deprecatedId": "2354",
    "canonicalId": "2269",
    "productName": "Oval Shallow Tray ARM352",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2355",
    "canonicalId": "2270",
    "productName": "Rhomboid Vertical ARM350",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2356",
    "canonicalId": "2271",
    "productName": "Sakura Flower Holder ARM348",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2357",
    "canonicalId": "2272",
    "productName": "Lotus Flower Holder ARM347",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2358",
    "canonicalId": "2273",
    "productName": "Starry Sky Embossed Jar ARM346",
    "category": "Candle Jars & Containers"
  },
  {
    "deprecatedId": "2359",
    "canonicalId": "2274",
    "productName": "Embossed Ruffled Jar ARM345",
    "category": "Candle Jars & Containers"
  },
  {
    "deprecatedId": "2360",
    "canonicalId": "2275",
    "productName": "Bubble Oval Tray mold ARM344",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2361",
    "canonicalId": "2276",
    "productName": "Bubble Rectangle Tray ARM342",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2362",
    "canonicalId": "2277",
    "productName": "Irregular Splicing Jar ARM341",
    "category": "Candle Jars & Containers"
  },
  {
    "deprecatedId": "2363",
    "canonicalId": "2278",
    "productName": "Vessels Pot Molds ARM340",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2364",
    "canonicalId": "2279",
    "productName": "Geometric Trapezoid Jar ARM337",
    "category": "Candle Jars & Containers"
  },
  {
    "deprecatedId": "2365",
    "canonicalId": "2280",
    "productName": "3D Horn Shell ARM335",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2366",
    "canonicalId": "2281",
    "productName": "3D Designer Conch ARM333",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2367",
    "canonicalId": "2282",
    "productName": "Textured Jar Medium ARM331",
    "category": "Candle Jars & Containers"
  },
  {
    "deprecatedId": "2368",
    "canonicalId": "2283",
    "productName": "Starfish Silicone Mold ARM327",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "2369",
    "canonicalId": "2284",
    "productName": "Tall Flower Pot ARM324",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2370",
    "canonicalId": "2285",
    "productName": "Tall Sculpted Flower Pot ARM323",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2371",
    "canonicalId": "2286",
    "productName": "Heart Soap Dish ARM320",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2372",
    "canonicalId": "2287",
    "productName": "Horse Carousel Trinket mold ARM319",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "2373",
    "canonicalId": "2288",
    "productName": "Turtle Planter Mold ARM318",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2304",
    "canonicalId": "2014",
    "productName": "Coastal Crest Shell Mold ARM411 for resin and candle making",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2305",
    "canonicalId": "2020",
    "productName": "Scallop Bloom Bowl Mold l ARM508",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "2306",
    "canonicalId": "2022",
    "productName": "Petal Wave Dish Mold l ARM503",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "2328",
    "canonicalId": "2097",
    "productName": "Goddess Lakshmi Wall Hanging Silicone Mold ARM594",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1318",
    "canonicalId": "142",
    "productName": "8 CAVITY OCEAN SEA WORLD BIOLOGICAL SILICONE CHOCOLATE MOLD",
    "category": "Culinary & Fondant Moulds"
  },
  {
    "deprecatedId": "1191",
    "canonicalId": "52",
    "productName": "DIAMOND-SHAPED ROUND DIAMOND STACKING STORAGE BOX SILICONE MO",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "2207",
    "canonicalId": "335",
    "productName": "MOULDS WEDDING BRIDAL SERIES CHAMPAGNE BOTTLE GOBLET MOULD AROMATHERAPY CANDLE SILICONE MOULD",
    "category": "Candle & Pillar Moulds"
  },
  {
    "deprecatedId": "1430",
    "canonicalId": "822",
    "productName": "6 CAVITY SMALL OVAL DIY HANDMADE ESSENTIAL OIL SOAP MOLD(APPOX 60-70GM PER CAVITY)",
    "category": "Soap & Bar Moulds"
  },
  {
    "deprecatedId": "2172",
    "canonicalId": "1158",
    "productName": "LOVE HEART RESIN JAR SILICONE MOLDS CUP MOLDS FOR EPOXY RESIN CUP VALENTINE PENCIL CUP STORAGE JAR HOME DECORATION AI-011",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2173",
    "canonicalId": "1163",
    "productName": "NEW CHRISTMAS TREE SILICONE MOLDS, DIY FOR CANDLES, RESIN, PLASTER, CEMENT SCM-215",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "2174",
    "canonicalId": "1164",
    "productName": "SLEEPING BABY WITH BEAR SHAPE SOAPS MOLDS I 3D FONDANT CUTE BABY WRAPPED IN LEAVES SILICONE MOULD",
    "category": "Culinary & Fondant Moulds"
  },
  {
    "deprecatedId": "2167",
    "canonicalId": "275",
    "productName": "CHRISTMAS CANDLE MOLDS SANTA CLAUS CANDLE MOLDS WITH BACKPACK XMAS CANDLE MAKING MOULDS SILICONE 3D DIY RESIN CASTING MOULDS SILICONE MOULDS FOR CANDLE MAKING (STANDING SANTA CLAUS)",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "208",
    "canonicalId": "823",
    "productName": "NATURAL VELLI VELICHENNA PURE COCONUT OIL 1L FOR FOOD PREPARATION, SKIN, HAIR, COLD PROCESS SOAP AND OTHER COSMETIC",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1221",
    "canonicalId": "2185",
    "productName": "3D TWISTED THICK ROPE PILLAR CANDLE",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1222",
    "canonicalId": "2186",
    "productName": "6 CAVITY SUPERMAN SYMBOL SOAP MAKING",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1236",
    "canonicalId": "2193",
    "productName": "15 CAVITY DOUBLE HEART SHAPE CHOCOLATE MAKING",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1237",
    "canonicalId": "2194",
    "productName": "6-CAVITY PEACH FRUIT CANDLE WAX CAKE CHOCOLATE",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1243",
    "canonicalId": "2198",
    "productName": "6 CAVITIES SQUARE SHAPE SOAP MAKING CAPACITY (80-90GM APPOX)",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1244",
    "canonicalId": "2199",
    "productName": "6 CAVITY CAR JEEP BUS THOMOS TRAIN SHAPES SOAP MAKING",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1245",
    "canonicalId": "2200",
    "productName": "OVAL DESIGNER 6 CAVITY SOAP MAKING HEAVY WT APX 100GMS",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1247",
    "canonicalId": "2202",
    "productName": "RECTANGLE DESIGNER 6 CAVITY SOAP MAKING HEAVY WT APPOX 110GMS",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1248",
    "canonicalId": "2203",
    "productName": "CONCRETE WAVY LINE IRREGULAR TRAY DISH WASH TABLE MOULD STORAGE",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "1251",
    "canonicalId": "2205",
    "productName": "ROUND FLOWER DESIGNED 4 CAVITY SOAP MAKING HEAVY WT (80 GM APPROX)",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1255",
    "canonicalId": "2206",
    "productName": "6 CAVITY PETAL FLOWER SHAPE CUTE SOAP MAKING AND CAKE BAKING (APPROX 60GMS)",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1175",
    "canonicalId": "2175",
    "productName": "3D CONCRETE VASE, EPOXY RESIN CANDLE HOLDER MOLDS, DIY CANDLE MAKING MOLDS, DIY HANDMADE PERFECT GIFTS",
    "category": "Eco-Resin & Stone Moulds"
  },
  {
    "deprecatedId": "1201",
    "canonicalId": "2176",
    "productName": "CHOCOLATE BAR MAKING",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1205",
    "canonicalId": "2177",
    "productName": "DAHLIA FLOWER CANDLE (SCM 216)",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1208",
    "canonicalId": "2178",
    "productName": "ANIMAL SHAPE CHOCOLATE MAKING",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1209",
    "canonicalId": "2179",
    "productName": "CONCRETE OVAL BOAT FLOWER POT",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1213",
    "canonicalId": "2181",
    "productName": "8 CAVITY SNOWFLAKE & GINGERBREAD",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1217",
    "canonicalId": "2183",
    "productName": "6 CAVITIES OVAL SHAPE SOAP MAKING",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1219",
    "canonicalId": "2184",
    "productName": "3D ROPE KNOT TWISTED PILLAR CANDLE",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1224",
    "canonicalId": "2187",
    "productName": "6 CAVITY EASTER EGGS",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1225",
    "canonicalId": "2188",
    "productName": "PEN MAKING RESIN BALLPOINT PEN 3PC SET",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1226",
    "canonicalId": "2189",
    "productName": "VALENTINE’S FLORAL HEART BLAST SILICONE CANDLE MOULD (SCM 232)",
    "category": "Candle & Pillar Moulds"
  },
  {
    "deprecatedId": "1227",
    "canonicalId": "2190",
    "productName": "WAX MELTER 10 LTR CAPACITY ( CANDLE MAKING )",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1230",
    "canonicalId": "2191",
    "productName": "32 CAV MINI PEPPA PIG SILICONE JELLY CHOCOLATE CAKE MOULD",
    "category": "Culinary & Fondant Moulds"
  },
  {
    "deprecatedId": "1231",
    "canonicalId": "2192",
    "productName": "30 CAVITY RANDOM SILICONE CHOCOLATE MOULD, (3-6 GM APPOX)",
    "category": "Culinary & Fondant Moulds"
  },
  {
    "deprecatedId": "1238",
    "canonicalId": "2195",
    "productName": "GIFT BOX SHAPE CHOCOLATE MAKING (12 GM APPROX)",
    "category": "Packaging Boxes & Mailers"
  },
  {
    "deprecatedId": "1239",
    "canonicalId": "2196",
    "productName": "CHRISTMAS TREE LEAF FOR CANDLES, SOAP & RESIN (SCM 261)",
    "category": "General Silicone Moulds"
  },
  {
    "deprecatedId": "1240",
    "canonicalId": "2197",
    "productName": "WAX POURING FUNNEL JUG CAPACITY",
    "category": "Candle Jars & Containers"
  }
];

export const OIL_DUPLICATE_MAPPINGS: ProductRedirect[] = [
  {
    "deprecatedId": "8e11e58c-68ee-47eb-8399-fe90af1f5445",
    "canonicalId": "443",
    "productName": "Helichrysum Essential Oil 100% Pure Distilled Essential Oils Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "10b925ef-0ed8-4fea-a51c-c8701203a4d4",
    "canonicalId": "434",
    "productName": "Rose (Edible Grade) Essential Oil Pure and Natural Therapeutic Grade for Skin Care, Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "bcebe86a-e50a-4e94-a993-2be1e9623138",
    "canonicalId": "435",
    "productName": "Cinnamon Bark Essential Oil 100% Pure, Natural & Undiluted Oil for Skin Care & Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "df1ea26d-bcf7-4e47-8c56-bb1e72719a90",
    "canonicalId": "439",
    "productName": "Chamomile Blue Essential Oil Pure, Natural & Undiluted Oil for Skin Care & Hair Care (Cosmatic Grade)",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "0700067b-97bb-4c7c-98a1-1a2c8e92fd80",
    "canonicalId": "417",
    "productName": "Rose Geranium Essential Oil for Natural Rose Geranium Oil for Skin Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "4b3a52aa-d1ed-4ce0-8371-6c4637af07ad",
    "canonicalId": "430",
    "productName": "Myrrh Essential Oil – 100% Pure Natural & Undiluted for Skin Care & Hair",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "8918e1ca-3e0e-4580-ad1b-64f1aa7bf00a",
    "canonicalId": "405",
    "productName": "Chamomile Roman Essential Oil 100% Pure",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "bae17db7-abb0-433c-8af0-09f3da79d571",
    "canonicalId": "427",
    "productName": "Sandalwood Cosmetic Grade Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "c39fbbf7-731f-454a-a7b3-9c607d4e1f42",
    "canonicalId": "490",
    "productName": "Peppermint Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "7f574112-0aea-48c4-a4b8-591b7cf8bd28",
    "canonicalId": "487",
    "productName": "Lavender Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "3c9a869d-4486-4c84-ae94-107969212b8a",
    "canonicalId": "486",
    "productName": "Lemongrass Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "eecee175-ca06-4538-91f8-9ae2469ac6fc",
    "canonicalId": "481",
    "productName": "Clove Bud Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "733e8ecd-1152-4b7c-989a-f2d53630bb9c",
    "canonicalId": "475",
    "productName": "Bergamot Essential Oil Origin: Italy Certified Organic Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "b59b3de9-a8c4-481b-9f9c-18bff80c98a5",
    "canonicalId": "474",
    "productName": "Ylang Ylang Essential Oil Origin: Madagascar Certified Organic Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "8d48817c-d86b-401f-bc6f-29e678f3240c",
    "canonicalId": "426",
    "productName": "Pure Labdanum Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "64c3eb57-c42f-4a2e-8298-f619328c0368",
    "canonicalId": "472",
    "productName": "Frankincense (Carterii) Essential Oil 100% Pure Distilled Essential Oils Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "cb723c2e-5222-40f0-87a3-b1acc79b53c5",
    "canonicalId": "421",
    "productName": "Thyme Essential Oil – 100% Pure Natural & Undiluted for Skin Care & Hair",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "b4b5a94a-352e-4381-9e8c-e569af6d9b28",
    "canonicalId": "422",
    "productName": "Sage Oil (Indian) – 100% Pure Essential Oil for Hair Growth, Skin Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "fae40515-4a6e-4c46-bb28-72eb08fa9afe",
    "canonicalId": "416",
    "productName": "Pine Essential Oil – 100% Pure, Natural & Undiluted Oil for Skin Care & Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "eb6d915e-6e6b-44ae-ad88-4e41e88ca383",
    "canonicalId": "414",
    "productName": "Oregano Essential Oil 100% Pure and Natural Therapeutic Grade for Skin Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "637ad46a-77d1-4807-8240-2934604a9867",
    "canonicalId": "406",
    "productName": "Cinnamon Leaf Essential Oil 100% Pure, Natural & Undiluted Oil for Skin Care & Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "1e2b2469-1b9d-4759-acf0-67d7f2de5034",
    "canonicalId": "419",
    "productName": "Rosewood Essential Oil – 100% Pure Natural & Undiluted for Skin Care & Hair",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "c9cc6382-9571-4790-bcf8-2a2c8b0373df",
    "canonicalId": "473",
    "productName": "Cedarwood Essential Oil (Natural Oil) Certified Organic Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "abc76fdc-0959-4440-b784-7a9e0ad6b6c2",
    "canonicalId": "472",
    "productName": "Frankincense Essential Oil (Natural Oil)",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "6448bf97-7cd8-42c9-92ad-700940df95d2",
    "canonicalId": "471",
    "productName": "Vanilla Essential Oil (Natural Oil) 100% Pure , Distilled Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "3ac07c17-9fa5-44d2-91b8-30061bd2811c",
    "canonicalId": "467",
    "productName": "Pure Anise Essential Oil Steam Distilled, 100% Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "797ba325-7996-4d35-acf0-26f3128014e2",
    "canonicalId": "466",
    "productName": "Wintergreen Essential Oil – 100% Pure Natural & Therapeutic Grade Oil for Skin Care & Hair",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "fe0b6ce8-dbae-46b0-9ef2-4284e928d053",
    "canonicalId": "464",
    "productName": "Pure Basil Sweet Essential Oil Steam Distilled, 100% Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "0bc6da84-6974-46e5-9090-f65f068ce4d1",
    "canonicalId": "463",
    "productName": "Pure Bay Leaf Essential Oil Steam Distilled, 100% Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "e8b18180-d651-4ce6-91dc-0a727af17c86",
    "canonicalId": "462",
    "productName": "Black Pepper Essential Oil Steam Distilled, 100% Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "afec0f1d-ba32-4efd-b02b-8957228bd1e2",
    "canonicalId": "461",
    "productName": "Blue Tansy Essential Oil Steam Distilled, 100% Pure and Natural 10ml",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2773e27d-c9d3-4108-a95b-641424460651",
    "canonicalId": "459",
    "productName": "Camphor Essential Oil Steam Distilled, 100% Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "dcc8be4a-dade-47be-a8f7-10fad88a033f",
    "canonicalId": "458",
    "productName": "Calendula Essential Oil (Infused) Cosmetic Grade Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "7aaa565c-1e58-4a36-ac2e-b9d4a911c446",
    "canonicalId": "457",
    "productName": "Cardamom Essential Oil Steam Distilled, 100% Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "e083d347-0272-4f46-8ee8-7d51afa7e716",
    "canonicalId": "456",
    "productName": "Carrot Seed Essential Oil Steam Distilled, 100% Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "a185cde1-cd42-4446-aa65-f506f3cf81b6",
    "canonicalId": "455",
    "productName": "Citronella Essential Oil 100% Pure , Distilled Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "9312918c-09d1-429e-b17b-ca4a59804d35",
    "canonicalId": "454",
    "productName": "Clary Sage Essential Oil 100% Pure, Distilled Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "b7fcafe0-36ce-4160-9fa3-81e65c456547",
    "canonicalId": "453",
    "productName": "Coffee Essential Oil 100% Pure, Distilled Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "89c7e5b5-f0e7-4f64-9e9d-a2ec3760a0f5",
    "canonicalId": "452",
    "productName": "Coriander Essential Oil 100% Pure , Distilled Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "4651145b-8a08-4410-a658-a3c7bfe124ce",
    "canonicalId": "451",
    "productName": "Curry Leaf Essential Oil 100% Pure , Distilled Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "7cea7f18-95ca-46ba-98af-de86dee3a70b",
    "canonicalId": "449",
    "productName": "Dill Essential Oil Origin India 100% Pure Distilled Essential Oils Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "13f5bab1-70fc-409f-85f0-e8cf8e575c4c",
    "canonicalId": "448",
    "productName": "Pure Fennel Essential Oil Origin India 100% Pure Distilled Essential Oils Pure and Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "7793cdc0-9234-4121-8b79-72b6e18b2198",
    "canonicalId": "447",
    "productName": "Fir Needle Essential Oil 100% Pure Natural",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "dfc29a69-c7c2-4712-8757-fbfaf3c60713",
    "canonicalId": "444",
    "productName": "Ginger Essential Oil 100% Pure, Natural & Grade for Hair & Skin Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "f556d451-c511-44fc-9ae5-bcddc7cf9da4",
    "canonicalId": "441",
    "productName": "Spearmint Essential Oil – 100% Pure, Natural & Undiluted Oil for Skin Care & Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "bcb685aa-8710-4acb-96bf-4dd80c1ba8a7",
    "canonicalId": "440",
    "productName": "Star Anise Essential Oil – 100% Pure Natural & Undiluted for Skin Care & Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "270caa9c-f850-437d-ba2b-15a562a969ad",
    "canonicalId": "406",
    "productName": "Cinnamon Leaf Cosmetic Grade Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "ef3ca43c-38f9-4335-83e5-766a7ba6e26d",
    "canonicalId": "437",
    "productName": "Saffron Essential Oil 100% Pure & Natural Therapeutic Grade for Hair & Skin Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "f2b71e5d-4758-457d-a69f-8d63a873538a",
    "canonicalId": "433",
    "productName": "Nagarmotha Essential Oil – 100% Pure Natural & Undiluted Essential Oil for Skin & Hair",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "96141d32-52c7-4ef0-b24e-b2f8a0d898c6",
    "canonicalId": "432",
    "productName": "Jasmine Grandiflorum Essential Oil 100% Pure, Natural & Undiluted Oil for Skin Care & Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "15d2d8fd-ec91-4d4a-8cf6-218e41762884",
    "canonicalId": "431",
    "productName": "May Chang Essential Oil 100% Pure, Natural & Undiluted Oil for Skin Care & Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "a8fe11e7-5afe-4bef-8ac7-519bc8d1027a",
    "canonicalId": "430",
    "productName": "Myrrh Essential Oil 100% Pure, Natural & Undiluted Oil for Skin Care & Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "8eb3fc5f-bf34-4520-8535-df465ae639f7",
    "canonicalId": "476",
    "productName": "Mandarin Essential Oil 100% Pure, Natural & Undiluted Oil for Skin Care & Hair Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "a1be3e5d-3de3-4d95-9a38-83835a3fa229",
    "canonicalId": "427",
    "productName": "Sandalwood Essential Oil , Natural & Undiluted Oil for Skin Care & Hair Care Cosmetic Grade",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "3081",
    "canonicalId": "489",
    "productName": "Rosemary Essential Oil for Hair Growth, Hair Fall Control and Nourishment, Skin Care",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "3080",
    "canonicalId": "488",
    "productName": "Tea Tree Essential Oil Natural (Australian)",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "3078",
    "canonicalId": "576",
    "productName": "Golden Women Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3077",
    "canonicalId": "780",
    "productName": "Honey and Milk Fragrance Oil for Soap, Lotion, Shampoo, Bases and Other Cosmetic",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3076",
    "canonicalId": "573",
    "productName": "Rose Bulgarian Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3075",
    "canonicalId": "570",
    "productName": "Fasli Gulaab Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3074",
    "canonicalId": "772",
    "productName": "Papaya Sk Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3073",
    "canonicalId": "565",
    "productName": "Red Wine Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3072",
    "canonicalId": "562",
    "productName": "Kesar Inc Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3071",
    "canonicalId": "561",
    "productName": "Sandalwood & Saffron Fragrance Oil (CP Stable)",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3070",
    "canonicalId": "560",
    "productName": "Lavender Yardle Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3069",
    "canonicalId": "559",
    "productName": "Milk Soap Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3046",
    "canonicalId": "485",
    "productName": "Natural Lemon Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "3045",
    "canonicalId": "484",
    "productName": "Lime Essential Oil (Huge Price Hike Due to War)",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "3038",
    "canonicalId": "482",
    "productName": "Natural Orange Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "3028",
    "canonicalId": "556",
    "productName": "White Lily Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3022",
    "canonicalId": "553",
    "productName": "Real Lemon Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3020",
    "canonicalId": "551",
    "productName": "Coffee Bean Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "3002",
    "canonicalId": "549",
    "productName": "Sea Breeze Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2993",
    "canonicalId": "480",
    "productName": "Grapefruit (White) Essential Oil Origin USA",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2992",
    "canonicalId": "479",
    "productName": "Juniper Berry Essential Oil Origin Bulgaria",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2991",
    "canonicalId": "478",
    "productName": "Patchouli Dark Essential Oil Origin India",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2989",
    "canonicalId": "476",
    "productName": "Mandarin Essential Oil Origin: Italy",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2959",
    "canonicalId": "749",
    "productName": "Dewberry Hr Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2958",
    "canonicalId": "545",
    "productName": "Pink Sand Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2957",
    "canonicalId": "543",
    "productName": "Nargis Flower Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2926",
    "canonicalId": "540",
    "productName": "Cucumber Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2925",
    "canonicalId": "539",
    "productName": "Ginger & Lime Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2924",
    "canonicalId": "538",
    "productName": "Green Apple Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2923",
    "canonicalId": "537",
    "productName": "Romantic Mogra Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2922",
    "canonicalId": "536",
    "productName": "Lotus Floral Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2921",
    "canonicalId": "535",
    "productName": "Aloe Vera Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2920",
    "canonicalId": "534",
    "productName": "Silky Musk Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2908",
    "canonicalId": "533",
    "productName": "French Oak Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2900",
    "canonicalId": "726",
    "productName": "Fun Loving Cosmetic Fragrance Oils",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2899",
    "canonicalId": "724",
    "productName": "Cactus Blossom Candle Fragrance Oils",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2894",
    "canonicalId": "470",
    "productName": "Vetiver Essential Oil (Natural Oil)",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2893",
    "canonicalId": "468",
    "productName": "Turmeric Leaf Essential Oil Original Haldi Oil Helps Hair Growth /Acne Care/ Anti-Ageing",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2892",
    "canonicalId": "465",
    "productName": "Pure Basil Essential Oil (Holy) 100% Pure , Natural Essential Oils Certified Organic Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2891",
    "canonicalId": "460",
    "productName": "Cajeput Essential Oil Steam Distilled, 100% Pure and Natural Origin Indonesia",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2890",
    "canonicalId": "450",
    "productName": "Cypress Essential Oil Certified Organic Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2883",
    "canonicalId": "446",
    "productName": "Frangipani Essential Oil | Essential Oil for Skin, Hair, and Face 100% Pure , Distilled Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2882",
    "canonicalId": "445",
    "productName": "Garlic Essential Oil Pure & Organic for All Hair, Skin",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2877",
    "canonicalId": "442",
    "productName": "Pure Jasminum Grandiflorum Essential Oil (Jasmine) 100% Pure , Distilled Essential Oils Origin India",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2874",
    "canonicalId": "439",
    "productName": "Chamomile Blue Essential Oil Pure, Natural & Undiluted Oil for Skin Care & Hair Care (Cosmatic Grade)",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2873",
    "canonicalId": "436",
    "productName": "Neroli Essential Oil 100% Pure for Clear Face, Glowing Skin Certified Organic Essential Oils",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2872",
    "canonicalId": "429",
    "productName": "Pure Marjoram Essential Oil (Origanum Majorana) 100% Natural Therapeutic Grade Steam Distilled Origin Spain",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2859",
    "canonicalId": "424",
    "productName": "Pure Manuka Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2858",
    "canonicalId": "423",
    "productName": "Nutmeg Essential Oil Pure and Natural Therapeutic Grade",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2857",
    "canonicalId": "422",
    "productName": "Sage (Spanish) Essential Oil Use for Hair Growth and Dandruff Control – 100% Pure Therapeutic Grade",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2856",
    "canonicalId": "419",
    "productName": "Rosewood (Bois De Rose) Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2855",
    "canonicalId": "412",
    "productName": "Pure Melissa Essential Oil (Melissa Officinalis)",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2854",
    "canonicalId": "431",
    "productName": "May Chang (Litsea Cubeba) Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2853",
    "canonicalId": "410",
    "productName": "Jatamansi (Spikenard) Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2852",
    "canonicalId": "409",
    "productName": "Grapefruit Pink Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2851",
    "canonicalId": "408",
    "productName": "Clove Leaf Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2850",
    "canonicalId": "435",
    "productName": "Cinnamon Bark Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2840",
    "canonicalId": "723",
    "productName": "Frangipani Fragrance Oils for Cosmetic and Soap",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2827",
    "canonicalId": "475",
    "productName": "Bergamot Essential Oil",
    "category": "Essential Oils"
  },
  {
    "deprecatedId": "2757",
    "canonicalId": "493",
    "productName": "Lavender Vanilla Fragrance Oil for Candles & Cosmetics, Soap, Lotion",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2751",
    "canonicalId": "497",
    "productName": "Apple Cinnamon Fragrance Oil for Candles & Cosmetics, Soap, Lotion (Cold Process Stable)",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2748",
    "canonicalId": "629",
    "productName": "Tuberose Candle & Cosmetic Fragrance Oil (Cold Process Stable)",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2731",
    "canonicalId": "492",
    "productName": "Pure Desire Fragrance Oil",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2719",
    "canonicalId": "611",
    "productName": "Neroli Fragrance Oil for Candle and Cosmetic | Cold Process Stable | Floral Citrus Bliss Bulk",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2709",
    "canonicalId": "608",
    "productName": "Ladoo Sweet Mithaee Fragrance Oil (Premium Fine Indian Sweet Fragrance Oil – For Candles, Soaps & Lotions)",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2704",
    "canonicalId": "605",
    "productName": "Cherry Silk Fragrance Oil for Candle & Cosmetic | Cold Process Stable | Long-Lasting Scent",
    "category": "Fragrance Oils"
  },
  {
    "deprecatedId": "2703",
    "canonicalId": "604",
    "productName": "Tickless Berry Fragrance Oil for Candle & Cosmetic Use | Cold Process Stable | Juicy Berry Scent | Bulk Packaging",
    "category": "Fragrance Oils"
  }
];

export const MICAS_PIGMENTS_DUPLICATE_MAPPINGS: ProductRedirect[] = [
  // Mica Powder (14 standalone listings -> 1 unified listing under canonical ID 2969)
  {
    "deprecatedId": "2968",
    "canonicalId": "2969",
    "productName": "Black Pearl Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "2967",
    "canonicalId": "2969",
    "productName": "Rus Berry Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "2966",
    "canonicalId": "2969",
    "productName": "Golden Gold Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "2965",
    "canonicalId": "2969",
    "productName": "White Mica Powder (Silver)",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "2964",
    "canonicalId": "2969",
    "productName": "Blue 620 Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "2963",
    "canonicalId": "2969",
    "productName": "Rose C025 Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "2962",
    "canonicalId": "2969",
    "productName": "Red Violet Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "6b389391-f271-47fd-a3f9-b47efd0e0a99",
    "canonicalId": "2969",
    "productName": "Dark Green Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "1acb8a68-9bc0-4d35-826b-c559ba80aea6",
    "canonicalId": "2969",
    "productName": "Blue Pearl Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "b2f99046-96b7-49bf-a95a-9d1213a1be73",
    "canonicalId": "2969",
    "productName": "Antik Violet Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "4883b0db-3f5d-43b0-b3aa-45ddefebad50",
    "canonicalId": "2969",
    "productName": "White Mica Powder (Silver)",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "c19d9fdc-095c-463b-b0f6-80d8bca41685",
    "canonicalId": "2969",
    "productName": "Shadow Violet Mica Powder",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "c26b367d-c95b-49e8-b990-32e52201a0b8",
    "canonicalId": "2969",
    "productName": "Russet Red Mica Powder",
    "category": "Micas & Pigments"
  },
  // Soap and Cosmetic Liquid Colour (11 listings -> 1 unified listing under 76697529-a78a-4501-8fbc-e8a06164aa50)
  {
    "deprecatedId": "53f4b5cf-7631-45fa-b819-704000fff529",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Pink Color",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "37036353-1324-4b93-b079-b8805626dadf",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Dark Green Color",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "4fe797a6-518d-4bbd-a258-8d08ea0909ac",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Red Color",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "4e259b54-7dfb-4a68-ae10-e5aad364cb7d",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Blue Color",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "18511c58-96fd-4a98-8f88-be382860db99",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Green Color",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "17a29f0a-9022-4d29-8853-ac765292bae4",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Yellow Color",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "cfbf6028-4420-42b7-83ed-dae771e6c412",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Rose Color",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "97861736-e716-49da-94f7-25f65191d96d",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Brown Color",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "1f4831d0-e51b-4a68-b73c-a63bac4c71fe",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Grape Purple Color",
    "category": "Micas & Pigments"
  },
  {
    "deprecatedId": "89784a87-b62b-4e48-8b1b-7695a95c8f8d",
    "canonicalId": "76697529-a78a-4501-8fbc-e8a06164aa50",
    "productName": "Soap and Cosmetic Liquid Colour Seagreen Color",
    "category": "Micas & Pigments"
  },
  // Tempera Paint 500 ml duplicate (03e9000d missing Pink -> canonical ID 7420)
  {
    "deprecatedId": "03e9000d-6d5f-43c0-aac7-3d6e62a01419",
    "canonicalId": "7420",
    "productName": "Tempera Paint (500 ml Each Color) - Red",
    "category": "Micas & Pigments"
  },
  // Liquid Color Pigments for Concrete 30ml duplicate (-> canonical ID 5)
  {
    "deprecatedId": "b862452d-8ceb-4a33-9573-a23e32132cb7",
    "canonicalId": "5",
    "productName": "Liquid Color Pigments for Concrete, Eco Casting Powder, Jesmonite, Clay & Plaster – 30ml | 10 Vibrant Shades",
    "category": "Micas & Pigments"
  },
  // Candle Powder Color Pigments 500g pack merged as size variant (-> canonical ID 1249)
  {
    "deprecatedId": "1215",
    "canonicalId": "1249",
    "productName": "Candle Powder Color Pigments (500g Bulk Pack)",
    "category": "Micas & Pigments"
  }
];

export const ALL_DUPLICATE_MAPPINGS: ProductRedirect[] = [
  ...CONFIRMED_DUPLICATE_MAPPINGS,
  ...MOULD_DUPLICATE_MAPPINGS,
  ...OIL_DUPLICATE_MAPPINGS,
  ...MICAS_PIGMENTS_DUPLICATE_MAPPINGS,
];

const RAW_DUPLICATE_REDIRECT_MAP: Record<string, string> = {
  ...(duplicateProductRedirects as Record<string, string>),
  ...Object.fromEntries(
    ALL_DUPLICATE_MAPPINGS.map((m) => [m.deprecatedId, m.canonicalId])
  ),
};

export const DEPRECATED_TO_CANONICAL_ID_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(RAW_DUPLICATE_REDIRECT_MAP)
    .map(([deprecatedId, rawCanonicalId]) => {
      let canonicalId = rawCanonicalId;
      const seen = new Set<string>([deprecatedId]);
      while (
        RAW_DUPLICATE_REDIRECT_MAP[canonicalId] &&
        !seen.has(RAW_DUPLICATE_REDIRECT_MAP[canonicalId])
      ) {
        seen.add(canonicalId);
        canonicalId = RAW_DUPLICATE_REDIRECT_MAP[canonicalId];
      }
      return [deprecatedId, canonicalId] as const;
    })
    .filter(([deprecatedId, canonicalId]) => Boolean(canonicalId) && deprecatedId !== canonicalId)
);

export const DEPRECATED_PRODUCT_IDS = new Set(
  Object.keys(DEPRECATED_TO_CANONICAL_ID_MAP)
);

export function getCanonicalProductId(id: string): string {
  return DEPRECATED_TO_CANONICAL_ID_MAP[id] || id;
}

export function isDeprecatedProductId(id: string): boolean {
  return DEPRECATED_PRODUCT_IDS.has(id);
}
