export const CART_VARIANTS_COOKIE = 'ekora_cart_variants';

/**
 * Reads the per-product selected variant label map from the request cookie.
 */
export function readCartVariantsCookie(req: Request): Record<string, string> {
  try {
    const cookieHeader = req.headers.get('cookie') || '';
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const name = part.slice(0, idx).trim();
      if (name !== CART_VARIANTS_COOKIE) continue;
      const rawVal = part.slice(idx + 1).trim();
      if (!rawVal) return {};
      const parsed = JSON.parse(decodeURIComponent(rawVal));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const clean: Record<string, string> = {};
      let count = 0;
      for (const [k, v] of Object.entries(parsed)) {
        if (count >= 50) break;
        if (typeof k === 'string' && typeof v === 'string' && k.trim() && v.trim()) {
          clean[k.trim().slice(0, 100)] = v.trim().slice(0, 120);
          count++;
        }
      }
      return clean;
    }
  } catch {
    // Ignore malformed cookie safely
  }
  return {};
}

export function serializeCartVariantsCookie(map: Record<string, string>): string {
  const trimmed: Record<string, string> = {};
  const entries = Object.entries(map).filter(
    ([k, v]) => typeof k === 'string' && typeof v === 'string' && k.trim() && v.trim()
  );
  for (const [k, v] of entries.slice(-50)) {
    trimmed[k.trim().slice(0, 100)] = v.trim().slice(0, 120);
  }
  return JSON.stringify(trimmed);
}
