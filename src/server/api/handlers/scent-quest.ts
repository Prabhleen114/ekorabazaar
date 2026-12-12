import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getScentQuestCatalog } from "@/lib/scent-quest-catalog";
import { ProductStatus } from "@prisma/client";

/**
 * Returns calibrated, in-stock Scent Quest options across Base, Scent, Colour, and Vessel.
 * Overlays live Postgres stock counts when items exist in the database.
 */
export async function handleGetScentQuestOptions(_req: NextRequest) {
  try {
    const catalog = getScentQuestCatalog();
    const allIds = Array.from(
      new Set([
        ...catalog.bases.map((b) => b.id),
        ...catalog.oils.map((o) => o.id),
        ...catalog.colours.map((c) => c.productId),
        ...catalog.vessels.map((v) => v.id),
      ])
    ).filter((id) => id && id !== "skip-colour");

    let dbMap = new Map<string, { stock: number; isActive: boolean; status: ProductStatus }>();
    try {
      const dbRows = await prisma.product.findMany({
        where: { id: { in: allIds } },
        select: { id: true, stock: true, isActive: true, status: true },
      });
      for (const row of dbRows) {
        dbMap.set(row.id, { stock: row.stock, isActive: row.isActive, status: row.status });
      }
    } catch {
      // Fallback gracefully to static catalog if DB is unavailable
    }

    const isLiveInStock = (id: string) => {
      const row = dbMap.get(id);
      if (!row) return true;
      return row.status === ProductStatus.PUBLISHED && row.isActive !== false && row.stock > 0;
    };

    return NextResponse.json(
      {
        bases: catalog.bases
          .filter((b) => isLiveInStock(b.id))
          .map((b) => ({ ...b, stock: dbMap.get(b.id)?.stock })),
        oils: catalog.oils
          .filter((o) => isLiveInStock(o.id))
          .map((o) => ({ ...o, stock: dbMap.get(o.id)?.stock })),
        colours: catalog.colours
          .filter((c) => c.id === "skip-colour" || isLiveInStock(c.productId))
          .map((c) => ({ ...c, stock: dbMap.get(c.productId)?.stock })),
        vessels: catalog.vessels
          .filter((v) => isLiveInStock(v.id))
          .map((v) => ({ ...v, stock: dbMap.get(v.id)?.stock })),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/scent-quest/options error:", err);
    return NextResponse.json({ error: "Failed to load Scent Quest options" }, { status: 500 });
  }
}
