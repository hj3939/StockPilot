from mcp.server.fastmcp import FastMCP
from sqlalchemy import select
from app.db.session import SessionLocal
from app.db.models import InventoryRecord
from app.services.inventory import paginated_inventory, dashboard_summary, inventory_detail, critical_inventory


mcp = FastMCP("StockPilot Inventory MCP", host="0.0.0.0", port=8001, stateless_http=True)


@mcp.tool()
def query_inventory(search: str = "", risk: str = "", status: str = "", category: str = "", store: str = "", supplier: str = "", priority: str = "", sort: str = "product_name", direction: str = "asc", limit: int = 20) -> dict:
    """Read-only bounded inventory list using shared SQL services."""
    limit = max(1, min(limit, 100))
    with SessionLocal() as db:
        return paginated_inventory(db, 1, limit, search, risk, status, category, store, supplier, priority, sort, direction)


@mcp.tool()
def aggregate_inventory() -> dict:
    """SQL aggregates for counts and distributions."""
    with SessionLocal() as db:
        data = dashboard_summary(db)
        return {k: data[k] for k in ["total_records","high_risk_count","high_risk_percentage","low_stock_count","critical_count","status_distribution","priority_distribution","replenishment","snapshot_basis"]}


@mcp.tool()
def search_inventory(query: str, limit: int = 20) -> dict:
    """Meaning-oriented context search. Exact text fallback is bounded and filterable."""
    limit = max(1, min(limit, 100))
    with SessionLocal() as db:
        term = f"%{query}%"
        rows = db.query(InventoryRecord).filter(
            InventoryRecord.assistant_context.ilike(term)
        ).limit(limit).all()
        return {"items": [r.inventory_record_id for r in rows], "retrieval_mode": "sql_fallback", "truncated": len(rows) == limit}


@mcp.tool()
def get_inventory_record(inventory_record_id: str) -> dict:
    """Get one record and its history."""
    with SessionLocal() as db:
        return inventory_detail(db, inventory_record_id)


@mcp.tool()
def get_supplier_context(supplier_id: str) -> dict:
    """Read supplier context and linked record risk counts."""
    with SessionLocal() as db:
        supplier = db.get(__import__("app.db.models", fromlist=["Supplier"]).Supplier, supplier_id)
        if not supplier:
            return {"found": False}
        records = db.query(InventoryRecord).filter(InventoryRecord.supplier_id == supplier_id).all()
        return {
            "supplier_id": supplier.supplier_id,
            "name": supplier.name,
            "region": supplier.region,
            "contract_status": supplier.contract_status,
            "reference_reliability_score": supplier.reference_reliability_score,
            "linked_record_count": len(records),
            "high_risk_count": sum(r.stockout_risk == "Yes" for r in records),
        }


@mcp.tool()
def describe_dataset() -> dict:
    """Describe fields, snapshot basis, assumptions and limitations."""
    return {
        "data": "2,800 synthetic inventory records across 20 synthetic stores and 20 synthetic suppliers",
        "snapshot_basis": "latest per product and store",
        "stockout_risk": "opaque supplied label",
        "low_stock": "current_stock < reorder_point_units",
        "limitations": ["static demo data", "one snapshot per product/store in the supplied file", "no forecasting", "no purchase orders"],
    }


if __name__ == "__main__":
    mcp.run(transport="streamable-http")
