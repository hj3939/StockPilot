from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.api.routes.auth import get_current_user
from app.db.models import User
from app.db.session import get_db
from app.services.inventory import (
    critical_inventory,
    dashboard_summary,
    inventory_detail,
    paginated_inventory,
    stores,
    suppliers,
)

router = APIRouter(prefix="/api/v1", tags=["inventory"])


@router.get("/dashboard/summary")
def dashboard(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return dashboard_summary(db)


@router.get("/inventory")
def inventory(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str = "",
    risk: str = "",
    status: str = "",
    category: str = "",
    store: str = "",
    supplier: str = "",
    priority: str = "",
    sort: str = "product_name",
    direction: str = "asc",
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    allowed = {"product_name", "product_id", "current_stock", "daily_demand", "reorder_point_units", "replenishment_priority", "stockout_risk", "record_date"}
    if sort not in allowed:
        raise HTTPException(status_code=400, detail="Unsupported sort field")
    if direction not in {"asc", "desc"}:
        raise HTTPException(status_code=400, detail="Unsupported sort direction")
    return paginated_inventory(db, page, page_size, search, risk, status, category, store, supplier, priority, sort, direction)


@router.get("/inventory/critical")
def critical(limit: int = Query(20, ge=1, le=100), db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return {"items": critical_inventory(db, limit), "snapshot_basis": "latest per product and store"}


@router.get("/inventory/{inventory_record_id}")
def detail(inventory_record_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    item = inventory_detail(db, inventory_record_id)
    if not item:
        raise HTTPException(status_code=404, detail="Inventory record not found")
    return item


@router.get("/stores")
def store_list(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return {"items": stores(db), "snapshot_basis": "latest per product and store"}


@router.get("/suppliers")
def supplier_list(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return {"items": suppliers(db), "snapshot_basis": "latest per product and store"}
