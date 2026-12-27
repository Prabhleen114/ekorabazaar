-- Ekora v6 Final Inventory & Formulation Architecture Migration
-- Additive, zero-downtime, preserves all existing products, IDs, URLs, and order history.

ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "displayAlias" TEXT;

ALTER TABLE "PhysicalLot"
  ADD COLUMN IF NOT EXISTS "originalName" TEXT,
  ADD COLUMN IF NOT EXISTS "nominalContainerMl" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "densityGPerMl" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "toleranceMl" DOUBLE PRECISION NOT NULL DEFAULT 10;

ALTER TABLE "VariantFormulaLink"
  ADD COLUMN IF NOT EXISTS "densityGPerMl" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "toleranceMl" DOUBLE PRECISION NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS "isPlanningOnly" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "InventoryReservation"
  ADD COLUMN IF NOT EXISTS "allocationKind" TEXT NOT NULL DEFAULT 'CUSTOMER_ORDER',
  ADD COLUMN IF NOT EXISTS "packagingCode" TEXT;

CREATE INDEX IF NOT EXISTS "InventoryReservation_orderId_productId_variantSize_status_idx"
  ON "InventoryReservation" ("orderId", "productId", "variantSize", "status");
