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

/**
 * Returns product IDs deleted by an admin (stored as AuditLog tombstones with
 * action = 'ADMIN_DELETE_PRODUCT') so static products.json fallback entries
 * never reappear on the storefront or in Product Management after DB deletion.
 */
export async function getDeletedProductIds(): Promise<Set<string>> {
  const delegate = getAuditLogDelegate();
  if (!delegate || typeof delegate.findMany !== 'function') {
    return new Set();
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
    return out;
  } catch {
    return new Set();
  }
}

export async function isProductDeleted(id: string): Promise<boolean> {
  if (!id) return false;
  const delegate = getAuditLogDelegate();
  if (!delegate || typeof delegate.findFirst !== 'function') {
    return false;
  }
  try {
    const row = await delegate.findFirst({
      where: { action: ADMIN_DELETE_PRODUCT_ACTION, targetId: String(id) },
      select: { id: true },
    });
    return Boolean(row);
  } catch {
    return false;
  }
}

export async function getDeletedProductCount(): Promise<number> {
  const delegate = getAuditLogDelegate();
  if (!delegate || typeof delegate.count !== 'function') {
    return 0;
  }
  try {
    const count = await delegate.count({
      where: { action: ADMIN_DELETE_PRODUCT_ACTION },
    });
    return typeof count === 'number' ? count : 0;
  } catch {
    return 0;
  }
}

export async function clearDeletedProductTombstone(id: string): Promise<void> {
  if (!id) return;
  const delegate = getAuditLogDelegate();
  if (!delegate || typeof delegate.deleteMany !== 'function') {
    return;
  }
  try {
    await delegate.deleteMany({
      where: { action: ADMIN_DELETE_PRODUCT_ACTION, targetId: String(id) },
    });
  } catch {
    // Non-blocking fallback if AuditLog table is unavailable
  }
}
