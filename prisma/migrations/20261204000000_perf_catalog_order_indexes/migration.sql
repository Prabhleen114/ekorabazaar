-- Additive non-destructive performance indexes matching prisma/schema.prisma
CREATE INDEX IF NOT EXISTS "Product_status_isActive_idx" ON "Product"("status", "isActive");
CREATE INDEX IF NOT EXISTS "Product_updatedAt_idx" ON "Product"("updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "Product_status_isActive_updatedAt_idx" ON "Product"("status", "isActive", "updatedAt" DESC);
CREATE INDEX IF NOT EXISTS "Order_customerId_createdAt_idx" ON "Order"("customerId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "Order_status_createdAt_idx" ON "Order"("status", "createdAt" DESC);
