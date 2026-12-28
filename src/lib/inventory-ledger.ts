/**
 * Ekora Bazaar / House of Ekora — Strict Physical Stock & Dynamic Capacity Ledger
 * ------------------------------------------------------------------------------
 * Implements the CEO operations flowchart:
 *   Physical Stock -> Raw Materials | Finished Blends | Packaging
 *   -> Approved Formulations -> Dynamic Manufacturing Capacity
 *   -> Available Products -> Website Variants -> Customer Order
 *   -> Reserve Shared Ingredients -> Update Dependent Products
 */

export interface MaterialRecord {
  id: string;
  name: string;
  materialType: string;
  stockUnit: string;
  isRunning: boolean;
  freeQuantity: number;
  reservedQuantity: number;
  safetyBuffer: number;
  costPerUnitINR?: number | null;
}

export interface BomComponentInput {
  materialName: string;
  materialId?: string | null;
  sourceFormulaCode?: string | null;
  gramsPerBatch: number;
}

export interface PhysicalLotRecord {
  lotCode: string;
  lotClass: string;
  formulaCode?: string | null;
  loggedMl?: number | null;
  freeMl: number;
  reservedMl: number;
  crossDemandMl: number;
  releaseStatus: string;
  isSellable: boolean;
}

export interface CapacityResult {
  maxWholeBatches: number;
  bottleneckMaterial: string | null;
  liquidCostPerBatchINR: number;
  ingredientBreakdown: Array<{
    materialName: string;
    isRunning: boolean;
    requiredPerBatchG: number;
    usableFreeG: number;
    possibleBatches: number | null;
    needsReplenishment?: boolean;
  }>;
}

export class InsufficientInventoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsufficientInventoryError";
  }
}

/**
 * Pure dynamic capacity calculator:
 * - Running carriers (DPG, FCO, Alcohol / Ethanol) NEVER constrain batch count.
 * - Shared non-running raw oils strictly constrain whole batches across all dependent formulas.
 */
export function computeFormulationCapacity(
  components: BomComponentInput[],
  materialsByKey: Map<string, MaterialRecord>
): CapacityResult {
  let maxWholeBatches = Number.POSITIVE_INFINITY;
  let bottleneckMaterial: string | null = null;
  let liquidCostPerBatchINR = 0;
  const ingredientBreakdown: CapacityResult["ingredientBreakdown"] = [];

  for (const comp of components) {
    const reqG = Math.max(0, Number(comp.gramsPerBatch) || 0);
    if (reqG <= 0) continue;

    const mat =
      (comp.materialId ? materialsByKey.get(comp.materialId) : undefined) ||
      materialsByKey.get(comp.materialName.toLowerCase());

    const isRunning =
      mat?.isRunning === true ||
      ["dpg", "fco", "alcohol", "ethanol"].includes(comp.materialName.trim().toLowerCase());

    if (mat?.costPerUnitINR && mat.costPerUnitINR > 0) {
      liquidCostPerBatchINR += mat.costPerUnitINR * reqG;
    }

    if (isRunning) {
      const carrierUsable = mat
        ? Math.max(0, mat.freeQuantity - mat.reservedQuantity - mat.safetyBuffer)
        : 0;
      ingredientBreakdown.push({
        materialName: comp.materialName,
        isRunning: true,
        requiredPerBatchG: reqG,
        usableFreeG: Math.round(carrierUsable * 1000) / 1000,
        possibleBatches: null,
        needsReplenishment: carrierUsable + 1e-9 < reqG,
      });
      continue;
    }

    const usable = mat
      ? Math.max(0, mat.freeQuantity - mat.reservedQuantity - mat.safetyBuffer)
      : 0;
    const batches = Math.floor(usable / reqG + 1e-9);
    if (batches < maxWholeBatches) {
      maxWholeBatches = batches;
      bottleneckMaterial = comp.materialName;
    }
    ingredientBreakdown.push({
      materialName: comp.materialName,
      isRunning: false,
      requiredPerBatchG: reqG,
      usableFreeG: Math.round(usable * 1000) / 1000,
      possibleBatches: batches,
    });
  }

  return {
    maxWholeBatches: Number.isFinite(maxWholeBatches) ? maxWholeBatches : 0,
    bottleneckMaterial,
    liquidCostPerBatchINR: Math.round(liquidCostPerBatchINR * 100) / 100,
    ingredientBreakdown,
  };
}

/**
 * Pure Car-to-Reed Conversion Math (aligned strictly to Ekora Formulations v6):
 * Car stock at 55% aromatic load minus Cross Reserve and Retained Car ml yields 25% Reed base (2.2x),
 * using 80% DPG + 20% Ethanol in the non-fragrance dilution portion. Rejects negative additions.
 */
export function computeCarToReedConversion(params: {
  loggedMl: number;
  crossReserveMl: number;
  keepForCarMl?: number;
  foVolFrac?: number;
  reedTargetFrac?: number;
}) {
  const logged = Math.max(0, Number(params.loggedMl) || 0);
  const crossReserve = Math.max(0, Number(params.crossReserveMl) || 0);
  const keepCar = Math.max(0, Number(params.keepForCarMl) || 0);
  const foFrac = params.foVolFrac ?? 0.55;
  const reedTarget = params.reedTargetFrac ?? 0.25;

  const convertMl = Math.max(0, Math.round((logged - crossReserve - keepCar) * 1000) / 1000);
  const foMl = Math.round(convertMl * foFrac * 1000) / 1000;
  const reedMl = reedTarget > 0 ? Math.round((foMl / reedTarget) * 1000) / 1000 : 0;
  const existingCarDpgMl = Math.round(convertMl * (1 - foFrac) * 1000) / 1000;
  const targetReedSolventMl = Math.max(0, reedMl - foMl);
  const targetReedDpgMl = targetReedSolventMl * 0.8;
  const addDpgMl = Math.round((targetReedDpgMl - existingCarDpgMl) * 1000) / 1000;
  const addEthanolMl = Math.round((targetReedSolventMl * 0.2) * 1000) / 1000;

  if (addDpgMl < 0 || addEthanolMl < 0) {
    throw new Error("Negative carrier addition rejected");
  }

  return {
    loggedMl: logged,
    crossReserveMl: crossReserve,
    keepForCarMl: keepCar,
    convertMl,
    foMl,
    reedMl,
    addDpgMl,
    addEthanolMl,
    fills100Ml: Math.floor(reedMl / 100 + 1e-9),
    fills250Ml: Math.floor(reedMl / 250 + 1e-9),
  };
}

/**
 * Computes sellable pack count for a website variant considering liquid pool AND complete packaging sets.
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
 * Computes total free sellable ml per lot excluding Unknown / Sample / HOLD lots strictly.
 */
export function getSellableLotsFreeMl(lots: PhysicalLotRecord[]): Map<string, number> {
  const byFormula = new Map<string, number>();
  for (const lot of lots) {
    if (!lot.isSellable || lot.releaseStatus !== "RELEASED") continue;
    if (lot.lotClass === "Unknown" || lot.lotClass === "Sample") continue;
    const key = lot.formulaCode || lot.lotCode;
    const cur = byFormula.get(key) || 0;
    byFormula.set(key, Math.round((cur + Math.max(0, lot.freeMl)) * 1000) / 1000);
  }
  return byFormula;
}

export interface ReserveOrderItemInput {
  productId: string;
  quantity: number;
  variantSize?: string | null;
}

/**
 * Recomputes dependent Product & Variant stock in DB strictly from remaining released lots,
 * packaging ceilings, and active reservations. Runs inside a caller transaction `tx`.
 */
export async function syncDependentProductStockInTx(
  tx: any,
  touchedProductIds?: string[]
): Promise<void> {
  if (!tx?.variantFormulaLink?.findMany || !tx?.physicalLot?.findMany) return;

  const links: any[] = await tx.variantFormulaLink.findMany({
    ...(touchedProductIds && touchedProductIds.length > 0
      ? { where: { productId: { in: touchedProductIds } } }
      : {}),
  });
  if (links.length === 0) return;

  const allLots: any[] = await tx.physicalLot.findMany();
  const packagingRows: any[] = (await tx.packagingSpec?.findMany?.()) || [];

  const lotMap = new Map<string, any>(allLots.map((l) => [l.lotCode, l]));
  const pkgMap = new Map<string, any>(packagingRows.map((p) => [p.code, p]));

  // Aggregate net sellable free ml (deducting crossDemandMl) and cross-blend reserve ml per formula code
  const freeByFormula = new Map<string, number>();
  const crossReserveByFormula = new Map<string, number>();
  for (const l of allLots) {
    if (!l.isSellable || l.releaseStatus !== "RELEASED") continue;
    if (l.lotClass === "Unknown" || l.lotClass === "Sample") continue;
    if (l.formulaCode) {
      freeByFormula.set(
        l.formulaCode,
        Math.round(((freeByFormula.get(l.formulaCode) || 0) + Math.max(0, l.freeMl)) * 1000) / 1000
      );
      crossReserveByFormula.set(
        l.formulaCode,
        Math.round(((crossReserveByFormula.get(l.formulaCode) || 0) + Math.max(0, l.crossDemandMl || 0)) * 1000) / 1000
      );
    }
  }

  // Group links by productId and batch-fetch existing products in one query (avoids WAN N+1 inside tx)
  const linksByProduct = new Map<string, any[]>();
  for (const lnk of links) {
    if (!linksByProduct.has(lnk.productId)) linksByProduct.set(lnk.productId, []);
    linksByProduct.get(lnk.productId)!.push(lnk);
  }

  const productIds = Array.from(linksByProduct.keys());
  const existingProducts: any[] = tx?.product?.findMany
    ? await tx.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, stock: true, supplierAvailable: true, wholesaleTiers: true },
      })
    : await Promise.all(
        productIds.map((pid) =>
          tx.product?.findUnique?.({
            where: { id: pid },
            select: { id: true, stock: true, supplierAvailable: true, wholesaleTiers: true },
          })
        )
      );
  const productById = new Map<string, any>(
    existingProducts.filter(Boolean).map((p) => [String(p.id), p])
  );

  for (const [productId, pLinks] of linksByProduct.entries()) {
    const prod = productById.get(String(productId));
    if (!prod) continue;

    const existingTiers = (prod.wholesaleTiers as Record<string, any>) || { tiers: [], variants: [] };
    const existingVars = Array.isArray(existingTiers.variants) ? existingTiers.variants : [];
    const linkBySize = new Map(pLinks.map((l) => [l.variantSize, l]));

    const nextVars = existingVars.map((v: any) => {
      const lnk = linkBySize.get(v.size);
      if (!lnk) return v;
      if (!lnk.isSellable || lnk.isPlanningOnly === true) {
        return { ...v, stock: 0, inStock: false };
      }
      let availMl = 0;
      if (lnk.lotCode) {
        const lot = lotMap.get(lnk.lotCode);
        if (lot && lot.isSellable && lot.releaseStatus === "RELEASED") {
          // Deduct cross-blend reservation on direct lots too so trial liquid is never oversold
          availMl = Math.max(0, (Number(lot.freeMl) || 0) - (Number(lot.crossDemandMl) || 0));
        }
      } else if (lnk.conversionSourceCode) {
        const srcFree = freeByFormula.get(lnk.conversionSourceCode) || 0;
        const srcCross = crossReserveByFormula.get(lnk.conversionSourceCode) || 0;
        availMl = Math.max(0, srcFree - srcCross) * (lnk.conversionMultiplier || 2.2);
      } else if (lnk.formulationCode) {
        const fFree = freeByFormula.get(lnk.formulationCode) || 0;
        const fCross = crossReserveByFormula.get(lnk.formulationCode) || 0;
        availMl = Math.max(0, fFree - fCross);
      }

      const pkg = lnk.packagingCode ? pkgMap.get(lnk.packagingCode) : null;
      const units = computeVariantPackCeiling({
        availableLiquidMl: availMl,
        packMl: lnk.requiredMlPerUnit,
        packagingCompleteSets: pkg?.completeSetsCount ?? null,
        lossMlPerRun: pkg?.lossMlPerRun ?? 0,
      });

      return {
        ...v,
        stock: units,
        inStock: units > 0,
      };
    });

    const totalProductUnits = nextVars.reduce(
      (maxU: number, nv: any) => (nv.inStock ? Math.max(maxU, Number(nv.stock) || 0) : maxU),
      0
    );
    const nextSupplierAvailable = nextVars.some((nv: any) => nv.inStock === true);

    await tx.product?.update?.({
      where: { id: productId },
      data: {
        stock: totalProductUnits,
        supplierAvailable: nextSupplierAvailable,
        wholesaleTiers: {
          ...existingTiers,
          variants: nextVars,
        },
      },
    });
  }
}

/**
 * Atomic Checkout Reservation Hook (v6 Final Architecture):
 * - Fetches ALL VariantFormulaLink rows for ordered productIds so missing mappings or
 *   planning-only/non-sellable variants can NEVER bypass stock restrictions.
 * - Atomically protects `crossDemandMl` inside PostgreSQL conditional updates so
 *   customer checkout can NEVER consume R&D cross-blend reservations.
 * - Records exact lot & packaging allocations in InventoryReservation + StockLedgerEntry.
 * - Synchronizes every dependent SKU sharing the same physical resources.
 */
export async function reserveInventoryForOrderInTx(
  tx: any,
  params: {
    orderId: string;
    items: ReserveOrderItemInput[];
    actorId?: string | null;
  }
): Promise<number> {
  if (!tx?.variantFormulaLink?.findMany) return 0;

  const productIds = Array.from(new Set(params.items.map((i) => String(i.productId))));
  // Fetch ALL links (including non-sellable / planning-only) to prevent bypass via missing mapping
  const allLinks: any[] = await tx.variantFormulaLink.findMany({
    where: { productId: { in: productIds } },
  });
  if (allLinks.length === 0) return 0;

  const managedProductIds = new Set<string>(allLinks.map((l) => String(l.productId)));
  const exactLinkMap = new Map<string, any>();
  const singleLinkFallback = new Map<string, any>();
  const countsByProduct = new Map<string, number>();

  for (const l of allLinks) {
    const pid = String(l.productId);
    const normSize = String(l.variantSize || "").trim().toLowerCase();
    exactLinkMap.set(`${pid}:::${normSize}`, l);
    countsByProduct.set(pid, (countsByProduct.get(pid) || 0) + 1);
  }
  for (const l of allLinks) {
    const pid = String(l.productId);
    if (countsByProduct.get(pid) === 1) {
      singleLinkFallback.set(pid, l);
    }
  }

  // Deterministic sorted order prevents concurrent deadlocks on shared lots/formulas
  const sortedItems = [...params.items].sort((a, b) =>
    `${a.productId}:${a.variantSize || ""}`.localeCompare(`${b.productId}:${b.variantSize || ""}`)
  );

  let createdReservations = 0;
  const touchedFormulasOrProducts = new Set<string>();

  for (const item of sortedItems) {
    const pid = String(item.productId);
    if (!managedProductIds.has(pid)) continue;

    const qty = Math.max(1, Number(item.quantity) || 1);
    const normSize = String(item.variantSize || "").trim().toLowerCase();
    // Require exact variant mapping for multi-variant managed SKUs (never silently bypass via DEFAULT)
    const lnk = exactLinkMap.get(`${pid}:::${normSize}`) || (!normSize ? singleLinkFallback.get(pid) : undefined);

    if (!lnk) {
      throw new InsufficientInventoryError(
        `Missing exact inventory variant mapping for product ${pid} (${item.variantSize || "unspecified"}).`
      );
    }
    if (lnk.isPlanningOnly === true) {
      throw new InsufficientInventoryError(
        `Product ${pid} (${lnk.variantSize}) is a planning-only formulation pending approval and QC release.`
      );
    }
    if (lnk.isSellable !== true) {
      throw new InsufficientInventoryError(
        `Product ${pid} (${lnk.variantSize}) is currently held and not eligible for direct checkout.`
      );
    }

    const neededOutputMl = Math.round(Number(lnk.requiredMlPerUnit) * qty * 1000) / 1000;

    if (lnk.lotCode) {
      // Read lot first (when findMany/findUnique available) to enforce crossDemandMl atomically
      let lotCrossDemand = 0;
      if (tx.physicalLot?.findUnique) {
        const lotRow = await tx.physicalLot.findUnique({
          where: { lotCode: lnk.lotCode },
          select: { lotCode: true, lotClass: true, releaseStatus: true, isSellable: true, freeMl: true, crossDemandMl: true },
        });
        if (!lotRow || !lotRow.isSellable || lotRow.releaseStatus !== "RELEASED") {
          throw new InsufficientInventoryError(`Lot ${lnk.lotCode} is not released for sale.`);
        }
        if (lotRow.lotClass === "Unknown" || lotRow.lotClass === "Sample") {
          throw new InsufficientInventoryError(`Lot ${lnk.lotCode} is excluded (${lotRow.lotClass}).`);
        }
        lotCrossDemand = Math.max(0, Number(lotRow.crossDemandMl) || 0);
      } else if (tx.physicalLot?.findMany) {
        const matched = await tx.physicalLot.findMany({ where: { lotCode: lnk.lotCode } });
        const lotRow = matched?.[0];
        if (lotRow) {
          lotCrossDemand = Math.max(0, Number(lotRow.crossDemandMl) || 0);
        }
      }

      const requiredGrossFreeMl = Math.round((neededOutputMl + lotCrossDemand) * 1000) / 1000;
      let reservedCount = 0;
      if (typeof tx.$executeRaw === "function") {
        // Atomic PostgreSQL predicate protects crossDemandMl even under concurrent admin edits!
        reservedCount = Number(
          await tx.$executeRaw`
            UPDATE "PhysicalLot"
            SET "freeMl" = "freeMl" - ${neededOutputMl},
                "reservedMl" = "reservedMl" + ${neededOutputMl},
                "updatedAt" = NOW()
            WHERE "lotCode" = ${lnk.lotCode}
              AND "isSellable" = true
              AND "releaseStatus" = 'RELEASED'
              AND "lotClass" NOT IN ('Unknown', 'Sample')
              AND ("freeMl" - "crossDemandMl") >= ${neededOutputMl}
          `
        );
      } else {
        const updated = await tx.physicalLot.updateMany({
          where: {
            lotCode: lnk.lotCode,
            isSellable: true,
            releaseStatus: "RELEASED",
            freeMl: { gte: requiredGrossFreeMl },
          },
          data: {
            freeMl: { decrement: neededOutputMl },
            reservedMl: { increment: neededOutputMl },
          },
        });
        reservedCount = updated.count;
      }
      if (reservedCount === 0) {
        throw new InsufficientInventoryError(
          `Insufficient released lot stock in ${lnk.lotCode} (respecting ${lotCrossDemand} ml cross-demand reserve).`
        );
      }

      await tx.inventoryReservation.create({
        data: {
          orderId: params.orderId,
          productId: pid,
          variantSize: lnk.variantSize,
          quantity: qty,
          allocationKind: "CUSTOMER_ORDER",
          lotCode: lnk.lotCode,
          amountReserved: neededOutputMl,
          unit: "ml",
          status: "ACTIVE",
        },
      });
      await tx.stockLedgerEntry.create({
        data: {
          targetType: "LOT",
          targetCode: lnk.lotCode,
          delta: -neededOutputMl,
          unit: "ml",
          reason: "ORDER_CHECKOUT_RESERVE",
          referenceId: params.orderId,
          actorId: params.actorId || null,
        },
      });
      createdReservations++;
      touchedFormulasOrProducts.add(lnk.formulationCode || lnk.lotCode);
    } else if (lnk.conversionSourceCode || lnk.formulationCode) {
      // Reed conversions draw shared Car liquid proportionally (/2.2); direct formulas draw 1:1 across released lots
      const targetFormula = lnk.conversionSourceCode || lnk.formulationCode;
      const isConversion = Boolean(lnk.conversionSourceCode);
      const mult = isConversion && lnk.conversionMultiplier && lnk.conversionMultiplier > 0 ? lnk.conversionMultiplier : 1;
      const neededSourceMl = Math.round((neededOutputMl / mult) * 1000) / 1000;

      const candidateLots: any[] = await tx.physicalLot.findMany({
        where: {
          formulaCode: targetFormula,
          isSellable: true,
          releaseStatus: "RELEASED",
          freeMl: { gt: 0 },
        },
        orderBy: { lotCode: "asc" },
      });

      // Pre-flight total net availability check avoids taking unnecessary row locks on doomed orders
      const totalUsableMl = candidateLots.reduce((sum, lot) => {
        if (lot.lotClass === "Unknown" || lot.lotClass === "Sample") return sum;
        return sum + Math.max(0, (Number(lot.freeMl) || 0) - Math.max(0, Number(lot.crossDemandMl) || 0));
      }, 0);
      if (totalUsableMl + 0.001 < neededSourceMl) {
        throw new InsufficientInventoryError(
          `Insufficient net ${targetFormula} liquid (after cross-demand reserves) to fulfill ${neededOutputMl} ml.`
        );
      }

      let remaining = neededSourceMl;
      for (const lot of candidateLots) {
        if (remaining <= 0) break;
        if (lot.lotClass === "Unknown" || lot.lotClass === "Sample") continue;
        const lotCrossDemand = Math.max(0, Number(lot.crossDemandMl) || 0);
        const usableFreeMl = Math.max(0, (Number(lot.freeMl) || 0) - lotCrossDemand);
        const take = Math.round(Math.min(remaining, usableFreeMl) * 1000) / 1000;
        if (take <= 0) continue;

        const requiredGrossFreeMl = Math.round((take + lotCrossDemand) * 1000) / 1000;
        let convUpdated = 0;
        if (typeof tx.$executeRaw === "function") {
          convUpdated = Number(
            await tx.$executeRaw`
              UPDATE "PhysicalLot"
              SET "freeMl" = "freeMl" - ${take},
                  "reservedMl" = "reservedMl" + ${take},
                  "updatedAt" = NOW()
              WHERE "lotCode" = ${lot.lotCode}
                AND "isSellable" = true
                AND "releaseStatus" = 'RELEASED'
                AND "lotClass" NOT IN ('Unknown', 'Sample')
                AND ("freeMl" - "crossDemandMl") >= ${take}
            `
          );
        } else {
          const upd = await tx.physicalLot.updateMany({
            where: {
              lotCode: lot.lotCode,
              isSellable: true,
              releaseStatus: "RELEASED",
              freeMl: { gte: requiredGrossFreeMl },
            },
            data: {
              freeMl: { decrement: take },
              reservedMl: { increment: take },
            },
          });
          convUpdated = upd.count;
        }
        if (convUpdated === 0) {
          throw new InsufficientInventoryError(
            `Concurrent stock reservation conflict on ${lot.lotCode}. Please retry.`
          );
        }

        await tx.inventoryReservation.create({
          data: {
            orderId: params.orderId,
            productId: pid,
            variantSize: lnk.variantSize,
            quantity: qty,
            allocationKind: isConversion ? "CONVERSION_ORDER" : "CUSTOMER_ORDER",
            lotCode: lot.lotCode,
            amountReserved: take,
            unit: "ml",
            status: "ACTIVE",
          },
        });
        await tx.stockLedgerEntry.create({
          data: {
            targetType: "LOT",
            targetCode: lot.lotCode,
            delta: -take,
            unit: "ml",
            reason: isConversion ? "REED_CONVERSION_RESERVE" : "ORDER_CHECKOUT_RESERVE",
            referenceId: params.orderId,
            actorId: params.actorId || null,
          },
        });
        createdReservations++;
        remaining = Math.round((remaining - take) * 1000) / 1000;
      }

      if (remaining > 0.001) {
        throw new InsufficientInventoryError(
          `Insufficient net ${targetFormula} liquid (after cross-demand reserves) to fulfill ${neededOutputMl} ml.`
        );
      }
      touchedFormulasOrProducts.add(targetFormula);
    }

    if (lnk.packagingCode && tx.packagingSpec?.updateMany) {
      const pkgUpd = await tx.packagingSpec.updateMany({
        where: {
          code: lnk.packagingCode,
          completeSetsCount: { gte: qty },
        },
        data: {
          completeSetsCount: { decrement: qty },
        },
      });
      if (pkgUpd.count === 0) {
        throw new InsufficientInventoryError(
          `Insufficient packaging sets in ${lnk.packagingCode} for order.`
        );
      }
      await tx.inventoryReservation.create({
        data: {
          orderId: params.orderId,
          productId: pid,
          variantSize: lnk.variantSize,
          quantity: qty,
          allocationKind: "PACKAGING",
          packagingCode: lnk.packagingCode,
          amountReserved: qty,
          unit: "pcs",
          status: "ACTIVE",
        },
      });
      await tx.stockLedgerEntry.create({
        data: {
          targetType: "PACKAGING",
          targetCode: lnk.packagingCode,
          delta: -qty,
          unit: "pcs",
          reason: "ORDER_PACKAGING_RESERVE",
          referenceId: params.orderId,
          actorId: params.actorId || null,
        },
      });
    }
  }

  if (createdReservations > 0) {
    const touchedPkgCodes = Array.from(
      new Set(allLinks.map((l) => l.packagingCode).filter(Boolean))
    );
    const touchedLotCodes = Array.from(
      new Set(allLinks.map((l) => l.lotCode).filter(Boolean))
    );
    const allRelatedLinks: any[] = await tx.variantFormulaLink.findMany({
      where: {
        OR: [
          { formulationCode: { in: Array.from(touchedFormulasOrProducts) } },
          { conversionSourceCode: { in: Array.from(touchedFormulasOrProducts) } },
          ...(touchedLotCodes.length > 0 ? [{ lotCode: { in: touchedLotCodes } }] : []),
          ...(touchedPkgCodes.length > 0 ? [{ packagingCode: { in: touchedPkgCodes } }] : []),
        ],
      },
      select: { productId: true },
    });
    const dependentProductIds = Array.from(new Set(allRelatedLinks.map((x) => x.productId)));
    await syncDependentProductStockInTx(tx, dependentProductIds);
  }

  return createdReservations;
}

/**
 * Compensating release when an order expires or is cancelled.
 * Idempotent: releases ONLY ACTIVE reservations for `orderId` and restores dependent products.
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

  const touchedProductIds = new Set<string>();
  const restoredPkgKeys = new Set<string>();

  for (const res of activeReservations) {
    const claimed = await tx.inventoryReservation.updateMany({
      where: { id: res.id, status: "ACTIVE" },
      data: { status: "RELEASED" },
    });
    if (claimed.count === 0) continue;

    touchedProductIds.add(res.productId);

    if (res.allocationKind === "PACKAGING" && res.packagingCode && tx.packagingSpec?.updateMany) {
      // Exact packaging allocation record -> restore exactly once
      const restoreQty = Math.max(0, Number(res.amountReserved) || res.quantity);
      await tx.packagingSpec.updateMany({
        where: { code: res.packagingCode },
        data: { completeSetsCount: { increment: restoreQty } },
      });
      await tx.stockLedgerEntry.create({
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
      continue;
    }

    if (res.lotCode && tx.physicalLot?.updateMany) {
      await tx.physicalLot.updateMany({
        where: { lotCode: res.lotCode },
        data: {
          freeMl: { increment: res.amountReserved },
          reservedMl: { decrement: res.amountReserved },
        },
      });
      await tx.stockLedgerEntry.create({
        data: {
          targetType: "LOT",
          targetCode: res.lotCode,
          delta: res.amountReserved,
          unit: res.unit || "ml",
          reason: params.reason || "ORDER_RESERVATION_RELEASED",
          referenceId: params.orderId,
          actorId: params.actorId || null,
        },
      });
    }

    // Backward-compatible legacy fallback only when no dedicated PACKAGING reservation exists
    const hasDedicatedPkgRes = activeReservations.some(
      (x) =>
        x.allocationKind === "PACKAGING" &&
        x.productId === res.productId &&
        x.variantSize === res.variantSize
    );
    const pkgKey = `${res.productId}:::${res.variantSize || ""}`;
    if (!hasDedicatedPkgRes && !restoredPkgKeys.has(pkgKey) && res.variantSize) {
      restoredPkgKeys.add(pkgKey);
      const lnk = await tx.variantFormulaLink.findFirst({
        where: { productId: res.productId, variantSize: res.variantSize },
      });
      if (lnk?.packagingCode && tx.packagingSpec?.updateMany) {
        // Guard against fabricating packaging stock: verify ORDER_PACKAGING_RESERVE exists when queryable
        const pkgLedger = tx.stockLedgerEntry?.findFirst
          ? await tx.stockLedgerEntry.findFirst({
              where: {
                targetType: "PACKAGING",
                targetCode: lnk.packagingCode,
                referenceId: params.orderId,
                reason: "ORDER_PACKAGING_RESERVE",
              },
              select: { id: true, delta: true },
            })
          : { id: "legacy-mock", delta: -res.quantity };

        if (pkgLedger) {
          const restoreQty = Math.max(0, Math.abs(Number(pkgLedger.delta) || res.quantity));
          await tx.packagingSpec.updateMany({
            where: { code: lnk.packagingCode },
            data: { completeSetsCount: { increment: restoreQty } },
          });
          await tx.stockLedgerEntry.create({
            data: {
              targetType: "PACKAGING",
              targetCode: lnk.packagingCode,
              delta: restoreQty,
              unit: "pcs",
              reason: params.reason || "ORDER_PACKAGING_RELEASED",
              referenceId: params.orderId,
              actorId: params.actorId || null,
            },
          });
        }
      }
    }
  }

  if (touchedProductIds.size > 0) {
    const prodLinks: any[] = await tx.variantFormulaLink.findMany({
      where: { productId: { in: Array.from(touchedProductIds) } },
    });
    const keys = Array.from(
      new Set(
        prodLinks.flatMap((l) => [l.formulationCode, l.conversionSourceCode].filter(Boolean))
      )
    );
    const lotCodes = Array.from(new Set(prodLinks.map((l) => l.lotCode).filter(Boolean)));
    const pkgCodes = Array.from(new Set(prodLinks.map((l) => l.packagingCode).filter(Boolean)));
    const allDependents: any[] = await tx.variantFormulaLink.findMany({
      where: {
        OR: [
          { productId: { in: Array.from(touchedProductIds) } },
          ...(keys.length > 0
            ? [{ formulationCode: { in: keys } }, { conversionSourceCode: { in: keys } }]
            : []),
          ...(lotCodes.length > 0 ? [{ lotCode: { in: lotCodes } }] : []),
          ...(pkgCodes.length > 0 ? [{ packagingCode: { in: pkgCodes } }] : []),
        ],
      },
      select: { productId: true },
    });
    await syncDependentProductStockInTx(
      tx,
      Array.from(new Set(allDependents.map((d) => d.productId)))
    );
  }

  return activeReservations.filter((r) => r.allocationKind !== "PACKAGING").length;
}

export interface FeasibilitySummary {
  code: string;
  commercialName: string;
  status: string;
  maxWholeBatches: number;
  bottleneckClass: string | null;
  feasibleForPilot: boolean;
  /** Strictly server-side: never serialize raw BOM ratios or unit costs into public storefront DTOs. */
  isApprovedForCommercialSale: boolean;
}

/**
 * Central BOM-based feasibility calculator (server-side only).
 * Automatically identifies feasible trial / made-to-order formulations from real raw materials
 * without exposing proprietary ratios or creating fake sellable stock.
 */
export function computeFeasibleFormulations(params: {
  formulations: Array<{
    code: string;
    commercialName: string;
    status: string;
    components: BomComponentInput[];
  }>;
  materials: MaterialRecord[];
}): FeasibilitySummary[] {
  const matMap = new Map<string, MaterialRecord>();
  for (const m of params.materials) {
    matMap.set(m.id, m);
    matMap.set(m.name.trim().toLowerCase(), m);
  }

  return params.formulations.map((f) => {
    const cap = computeFormulationCapacity(f.components, matMap);
    const isApproved = f.status === "ACTIVE" || f.status === "RELEASED";
    return {
      code: f.code,
      commercialName: f.commercialName,
      status: f.status,
      maxWholeBatches: cap.maxWholeBatches,
      bottleneckClass: cap.bottleneckMaterial,
      feasibleForPilot: cap.maxWholeBatches >= 1,
      isApprovedForCommercialSale: isApproved && cap.maxWholeBatches >= 1,
    };
  });
}

export interface ProcurementUnlockItem {
  materialName: string;
  materialId: string | null;
  currentUsableG: number;
  blockedFormulationCount: number;
  /** Number of formulations for which this is the SOLE missing/short raw oil (immediate unlock!). */
  soleBlockerUnlockCount: number;
  totalDeficitGForOneBatchEach: number;
  blockedFormulationCodes: string[];
  soleUnlockCodes: string[];
}

/**
 * Ranks missing or short raw materials by how many additional formulations they unlock.
 * Replenishable carriers are tracked distinctly and never fabricate infinite stock when explicitly 0.
 */
export function computeProcurementUnlockReport(params: {
  formulations: Array<{
    code: string;
    commercialName: string;
    status: string;
    components: BomComponentInput[];
  }>;
  materials: MaterialRecord[];
}): ProcurementUnlockItem[] {
  const matMap = new Map<string, MaterialRecord>();
  for (const m of params.materials) {
    matMap.set(m.id, m);
    matMap.set(m.name.trim().toLowerCase(), m);
  }

  const agg = new Map<
    string,
    {
      materialName: string;
      materialId: string | null;
      currentUsableG: number;
      blocked: Set<string>;
      sole: Set<string>;
      deficitG: number;
    }
  >();

  for (const f of params.formulations) {
    const missingForOneBatch: Array<{ key: string; name: string; id: string | null; usable: number; deficit: number }> = [];
    for (const c of f.components) {
      const reqG = Math.max(0, Number(c.gramsPerBatch) || 0);
      if (reqG <= 0) continue;
      const mat =
        (c.materialId ? matMap.get(c.materialId) : undefined) ||
        matMap.get(c.materialName.trim().toLowerCase());
      const isRunningCarrier =
        mat?.isRunning === true ||
        ["dpg", "fco", "alcohol", "ethanol"].includes(c.materialName.trim().toLowerCase());
      if (isRunningCarrier) continue;
      const usable = mat ? Math.max(0, mat.freeQuantity - mat.reservedQuantity - mat.safetyBuffer) : 0;
      if (usable + 1e-6 < reqG) {
        missingForOneBatch.push({
          key: mat?.id || c.materialName.trim().toLowerCase(),
          name: mat?.name || c.materialName.trim(),
          id: mat?.id || c.materialId || null,
          usable: Math.round(usable * 100) / 100,
          deficit: Math.round((reqG - usable) * 100) / 100,
        });
      }
    }

    for (const item of missingForOneBatch) {
      let row = agg.get(item.key);
      if (!row) {
        row = {
          materialName: item.name,
          materialId: item.id,
          currentUsableG: item.usable,
          blocked: new Set<string>(),
          sole: new Set<string>(),
          deficitG: 0,
        };
        agg.set(item.key, row);
      }
      row.blocked.add(f.code);
      if (missingForOneBatch.length === 1) {
        row.sole.add(f.code);
      }
      row.deficitG = Math.round((row.deficitG + item.deficit) * 100) / 100;
    }
  }

  return Array.from(agg.values())
    .map((r) => ({
      materialName: r.materialName,
      materialId: r.materialId,
      currentUsableG: r.currentUsableG,
      blockedFormulationCount: r.blocked.size,
      soleBlockerUnlockCount: r.sole.size,
      totalDeficitGForOneBatchEach: r.deficitG,
      blockedFormulationCodes: Array.from(r.blocked).sort(),
      soleUnlockCodes: Array.from(r.sole).sort(),
    }))
    .sort(
      (a, b) =>
        b.soleBlockerUnlockCount - a.soleBlockerUnlockCount ||
        b.blockedFormulationCount - a.blockedFormulationCount ||
        a.materialName.localeCompare(b.materialName)
    );
}
