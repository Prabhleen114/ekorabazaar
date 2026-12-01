/**
 * Sanitizes redirect paths for auth flows and middleware/proxy redirects.
 * Rejects external origins, protocol-relative URLs (//evil.com), backslashes,
 * and dangerous schemes like javascript: or data:.
 */
export function sanitizeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback;

  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  // Reject control characters, backslashes, or protocol-relative paths
  if (/[\x00-\x1f\x7f\\]/.test(trimmed)) return fallback;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return fallback;

  // Verify against a dummy local origin to rule out malformed URL smuggling
  try {
    const dummyOrigin = 'http://local.ekora.invalid';
    const parsed = new URL(trimmed, dummyOrigin);
    if (parsed.origin !== dummyOrigin) return fallback;
    if (/^(javascript|data|vbscript|file):/i.test(parsed.pathname)) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
