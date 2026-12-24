from sqlalchemy import case, cast, Float, func, select
from sqlalchemy.orm import Session
from app.db.models import InventoryBalance, InventoryRecord, Product, Store, Supplier


def latest_rows(db: Session):
    ranked = (
        select(
            InventoryRecord,
            func.row_number()
            .over(partition_by=(InventoryRecord.product_id, InventoryRecord.store_id), order_by=(InventoryRecord.record_date.desc(), InventoryRecord.inventory_record_id.desc()))
            .label("row_rank"),
        )
        .subquery()
    )
    # Selecting ORM rows from a subquery keeps latest-snapshot logic in one service.
    return db.query(InventoryRecord).join(
        ranked,
        (InventoryRecord.inventory_record_id == ranked.c.inventory_record_id),
    ).filter(ranked.c.row_rank == 1)


def paginated_inventory(db: Session, page=1, page_size=20, search="", risk="", status="", category="", store="", supplier="", priority="", sort="product_name", direction="asc"):
    query = latest_rows(db)
    if search:
        term = f"%{search}%"
        query = query.filter(InventoryRecord.product_name.ilike(term) | InventoryRecord.product_id.ilike(term))
    filters = {
        "stockout_risk": risk,
        "stock_status": status,
        "category": category,
        "store_id": store,
        "supplier_id": supplier,
        "replenishment_priority": priority,
    }
    for column_name, value in filters.items():
        if value:
            query = query.filter(getattr(InventoryRecord, column_name) == value)
    total = query.order_by(None).count()
    sort_column = getattr(InventoryRecord, sort, InventoryRecord.product_name)
    query = query.order_by(sort_column.asc() if direction == "asc" else sort_column.desc())
    records = query.offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [record_to_dict(r) for r in records], "total": total, "page": page, "page_size": page_size}


def record_to_dict(r: InventoryRecord) -> dict:
    return {
        "inventory_record_id": r.inventory_record_id,
        "product_id": r.product_id,
        "record_date": r.record_date.isoformat(),
        "store_id": r.store_id,
        "store_name": r.store.name if r.store else None,
        "supplier_id": r.supplier_id,
        "supplier_name": r.supplier_name,
        "product_name": r.product_name,
        "category": r.category,
        "current_stock": r.current_stock,
        "daily_demand": r.daily_demand,
        "lead_time_days": r.lead_time_days,
        "supplier_reliability_score": r.supplier_reliability_score,
        "promotion_active": r.promotion_active,
        "weather_impact": r.weather_impact,
        "stockout_risk": r.stockout_risk,
        "stock_status": r.stock_status,
        "replenishment_priority": r.replenishment_priority,
        "safety_stock_units": r.safety_stock_units,
        "reorder_point_units": r.reorder_point_units,
        "days_of_stock_cover": r.days_of_stock_cover,
        "estimated_days_until_stockout": r.estimated_days_until_stockout,
        "recommended_reorder_qty": r.recommended_reorder_qty,
        "synthetic_fields": True,
        "snapshot_basis": "latest per product and store",
    }


def dashboard_summary(db: Session) -> dict:
    records = latest_rows(db).all()
    total = len(records)
    high_risk = sum(r.stockout_risk == "Yes" for r in records)
    low = sum(r.current_stock < r.reorder_point_units for r in records)
    critical = sum(r.stock_status == "Critical" for r in records)
    balances = db.query(InventoryBalance, Store.name).join(Store, Store.store_id == InventoryBalance.store_id).all()
    low_balances = [
        (balance, store_name)
        for balance, store_name in balances
        if balance.reorder_point is not None and balance.quantity < balance.reorder_point
    ]
    low_by_store = {}
    for balance, store_name in low_balances:
        store_data = low_by_store.setdefault(balance.store_id, {
            "store_id": balance.store_id,
            "store_name": store_name,
            "below_reorder_count": 0,
            "reorder_units": 0.0,
        })
        store_data["below_reorder_count"] += 1
        store_data["reorder_units"] += float(balance.reorder_point - balance.quantity)
    units_on_hand = sum(float(balance.quantity) for balance, _ in balances)
    reorder_units = sum(float(balance.reorder_point - balance.quantity) for balance, _ in low_balances)
    return {
        "total_records": total,
        "high_risk_count": high_risk,
        "high_risk_percentage": round(high_risk * 100 / total, 2) if total else 0,
        "low_stock_count": low,
        "critical_count": critical,
        "status_distribution": distribution(records, "stock_status"),
        "priority_distribution": distribution(records, "replenishment_priority"),
        "store_risk": [
            {"store_id": store.store_id, "store_name": store.name, "high_risk_count": sum(r.store_id == store.store_id and r.stockout_risk == "Yes" for r in records), "inventory_count": sum(r.store_id == store.store_id for r in records)}
            for store in db.query(Store).order_by(Store.store_id).all()
        ],
        "replenishment": {"low_stock": low, "recommended_units": sum(r.recommended_reorder_qty for r in records)},
        "snapshot_basis": "latest per product and store",
        "operational": {
            "active_products": db.query(Product).filter(Product.active.is_(True)).count(),
            "units_on_hand": units_on_hand,
            "below_reorder_count": len(low_balances),
            "stores_below_reorder_count": len(low_by_store),
            "reorder_units": reorder_units,
            "store_stock": sorted(low_by_store.values(), key=lambda item: (-item["below_reorder_count"], item["store_name"])),
        },
    }


def grouped_inventory_summary(db: Session, group_by: str, sort_by: str = "below_reorder_percentage", sort_direction: str = "asc", limit: int = 20) -> dict:
    """Aggregate latest inventory snapshots by a supported business dimension."""
    dimensions = {
        "city": (Store.city, None),
        "store": (Store.name, Store.store_id),
        "category": (InventoryRecord.category, None),
        "supplier": (InventoryRecord.supplier_name, InventoryRecord.supplier_id),
    }
    if group_by not in dimensions:
        raise ValueError(f"Unsupported grouping dimension: {group_by}")

    name_column, id_column = dimensions[group_by]
    total_records = func.count(InventoryRecord.inventory_record_id)
    below_reorder = func.sum(case((InventoryRecord.current_stock < InventoryRecord.reorder_point_units, 1), else_=0))
    stock_units = func.sum(InventoryRecord.current_stock)
    demand_units = func.sum(InventoryRecord.daily_demand)
    reorder_units = func.sum(InventoryRecord.reorder_point_units)
    metrics = {
        "record_count": total_records,
        "stock_units": stock_units,
        "daily_demand_units": demand_units,
        "average_daily_demand": func.avg(InventoryRecord.daily_demand),
        "below_reorder_count": below_reorder,
        "below_reorder_percentage": 100.0 * below_reorder / func.nullif(total_records, 0),
        "stock_to_reorder_percentage": 100.0 * stock_units / func.nullif(reorder_units, 0),
        "days_of_cover": cast(stock_units, Float) / func.nullif(demand_units, 0),
    }
    if sort_by not in metrics:
        sort_by = "below_reorder_percentage"

    query = latest_rows(db).join(Store, Store.store_id == InventoryRecord.store_id)
    selected = [name_column.label("group_name"), *[expression.label(key) for key, expression in metrics.items()]]
    if id_column is not None:
        selected.append(id_column.label("group_id"))
    sort_expression = metrics[sort_by].desc() if sort_direction.lower() == "desc" else metrics[sort_by].asc()
    rows = query.with_entities(*selected).group_by(name_column, *([id_column] if id_column is not None else [])).order_by(sort_expression, name_column.asc()).limit(max(1, min(limit, 20)) + 1).all()
    max_rows = max(1, min(limit, 20))
    results = []
    for row in rows[:max_rows]:
        entry = {"group_name": row.group_name}
        if id_column is not None:
            entry["group_id"] = row.group_id
        for key in metrics:
            value = getattr(row, key)
            entry[key] = round(float(value), 2) if value is not None else None
        results.append(entry)
    return {
        "group_by": group_by,
        "sorted_by": sort_by,
        "sort_direction": "desc" if sort_direction.lower() == "desc" else "asc",
        "definition": {
            "below_reorder": "current_stock < reorder_point_units",
            "stock_to_reorder_percentage": "sum(current_stock) / sum(reorder_point_units) * 100",
            "days_of_cover": "sum(current_stock) / sum(daily_demand)",
            "basis": "latest record per product and store",
        },
        "rows": results,
        "truncated": len(rows) > max_rows,
    }


def distribution(records, field):
    values = {}
    for record in records:
        key = getattr(record, field)
        values[key] = values.get(key, 0) + 1
    return [{"name": key, "count": value} for key, value in sorted(values.items())]


def critical_inventory(db: Session, limit=20):
    records = latest_rows(db).filter(
        (InventoryRecord.stockout_risk == "Yes") |
        (InventoryRecord.stock_status == "Critical")
    ).order_by(InventoryRecord.recommended_reorder_qty.desc()).limit(limit).all()
    return [record_to_dict(r) for r in records]


def inventory_detail(db: Session, record_id: str):
    record = db.get(InventoryRecord, record_id)
    if not record:
        return None
    item = record_to_dict(record)
    history = db.query(InventoryRecord).filter(
        InventoryRecord.product_id == record.product_id,
        InventoryRecord.store_id == record.store_id,
    ).order_by(InventoryRecord.record_date.desc()).all()
    item["history"] = [record_to_dict(r) for r in history]
    item["formula"] = {
        "safety_stock": "ceil(daily_demand * 0.5)",
        "reorder_point": "daily_demand * lead_time_days + safety_stock_units",
        "recommended_reorder_qty": "max(reorder_point_units - current_stock, 0)",
    }
    return item


def stores(db: Session):
    stores = db.query(Store).order_by(Store.store_id).all()
    records = latest_rows(db).all()
    return [
        {
            "store_id": s.store_id, "name": s.name, "city": s.city, "region": s.region, "status": s.status,
            "inventory_count": sum(r.store_id == s.store_id for r in records),
            "high_risk_count": sum(r.store_id == s.store_id and r.stockout_risk == "Yes" for r in records),
            "recommended_reorder_units": sum(r.recommended_reorder_qty for r in records if r.store_id == s.store_id),
        }
        for s in stores
    ]


def suppliers(db: Session):
    suppliers = db.query(Supplier).order_by(Supplier.supplier_id).all()
    records = latest_rows(db).all()
    return [
        {
            "supplier_id": s.supplier_id, "name": s.name, "contact_email": s.contact_email,
            "region": s.region, "contract_status": s.contract_status,
            "reference_reliability_score": s.reference_reliability_score,
            "inventory_count": sum(r.supplier_id == s.supplier_id for r in records),
            "high_risk_count": sum(r.supplier_id == s.supplier_id and r.stockout_risk == "Yes" for r in records),
        }
        for s in suppliers
    ]
