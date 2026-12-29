-- Additive, idempotent baseline migration creating operations & analytics tables
-- present in prisma/schema.prisma but missing from production PostgreSQL prior to 2026-12-27.
-- Zero destructive operations; preserves all existing tables, rows, IDs, and order history.

CREATE TABLE IF NOT EXISTS "InventoryMaterial" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "materialType" TEXT NOT NULL DEFAULT 'RAW_OIL',
  "stockUnit" TEXT NOT NULL DEFAULT 'g',
  "isRunning" BOOLEAN NOT NULL DEFAULT false,
  "costPerUnitINR" DOUBLE PRECISION,
  "supplierRef" TEXT,
  "identityStatus" TEXT NOT NULL DEFAULT 'VERIFY',
  "freeQuantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "reservedQuantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "safetyBuffer" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "InventoryMaterial_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "InventoryMaterial_name_key"
  ON "InventoryMaterial"("name");

CREATE TABLE IF NOT EXISTS "PhysicalLot" (
  "id" TEXT NOT NULL,
  "lotCode" TEXT NOT NULL,
  "lotClass" TEXT NOT NULL,
  "recordedItem" TEXT NOT NULL,
  "originalName" TEXT,
  "nominalContainerMl" DOUBLE PRECISION,
  "densityGPerMl" DOUBLE PRECISION,
  "toleranceMl" DOUBLE PRECISION NOT NULL DEFAULT 10,
  "formulaCode" TEXT,
  "materialId" TEXT,
  "loggedMl" DOUBLE PRECISION,
  "recountMl" DOUBLE PRECISION,
  "reservedMl" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "crossDemandMl" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "freeMl" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "precision" TEXT NOT NULL DEFAULT 'Exact',
  "releaseStatus" TEXT NOT NULL DEFAULT 'HOLD',
  "isSellable" BOOLEAN NOT NULL DEFAULT false,
  "actionNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PhysicalLot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PhysicalLot_lotCode_key"
  ON "PhysicalLot"("lotCode");
CREATE INDEX IF NOT EXISTS "PhysicalLot_lotClass_releaseStatus_idx"
  ON "PhysicalLot"("lotClass", "releaseStatus");
CREATE INDEX IF NOT EXISTS "PhysicalLot_formulaCode_idx"
  ON "PhysicalLot"("formulaCode");

DO $$
BEGIN
  ALTER TABLE "PhysicalLot"
    ADD CONSTRAINT "PhysicalLot_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "InventoryMaterial"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "Formulation" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "series" TEXT NOT NULL,
  "commercialName" TEXT NOT NULL,
  "originalName" TEXT,
  "applicationFormat" TEXT NOT NULL,
  "carrierName" TEXT,
  "activeLoadPct" DOUBLE PRECISION,
  "batchSizeG" DOUBLE PRECISION,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "collectionGroup" TEXT,
  "topNote" TEXT,
  "heartNote" TEXT,
  "baseNote" TEXT,
  "vibeNotes" TEXT,
  "devNotes" TEXT,
  "benchmarkScore" DOUBLE PRECISION,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Formulation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Formulation_code_key"
  ON "Formulation"("code");
CREATE INDEX IF NOT EXISTS "Formulation_series_status_idx"
  ON "Formulation"("series", "status");
CREATE INDEX IF NOT EXISTS "Formulation_applicationFormat_idx"
  ON "Formulation"("applicationFormat");

CREATE TABLE IF NOT EXISTS "FormulationComponent" (
  "id" TEXT NOT NULL,
  "formulationCode" TEXT NOT NULL,
  "materialName" TEXT NOT NULL,
  "materialId" TEXT,
  "sourceFormulaCode" TEXT,
  "routeCode" TEXT NOT NULL DEFAULT 'DEFAULT',
  "fraction" DOUBLE PRECISION NOT NULL,
  "gramsPerBatch" DOUBLE PRECISION NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "FormulationComponent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "FormulationComponent_formulationCode_routeCode_materialName_key"
  ON "FormulationComponent"("formulationCode", "routeCode", "materialName");
CREATE INDEX IF NOT EXISTS "FormulationComponent_materialId_idx"
  ON "FormulationComponent"("materialId");
CREATE INDEX IF NOT EXISTS "FormulationComponent_formulationCode_idx"
  ON "FormulationComponent"("formulationCode");

DO $$
BEGIN
  ALTER TABLE "FormulationComponent"
    ADD CONSTRAINT "FormulationComponent_formulationCode_fkey"
    FOREIGN KEY ("formulationCode") REFERENCES "Formulation"("code")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "FormulationComponent"
    ADD CONSTRAINT "FormulationComponent_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "InventoryMaterial"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "PackagingSpec" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "format" TEXT NOT NULL,
  "packMl" DOUBLE PRECISION NOT NULL,
  "compatibleProductId" TEXT,
  "completeSetsCount" INTEGER NOT NULL DEFAULT 0,
  "lossMlPerRun" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "notes" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PackagingSpec_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PackagingSpec_code_key"
  ON "PackagingSpec"("code");

CREATE TABLE IF NOT EXISTS "VariantFormulaLink" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "variantSize" TEXT NOT NULL,
  "lotCode" TEXT,
  "formulationCode" TEXT,
  "conversionSourceCode" TEXT,
  "conversionMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "packagingCode" TEXT,
  "requiredMlPerUnit" DOUBLE PRECISION NOT NULL,
  "densityGPerMl" DOUBLE PRECISION,
  "toleranceMl" DOUBLE PRECISION NOT NULL DEFAULT 10,
  "isPlanningOnly" BOOLEAN NOT NULL DEFAULT false,
  "bazaarPriceINR" DOUBLE PRECISION NOT NULL,
  "isSellable" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "VariantFormulaLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "VariantFormulaLink_productId_variantSize_key"
  ON "VariantFormulaLink"("productId", "variantSize");
CREATE INDEX IF NOT EXISTS "VariantFormulaLink_formulationCode_idx"
  ON "VariantFormulaLink"("formulationCode");
CREATE INDEX IF NOT EXISTS "VariantFormulaLink_lotCode_idx"
  ON "VariantFormulaLink"("lotCode");

DO $$
BEGIN
  ALTER TABLE "VariantFormulaLink"
    ADD CONSTRAINT "VariantFormulaLink_formulationCode_fkey"
    FOREIGN KEY ("formulationCode") REFERENCES "Formulation"("code")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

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
  ON "InventoryReservation"("orderId", "status");
CREATE INDEX IF NOT EXISTS "InventoryReservation_orderId_productId_variantSize_status_idx"
  ON "InventoryReservation"("orderId", "productId", "variantSize", "status");
CREATE INDEX IF NOT EXISTS "InventoryReservation_lotCode_status_idx"
  ON "InventoryReservation"("lotCode", "status");
CREATE INDEX IF NOT EXISTS "InventoryReservation_materialId_status_idx"
  ON "InventoryReservation"("materialId", "status");

CREATE TABLE IF NOT EXISTS "StockLedgerEntry" (
  "id" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetCode" TEXT NOT NULL,
  "delta" DOUBLE PRECISION NOT NULL,
  "unit" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "referenceId" TEXT,
  "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "StockLedgerEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "StockLedgerEntry_targetType_targetCode_createdAt_idx"
  ON "StockLedgerEntry"("targetType", "targetCode", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "StockLedgerEntry_referenceId_idx"
  ON "StockLedgerEntry"("referenceId");

CREATE TABLE IF NOT EXISTS "ProductionBatch" (
  "id" TEXT NOT NULL,
  "batchCode" TEXT NOT NULL,
  "formulationCode" TEXT NOT NULL,
  "routeCode" TEXT NOT NULL DEFAULT 'A',
  "orderId" TEXT,
  "plannedGrams" DOUBLE PRECISION NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PLANNED',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),

  CONSTRAINT "ProductionBatch_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProductionBatch_batchCode_key"
  ON "ProductionBatch"("batchCode");

CREATE TABLE IF NOT EXISTS "DailySiteMetric" (
  "id" TEXT NOT NULL,
  "dateKey" TEXT NOT NULL,
  "bannerImpressions" INTEGER NOT NULL DEFAULT 0,
  "consentAccepted" INTEGER NOT NULL DEFAULT 0,
  "consentEssential" INTEGER NOT NULL DEFAULT 0,
  "mobileAccepted" INTEGER NOT NULL DEFAULT 0,
  "desktopAccepted" INTEGER NOT NULL DEFAULT 0,
  "totalPageViews" INTEGER NOT NULL DEFAULT 0,
  "consentedPageViews" INTEGER NOT NULL DEFAULT 0,
  "essentialPageViews" INTEGER NOT NULL DEFAULT 0,
  "unansweredPageViews" INTEGER NOT NULL DEFAULT 0,
  "mobilePageViews" INTEGER NOT NULL DEFAULT 0,
  "desktopPageViews" INTEGER NOT NULL DEFAULT 0,
  "pdpPageViews" INTEGER NOT NULL DEFAULT 0,
  "checkoutPageViews" INTEGER NOT NULL DEFAULT 0,
  "addToCartCount" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "DailySiteMetric_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DailySiteMetric_dateKey_key"
  ON "DailySiteMetric"("dateKey");

CREATE TABLE IF NOT EXISTS "GscDailySnapshot" (
  "id" TEXT NOT NULL,
  "periodLabel" TEXT NOT NULL,
  "metricScope" TEXT NOT NULL,
  "slugOrUrl" TEXT NOT NULL,
  "clicks" INTEGER NOT NULL,
  "impressions" INTEGER NOT NULL,
  "ctr" DOUBLE PRECISION,
  "position" DOUBLE PRECISION,
  "changeNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "GscDailySnapshot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GscDailySnapshot_periodLabel_slugOrUrl_key"
  ON "GscDailySnapshot"("periodLabel", "slugOrUrl");

CREATE TABLE IF NOT EXISTS "WholesaleEnquiry" (
  "id" TEXT NOT NULL,
  "channel" TEXT NOT NULL DEFAULT 'WHATSAPP',
  "customerName" TEXT,
  "phone" TEXT,
  "email" TEXT,
  "categorySlug" TEXT,
  "quotedAmountINR" DOUBLE PRECISION,
  "status" TEXT NOT NULL DEFAULT 'QUALIFIED',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "WholesaleEnquiry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "WholesaleEnquiry_status_createdAt_idx"
  ON "WholesaleEnquiry"("status", "createdAt" DESC);
