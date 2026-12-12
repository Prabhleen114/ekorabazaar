const EXACT_CONFIGURED_IMAGE_HOSTS = new Set([
  "images.unsplash.com",
  "jindeal.com",
  "cdn.shopify.com",
  "ekorabazaar.in",
  "www.ekorabazaar.in",
  "firebasestorage.googleapis.com",
  "naumenterprises.com",
  "soapytwist.com",
  "5.imimg.com",
  "matinimpex.com",
  "m.media-amazon.com",
]);

const WILDCARD_CONFIGURED_IMAGE_SUFFIXES = [
  ".jindeal.com",
  ".myshopify.com",
  ".supabase.co",
  ".soapytwist.com",
  ".imimg.com",
  ".matinimpex.com",
  ".cloudfront.net",
  ".media-amazon.com",
];

/**
 * Percent-encodes local `/images/...` path segments (e.g. spaces and `&`) idempotently
 * so Next.js `_next/image` internal static resolution never returns 404 on filenames with `&`.
 */
export function normalizeImageSrc(src: string | null | undefined, fallback = "/og-image.jpg"): string {
  const raw = (src || "").trim();
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return raw;

  const qIdx = raw.indexOf("?");
  const hIdx = raw.indexOf("#");
  const cutIdx =
    qIdx !== -1 && hIdx !== -1 ? Math.min(qIdx, hIdx) : qIdx !== -1 ? qIdx : hIdx;
  const pathname = cutIdx === -1 ? raw : raw.slice(0, cutIdx);
  const suffix = cutIdx === -1 ? "" : raw.slice(cutIdx);

  const encodedPath = pathname
    .split("/")
    .map((segment) => {
      if (!segment) return segment;
      try {
        return encodeURIComponent(decodeURIComponent(segment));
      } catch {
        return encodeURIComponent(segment);
      }
    })
    .join("/");

  return `${encodedPath}${suffix}`;
}

/**
 * Returns true if Next.js `<Image>` optimization should be bypassed for `src`
 * (e.g. non-configured external domains or data/blob URLs). Configured remotePatterns
 * and local paths use `/_next/image` WebP resizing.
 */
export function shouldBypassImageOptimizer(src: string | null | undefined): boolean {
  if (!src) return true;
  if (src.startsWith("data:") || src.startsWith("blob:")) return true;
  if (src.startsWith("/")) return false;
  if (!src.startsWith("http://") && !src.startsWith("https://")) return true;

  try {
    const parsed = new URL(src);
    if (parsed.protocol !== "https:") return true;
    const host = parsed.hostname.toLowerCase();
    if (EXACT_CONFIGURED_IMAGE_HOSTS.has(host)) return false;
    return !WILDCARD_CONFIGURED_IMAGE_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return true;
  }
}
