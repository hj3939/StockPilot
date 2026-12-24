import re
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.api.routes.auth import get_current_user, require_csrf
from app.db.models import InventoryBalance, Product, StockTransfer, Store, Supplier, User
from app.db.session import get_db

router = APIRouter(prefix="/api/v1", tags=["operations"])


class ProductCreate(BaseModel):
    product_id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    category: str = Field(min_length=1, max_length=128)
    store_id: str = Field(min_length=1, max_length=64)
    opening_quantity: Decimal = Field(default=Decimal("0"), ge=0, max_digits=14, decimal_places=3)
    reorder_point: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=3)


class StoreCreate(BaseModel):
    store_id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    city: str = Field(min_length=1, max_length=255)
    region: str = Field(min_length=1, max_length=255)
    status: str = Field(min_length=1, max_length=64)


class SupplierCreate(BaseModel):
    supplier_id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    contact_email: str = Field(min_length=1, max_length=255)
    region: str = Field(min_length=1, max_length=255)
    contract_status: str = Field(min_length=1, max_length=64)
    reference_reliability_score: float = Field(ge=0, le=1)


class TransferCreate(BaseModel):
    product_id: str = Field(min_length=1, max_length=64)
    from_store_id: str = Field(min_length=1, max_length=64)
    to_store_id: str = Field(min_length=1, max_length=64)
    quantity: Decimal = Field(gt=0, max_digits=14, decimal_places=3)
    reason: str | None = Field(default=None, max_length=500)


@router.post("/stores", status_code=201)
def create_store(payload: StoreCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user), _: None = Depends(require_csrf)):
    store_id = payload.store_id.strip()
    name, city, region, status = (payload.name.strip(), payload.city.strip(), payload.region.strip(), payload.status.strip())
    if not all((store_id, name, city, region, status)):
        raise HTTPException(status_code=422, detail="Store ID, name, city, region, and status are required")
    if db.get(Store, store_id):
        raise HTTPException(status_code=409, detail="Store ID already exists")

    store = Store(store_id=store_id, name=name, city=city, region=region, status=status)
    db.add(store)
    db.commit()
    return {
        "store_id": store.store_id, "name": store.name, "city": store.city, "region": store.region,
        "status": store.status, "inventory_count": 0, "high_risk_count": 0, "recommended_reorder_units": 0,
    }


@router.post("/suppliers", status_code=201)
def create_supplier(payload: SupplierCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user), _: None = Depends(require_csrf)):
    supplier_id = payload.supplier_id.strip()
    name, email, region, contract_status = (
        payload.name.strip(), payload.contact_email.strip().lower(),
        payload.region.strip(), payload.contract_status.strip(),
    )
    if not all((supplier_id, name, email, region, contract_status)):
        raise HTTPException(status_code=422, detail="Supplier ID, name, email, region, and contract status are required")
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(status_code=422, detail="Enter a valid contact email")
    if db.get(Supplier, supplier_id):
        raise HTTPException(status_code=409, detail="Supplier ID already exists")

    supplier = Supplier(
        supplier_id=supplier_id, name=name, contact_email=email, region=region,
        contract_status=contract_status, reference_reliability_score=payload.reference_reliability_score,
    )
    db.add(supplier)
    db.commit()
    return {
        "supplier_id": supplier.supplier_id, "name": supplier.name, "contact_email": supplier.contact_email,
        "region": supplier.region, "contract_status": supplier.contract_status,
        "reference_reliability_score": supplier.reference_reliability_score,
        "inventory_count": 0, "high_risk_count": 0,
    }


@router.get("/products")
def list_products(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.execute(
        select(Product, func.coalesce(func.sum(InventoryBalance.quantity), 0).label("total_quantity"))
        .outerjoin(InventoryBalance, InventoryBalance.product_id == Product.product_id)
        .where(Product.active.is_(True))
        .group_by(Product.product_id)
        .order_by(Product.name, Product.product_id)
    ).all()
    return [{"product_id": p.product_id, "name": p.name, "category": p.category,
             "total_quantity": quantity} for p, quantity in rows]


@router.post("/products", status_code=201)
def create_product(payload: ProductCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user), _: None = Depends(require_csrf)):
    product_id = payload.product_id.strip()
    name, category = payload.name.strip(), payload.category.strip()
    if not product_id or not name or not category:
        raise HTTPException(status_code=422, detail="Product ID, name, and category are required")
    if db.get(Product, product_id):
        raise HTTPException(status_code=409, detail="Product ID already exists")
    if db.get(Store, payload.store_id) is None:
        raise HTTPException(status_code=404, detail="Store not found")
    product = Product(product_id=product_id, name=name, category=category)
    db.add(product)
    db.flush()
    now = datetime.now(timezone.utc)
    db.add(InventoryBalance(
        store_id=payload.store_id, product_id=product_id,
        quantity=payload.opening_quantity, reorder_point=payload.reorder_point, updated_at=now,
    ))
    db.commit()
    return {"product_id": product.product_id, "name": product.name, "category": product.category,
            "store_id": payload.store_id, "opening_quantity": payload.opening_quantity,
            "reorder_point": payload.reorder_point, "total_quantity": payload.opening_quantity}


@router.get("/inventory/balances")
def list_balances(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.execute(
        select(InventoryBalance, Product.name, Product.category, Store.name)
        .join(Product, Product.product_id == InventoryBalance.product_id)
        .join(Store, Store.store_id == InventoryBalance.store_id)
        .order_by(Store.name, Product.name)
    ).all()
    return [{"store_id": b.store_id, "store_name": store_name, "product_id": b.product_id,
             "product_name": product_name, "category": category, "quantity": b.quantity,
             "reorder_point": b.reorder_point,
             "updated_at": b.updated_at} for b, product_name, category, store_name in rows]


@router.post("/inventory/transfers", status_code=201)
def transfer_stock(payload: TransferCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user), _: None = Depends(require_csrf)):
    if payload.from_store_id == payload.to_store_id:
        raise HTTPException(status_code=422, detail="Source and destination stores must differ")
    if not db.get(Product, payload.product_id):
        raise HTTPException(status_code=404, detail="Product not found")
    store_ids = set(db.scalars(select(Store.store_id).where(Store.store_id.in_([payload.from_store_id, payload.to_store_id]))).all())
    if store_ids != {payload.from_store_id, payload.to_store_id}:
        raise HTTPException(status_code=404, detail="Source or destination store not found")

    now = datetime.now(timezone.utc)
    source = db.scalar(
        select(InventoryBalance)
        .where(InventoryBalance.store_id == payload.from_store_id, InventoryBalance.product_id == payload.product_id)
        .with_for_update()
    )
    if source is None or source.quantity < payload.quantity:
        raise HTTPException(status_code=409, detail="Insufficient stock at the source store")
    source.quantity -= payload.quantity
    source.updated_at = now
    destination_insert = insert(InventoryBalance).values(
        store_id=payload.to_store_id, product_id=payload.product_id,
        quantity=payload.quantity, reorder_point=source.reorder_point, updated_at=now,
    )
    db.execute(destination_insert.on_conflict_do_update(
        index_elements=[InventoryBalance.store_id, InventoryBalance.product_id],
        set_={
            "quantity": InventoryBalance.quantity + destination_insert.excluded.quantity,
            "updated_at": now,
        },
    ))
    transfer = StockTransfer(
        transfer_id=str(uuid4()), product_id=payload.product_id,
        from_store_id=payload.from_store_id, to_store_id=payload.to_store_id,
        quantity=payload.quantity, reason=payload.reason.strip() if payload.reason else None,
        created_by=user.id, created_at=now,
    )
    db.add(transfer)
    db.commit()
    return {"transfer_id": transfer.transfer_id, "product_id": transfer.product_id,
            "from_store_id": transfer.from_store_id, "to_store_id": transfer.to_store_id,
            "quantity": transfer.quantity, "created_at": transfer.created_at}


@router.get("/inventory/transfers")
def list_transfers(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.execute(
        select(StockTransfer, Product.name, Store.name)
        .join(Product, Product.product_id == StockTransfer.product_id)
        .join(Store, Store.store_id == StockTransfer.from_store_id)
        .order_by(StockTransfer.created_at.desc())
    ).all()
    # Resolve destination labels in one pass to avoid extra per-row queries.
    store_names = dict(db.execute(select(Store.store_id, Store.name)).all())
    return [{"transfer_id": t.transfer_id, "product_id": t.product_id, "product_name": product_name,
             "from_store_id": t.from_store_id, "from_store_name": from_name,
             "to_store_id": t.to_store_id, "to_store_name": store_names[t.to_store_id],
             "quantity": t.quantity, "reason": t.reason, "created_at": t.created_at}
            for t, product_name, from_name in rows]
