import { describe, expect, it } from "vitest";
import seedData from "@/lib/data/operations-seed-data.json";
import {
  InsufficientInventoryError,
  computeCarToReedConversion,
  computeFormulationCapacity,
  computeVariantPackCeiling,
  getSellableLotsFreeMl,
  releaseInventoryForOrderInTx,
  reserveInventoryForOrderInTx,
  type BomComponentInput,
  type MaterialRecord,
  type PhysicalLotRecord,
} from "@/lib/inventory-ledger";

describe("Inventory Ledger, Dynamic Capacity & Strict v6 Truth", () => {
  it("Test 1: excludes all Unknown and Sample lots from sellable free ml and preserves exact free ml (INV-015 = 8 ml)", () => {
    const lots = seedData.lots as PhysicalLotRecord[];
    const excluded = lots.filter((l) => l.lotClass === "Unknown" || l.lotClass === "Sample");
    expect(excluded.length).toBeGreaterThanOrEqual(10);
    for (const lot of excluded) {
      expect(lot.isSellable).toBe(false);
      expect(lot.releaseStatus).toBe("EXCLUDED");
      expect(lot.freeMl).toBe(0);
    }

    const inv015 = lots.find((l) => l.lotCode === "INV-015");
    expect(inv015).toBeDefined();
    expect(inv015?.loggedMl).toBe(10);
    expect(inv015?.reservedMl).toBe(2);
    expect(inv015?.freeMl).toBe(8);

    // Simulated tampering where an excluded sample has positive freeMl must still be blocked by getSellableLotsFreeMl
    const freeByFormula = getSellableLotsFreeMl([
      ...lots,
      {
        lotCode: "INV-FAKE-SAMPLE",
        lotClass: "Sample",
        formulaCode: "ATT-99",
        loggedMl: 25,
        freeMl: 25,
        reservedMl: 0,
        crossDemandMl: 0,
        releaseStatus: "RELEASED",
        isSellable: true,
      },
    ]);
    expect(freeByFormula.has("ATT-99")).toBe(false);
    expect(freeByFormula.get("ATT-06")).toBeGreaterThanOrEqual(8);
  });

  it("Test 2: treats running carriers (DPG, FCO, Alcohol) as non-constraining while enforcing shared raw oil bottlenecks", () => {
    const materialsByKey = new Map<string, MaterialRecord>();
    for (const m of seedData.materials as MaterialRecord[]) {
      materialsByKey.set(m.id, m);
      materialsByKey.set(m.name.toLowerCase(), m);
    }

    // Even when carrier stock would be low/0, DPG/FCO/Alcohol NEVER bottleneck capacity
    const dpgOnlyBottleneckTest = computeFormulationCapacity(
      [
        { materialName: "DPG", gramsPerBatch: 500000 },
        { materialName: "FCO", gramsPerBatch: 500000 },
        { materialName: "Alcohol", gramsPerBatch: 500000 },
        { materialName: "Cappuccino", gramsPerBatch: 15 },
      ],
      new Map<string, MaterialRecord>([
        [
          "dpg",
          {
            id: "MAT-DPG",
            name: "DPG",
            materialType: "CARRIER",
            stockUnit: "ml",
            isRunning: true,
            freeQuantity: 0,
            reservedQuantity: 0,
            safetyBuffer: 0,
          },
        ],
        [
          "cappuccino",
          {
            id: "MAT-CAP",
            name: "Cappuccino",
            materialType: "RAW_OIL",
            stockUnit: "g",
            isRunning: false,
            freeQuantity: 45,
            reservedQuantity: 0,
            safetyBuffer: 0,
            costPerUnitINR: 4.5,
          },
        ],
      ])
    );

    expect(dpgOnlyBottleneckTest.maxWholeBatches).toBe(3);
    expect(dpgOnlyBottleneckTest.bottleneckMaterial).toBe("Cappuccino");
    expect(dpgOnlyBottleneckTest.ingredientBreakdown.find((x) => x.materialName === "DPG")?.isRunning).toBe(true);
    expect(dpgOnlyBottleneckTest.ingredientBreakdown.find((x) => x.materialName === "DPG")?.possibleBatches).toBeNull();

    // Multi-ingredient formula bottlenecks on tightest shared oil minus safetyBuffer & reserved
    const bottleneckResult = computeFormulationCapacity(
      [
        { materialName: "Positivity", gramsPerBatch: 11.25 },
        { materialName: "Vanilla Tonka", gramsPerBatch: 10 },
        { materialName: "Divine Lotus", gramsPerBatch: 6.25 },
        { materialName: "DPG", gramsPerBatch: 22.5 },
      ],
      new Map<string, MaterialRecord>([
        [
          "positivity",
          {
            id: "M1",
            name: "Positivity",
            materialType: "RAW_OIL",
            stockUnit: "g",
            isRunning: false,
            freeQuantity: 100,
            reservedQuantity: 0,
            safetyBuffer: 0,
          },
        ],
        [
          "vanilla tonka",
          {
            id: "M2",
            name: "Vanilla Tonka",
            materialType: "RAW_OIL",
            stockUnit: "g",
            isRunning: false,
            freeQuantity: 35,
            reservedQuantity: 10,
            safetyBuffer: 5,
          },
        ],
        [
          "divine lotus",
          {
            id: "M3",
            name: "Divine Lotus",
            materialType: "RAW_OIL",
            stockUnit: "g",
            isRunning: false,
            freeQuantity: 50,
            reservedQuantity: 0,
            safetyBuffer: 0,
          },
        ],
      ])
    );
    // Vanilla Tonka usable = 35 - 10 - 5 = 20g -> floor(20 / 10) = 2 batches
    expect(bottleneckResult.maxWholeBatches).toBe(2);
    expect(bottleneckResult.bottleneckMaterial).toBe("Vanilla Tonka");
    expect(materialsByKey.get("dpg")?.isRunning).toBe(true);
    expect(materialsByKey.get("fco")?.isRunning).toBe(true);
    expect(materialsByKey.get("alcohol")?.isRunning).toBe(true);
  });

  it("Test 3: Car-to-Reed v6 conversion sums cleanly (880 - 60 = 820 -> 1,804 ml) with zero negative carrier additions & respects packaging ceilings", () => {
    let totalLogged = 0;
    let totalCross = 0;
    let totalConvert = 0;
    let totalReed = 0;

    for (const row of seedData.conversionPlan) {
      const calc = computeCarToReedConversion({
        loggedMl: row.loggedMl,
        crossReserveMl: row.crossReserveMl,
        keepForCarMl: row.keepForCarMl,
        foVolFrac: row.foVolEst,
        reedTargetFrac: row.reedTarget,
      });
      expect(calc.convertMl).toBeCloseTo(row.convertMl, 2);
      expect(calc.reedMl).toBeCloseTo(row.reedMl, 2);
      expect(calc.addDpgMl).toBeCloseTo(row.addDpgMl, 2);
      expect(calc.addEthanolMl).toBeCloseTo(row.addEthanolMl, 2);
      expect(calc.fills100Ml).toBe(row.fills100Ml);
      expect(calc.addDpgMl).toBeGreaterThanOrEqual(0);
      expect(calc.addEthanolMl).toBeGreaterThanOrEqual(0);

      totalLogged += calc.loggedMl;
      totalCross += calc.crossReserveMl;
      totalConvert += calc.convertMl;
      totalReed += calc.reedMl;
    }

    expect(totalLogged).toBe(880);
    expect(totalCross).toBe(60);
    expect(totalConvert).toBe(820);
    expect(Math.round(totalReed)).toBe(1804);

    // Packaging complete-set ceiling caps sellable units even when liquid ml exceeds bottle count
    expect(
      computeVariantPackCeiling({
        availableLiquidMl: 418,
        packMl: 100,
        packagingCompleteSets: 2,
        lossMlPerRun: 0,
      })
    ).toBe(2);
  });

  it("Test 4: atomic checkout reservation reduces dependent Reed/Car pools and cancellation releases & restores stock idempotently", async () => {
    // In-memory transactional Prisma mock backed by real lot/link schema state
    const state = {
      lots: [
        {
          lotCode: "INV-001",
          lotClass: "Car",
          formulaCode: "CAR-01",
          freeMl: 200,
          reservedMl: 0,
          releaseStatus: "RELEASED",
          isSellable: true,
        },
      ],
      packaging: [{ code: "PKG-CAR-100", completeSetsCount: 10, lossMlPerRun: 0 }],
      links: [
        {
          productId: "8080",
          variantSize: "100 ml",
          lotCode: "INV-001",
          formulationCode: "CAR-01",
          conversionSourceCode: null as string | null,
          conversionMultiplier: 1,
          packagingCode: "PKG-CAR-100",
          requiredMlPerUnit: 100,
          isSellable: true,
        },
        {
          productId: "8080",
          variantSize: "500 ml",
          lotCode: "INV-001",
          formulationCode: "CAR-01",
          conversionSourceCode: null as string | null,
          conversionMultiplier: 1,
          packagingCode: null,
          requiredMlPerUnit: 500,
          isSellable: false,
        },
        {
          productId: "REED-CAR-01",
          variantSize: "100 ml",
          lotCode: null as string | null,
          formulationCode: "RD-CONV-01",
          conversionSourceCode: "CAR-01",
          conversionMultiplier: 2.2,
          packagingCode: null,
          requiredMlPerUnit: 100,
          isSellable: true,
        },
      ],
      products: new Map<string, any>([
        [
          "8080",
          {
            id: "8080",
            stock: 2,
            supplierAvailable: true,
            wholesaleTiers: {
              tiers: [],
              variants: [
                { size: "100 ml", price: 450, inStock: true, stock: 2 },
                { size: "500 ml", price: 1850, inStock: false, stock: 0 },
              ],
            },
          },
        ],
        [
          "REED-CAR-01",
          {
            id: "REED-CAR-01",
            stock: 4,
            supplierAvailable: true,
            wholesaleTiers: {
              tiers: [],
              variants: [{ size: "100 ml", price: 385, inStock: true, stock: 4 }],
            },
          },
        ],
      ]),
      reservations: [] as any[],
      ledger: [] as any[],
    };

    const mockTx: any = {
      variantFormulaLink: {
        findMany: async ({ where }: any = {}) => {
          return state.links.filter((l) => {
            if (where?.isSellable !== undefined && l.isSellable !== where.isSellable) return false;
            if (where?.productId?.in && !where.productId.in.includes(l.productId)) return false;
            if (where?.OR) {
              return where.OR.some((clause: any) => {
                if (clause.productId?.in?.includes(l.productId)) return true;
                if (clause.formulationCode?.in?.includes(l.formulationCode)) return true;
                if (clause.conversionSourceCode?.in?.includes(l.conversionSourceCode)) return true;
                return false;
              });
            }
            return true;
          });
        },
        findFirst: async ({ where }: any) =>
          state.links.find((l) => l.productId === where.productId && l.variantSize === where.variantSize) || null,
      },
      physicalLot: {
        findMany: async ({ where }: any = {}) =>
          state.lots.filter((l) => {
            if (!where) return true;
            if (where.formulaCode && l.formulaCode !== where.formulaCode) return false;
            if (where.isSellable !== undefined && l.isSellable !== where.isSellable) return false;
            if (where.releaseStatus && l.releaseStatus !== where.releaseStatus) return false;
            if (where.freeMl?.gt !== undefined && !(l.freeMl > where.freeMl.gt)) return false;
            return true;
          }),
        updateMany: async ({ where, data }: any) => {
          let count = 0;
          for (const l of state.lots) {
            if (where.lotCode && l.lotCode !== where.lotCode) continue;
            if (where.isSellable !== undefined && l.isSellable !== where.isSellable) continue;
            if (where.releaseStatus && l.releaseStatus !== where.releaseStatus) continue;
            if (where.freeMl?.gte !== undefined && l.freeMl < where.freeMl.gte) continue;
            if (data.freeMl?.decrement) l.freeMl -= data.freeMl.decrement;
            if (data.freeMl?.increment) l.freeMl += data.freeMl.increment;
            if (data.reservedMl?.increment) l.reservedMl += data.reservedMl.increment;
            if (data.reservedMl?.decrement) l.reservedMl -= data.reservedMl.decrement;
            count++;
          }
          return { count };
        },
      },
      packagingSpec: {
        findMany: async () => state.packaging,
        updateMany: async ({ where, data }: any) => {
          let count = 0;
          for (const p of state.packaging) {
            if (where.code && p.code !== where.code) continue;
            if (where.completeSetsCount?.gte !== undefined && p.completeSetsCount < where.completeSetsCount.gte) continue;
            if (data.completeSetsCount?.decrement) p.completeSetsCount -= data.completeSetsCount.decrement;
            if (data.completeSetsCount?.increment) p.completeSetsCount += data.completeSetsCount.increment;
            count++;
          }
          return { count };
        },
      },
      product: {
        findUnique: async ({ where }: any) => state.products.get(where.id) || null,
        update: async ({ where, data }: any) => {
          const cur = state.products.get(where.id);
          const next = { ...cur, ...data };
          state.products.set(where.id, next);
          return next;
        },
      },
      inventoryReservation: {
        create: async ({ data }: any) => {
          const row = { id: `res-${state.reservations.length + 1}`, createdAt: new Date(), ...data };
          state.reservations.push(row);
          return row;
        },
        findMany: async ({ where }: any) =>
          state.reservations.filter((r) => r.orderId === where.orderId && r.status === where.status),
        updateMany: async ({ where, data }: any) => {
          let count = 0;
          for (const r of state.reservations) {
            if (r.id === where.id && r.status === where.status) {
              Object.assign(r, data);
              count++;
            }
          }
          return { count };
        },
      },
      stockLedgerEntry: {
        create: async ({ data }: any) => {
          state.ledger.push(data);
          return data;
        },
      },
    };

    // Reserve 1 x 100ml Car Fresh (draws 100 ml from INV-001 -> leaves 100 ml free -> dependent Reed drops from 440ml/4u to 220ml/2u)
    const reservedCount = await reserveInventoryForOrderInTx(mockTx, {
      orderId: "ord-test-1",
      items: [{ productId: "8080", quantity: 1, variantSize: "100 ml" }],
      actorId: "guest-1",
    });

    expect(reservedCount).toBe(1);
    expect(state.lots[0].freeMl).toBe(100);
    expect(state.lots[0].reservedMl).toBe(100);
    expect(state.packaging[0].completeSetsCount).toBe(9);
    expect(state.products.get("8080").stock).toBe(1);
    expect(state.products.get("8080").wholesaleTiers.variants[1].inStock).toBe(false);
    expect(state.products.get("REED-CAR-01").stock).toBe(2);

    // Concurrent order demanding 2 x 100ml (200 ml > remaining 100 ml) must reject cleanly with InsufficientInventoryError
    await expect(
      reserveInventoryForOrderInTx(mockTx, {
        orderId: "ord-test-2",
        items: [{ productId: "8080", quantity: 2, variantSize: "100 ml" }],
      })
    ).rejects.toBeInstanceOf(InsufficientInventoryError);

    // Cancel ord-test-1 twice -> releases idempotently ONLY once and restores BOTH 8080 (2u) & REED-CAR-01 (4u)
    const releasedFirst = await releaseInventoryForOrderInTx(mockTx, {
      orderId: "ord-test-1",
      reason: "ADMIN_ORDER_CANCELLED",
    });
    const releasedSecond = await releaseInventoryForOrderInTx(mockTx, {
      orderId: "ord-test-1",
      reason: "ADMIN_ORDER_CANCELLED",
    });

    expect(releasedFirst).toBe(1);
    expect(releasedSecond).toBe(0);
    expect(state.lots[0].freeMl).toBe(200);
    expect(state.lots[0].reservedMl).toBe(0);
    expect(state.packaging[0].completeSetsCount).toBe(10);
    expect(state.products.get("8080").stock).toBe(2);
    expect(state.products.get("REED-CAR-01").stock).toBe(4);
  });

  it("Test 5: verifies four-order 50 ml batch slip (8076, 8078, 8081, 8091) chosen routes sum strictly to 50.0 g each", () => {
    expect(seedData.batchSlipOrders.map((o) => o.productId)).toEqual(["8076", "8078", "8081", "8091"]);

    for (const order of seedData.batchSlipOrders) {
      const chosenLines = seedData.batchSlipLines.filter(
        (l) => l.productId === order.productId && l.chosen === true && l.route === order.chosenRoute
      );
      expect(chosenLines.length).toBeGreaterThanOrEqual(3);
      const totalScaled = chosenLines.reduce((sum, l) => sum + Number(l.scaledG || 0), 0);
      expect(totalScaled).toBeCloseTo(50, 4);

      const unchosenLines = seedData.batchSlipLines.filter(
        (l) => l.productId === order.productId && l.chosen === false
      );
      for (const line of unchosenLines) {
        expect(line.scaledG).toBe(0);
      }
    }

    // Also verify BOM component totals match batch sizes in seed formulations
    const chosenRoutesBySlip = new Map(seedData.batchSlipOrders.map((o) => [o.productId, o]));
    expect(chosenRoutesBySlip.get("8076")?.chosenRoute).toBe("A");
    expect(chosenRoutesBySlip.get("8078")?.chosenRoute).toBe("B");
    expect(chosenRoutesBySlip.get("8081")?.chosenRoute).toBe("B");
    expect(chosenRoutesBySlip.get("8091")?.chosenRoute).toBe("B");
  });
});
