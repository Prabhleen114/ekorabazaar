# Ekora Bazaar — `Ekora_SKU_Audit_FINAL.xlsx` Implementation & SKU Reconciliation Summary

- **Primary Workbook**: `C:\Users\prabh\Downloads\Ekora_SKU_Audit_FINAL.xlsx` (`5,649` audited feed products, `6,604` variants, `10,732` pack-size rows, `19,052` image evidence rows, `206` domain/subdomain nodes, `613` repo-only SKUs, `119` source conflicts)
- **Live PostgreSQL & Static Catalog**: `6,278` active `PUBLISHED` SKUs (`6,234` audited baseline SKUs + `44` newly activated House of Ekora R&D readymade diffuser/attar SKUs)
- **Full Per-SKU Machine Ledger**: [`docs/audit/ekora-sku-audit-reconciliation-tracker.json`](docs/audit/ekora-sku-audit-reconciliation-tracker.json) (`6,234` evaluated SKU records)

## Catalogue Restructuring Summary (PostgreSQL + `products.json`)

| Metric | Applied Count | Notes |
| --- | ---: | --- |
| Audited SKUs evaluated | `6,234` | Preserved all SKU IDs, URLs, order history, pricing & `lockedFields` |
| PostgreSQL product rows updated (`apply-final-sku-audit.ts`) | `5,829` | Transactional backup saved to `backups/checkpoint_2026-12-28/pre_final_audit_products.json` |
| Primary category reclassifications (`apply-final-sku-audit.ts` + targeted fixes) | `507` + `13` | `Candle & Soap Making` (`128 -> 0`), `Dried Botanicals & Additives` (`84 -> 0`), new `Decor & Accessories` (`0 -> 152`) & `DIY & Starter Kits` (`0 -> 20`) |
| `categoryId` FK repairs | `579` | Resolved 5 null-FK rows + synced FK IDs on all moved SKUs (`0` published null `categoryId` remaining) |
| Titles cleaned | `3,125` + `4` | Fixed typos (`Aretha->Reetha`, `Jwellery->Jewellery`, `Concreate->Concrete`, `Granuals->Granules`), added `Mould` clarity, removed unverified `Food Grade` on PVC packaging `2677`, resolved all 22 `(verify ...)` reviewer prompts |
| Boilerplate descriptions replaced | `427` | Replaced generic templates and category-prefixed stale copy (`0` literal `"sourced directly for creators"` descriptions remain) |
| Packaging unit / `wholesaleTiers.unit` enrichments | `4,571` | Replaced ambiguous `"Unit"` / blank base units and blocked `"Request pack size"` chip leakage |
| Under-weighted shipping mass fixes (`weightKg`) | `8` | Fixed SKUs `6937..6942` (`0.05 -> 0.12 kg`), `4041` (`0.175 -> 1.05 kg`), `98a4b362...` (`0.5 -> 1.05 kg`) |
| Broken external `404` image fallbacks | `3` + `14` synced | Replaced dead `404` Shopify URLs (`4890`, `4891`, `ac6be742...`) + synced 14 House of Ekora variant images to `public/images/products/readymade-bases/` |

## Old vs New Category Distribution (`products.json` Snapshot)

- Legacy catch-alls emptied cleanly without losing legacy URLs:
  - `Candle & Soap Making`: `128 -> 0` (page `/wholesale/candle-soap-making` now serves `Candle Waxes & Additives`, `Wick Systems & Hardware`, `Artisan Soap Bases`, `Soap Making Tools` — `161` SKUs live)
  - `Dried Botanicals & Additives`: `84 -> 0` (page `/wholesale/dried-botanicals-additives` resolves `Dry Flowers and Clays` + `Raw Butters & Carrier Oils` — `164+` SKUs live)
- New audited storefront categories created & wired into PostgreSQL `Category` table, `categories.ts`, `taxonomy.ts`, `CategoryIntro.tsx`, and `fragrance-collections.ts`:
  - `Decor & Accessories`: `0 -> 152` (`/wholesale/decor-accessories`)
  - `DIY & Starter Kits`: `0 -> 20` (`/wholesale/diy-starter-kits`)
- Cross-category multi-domain discovery without inventory duplication:
  - `suitable-for:<Category>`, `app:<application>`, `domain:<Domain>`, and `subdomain:<Subdomain>` tags allow single SKUs (such as Shea Butter, Candelilla Wax, and multi-purpose silicone moulds) to surface across candle, soap, skincare, lip care, and resin paths with one canonical `/products/[id]` URL.
- Four new B2B commercial landing collections added to `TAXONOMY_GROWTH_COLLECTIONS` (`68` total non-thin wholesale slugs):
  - `/wholesale/cosmetic-formulation-actives`
  - `/wholesale/colour-surface-design`
  - `/wholesale/candle-making-supplies`
  - `/wholesale/perfumery-raw-materials`
