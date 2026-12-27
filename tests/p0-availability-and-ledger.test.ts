import { describe, expect, it } from "vitest";
import { resolveAvailabilityMeta } from "@/lib/availability";
import { computeCatalogFacets, normalizeProduct } from "@/lib/product-filters";
import {
  computeFormulationCapacity,
  InsufficientInventoryError,
  releaseInventoryForOrderInTx,
  reserveInventoryForOrderInTx,
  syncDependentProductStockInTx,
} from "@/lib/inventory-ledger";

describe("P0 Availability States & Inventory Ledger Hardening", () => {
  it("distinguishes all 5 truthful availability states without conflating QC hold or quotes with OOS", () => {
    // 1. In stock
    const inStock = resolveAvailabilityMeta({
      id: "8047",
      category: "Perfume Bases",
      stock: 500,
      inStock: true,
      price: 149,
    });
    expect(inStock.status).toBe("IN_STOCK");
    expect(inStock.isPurchasable).toBe(true);
    expect(inStock.schemaAvailability).toBe("https://schema.org/InStock");

    // 2. Temporarily unavailable (QC Hold on readymade base with physical batch)
    const qcHold = resolveAvailabilityMeta({
      id: "8080",
      category: "Car Diffuser Bases",
      stock: 0,
      inStock: false,
      price: 450,
    });
    expect(qcHold.status).toBe("TEMPORARILY_UNAVAILABLE");
    expect(qcHold.isPurchasable).toBe(false);
    expect(qcHold.label).toContain("QC Hold");
    expect(qcHold.isQuoteFlow).toBe(true);

    // 3. Made to order
    const mto = resolveAvailabilityMeta({
      id: "mto-1",
      category: "Perfume Bases",
      stock: 0,
      inStock: false,
      price: 450,
      hasApprovedFormulation: true,
    });
    expect(mto.status).toBe("MADE_TO_ORDER");
    expect(mto.isPurchasable).toBe(false);
    expect(mto.schemaAvailability).toBe("https://schema.org/BackOrder");

    // 4. Available on quotation
    const quote = resolveAvailabilityMeta({
      id: "2782",
      category: "Perfume Bases",
      stock: 0,
      inStock: false,
      isQuoteOnly: true,
      price: 69,
    });
    expect(quote.status).toBe("QUOTE_ONLY");
    expect(quote.label).toBe("Available on Quotation");
    expect(quote.isPurchasable).toBe(false);

    // 5. Genuinely out of stock
    const oos = resolveAvailabilityMeta({
      id: "mould-999",
      category: "Candle & Pillar Moulds",
      stock: 0,
      inStock: false,
      isQuoteOnly: false,
      price: 299,
    });
    expect(oos.status).toBe("OUT_OF_STOCK");
    expect(oos.label).toBe("Out of Stock");
    expect(oos.schemaAvailability).toBe("https://schema.org/OutOfStock");
  });

  it("deducts crossDemandMl on direct lots in syncDependentProductStockInTx", async () => {
    const state: any = {
      lot: {
        lotCode: "INV-010",
        lotClass: "Attar / blend",
        formulaCode: "ATT-08",
        freeMl: 100,
        crossDemandMl: 23,
        releaseStatus: "RELEASED",
        isSellable: true,
      },
      product: {
        id: "8102",
        stock: 0,
        supplierAvailable: false,
        wholesaleTiers: {
          tiers: [],
          variants: [
            { size: "50 ml", price: 300, inStock: false, stock: 0 },
            { size: "100 ml", price: 520, inStock: false, stock: 0 },
          ],
        },
      },
    };

    const tx: any = {
      variantFormulaLink: {
        findMany: async () => [
          { productId: "8102", variantSize: "50 ml", lotCode: "INV-010", formulationCode: "ATT-08", requiredMlPerUnit: 50, isSellable: true },
          { productId: "8102", variantSize: "100 ml", lotCode: "INV-010", formulationCode: "ATT-08", requiredMlPerUnit: 100, isSellable: true },
        ],
      },
      physicalLot: { findMany: async () => [state.lot] },
      packagingSpec: { findMany: async () => [] },
      product: {
        findMany: async () => [state.product],
        update: async ({ data }: any) => {
          state.product = { ...state.product, ...data };
        },
      },
    };

    await syncDependentProductStockInTx(tx, ["8102"]);
    // Net available = 100 - 23 = 77 ml -> 1 x 50 ml, 0 x 100 ml!
    expect(state.product.wholesaleTiers.variants[0].stock).toBe(1);
    expect(state.product.wholesaleTiers.variants[1].stock).toBe(0);
    expect(state.product.stock).toBe(1);
  });

  it("throws InsufficientInventoryError on packaging shortage and never fabricates packaging stock on release", async () => {
    const state = {
      lots: [{ lotCode: "INV-001", lotClass: "Car", formulaCode: "CAR-01", freeMl: 200, reservedMl: 0, releaseStatus: "RELEASED", isSellable: true }],
      packaging: [{ code: "PKG-CAR-100", completeSetsCount: 0, lossMlPerRun: 0 }],
      ledger: [] as any[],
      reservations: [{ id: "res-1", orderId: "ord-nopkg", productId: "8080", variantSize: "100 ml", quantity: 1, lotCode: "INV-001", amountReserved: 100, unit: "ml", status: "ACTIVE", createdAt: new Date() }],
    };

    const tx: any = {
      variantFormulaLink: {
        findMany: async () => [{ productId: "8080", variantSize: "100 ml", lotCode: "INV-001", formulationCode: "CAR-01", packagingCode: "PKG-CAR-100", requiredMlPerUnit: 100, isSellable: true }],
        findFirst: async () => ({ productId: "8080", variantSize: "100 ml", packagingCode: "PKG-CAR-100" }),
      },
      physicalLot: {
        findMany: async () => state.lots,
        updateMany: async ({ data }: any) => {
          if (data.freeMl?.decrement) state.lots[0].freeMl -= data.freeMl.decrement;
          if (data.freeMl?.increment) state.lots[0].freeMl += data.freeMl.increment;
          return { count: 1 };
        },
      },
      packagingSpec: {
        findMany: async () => state.packaging,
        updateMany: async ({ where, data }: any) => {
          if (where.completeSetsCount?.gte !== undefined && state.packaging[0].completeSetsCount < where.completeSetsCount.gte) {
            return { count: 0 };
          }
          if (data.completeSetsCount?.increment) state.packaging[0].completeSetsCount += data.completeSetsCount.increment;
          return { count: 1 };
        },
      },
      product: {
        findMany: async () => [],
        update: async () => ({}),
      },
      inventoryReservation: {
        create: async ({ data }: any) => data,
        findMany: async () => state.reservations.filter((r) => r.status === "ACTIVE"),
        updateMany: async ({ where, data }: any) => {
          const r = state.reservations.find((x) => x.id === where.id && x.status === where.status);
          if (!r) return { count: 0 };
          Object.assign(r, data);
          return { count: 1 };
        },
      },
      stockLedgerEntry: {
        create: async ({ data }: any) => { state.ledger.push(data); return data; },
        findFirst: async ({ where }: any) => state.ledger.find((e) => e.referenceId === where.referenceId && e.reason === where.reason) || null,
      },
    };

    await expect(
      reserveInventoryForOrderInTx(tx, {
        orderId: "ord-fail",
        items: [{ productId: "8080", quantity: 1, variantSize: "100 ml" }],
      })
    ).rejects.toBeInstanceOf(InsufficientInventoryError);

    // Releasing ord-nopkg with NO ORDER_PACKAGING_RESERVE ledger entry must NOT increment packaging from 0 -> 1
    await releaseInventoryForOrderInTx(tx, { orderId: "ord-nopkg" });
    expect(state.packaging[0].completeSetsCount).toBe(0);
  });

  it("caches facets per catalog array reference in WeakMap and refreshes cleanly on a new array", () => {
    const catA = [
      normalizeProduct({ id: "8047", name: "Attar Base", category: "Perfume Bases", price: 149, inStock: true }),
      normalizeProduct({ id: "8080", name: "Car Base", category: "Car Diffuser Bases", price: 450, inStock: false }),
    ];
    const f1 = computeCatalogFacets(catA, {});
    const f2 = computeCatalogFacets(catA, {});
    expect(f1).toBe(f2); // exact WeakMap hit
    expect(f1.categories["Perfume Bases"]).toBe(1);

    // Simulating invalidation (catalog.ts allocates a fresh mergedCatalog array)
    const catB = [...catA, normalizeProduct({ id: "617", name: "DPG", category: "Perfume Bases", price: 109, inStock: true })];
    const f3 = computeCatalogFacets(catB, {});
    expect(f3).not.toBe(f1);
    expect(f3.categories["Perfume Bases"]).toBe(2);
  });

  it("tracks finite replenishable stock and replenishment alerts for running carriers instead of Infinity", () => {
    const rawOil = {
      id: "mat-oil",
      name: "Oud Accord",
      materialType: "OIL",
      stockUnit: "g",
      isRunning: false,
      freeQuantity: 300,
      reservedQuantity: 0,
      safetyBuffer: 0,
    };

    const lowCarrier = {
      id: "mat-dpg",
      name: "DPG",
      materialType: "CARRIER",
      stockUnit: "g",
      isRunning: true,
      freeQuantity: 500,
      reservedQuantity: 100,
      safetyBuffer: 50,
    };

    const matMapLow = new Map([
      ["mat-oil", rawOil],
      ["oud accord", rawOil],
      ["mat-dpg", lowCarrier],
      ["dpg", lowCarrier],
    ]);

    const lowCap = computeFormulationCapacity(
      [
        { materialId: "mat-oil", materialName: "Oud Accord", gramsPerBatch: 100 },
        { materialId: "mat-dpg", materialName: "DPG", gramsPerBatch: 400 },
      ],
      matMapLow
    );

    const lowEntry = lowCap.ingredientBreakdown.find((c) => c.materialName === "DPG");
    expect(lowEntry).toBeDefined();
    expect(Number.isFinite(lowEntry!.usableFreeG)).toBe(true);
    expect(lowEntry!.usableFreeG).toBe(350);
    expect(lowEntry!.possibleBatches).toBeNull();
    expect(lowEntry!.needsReplenishment).toBe(true);
    expect(lowCap.maxWholeBatches).toBe(3);

    const healthyCarrier = { ...lowCarrier, freeQuantity: 500, reservedQuantity: 0, safetyBuffer: 50 };
    const matMapHealthy = new Map([
      ["mat-oil", rawOil],
      ["oud accord", rawOil],
      ["mat-dpg", healthyCarrier],
      ["dpg", healthyCarrier],
    ]);

    const healthyCap = computeFormulationCapacity(
      [
        { materialId: "mat-oil", materialName: "Oud Accord", gramsPerBatch: 100 },
        { materialId: "mat-dpg", materialName: "DPG", gramsPerBatch: 400 },
      ],
      matMapHealthy
    );

    const healthyEntry = healthyCap.ingredientBreakdown.find((c) => c.materialName === "DPG");
    expect(healthyEntry!.usableFreeG).toBe(450);
    expect(healthyEntry!.needsReplenishment).toBe(false);
  });
});
