/**
 * Ekora Bazaar — Inventory Packaging & Reservation Helpers
 * --------------------------------------------------------
 * Standard checkout stock protection runs directly against `Product.stock`.
 * These hooks remain safe no-ops for reservation calls while still cleanly
 * releasing any legacy packaging `InventoryReservation` records if present.
 */

export class InsufficientInventoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsufficientInventoryError";
  }
}

export interface ReserveOrderItemInput {
  productId: string;
  quantity: number;
  variantSize?: string | null;
}

/**
 * Computes sellable pack count for a variant considering available liquid volume
 * and complete packaging sets.
 */
export function computeVariantPackCeiling(params: {
  availableLiquidMl: number;
  packMl: number;
  packagingCompleteSets?: number | null;
  lossMlPerRun?: number | null;
}): number {
  const liquid = Math.max(0, Number(params.availableLiquidMl) || 0);
  const loss = Math.max(0, Number(params.lossMlPerRun) || 0);
  const packMl = Math.max(1, Number(params.packMl) || 100);
  const liquidPacks = Math.floor(Math.max(0, liquid - loss) / packMl + 1e-9);
  if (
    params.packagingCompleteSets !== null &&
    params.packagingCompleteSets !== undefined &&
    Number.isFinite(params.packagingCompleteSets)
  ) {
    return Math.max(0, Math.min(liquidPacks, Math.max(0, Math.floor(params.packagingCompleteSets))));
  }
  return Math.max(0, liquidPacks);
}

/**
 * No-op retained for caller compatibility after removing physical-lot/formula tables.
 */
export async function syncDependentProductStockInTx(
  _tx: any,
  _touchedProductIds?: string[]
): Promise<void> {
  return;
}

/**
 * No-op retained for checkout caller compatibility. Core SKU stock checks are
 * handled directly against `Product.stock` during checkout order creation.
 */
export async function reserveInventoryForOrderInTx(
  _tx: any,
  _params: {
    orderId: string;
    items: ReserveOrderItemInput[];
    actorId?: string | null;
  }
): Promise<number> {
  return 0;
}

/**
 * Compensating release when an order expires or is cancelled.
 * Idempotent: releases ONLY ACTIVE `InventoryReservation` records for `orderId`
 * (such as legacy packaging allocations) and safely skips when the table is absent.
 */
export async function releaseInventoryForOrderInTx(
  tx: any,
  params: {
    orderId: string;
    reason?: string;
    actorId?: string | null;
  }
): Promise<number> {
  if (!tx?.inventoryReservation?.findMany) return 0;

  // Guard against schema lag (e.g. P2021) BEFORE querying so PostgreSQL does not abort the caller's transaction.
  if (typeof tx.$queryRaw === "function") {
    const regRows = await tx.$queryRaw<Array<{ reg: string | null }>>`
      SELECT to_regclass('public."InventoryReservation"')::text AS reg
    `;
    if (Array.isArray(regRows) && !regRows[0]?.reg) {
      console.warn(
        `[inventory-ledger] Skipping reservation release for order ${params.orderId}: public."InventoryReservation" does not exist.`
      );
      return 0;
    }
  }

  const activeReservations: any[] = await tx.inventoryReservation.findMany({
    where: { orderId: params.orderId, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
  });
  if (activeReservations.length === 0) return 0;

  let releasedCount = 0;

  for (const res of activeReservations) {
    const claimed = await tx.inventoryReservation.updateMany({
      where: { id: res.id, status: "ACTIVE" },
      data: { status: "RELEASED" },
    });
    if (claimed.count === 0) continue;

    if (res.allocationKind === "PACKAGING" && res.packagingCode && tx.packagingSpec?.updateMany) {
      const restoreQty = Math.max(0, Number(res.amountReserved) || res.quantity);
      await tx.packagingSpec.updateMany({
        where: { code: res.packagingCode },
        data: { completeSetsCount: { increment: restoreQty } },
      });
      await tx.stockLedgerEntry?.create?.({
        data: {
          targetType: "PACKAGING",
          targetCode: res.packagingCode,
          delta: restoreQty,
          unit: "pcs",
          reason: params.reason || "ORDER_PACKAGING_RELEASED",
          referenceId: params.orderId,
          actorId: params.actorId || null,
        },
      });
      releasedCount++;
    }
  }

  return releasedCount;
}
