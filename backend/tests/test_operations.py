import pytest
from fastapi import HTTPException

from app.api.routes.operations import (
    StoreCreate,
    SupplierCreate,
    create_store,
    create_supplier,
)
from app.db.models import Store


class FakeDb:
    def __init__(self):
        self.rows = {}
        self.commits = 0

    def get(self, model, key):
        return self.rows.get((model, key))

    def add(self, row):
        key = row.store_id if isinstance(row, Store) else row.supplier_id
        self.rows[(type(row), key)] = row

    def commit(self):
        self.commits += 1


def test_create_store_persists_trimmed_fields_and_empty_metrics():
    db = FakeDb()
    result = create_store(
        StoreCreate(store_id=" STORE-1 ", name=" Central ", city=" Pune ", region=" West ", status=" Active "),
        db,
        user=None,
        _=None,
    )

    assert result == {
        "store_id": "STORE-1",
        "name": "Central",
        "city": "Pune",
        "region": "West",
        "status": "Active",
        "inventory_count": 0,
        "high_risk_count": 0,
        "recommended_reorder_units": 0,
    }
    assert db.commits == 1


def test_create_supplier_normalizes_email_and_starts_without_inventory():
    db = FakeDb()
    result = create_supplier(
        SupplierCreate(
            supplier_id=" SUP-1 ",
            name=" Supply Co ",
            contact_email="BUYER@EXAMPLE.COM",
            region="West",
            contract_status="Active",
            reference_reliability_score=0.9,
        ),
        db,
        user=None,
        _=None,
    )

    assert result["supplier_id"] == "SUP-1"
    assert result["contact_email"] == "buyer@example.com"
    assert result["reference_reliability_score"] == 0.9
    assert result["inventory_count"] == 0
    assert db.commits == 1


def test_create_store_rejects_duplicate_id():
    db = FakeDb()
    db.rows[(Store, "STORE-1")] = Store(
        store_id="STORE-1", name="Existing", city="Pune", region="West", status="Active"
    )

    with pytest.raises(HTTPException) as error:
        create_store(
            StoreCreate(store_id="STORE-1", name="New", city="Pune", region="West", status="Active"),
            db,
            user=None,
            _=None,
        )

    assert error.value.status_code == 409
    assert db.commits == 0
