-- Additive, non-destructive FK indexes identified in Phase 0 pg_constraint audit.
-- Execute on staging first, then apply to production Railway PostgreSQL via prisma migrate deploy.
-- All statements use IF NOT EXISTS and do not modify tables or data.

CREATE INDEX IF NOT EXISTS "ekora_points_ledger_order_id_idx" ON "ekora_points_ledger"("order_id");
CREATE INDEX IF NOT EXISTS "ekora_redemption_allocations_earn_row_id_idx" ON "ekora_redemption_allocations"("earn_row_id");
CREATE INDEX IF NOT EXISTS "ekora_redemption_allocations_redeem_row_id_idx" ON "ekora_redemption_allocations"("redeem_row_id");
CREATE INDEX IF NOT EXISTS "gift_claims_order_id_idx" ON "gift_claims"("order_id");
CREATE INDEX IF NOT EXISTS "Lead_convertedOrderId_idx" ON "Lead"("convertedOrderId");
CREATE INDEX IF NOT EXISTS "Order_addressId_idx" ON "Order"("addressId");
CREATE INDEX IF NOT EXISTS "Order_couponId_idx" ON "Order"("couponId");
CREATE INDEX IF NOT EXISTS "OrderAdminNote_authorId_idx" ON "OrderAdminNote"("authorId");
CREATE INDEX IF NOT EXISTS "OrderStatusHistory_orderId_idx" ON "OrderStatusHistory"("orderId");
CREATE INDEX IF NOT EXISTS "Payment_sellerId_idx" ON "Payment"("sellerId");
CREATE INDEX IF NOT EXISTS "PhysicalLot_materialId_idx" ON "PhysicalLot"("materialId");
CREATE INDEX IF NOT EXISTS "PriceChangeRequest_productId_idx" ON "PriceChangeRequest"("productId");
CREATE INDEX IF NOT EXISTS "PriceChangeRequest_sellerId_idx" ON "PriceChangeRequest"("sellerId");
CREATE INDEX IF NOT EXISTS "Product_categoryId_idx" ON "Product"("categoryId");
CREATE INDEX IF NOT EXISTS "Product_createdByAdminId_idx" ON "Product"("createdByAdminId");
CREATE INDEX IF NOT EXISTS "Product_sellerId_idx" ON "Product"("sellerId");
CREATE INDEX IF NOT EXISTS "Review_moderatedById_idx" ON "Review"("moderatedById");
CREATE INDEX IF NOT EXISTS "StagingChange_categoryId_idx" ON "StagingChange"("categoryId");
CREATE INDEX IF NOT EXISTS "SupplierProduct_lastCrawlRunId_idx" ON "SupplierProduct"("lastCrawlRunId");
