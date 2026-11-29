/**
 * src/lib/visit-tracker.ts
 *
 * Client-side visit tracking utility for repeat-visitor personalization.
 * - Stores visit count, first visit, and last visit timestamp in localStorage.
 * - Increments visit count only when a new session starts (inactivity > 30 mins)
 *   so frequent page refreshes don't inflate the visit count.
 * - Provides a seeded deterministic shuffle to safely reorder items per visit
 *   without causing React SSR hydration mismatches.
 */

export interface VisitStats {
  visitCount: number;
  lastVisitTimestamp: number;
  firstVisitTimestamp: number;
}

const STORAGE_KEY = "ekora_user_visit_stats";
const SESSION_GAP_MS = 30 * 60 * 1000; // 30 minutes session expiry

export function getAndIncrementVisitCount(): number {
  if (typeof window === "undefined") return 1;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const now = Date.now();

    if (!raw) {
      const initial: VisitStats = {
        visitCount: 1,
        lastVisitTimestamp: now,
        firstVisitTimestamp: now,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return 1;
    }

    const data: VisitStats = JSON.parse(raw);
    // If last active was more than 30 minutes ago, count as a new visit
    if (now - data.lastVisitTimestamp > SESSION_GAP_MS) {
      data.visitCount += 1;
      data.lastVisitTimestamp = now;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } else {
      // Refresh last active timestamp without inflating count
      data.lastVisitTimestamp = now;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
    return Math.max(1, data.visitCount);
  } catch (_e) {
    return 1;
  }
}

/**
 * Seeded pseudo-random shuffle (Linear Congruential Generator)
 * Produces deterministic reordering based on the user's visit count seed.
 */
export function seededShuffle<T>(array: T[], seed: number): T[] {
  if (!array || array.length <= 1) return array || [];
  const result = [...array];
  let m = result.length;
  let s = Math.abs(seed) || 1;

  const nextRandom = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  while (m) {
    const i = Math.floor(nextRandom() * m--);
    const t = result[m];
    result[m] = result[i];
    result[i] = t;
  }
  return result;
}
