export const SITE_BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://ekorabazaar.in";

export const DEFAULT_OG_IMAGE_URL = `${SITE_BASE_URL}/og-image.jpg`;

export const DEFAULT_OG_IMAGES = [
  {
    url: DEFAULT_OG_IMAGE_URL,
    width: 1200,
    height: 630,
    alt: "Ekora Bazaar — Wholesale Craft Raw Materials & Fragrance Oils India",
  },
];
