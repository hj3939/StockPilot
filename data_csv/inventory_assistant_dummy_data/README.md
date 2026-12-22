# AI Inventory Assistant — Synthetic Enrichment Data

This package contains the supplied inventory CSV enriched with clearly labelled synthetic fields for the Stockout Risk Monitoring and AI Inventory Assistant (RAG) project.

## Files
- `inventory_enriched_dummy.csv`: all 2,800 original rows and original columns, plus synthetic product/supplier labels, derived inventory measures, workflow priority, and `assistant_context` text for embedding.
- `suppliers_dummy.csv`: synthetic supplier master data.
- `stores_dummy.csv`: synthetic store names, cities and regions.

## Original fields preserved
`product_id`, `date`, `store_id`, `current_stock`, `daily_demand`, `lead_time_days`, `supplier_reliability_score`, `promotion_active`, `weather_impact`, `stockout_risk`.

## Added synthetic fields
`inventory_record_id`, `product_name`, `category`, `supplier_id`, `supplier_name`, `safety_stock_units`, `reorder_point_units`, `days_of_stock_cover`, `estimated_days_until_stockout`, `stock_status`, `replenishment_priority`, `recommended_reorder_qty`, `assistant_context`.

## Important
- Product names, categories, supplier IDs/names, supplier contact addresses, store names/locations, and calculated operational fields are synthetic demo data. They are not facts from the original CSV.
- `stockout_risk` remains the original CSV label. The generated replenishment priority is a heuristic, not a trained ML prediction.
- Reorder point formula used for demo: `daily_demand * lead_time_days + safety_stock_units`.
- Safety stock demo rule: `ceil(daily_demand * 0.5)`.
- Recommended reorder quantity: `max(reorder_point_units - current_stock, 0)`.
- Tune these business assumptions with actual operational policy before using in production.
- The synthetic city assignments are illustrative only and should not be used for real routing or logistics.

## Suggested usage
1. Use `inventory_enriched_dummy.csv` for the main PostgreSQL table and embeddings.
2. Use `suppliers_dummy.csv` and `stores_dummy.csv` as optional dimension tables.
3. Embed `assistant_context` for RAG semantic retrieval.
4. Keep exact numeric filtering, sorting, joins and calculations in SQL; use pgvector to retrieve semantically relevant context.
