from mcp.server.fastmcp import FastMCP
from sqlalchemy import select
from sentence_transformers import SentenceTransformer
from app.db.session import SessionLocal
from app.db.models import InventoryRecord
from app.services.inventory import paginated_inventory, dashboard_summary, inventory_detail, critical_inventory, latest_rows, record_to_dict, grouped_inventory_summary


mcp = FastMCP("StockPilot Inventory MCP", host="0.0.0.0", port=8001, stateless_http=True)
EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
_encoder = None


def _get_encoder():
    global _encoder
    if _encoder is None:
        _encoder = SentenceTransformer(EMBEDDING_MODEL)
    return _encoder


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
def analyze_inventory(group_by: str, sort_by: str = "below_reorder_percentage", sort_direction: str = "asc", limit: int = 20) -> dict:
    """Compare latest stock and demand aggregates by city, store, category, or supplier.

    Metrics include stock units, total and average daily demand, records below
    reorder point, stock-to-reorder percentage, and weighted days of cover.
    """
    with SessionLocal() as db:
        return grouped_inventory_summary(db, group_by, sort_by, sort_direction, limit)


@mcp.tool()
def search_inventory(query: str, limit: int = 20, risk: str = "", status: str = "", category: str = "", store: str = "", supplier: str = "", priority: str = "") -> dict:
    """Find semantically relevant inventory records, with optional exact filters."""
    limit = max(1, min(limit, 100))
    with SessionLocal() as db:
        q = latest_rows(db)
        if risk: q = q.filter(InventoryRecord.stockout_risk.ilike(risk))
        if status: q = q.filter(InventoryRecord.stock_status.ilike(status))
        if category: q = q.filter(InventoryRecord.category.ilike(f"%{category}%"))
        if store: q = q.filter(InventoryRecord.store_id.ilike(f"%{store}%") | InventoryRecord.store.has(name=store))
        if supplier: q = q.filter(InventoryRecord.supplier_name.ilike(f"%{supplier}%"))
        if priority: q = q.filter(InventoryRecord.replenishment_priority.ilike(priority))
        has_embeddings = db.query(InventoryRecord.inventory_record_id).filter(InventoryRecord.embedding.is_not(None)).first()
        if has_embeddings:
            vector = _get_encoder().encode(query, normalize_embeddings=True).tolist()
            rows = q.filter(InventoryRecord.embedding.is_not(None)).order_by(InventoryRecord.embedding.cosine_distance(vector)).limit(limit + 1).all()
            mode = "hybrid_vector_sql" if any((risk, status, category, store, supplier, priority)) else "vector"
        else:
            rows = q.filter(InventoryRecord.assistant_context.ilike(f"%{query}%")).limit(limit + 1).all()
            mode = "sql_fallback"
        return {"items": [record_to_dict(r) for r in rows[:limit]], "retrieval_mode": mode, "truncated": len(rows) > limit}


@mcp.tool()
def get_inventory_record(inventory_record_id: str, include_history: bool = False, history_limit: int = 5) -> dict:
    """Get one record, with optional bounded record history."""
    with SessionLocal() as db:
        item = inventory_detail(db, inventory_record_id)
        if item and not include_history:
            item.pop("history", None)
        elif item:
            item["history"] = item.get("history", [])[:max(1, min(history_limit, 5))]
        return item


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
