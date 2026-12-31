-- Remove retired operations tables from the application database schema.
DROP TABLE IF EXISTS "FormulationComponent" CASCADE;
DROP TABLE IF EXISTS "VariantFormulaLink" CASCADE;
DROP TABLE IF EXISTS "PhysicalLot" CASCADE;
DROP TABLE IF EXISTS "ProductionBatch" CASCADE;
DROP TABLE IF EXISTS "InventoryMaterial" CASCADE;
DROP TABLE IF EXISTS "Formulation" CASCADE;
