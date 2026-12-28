-- Ensure OrderStatus enum includes all statuses used by the application (added after init migration).
-- Additive and idempotent: safe on PostgreSQL 12+ and preserves all existing enum values and rows.
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'IN_TRANSIT';
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'REFUND_INITIATED';
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'REFUNDED';

-- Ensure InventoryReservation exists in databases that did not receive prior db push.
-- Additive and idempotent: preserves all existing tables, order records, history, and reservations.
CREATE TABLE IF NOT EXISTS "InventoryReservation" (
  "id" TEXT NOT NULL,
  "orderId" TEXT,
  "productId" TEXT NOT NULL,
  "variantSize" TEXT,
  "quantity" INTEGER NOT NULL,
  "allocationKind" TEXT NOT NULL DEFAULT 'CUSTOMER_ORDER',
  "packagingCode" TEXT,
  "materialId" TEXT,
  "lotCode" TEXT,
  "amountReserved" DOUBLE PRECISION NOT NULL,
  "unit" TEXT NOT NULL DEFAULT 'ml',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "InventoryReservation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "InventoryReservation_orderId_status_idx"
  ON "InventoryReservation" ("orderId", "status");
CREATE INDEX IF NOT EXISTS "InventoryReservation_orderId_productId_variantSize_status_idx"
  ON "InventoryReservation" ("orderId", "productId", "variantSize", "status");
CREATE INDEX IF NOT EXISTS "InventoryReservation_lotCode_status_idx"
  ON "InventoryReservation" ("lotCode", "status");
CREATE INDEX IF NOT EXISTS "InventoryReservation_materialId_status_idx"
  ON "InventoryReservation" ("materialId", "status");
