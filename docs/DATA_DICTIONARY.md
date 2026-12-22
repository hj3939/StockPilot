# Data Dictionary

## Inventory

| Column | Database field | Meaning | Source |
|---|---|---|---|
| `inventory_record_id` | `inventory_record_id` | Synthetic record key | Supplied |
| `product_id` | `product_id` | Supplied product identifier | Supplied |
| `date` | `record_date` | Snapshot date | Supplied |
| `store_id` | `store_id` | Store foreign key | Supplied |
| `current_stock` | `current_stock` | Units currently in stock | Supplied |
| `daily_demand` | `daily_demand` | Supplied daily demand value | Supplied |
| `lead_time_days` | `lead_time_days` | Supplied lead time | Supplied |
| `supplier_reliability_score` | `supplier_reliability_score` | Supplied inventory-row score | Supplied |
| `promotion_active` | `promotion_active` | Supplied promotion flag | Supplied |
| `weather_impact` | `weather_impact` | Supplied Low/Medium/High label | Supplied |
| `stockout_risk` | `stockout_risk` | Opaque supplied risk label | Supplied |
| `product_name` | `product_name` | Synthetic demo product name | Synthetic |
| `category` | `category` | Synthetic demo category | Synthetic |
| `supplier_id` | `supplier_id` | Supplier foreign key | Supplied |
| `supplier_name` | `supplier_name` | Synthetic demo supplier name | Synthetic |
| `safety_stock_units` | `safety_stock_units` | Demo calculation | Synthetic |
| `reorder_point_units` | `reorder_point_units` | Demo calculation | Synthetic |
| `days_of_stock_cover` | `days_of_stock_cover` | Current stock divided by daily demand, rounded in source | Synthetic |
| `estimated_days_until_stockout` | `estimated_days_until_stockout` | Floor of stock divided by daily demand | Synthetic |
| `stock_status` | `stock_status` | Synthetic demo status | Synthetic |
| `replenishment_priority` | `replenishment_priority` | Synthetic demo priority, not a trained prediction | Synthetic |
| `recommended_reorder_qty` | `recommended_reorder_qty` | Demo reorder quantity | Synthetic |
| `assistant_context` | `assistant_context` | Text prepared for semantic embedding | Synthetic |

## Store

| Column | Database field | Meaning |
|---|---|---|
| `store_id` | `store_id` | Store key |
| `store_name` | `name` | Synthetic demo name |
| `city` | `city` | Synthetic illustrative location |
| `region` | `region` | Synthetic region |
| `store_status` | `status` | Supplied synthetic status |

## Supplier

| Column | Database field | Meaning |
|---|---|---|
| `supplier_id` | `supplier_id` | Supplier key |
| `supplier_name` | `name` | Synthetic demo name |
| `contact_email` | `contact_email` | Synthetic demo contact |
| `service_region` | `region` | Synthetic region |
| `contract_status` | `contract_status` | Synthetic contract status |
| `reliability_score_reference` | `reference_reliability_score` | Synthetic reference score |

## Basis rules

- Aggregate counts and KPIs use the latest snapshot per product/store.
- In this file, that is every inventory row because no pair repeats.
- `stockout_risk` is shown as the original supplied label and is never converted to a probability.
- Low stock means `current_stock < reorder_point_units` unless a user supplies a threshold in chat or API logic.
