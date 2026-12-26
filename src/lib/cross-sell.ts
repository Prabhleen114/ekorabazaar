export interface CrossSellLink {
  label: string;
  href: string;
  productId?: string;
  priceINR?: number;
  tag: string;
}

export interface ResellerCrossSellKit {
  key: "attar-bottles" | "cosmetic-jars" | "car-hanging-diffusers";
  title: string;
  subtitle: string;
  items: CrossSellLink[];
}

const ATTAR_BOTTLES_KIT: ResellerCrossSellKit = {
  key: "attar-bottles",
  title: "Complete Your Attar Line",
  subtitle: "Ready-to-fill attars, natural carriers, fine fragrance oils, gift boxes, and reseller sets.",
  items: [
    {
      label: "Alchemist of One — Ready-to-Use Attar",
      href: "/products/8572",
      productId: "8572",
      priceINR: 180,
      tag: "Ready-to-Use Attar",
    },
    {
      label: "Pure Natural Attar Base (Just Add Oil)",
      href: "/products/8047",
      productId: "8047",
      priceINR: 149,
      tag: "Attar Carrier",
    },
    {
      label: "Compatible Fine Fragrance Oils",
      href: "/shop?category=Fine%20Fragrances",
      tag: "Fine Fragrance",
    },
    {
      label: "Thank You Labels & Vial Seals",
      href: "/products/ecab327d-d791-48c4-804f-9208986ab201",
      productId: "ecab327d-d791-48c4-804f-9208986ab201",
      priceINR: 111,
      tag: "Labels",
    },
    {
      label: "Rigid & Clear Gift Boxes",
      href: "/shop?category=Packaging%20Boxes%20%26%20Mailers",
      tag: "Gift Boxes",
    },
    {
      label: "Complete 5-Oil / 10-Oil Reseller Starter Sets",
      href: "/samples",
      tag: "Reseller Sets",
    },
  ],
};

const COSMETIC_JARS_KIT: ResellerCrossSellKit = {
  key: "cosmetic-jars",
  title: "Ready-to-Fill Skincare & Body Bases",
  subtitle: "Body butter, scrub, and cream bases paired with compatible actives, labels, and seals.",
  items: [
    {
      label: "Body Butter & Moisturizing Lotion Bases",
      href: "/products/921adc96-57dd-4e02-9258-d8feb992cd4e",
      productId: "921adc96-57dd-4e02-9258-d8feb992cd4e",
      priceINR: 141,
      tag: "Body Butter & Cream Base",
    },
    {
      label: "Green Tea Moringa Scrub Gel Base",
      href: "/products/c50b988f-6999-4517-83cc-e43dab9ef629",
      productId: "c50b988f-6999-4517-83cc-e43dab9ef629",
      priceINR: 157,
      tag: "Scrub Base",
    },
    {
      label: "Cream & Under-Eye Gel Formulations",
      href: "/shop?category=Skincare%20%26%20Body%20Bases",
      tag: "Cream Bases",
    },
    {
      label: "Cold-Pressed Carrier Oils & Compatible Ingredients",
      href: "/products/45c98e4a-eee4-46ec-8a09-4e4c8a01cf92",
      productId: "45c98e4a-eee4-46ec-8a09-4e4c8a01cf92",
      priceINR: 83,
      tag: "Compatible Ingredients",
    },
    {
      label: "Labels, Foil Rolls & Jar Seals",
      href: "/products/61398b31-548a-4724-9db2-6768113250e3",
      productId: "61398b31-548a-4724-9db2-6768113250e3",
      priceINR: 209,
      tag: "Labels & Seals",
    },
  ],
};

const CAR_DIFFUSERS_KIT: ResellerCrossSellKit = {
  key: "car-hanging-diffusers",
  title: "Car Diffuser Refills & Assortments",
  subtitle: "Ready-made refills, unscented car bases, matching closures, and 5-fragrance reseller bundles.",
  items: [
    {
      label: "Santal Sanctuary — Ready-to-Use Car Diffuser Refill",
      href: "/products/8082",
      productId: "8082",
      priceINR: 450,
      tag: "Car Fragrance Refill",
    },
    {
      label: "Urban Downpour — Ready-to-Use Car Diffuser Refill",
      href: "/products/8090",
      productId: "8090",
      priceINR: 450,
      tag: "Car Fragrance Refill",
    },
    {
      label: "Unscented Car Freshener Base (1 Litre)",
      href: "/products/8049",
      productId: "8049",
      priceINR: 700,
      tag: "Unscented Car Base",
    },
    {
      label: "Matching Lids, Pumps & Diffuser Packaging",
      href: "/shop?category=Lids%2C%20Caps%20%26%20Closures",
      tag: "Matching Packaging",
    },
    {
      label: "Five-Fragrance Reseller Assortment Pack",
      href: "/samples",
      tag: "5-Fragrance Assortment",
    },
  ],
};

export function resolveResellerCrossSellKits(
  items: Array<{ category?: string | null; title?: string | null; name?: string | null }>
): ResellerCrossSellKit[] {
  const matchedKeys = new Set<ResellerCrossSellKit["key"]>();

  for (const item of items) {
    const cat = String(item.category || "").toLowerCase();
    const title = String(item.title || item.name || "").toLowerCase();

    if (
      cat.includes("attar & perfume bottles") ||
      cat.includes("attar bottles") ||
      /\battar\b.*\b(bottle|vial|roll)\b|\bperfume bottle\b|\broll[- ]?on bottle\b/.test(title)
    ) {
      matchedKeys.add("attar-bottles");
    }

    if (
      cat.includes("cosmetic jars") ||
      /\bcosmetic jar\b|\bcream jar\b|\bbutter jar\b|\bfrosted jar\b/.test(title)
    ) {
      matchedKeys.add("cosmetic-jars");
    }

    if (
      cat.includes("car hanging diffusers") ||
      /\bcar\b.*\b(hanging|diffuser|bottle|freshener bottle)\b/.test(title)
    ) {
      matchedKeys.add("car-hanging-diffusers");
    }
  }

  const ordered: ResellerCrossSellKit[] = [];
  if (matchedKeys.has("attar-bottles")) ordered.push(ATTAR_BOTTLES_KIT);
  if (matchedKeys.has("cosmetic-jars")) ordered.push(COSMETIC_JARS_KIT);
  if (matchedKeys.has("car-hanging-diffusers")) ordered.push(CAR_DIFFUSERS_KIT);
  return ordered;
}
