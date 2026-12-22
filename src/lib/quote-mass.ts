type Line = { productId: string; quantity: number };
type QuoteLine = Line & { isDigital?: boolean; weightKg: number };

// Compare totals only after reconciling product quantities. Never infer package
// measurements from the customer's freight estimate or match rows by position.
export function compareQuotedMass(snapshot: unknown, lines: Line[], dispatchKg: number) {
  const items = (snapshot as { items?: unknown } | null)?.items;
  if (!Array.isArray(items) || !items.length || !Number.isFinite(dispatchKg) || dispatchKg <= 0) return 'unavailable';
  const counts = new Map<string, number>();
  for (const line of lines) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) return 'unavailable';
    counts.set(line.productId, (counts.get(line.productId) ?? 0) + line.quantity);
  }
  let totalMg = 0;
  for (const item of items as QuoteLine[]) {
    if (
      !item ||
      item.isDigital ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity <= 0 ||
      !Number.isFinite(item.weightKg) ||
      item.weightKg <= 0
    ) {
      return 'unavailable';
    }
    const left = counts.get(item.productId);
    if (left == null || left < item.quantity) return 'unavailable';
    counts.set(item.productId, left - item.quantity);
    totalMg += Math.round(item.weightKg * 1_000_000) * item.quantity;
  }
  if ([...counts.values()].some(Boolean) || !Number.isSafeInteger(totalMg) || totalMg <= 0) return 'unavailable';
  return Math.round(totalMg / 1000) === Math.round(dispatchKg * 1000) ? 'match' : 'mass_diff';
}
