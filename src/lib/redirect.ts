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

function isLocalHost(host: string): boolean {
  const lower = host.toLowerCase();
  return (
    lower.includes('localhost') ||
    lower.startsWith('127.0.0.1') ||
    lower.startsWith('0.0.0.0')
  );
}

/**
 * Resolves the trusted public origin for callbacks, OAuth flows, and redirects.
 * Prioritizes:
 * 1. Explicitly configured non-local APP_URL or NEXT_PUBLIC_APP_URL
 * 2. Reverse proxy headers (x-forwarded-host, x-forwarded-proto) or request URL host
 * 3. RAILWAY_PUBLIC_DOMAIN (Railway platform environment variable)
 * 4. Production canonical domain (https://ekorabazaar.in) or configured/localhost in development
 */
export function getPublicOrigin(req?: Request): string {
  const configuredUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  let configuredLocalOrigin: string | null = null;

  if (configuredUrl) {
    try {
      const parsed = new URL(configuredUrl.trim());
      if (!parsed.hostname.startsWith('0.0.0.0')) {
        if (!isLocalHost(parsed.hostname)) {
          return parsed.origin;
        }
        configuredLocalOrigin = parsed.origin;
      }
    } catch {
      // Ignore invalid configured URL and proceed to dynamic detection
    }
  }

  if (req) {
    let reqParsed: URL | null = null;
    try {
      reqParsed = new URL(req.url);
    } catch {
      reqParsed = null;
    }

    const forwardedHost = req.headers.get('x-forwarded-host');
    const rawHost = forwardedHost
      ? forwardedHost.split(',')[0].trim()
      : req.headers.get('host')?.trim() || reqParsed?.host || '';

    const forwardedProto = req.headers.get('x-forwarded-proto');
    let proto = forwardedProto
      ? forwardedProto.split(',')[0].trim()
      : reqParsed?.protocol
        ? reqParsed.protocol.replace(':', '')
        : '';

    if (rawHost) {
      const local = isLocalHost(rawHost);

      if (!proto) {
        proto = local ? 'http' : 'https';
      }

      if (!local && process.env.NODE_ENV === 'production') {
        proto = 'https';
      }

      if (local && (process.env.NODE_ENV === 'production' || process.env.RAILWAY_ENVIRONMENT)) {
        if (process.env.RAILWAY_PUBLIC_DOMAIN) {
          return `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
        }
        return 'https://ekorabazaar.in';
      }

      if (local && configuredLocalOrigin) {
        return configuredLocalOrigin;
      }

      // Prevent Host / X-Forwarded-Host header injection in production: only reflect allowlisted hosts
      const hostOnly = rawHost.split(':')[0].toLowerCase();
      const railwayDomain = (process.env.RAILWAY_PUBLIC_DOMAIN || '').toLowerCase();
      const isTrustedProdHost =
        hostOnly === 'ekorabazaar.in' ||
        hostOnly === 'www.ekorabazaar.in' ||
        (railwayDomain && hostOnly === railwayDomain);
      if (process.env.NODE_ENV === 'production' && !local && !isTrustedProdHost) {
        return railwayDomain ? `https://${railwayDomain}` : 'https://ekorabazaar.in';
      }

      return `${proto}://${rawHost}`;
    }
  }

  if (configuredLocalOrigin && process.env.NODE_ENV !== 'production' && !process.env.RAILWAY_ENVIRONMENT) {
    return configuredLocalOrigin;
  }

  if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    return `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
  }

  return process.env.NODE_ENV === 'production' ? 'https://ekorabazaar.in' : 'http://localhost:3000';
}
