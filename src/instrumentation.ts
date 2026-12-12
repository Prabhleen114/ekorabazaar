const globalForMonitor = globalThis as unknown as {
  __ekoraMemoryTimer?: ReturnType<typeof setInterval>;
};

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }
  if (process.env.NEXT_PHASE === 'phase-production-build' || process.env.NODE_ENV === 'test') {
    return;
  }

  const { configureSharpMemoryLimits, getMemorySnapshot } = await import('@/lib/memory-monitor');
  await configureSharpMemoryLimits();

  const logSnapshot = async (phase: string) => {
    try {
      const snap = await getMemorySnapshot();
      console.info(
        JSON.stringify({
          tag: 'ekora:memory',
          phase,
          rssMB: snap.memoryMB.rss,
          heapUsedMB: snap.memoryMB.heapUsed,
          heapTotalMB: snap.memoryMB.heapTotal,
          externalMB: snap.memoryMB.external,
          arrayBuffersMB: snap.memoryMB.arrayBuffers,
          heapLimitMB: snap.v8HeapMB.heapSizeLimit,
          caches: snap.caches,
          sharpConcurrency: snap.sharp?.concurrency ?? null,
          sharpCounters: snap.sharp?.counters ?? null,
          uptimeSeconds: snap.uptimeSeconds,
        })
      );
    } catch {
      // Monitoring must never interrupt application startup or runtime
    }
  };

  await logSnapshot('startup');

  const intervalMs = Number(process.env.MEMORY_LOG_INTERVAL_MS ?? 15 * 60 * 1000);
  if (Number.isFinite(intervalMs) && intervalMs >= 60_000 && !globalForMonitor.__ekoraMemoryTimer) {
    const timer = setInterval(() => {
      void logSnapshot('periodic');
    }, intervalMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    globalForMonitor.__ekoraMemoryTimer = timer;
  }
}
