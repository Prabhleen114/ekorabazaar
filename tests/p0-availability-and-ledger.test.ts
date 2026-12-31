import { describe, expect, it } from "vitest";
import { resolveAvailabilityMeta } from "@/lib/availability";
import { computeCatalogFacets, normalizeProduct } from "@/lib/product-filters";
import { releaseInventoryForOrderInTx } from "@/lib/inventory-ledger";

describe("P0 Availability States & Inventory Release Safety", () => {
  it("distinguishes all 5 truthful availability states without conflating QC hold or quotes with OOS", () => {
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

  it("never fabricates packaging stock on release when no PACKAGING allocation row exists", async () => {
    const state = {
      packaging: [{ code: "PKG-CAR-100", completeSetsCount: 0, lossMlPerRun: 0 }],
      reservations: [
        {
          id: "res-1",
          orderId: "ord-nopkg",
          productId: "8080",
          variantSize: "100 ml",
          quantity: 1,
          allocationKind: "CUSTOMER_ORDER",
          amountReserved: 100,
          unit: "ml",
          status: "ACTIVE",
          createdAt: new Date(),
        },
      ],
    };

    const tx: any = {
      packagingSpec: {
        updateMany: async ({ data }: any) => {
          if (data.completeSetsCount?.increment) state.packaging[0].completeSetsCount += data.completeSetsCount.increment;
          return { count: 1 };
        },
      },
      inventoryReservation: {
        findMany: async () => state.reservations.filter((r) => r.status === "ACTIVE"),
        updateMany: async ({ where, data }: any) => {
          const r = state.reservations.find((x) => x.id === where.id && x.status === where.status);
          if (!r) return { count: 0 };
          Object.assign(r, data);
          return { count: 1 };
        },
      },
    };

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
    expect(f1).toBe(f2);
    expect(f1.categories["Perfume Bases"]).toBe(1);

    const catB = [...catA, normalizeProduct({ id: "617", name: "DPG", category: "Perfume Bases", price: 109, inStock: true })];
    const f3 = computeCatalogFacets(catB, {});
    expect(f3).not.toBe(f1);
    expect(f3.categories["Perfume Bases"]).toBe(2);
  });
});
