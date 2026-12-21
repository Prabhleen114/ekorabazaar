import prisma from './db';

export const ADMIN_DELETE_PRODUCT_ACTION = 'ADMIN_DELETE_PRODUCT';

type AuditLogDelegate = {
  findMany?: (args: {
    where: Record<string, unknown>;
    select: Record<string, boolean>;
  }) => Promise<Array<{ targetId?: string | null }>>;
  findFirst?: (args: {
    where: Record<string, unknown>;
    select: Record<string, boolean>;
  }) => Promise<{ id?: string } | null>;
  count?: (args: { where: Record<string, unknown> }) => Promise<number>;
  create?: (args: { data: Record<string, unknown> }) => Promise<unknown>;
  deleteMany?: (args: { where: Record<string, unknown> }) => Promise<unknown>;
};

function getAuditLogDelegate(): AuditLogDelegate | null {
  const delegate = (prisma as unknown as { auditLog?: AuditLogDelegate })?.auditLog;
  return delegate || null;
}

const globalForDeleted = globalThis as unknown as {
  __ekoraDeletedIdsCache?: Set<string> | null;
  __ekoraDeletedIdsCount?: number | null;
};

/**
 * Returns product IDs deleted by an admin (stored as AuditLog tombstones with
 * action = 'ADMIN_DELETE_PRODUCT') so static products.json fallback entries
 * never reappear on the storefront or in Product Management after DB deletion.
 * On transient DB errors, retains the last-known-good tombstone set instead of failing open.
 */
export async function getDeletedProductIds(): Promise<Set<string>> {
  const delegate = getAuditLogDelegate();
  if (!delegate || typeof delegate.findMany !== 'function') {
    return globalForDeleted.__ekoraDeletedIdsCache
      ? new Set(globalForDeleted.__ekoraDeletedIdsCache)
      : new Set();
  }
  try {
    const rows = await delegate.findMany({
      where: { action: ADMIN_DELETE_PRODUCT_ACTION },
      select: { targetId: true },
    });
    const out = new Set<string>();
    for (const row of rows || []) {
      if (row?.targetId) out.add(String(row.targetId));
    }
    globalForDeleted.__ekoraDeletedIdsCache = out;
    globalForDeleted.__ekoraDeletedIdsCount = out.size;
    return new Set(out);
  } catch {
    return globalForDeleted.__ekoraDeletedIdsCache
      ? new Set(globalForDeleted.__ekoraDeletedIdsCache)
      : new Set();
  }
}

export async function isProductDeleted(id: string): Promise<boolean> {
  if (!id) return false;
  const idStr = String(id);
  const delegate = getAuditLogDelegate();
  if (!delegate || typeof delegate.findFirst !== 'function') {
    return Boolean(globalForDeleted.__ekoraDeletedIdsCache?.has(idStr));
  }
  try {
    const row = await delegate.findFirst({
      where: { action: ADMIN_DELETE_PRODUCT_ACTION, targetId: idStr },
      select: { id: true },
    });
    return Boolean(row);
  } catch {
    return Boolean(globalForDeleted.__ekoraDeletedIdsCache?.has(idStr));
  }
}

export async function getDeletedProductCount(): Promise<number> {
  const delegate = getAuditLogDelegate();
  if (!delegate || typeof delegate.count !== 'function') {
    return globalForDeleted.__ekoraDeletedIdsCount ?? 0;
  }
  try {
    const count = await delegate.count({
      where: { action: ADMIN_DELETE_PRODUCT_ACTION },
    });
    if (typeof count === 'number') {
      globalForDeleted.__ekoraDeletedIdsCount = count;
      return count;
    }
    return globalForDeleted.__ekoraDeletedIdsCount ?? 0;
  } catch {
    return globalForDeleted.__ekoraDeletedIdsCount ?? 0;
  }
}

export async function clearDeletedProductTombstone(id: string): Promise<void> {
  if (!id) return;
  const idStr = String(id);
  const delegate = getAuditLogDelegate();
  if (!delegate || typeof delegate.deleteMany !== 'function') {
    return;
  }
  try {
    await delegate.deleteMany({
      where: { action: ADMIN_DELETE_PRODUCT_ACTION, targetId: idStr },
    });
    if (globalForDeleted.__ekoraDeletedIdsCache) {
      globalForDeleted.__ekoraDeletedIdsCache.delete(idStr);
      globalForDeleted.__ekoraDeletedIdsCount = globalForDeleted.__ekoraDeletedIdsCache.size;
    }
  } catch {
    // Non-blocking fallback if AuditLog table is unavailable
  }
}

export function resetDeletedProductsCacheForTest() {
  globalForDeleted.__ekoraDeletedIdsCache = null;
  globalForDeleted.__ekoraDeletedIdsCount = null;
}
