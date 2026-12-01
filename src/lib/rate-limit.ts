/**
 * In-Memory Sliding Window Rate Limiter
 * Provides DDoS, brute-force, and credential stuffing protection for serverless/Node.js API routes.
 */

interface RateLimitRecord {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitRecord>();
const MAX_RATE_LIMIT_KEYS = 5000;
let lastPruneTime = 0;

function pruneRateLimitStore(now: number, maxAgeMs: number) {
  if (rateLimitStore.size < MAX_RATE_LIMIT_KEYS && now - lastPruneTime < 60_000) {
    return;
  }
  lastPruneTime = now;
  for (const [key, rec] of rateLimitStore.entries()) {
    rec.timestamps = rec.timestamps.filter((ts) => now - ts < maxAgeMs);
    if (rec.timestamps.length === 0) {
      rateLimitStore.delete(key);
    }
  }
  // Hard cap in case of extreme high-cardinality burst
  if (rateLimitStore.size > MAX_RATE_LIMIT_KEYS) {
    const excess = rateLimitStore.size - MAX_RATE_LIMIT_KEYS;
    let removed = 0;
    for (const key of rateLimitStore.keys()) {
      rateLimitStore.delete(key);
      removed++;
      if (removed >= excess) break;
    }
  }
}

export interface RateLimitOptions {
  limit: number;       // Max number of requests allowed
  windowMs: number;    // Time window in milliseconds
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;       // Seconds until reset
}

export function rateLimit(identifier: string, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const { limit, windowMs } = options;

  pruneRateLimitStore(now, windowMs);

  let record = rateLimitStore.get(identifier);
  if (!record) {
    record = { timestamps: [] };
    rateLimitStore.set(identifier, record);
  }

  // Remove timestamps outside the sliding window
  record.timestamps = record.timestamps.filter(ts => now - ts < windowMs);

  if (record.timestamps.length >= limit) {
    const oldest = record.timestamps[0];
    const reset = Math.ceil((oldest + windowMs - now) / 1000);
    return {
      success: false,
      limit,
      remaining: 0,
      reset: Math.max(1, reset)
    };
  }

  record.timestamps.push(now);

  return {
    success: true,
    limit,
    remaining: limit - record.timestamps.length,
    reset: Math.ceil(windowMs / 1000)
  };
}

function normalizeIpCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  // Strip IPv6 brackets or port suffix if present
  const clean = trimmed.replace(/^\[|\]$/g, '');
  if (!clean || clean.length > 64) return null;
  if (!/^[a-fA-F0-9:.]+$/.test(clean)) return null;
  return clean;
}

export function getClientIp(req: Request): string {
  // Prefer proxy-overwritten single-IP headers over spoofable multi-hop headers
  const cfIp = normalizeIpCandidate(req.headers.get("cf-connecting-ip"));
  if (cfIp) return cfIp;

  const envoyIp = normalizeIpCandidate(req.headers.get("x-envoy-external-address"));
  if (envoyIp) return envoyIp;

  const realIp = normalizeIpCandidate(req.headers.get("x-real-ip"));
  if (realIp) return realIp;

  // Reverse proxies append the peer IP to the right of X-Forwarded-For
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i--) {
      const candidate = normalizeIpCandidate(parts[i]);
      if (candidate) return candidate;
    }
  }

  return "127.0.0.1";
}
