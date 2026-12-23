import argparse
import hashlib
import json
from pathlib import Path
from datetime import datetime, timezone
import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.db.models import Store, Supplier, InventoryRecord, ImportBatch, Product, InventoryBalance
from app.db.session import engine


INVENTORY_COLUMNS = {
    "inventory_record_id","product_id","date","store_id","current_stock","daily_demand",
    "lead_time_days","supplier_reliability_score","promotion_active","weather_impact",
    "stockout_risk","product_name","category","supplier_id","supplier_name",
    "safety_stock_units","reorder_point_units","days_of_stock_cover",
    "estimated_days_until_stockout","stock_status","replenishment_priority",
    "recommended_reorder_qty","assistant_context",
}


def checksum(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def validate(inventory: pd.DataFrame, suppliers: pd.DataFrame, stores: pd.DataFrame) -> list[str]:
    problems = []
    missing = INVENTORY_COLUMNS - set(inventory.columns)
    if missing:
        problems.append(f"inventory missing columns: {sorted(missing)}")
    if inventory.isna().any().any():
        problems.append("inventory has null values")
    if inventory["inventory_record_id"].duplicated().any():
        problems.append("inventory_record_id is duplicated")
    if inventory.duplicated(["product_id", "store_id", "date"]).any():
        problems.append("duplicate product/store/date row exists")
    for column in ["current_stock","daily_demand","lead_time_days","supplier_reliability_score","safety_stock_units","reorder_point_units","days_of_stock_cover","estimated_days_until_stockout","recommended_reorder_qty"]:
        if column in inventory:
            try:
                values = pd.to_numeric(inventory[column], errors="coerce")
                if values.isna().any():
                    problems.append(f"{column} contains invalid numbers")
                elif (values < 0).any():
                    problems.append(f"{column} contains negative values")
            except Exception:
                problems.append(f"{column} cannot be validated")
    if "promotion_active" in inventory and not set(inventory["promotion_active"].dropna()).issubset({"Yes","No"}):
        problems.append("promotion_active must contain only Yes or No")
    if "supplier_id" in inventory:
        missing_suppliers = set(inventory["supplier_id"]) - set(suppliers["supplier_id"])
        if missing_suppliers:
            problems.append(f"missing supplier foreign keys: {sorted(missing_suppliers)}")
    if "store_id" in inventory:
        missing_stores = set(inventory["store_id"]) - set(stores["store_id"])
        if missing_stores:
            problems.append(f"missing store foreign keys: {sorted(missing_stores)}")
    try:
        pd.to_datetime(inventory["date"], errors="raise")
    except Exception:
        problems.append("inventory date values are invalid")
    return problems


def load(delete_missing=False, data_dir="data_csv/inventory_assistant_dummy_data"):
    base = Path(data_dir)
    inventory_path = base / "inventory_enriched_dummy.csv"
    supplier_path = base / "suppliers_dummy.csv"
    store_path = base / "stores_dummy.csv"
    inventory = pd.read_csv(inventory_path)
    suppliers = pd.read_csv(supplier_path)
    stores = pd.read_csv(store_path)
    problems = validate(inventory, suppliers, stores)
    if problems:
        return {"outcome": "failed", "problems": problems}
    with Session(engine) as db:
        for row in suppliers.to_dict("records"):
            db.merge(Supplier(
                supplier_id=str(row["supplier_id"]),
                name=str(row["supplier_name"]),
                contact_email=str(row["contact_email"]),
                region=str(row["service_region"]),
                contract_status=str(row["contract_status"]),
                reference_reliability_score=float(row["reliability_score_reference"]),
            ))
        for row in stores.to_dict("records"):
            db.merge(Store(
                store_id=str(row["store_id"]),
                name=str(row["store_name"]),
                city=str(row["city"]),
                region=str(row["region"]),
                status=str(row["store_status"]),
            ))
        db.flush()
        incoming_ids = set(inventory["inventory_record_id"].astype(str))
        latest_by_product = {}
        latest_by_balance = {}
        for row in inventory.to_dict("records"):
            product_id = str(row["product_id"])
            record_date = pd.to_datetime(row["date"]).date()
            if product_id not in latest_by_product or record_date >= latest_by_product[product_id][0]:
                latest_by_product[product_id] = (record_date, str(row["product_name"]), str(row["category"]))
            key = (str(row["store_id"]), product_id)
            if key not in latest_by_balance or record_date >= latest_by_balance[key][0]:
                latest_by_balance[key] = (record_date, int(row["current_stock"]), int(row["reorder_point_units"]))
        for product_id, (_, name, category) in latest_by_product.items():
            if db.get(Product, product_id) is None:
                db.add(Product(product_id=product_id, name=name, category=category, active=True))
        db.flush()
        for (store_id, product_id), (_, quantity, reorder_point) in latest_by_balance.items():
            if db.get(InventoryBalance, (store_id, product_id)) is None:
                db.add(InventoryBalance(store_id=store_id, product_id=product_id, quantity=quantity, reorder_point=reorder_point))
        for row in inventory.to_dict("records"):
            db.merge(InventoryRecord(
                inventory_record_id=str(row["inventory_record_id"]),
                product_id=str(row["product_id"]),
                record_date=pd.to_datetime(row["date"]).date(),
                store_id=str(row["store_id"]),
                current_stock=int(row["current_stock"]),
                daily_demand=int(row["daily_demand"]),
                lead_time_days=int(row["lead_time_days"]),
                supplier_reliability_score=float(row["supplier_reliability_score"]),
                promotion_active=str(row["promotion_active"]) == "Yes",
                weather_impact=str(row["weather_impact"]),
                stockout_risk=str(row["stockout_risk"]),
                product_name=str(row["product_name"]),
                category=str(row["category"]),
                supplier_id=str(row["supplier_id"]),
                supplier_name=str(row["supplier_name"]),
                safety_stock_units=int(row["safety_stock_units"]),
                reorder_point_units=int(row["reorder_point_units"]),
                days_of_stock_cover=float(row["days_of_stock_cover"]),
                estimated_days_until_stockout=int(row["estimated_days_until_stockout"]),
                stock_status=str(row["stock_status"]),
                replenishment_priority=str(row["replenishment_priority"]),
                recommended_reorder_qty=int(row["recommended_reorder_qty"]),
                assistant_context=str(row["assistant_context"]),
            ))
        db.flush()
        existing_ids = {row_id for (row_id,) in db.query(InventoryRecord.inventory_record_id).all()}
        missing_ids = sorted(existing_ids - incoming_ids)
        if delete_missing:
            for row_id in missing_ids:
                record = db.get(InventoryRecord, row_id)
                if record:
                    db.delete(record)
        db.add(ImportBatch(
            filenames=json.dumps([inventory_path.name, supplier_path.name, store_path.name]),
            checksums=json.dumps({p.name: checksum(p) for p in [inventory_path, supplier_path, store_path]}),
            row_counts=json.dumps({"inventory": len(inventory), "suppliers": len(suppliers), "stores": len(stores)}),
            outcome="succeeded",
        ))
        db.commit()
        return {"outcome": "succeeded", "row_counts": {"inventory": len(inventory), "suppliers": len(suppliers), "stores": len(stores)}, "database_rows_missing_from_files": missing_ids}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--delete-missing", action="store_true")
    parser.add_argument("--data-dir", default="data_csv/inventory_assistant_dummy_data")
    args = parser.parse_args()
    print(json.dumps(load(args.delete_missing, args.data_dir), indent=2))
