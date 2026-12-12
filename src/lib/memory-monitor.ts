import v8 from 'node:v8';

export interface MemorySnapshot {
  timestamp: string;
  uptimeSeconds: number;
  memoryMB: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
    external: number;
    arrayBuffers: number;
  };
  v8HeapMB: {
    heapSizeLimit: number;
    totalAvailableSize: number;
    usedHeapSize: number;
    mallocedMemory: number;
  };
  caches: {
    catalogJsonItems: number;
    mergedCatalogItems: number;
    searchVocabWords: number;
    suggestionIndexItems: number;
  };
  sharp?: {
    concurrency: number;
    cache: unknown;
    counters: unknown;
  };
}

function toMB(bytes: number): number {
  return Math.round((bytes / 1048576) * 10) / 10;
}

/**
 * Configures Sharp's native thread pool and C++ operation cache conservatively
 * so concurrent `/_next/image` WebP transforms do not accumulate multi-arena native RSS.
 */
export async function configureSharpMemoryLimits(): Promise<void> {
  try {
    const sharpMod = await import('sharp');
    const sharp = (sharpMod.default || sharpMod) as any;
    if (typeof sharp?.concurrency === 'function') {
      const targetConcurrency = Number(process.env.SHARP_CONCURRENCY) || 1;
      sharp.concurrency(Math.max(1, targetConcurrency));
    }
    if (typeof sharp?.cache === 'function') {
      sharp.cache(false);
    }
  } catch {
    // Sharp may be unavailable in test or non-image environments
  }
}

/**
 * Captures a lightweight, non-blocking process memory, V8 heap, cache, and Sharp snapshot
 * for before/after production diagnostics.
 */
export async function getMemorySnapshot(): Promise<MemorySnapshot> {
  const mem = process.memoryUsage();
  const heapStats = v8.getHeapStatistics();
  const g = globalThis as Record<string, any>;

  let sharpStats: MemorySnapshot['sharp'];
  try {
    const sharpMod = await import('sharp');
    const sharp = (sharpMod.default || sharpMod) as any;
    if (typeof sharp?.concurrency === 'function') {
      sharpStats = {
        concurrency: sharp.concurrency(),
        cache: typeof sharp.cache === 'function' ? sharp.cache() : undefined,
        counters: typeof sharp.counters === 'function' ? sharp.counters() : undefined,
      };
    }
  } catch {
    // Ignore if sharp is unavailable
  }

  return {
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    memoryMB: {
      rss: toMB(mem.rss),
      heapUsed: toMB(mem.heapUsed),
      heapTotal: toMB(mem.heapTotal),
      external: toMB(mem.external),
      arrayBuffers: toMB(mem.arrayBuffers),
    },
    v8HeapMB: {
      heapSizeLimit: toMB(heapStats.heap_size_limit),
      totalAvailableSize: toMB(heapStats.total_available_size),
      usedHeapSize: toMB(heapStats.used_heap_size),
      mallocedMemory: toMB(heapStats.malloced_memory),
    },
    caches: {
      catalogJsonItems: Array.isArray(g.__ekoraCatalogJsonCache?.items)
        ? g.__ekoraCatalogJsonCache.items.length
        : 0,
      mergedCatalogItems: Array.isArray(g.__ekoraCatalogDbCache?.mergedCatalog)
        ? g.__ekoraCatalogDbCache.mergedCatalog.length
        : 0,
      searchVocabWords:
        g.__ekoraSearchVocabCache?.vocab instanceof Set ? g.__ekoraSearchVocabCache.vocab.size : 0,
      suggestionIndexItems: Array.isArray(g.__ekoraSearchSuggestionIndex)
        ? g.__ekoraSearchSuggestionIndex.length
        : 0,
    },
    ...(sharpStats ? { sharp: sharpStats } : {}),
  };
}
