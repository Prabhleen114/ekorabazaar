import { describe, expect, it } from "vitest";
import {
  computeVariantPackCeiling,
  releaseInventoryForOrderInTx,
  reserveInventoryForOrderInTx,
} from "@/lib/inventory-ledger";

describe("Inventory Packaging & Reservation Compatibility Helpers", () => {
  it("computes variant pack ceiling limited by liquid volume and packaging sets", () => {
    expect(
      computeVariantPackCeiling({
        availableLiquidMl: 500,
        packMl: 100,
        packagingCompleteSets: 3,
        lossMlPerRun: 0,
      })
    ).toBe(3);

    expect(
      computeVariantPackCeiling({
        availableLiquidMl: 250,
        packMl: 100,
        packagingCompleteSets: 10,
        lossMlPerRun: 10,
      })
    ).toBe(2);
  });

  it("treats reserveInventoryForOrderInTx as a clean no-op", async () => {
    const count = await reserveInventoryForOrderInTx({}, {
      orderId: "ord-noop",
      items: [{ productId: "123", quantity: 1 }],
    });
    expect(count).toBe(0);
  });

  it("releases legacy ACTIVE packaging reservations idempotently", async () => {
    const reservations = [
      {
        id: "res-pkg-1",
        orderId: "ord-pkg-1",
        productId: "8080",
        variantSize: "100 ml",
        quantity: 2,
        allocationKind: "PACKAGING",
        packagingCode: "PKG-CAR-100",
        amountReserved: 2,
        status: "ACTIVE",
      },
    ];
    let pkgCount = 1;
    const ledger: any[] = [];

    const tx: any = {
      inventoryReservation: {
        findMany: async ({ where }: any) =>
          reservations.filter((r) => r.orderId === where.orderId && r.status === where.status),
        updateMany: async ({ where, data }: any) => {
          const r = reservations.find((x) => x.id === where.id && x.status === where.status);
          if (!r) return { count: 0 };
          Object.assign(r, data);
          return { count: 1 };
        },
      },
      packagingSpec: {
        updateMany: async ({ data }: any) => {
          if (data.completeSetsCount?.increment) pkgCount += data.completeSetsCount.increment;
          return { count: 1 };
        },
      },
      stockLedgerEntry: {
        create: async ({ data }: any) => {
          ledger.push(data);
          return data;
        },
      },
    };

    const first = await releaseInventoryForOrderInTx(tx, { orderId: "ord-pkg-1" });
    const second = await releaseInventoryForOrderInTx(tx, { orderId: "ord-pkg-1" });
    expect(first).toBe(1);
    expect(second).toBe(0);
    expect(pkgCount).toBe(3);
    expect(ledger).toHaveLength(1);
  });
});
