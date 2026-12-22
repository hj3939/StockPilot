# Data Inspection Report

Inspected the three supplied CSV files in `data_csv/inventory_assistant_dummy_data`.

## Counts and columns

| File | Rows | Columns |
|---|---:|---:|
| `inventory_enriched_dummy.csv` | 2,800 | 23 |
| `suppliers_dummy.csv` | 20 | 6 |
| `stores_dummy.csv` | 20 | 5 |

The inventory file has no null values in the inspected columns.

## Row grain

- `inventory_record_id` is unique.
- There are 2,800 unique product/store pairs.
- No product/store pair has more than one row.
- No duplicate `(product_id, store_id, date)` exists.
- The data is one snapshot per product/store combination, so every inventory record is the latest record for its pair.
- The date range is `2024-01-01` through `2031-08-31`.

History is not available for product/store pairs in the supplied file. The record-detail page should still prepare for history and clearly state that no earlier snapshots exist in this dataset.

## Formula verification

The supplied formulas match the CSV:

- Safety stock: 0 mismatches.
- Reorder point: 0 mismatches.
- Recommended reorder quantity: 0 mismatches.
- Estimated days until stockout: 0 mismatches.

The supplied `days_of_stock_cover` values are rounded to two decimal places; 2,441 rows differ from the exact `current_stock / daily_demand` calculation by at most the rounding precision. The values will be loaded unchanged, not recalculated.

There are no zero-demand rows.

## Keys and referential integrity

- 0 supplier foreign-key misses.
- 0 store foreign-key misses.
- All inventory record IDs are unique.

## Values

- `stockout_risk`: `No` 2,110; `Yes` 690.
- `stock_status`: Below Reorder Point 1,757; Sufficient 890; Critical 153.
- `replenishment_priority`: P4 Normal 2,110; P3 Monitor 211; P2 High 440; P1 Urgent 39.
- `promotion_active`: No 1,819; Yes 981.
- `weather_impact`: Low 911; Medium 967; High 922.
- Supplier reliability score in inventory: 60.0 through 99.0.
- No negative stock or demand values.

## Embedding context

- No empty `assistant_context` values.
- Maximum context length: 492 characters.

## Assumptions

- `stockout_risk` is an opaque supplied label. No probability or period is inferred.
- Synthetic fields are labelled as synthetic in the UI and API output.
- `days_of_stock_cover` is loaded as supplied and may be a rounded representation.
- Current-state views use one record per product/store because the supplied file has one row per pair.
