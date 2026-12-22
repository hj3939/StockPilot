import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, InventoryRecord } from "../api";

export default function Inventory() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<{ items: InventoryRecord[]; total: number; page: number } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.inventory(params).then(setData).catch((e) => setError(e.message));
  }, [params]);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next);
  };
  if (error) return <div className="error">Unable to load inventory: {error}</div>;
  return (
    <section>
      <h1>Inventory</h1>
      <div className="filters">
        <input placeholder="Search product" value={params.get("search") || ""} onChange={(e) => update("search", e.target.value)} />
        <select value={params.get("risk") || ""} onChange={(e) => update("risk", e.target.value)}><option value="">Any risk</option><option>Yes</option><option>No</option></select>
        <select value={params.get("status") || ""} onChange={(e) => update("status", e.target.value)}><option value="">Any status</option><option>Critical</option><option>Below Reorder Point</option><option>Sufficient</option></select>
        <select value={params.get("priority") || ""} onChange={(e) => update("priority", e.target.value)}><option value="">Any priority</option><option>P1 - Urgent</option><option>P2 - High</option><option>P3 - Monitor</option><option>P4 - Normal</option></select>
      </div>
      {!data ? <div className="loading">Loading inventory...</div> : data.items.length === 0 ? <p>No matching records.</p> : (
        <>
          <table><thead><tr><th>Product</th><th>Store</th><th>Stock</th><th>Reorder point</th><th>Supplied risk</th><th>Status</th><th>Priority</th></tr></thead>
            <tbody>{data.items.map((r) => <tr key={r.inventory_record_id}><td><Link to={`/inventory/${r.inventory_record_id}`}>{r.product_name}</Link></td><td>{r.store_name || r.store_id}</td><td>{r.current_stock}</td><td>{r.reorder_point_units}</td><td>{r.stockout_risk}</td><td>{r.stock_status}</td><td>{r.replenishment_priority}</td></tr>)}</tbody>
          </table>
          <p className="muted">{data.total} latest-snapshot records</p>
        </>
      )}
    </section>
  );
}
