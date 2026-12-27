-- Safely drop obsolete transfer-price column from VariantFormulaLink.
-- Pre-drop backup captured in backups/checkpoint_2026-12-27/pre_drop_house_transfer_inr.json.
-- Contribution margin reporting uses VariantFormulaLink.bazaarPriceINR and FormulationComponent/InventoryMaterial costPerUnitINR.
ALTER TABLE "VariantFormulaLink" DROP COLUMN IF EXISTS "houseTransferINR";
