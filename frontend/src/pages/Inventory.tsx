import { ReactNode, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, InventoryRecord } from "../api";
import CoverBar from "../components/CoverBar";

type Result = { items: InventoryRecord[]; total: number; page: number; page_size: number };
const fields = ["search", "risk", "status", "category", "store", "supplier", "priority"];
const fieldLabels: Record<string, string> = { search: "Search", risk: "Risk", status: "Stock status", category: "Category", store: "Store ID", supplier: "Supplier ID", priority: "Priority" };

export default function Inventory() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setError("");
    api.inventory(params).then(result => { if (live) setData(result); }).catch(e => { if (live) setError(e instanceof Error ? e.message : "Unable to load inventory"); });
    return () => { live = false; };
  }, [params]);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  };
  const clear = () => setParams(new URLSearchParams());
  const page = Number(params.get("page") || 1);
  const pageSize = Number(params.get("page_size") || 20);
  const chips = fields.filter(key => params.has(key) && params.get(key));
  const value = (key: string) => params.get(key) || "";
  const field = (key: string, control: ReactNode) => <label className="inventory-filter" key={key}><span>{fieldLabels[key]}</span>{control}</label>;

  return <section>
    <div className="page-heading"><div><h1>Inventory</h1><p>Latest record per product and store. Suggested quantities are synthetic estimates.</p></div></div>
    <div className="inventory-filter-panel">
      <div className="inventory-filter-heading"><h2>Filters</h2><button className="clear-button" onClick={clear}>Clear all</button></div>
      <div className="inventory-filter-grid">
        {field("search", <input aria-label="Search products" placeholder="Name or keyword" value={value("search")} onChange={e => update("search", e.target.value)} />)}
        {field("risk", <select aria-label="Risk" value={value("risk")} onChange={e => update("risk", e.target.value)}><option value="">Any risk</option><option value="Yes">High risk</option><option value="No">No risk</option></select>)}
        {field("status", <select aria-label="Stock status" value={value("status")} onChange={e => update("status", e.target.value)}><option value="">Any status</option><option>Critical</option><option>Below Reorder Point</option><option>Sufficient</option></select>)}
        {field("category", <input aria-label="Category" placeholder="Any category" value={value("category")} onChange={e => update("category", e.target.value)} />)}
        {field("store", <input aria-label="Store ID" placeholder="Enter store ID" value={value("store")} onChange={e => update("store", e.target.value)} />)}
        {field("supplier", <input aria-label="Supplier ID" placeholder="Enter supplier ID" value={value("supplier")} onChange={e => update("supplier", e.target.value)} />)}
        {field("priority", <select aria-label="Priority" value={value("priority")} onChange={e => update("priority", e.target.value)}><option value="">Any priority</option><option>P1 - Urgent</option><option>P2 - High</option><option>P3 - Monitor</option><option>P4 - Normal</option></select>)}
      </div>
      <div className="inventory-sort"><label>Sort by<select aria-label="Sort inventory" value={params.get("sort") || "product_name"} onChange={e => update("sort", e.target.value)}><option value="product_name">Product name</option><option value="current_stock">Stock</option><option value="daily_demand">Daily demand</option><option value="replenishment_priority">Priority</option><option value="stockout_risk">Risk</option><option value="record_date">Record date</option></select></label><label>Order<select aria-label="Sort direction" value={params.get("direction") || "asc"} onChange={e => update("direction", e.target.value)}><option value="asc">Ascending</option><option value="desc">Descending</option></select></label></div>
      {chips.length > 0 && <div className="filter-chips" aria-label="Active filters">{chips.map(key => <button className="chip" key={key} onClick={() => update(key, "")}>{fieldLabels[key]}: {value(key)} ×</button>)}</div>}
    </div>
    {error ? <div className="state"><div><h2>Inventory could not be loaded</h2><p className="muted">{error}</p><button className="primary" onClick={() => setParams(new URLSearchParams(params))}>Try again</button></div></div> : !data ? <div className="state" aria-label="Loading inventory"><div><span className="spinner" /> Loading inventory…</div></div> : data.items.length === 0 ? <div className="state"><div><h2>No matching inventory records</h2><p className="muted">Clear or change filters to see records.</p><button className="inline-button" onClick={clear}>Clear filters</button></div></div> : <>
      <div className="table-wrap"><table><thead><tr><th className="sticky-product">Product</th><th>Store</th><th className="numeric">Stock</th><th className="numeric">Daily demand</th><th>Stock cover</th><th>Risk</th><th>Priority</th><th className="numeric">Suggested reorder</th></tr></thead><tbody>{data.items.map(r => <tr key={r.inventory_record_id}><td className="sticky-product"><Link className="product-link" title={r.product_name} to={`/inventory/${r.inventory_record_id}`}>{r.product_name}</Link></td><td>{r.store_name || r.store_id}</td><td className="numeric">{r.current_stock}</td><td className="numeric">{r.daily_demand}</td><td><CoverBar cover={r.days_of_stock_cover} leadTime={r.lead_time_days} demand={r.daily_demand} /></td><td><span className={`badge ${r.stockout_risk === "Yes" ? "badge-risk" : "badge-ok"}`}>{r.stockout_risk === "Yes" ? "● High risk" : "✓ No risk"}</span></td><td>{r.replenishment_priority}</td><td className="numeric">{r.recommended_reorder_qty}</td></tr>)}</tbody></table></div>
      <div className="mobile-records">{data.items.map(r => <article className="mobile-record" key={r.inventory_record_id}><Link className="product-link" title={r.product_name} to={`/inventory/${r.inventory_record_id}`}><strong>{r.product_name}</strong><span className="muted">{r.store_name || r.store_id}</span></Link><span className={`badge ${r.stockout_risk === "Yes" ? "badge-risk" : "badge-ok"}`}>{r.stockout_risk === "Yes" ? "High risk" : "No risk"}</span><CoverBar cover={r.days_of_stock_cover} leadTime={r.lead_time_days} demand={r.daily_demand} /><dl><div><dt>Stock</dt><dd>{r.current_stock}</dd></div><div><dt>Daily demand</dt><dd>{r.daily_demand}</dd></div><div><dt>Priority</dt><dd>{r.replenishment_priority}</dd></div><div><dt>Suggested reorder</dt><dd>{r.recommended_reorder_qty}</dd></div></dl></article>)}</div>
      <div className="pagination"><span>{data.total} records · Page {data.page} of {Math.max(1, Math.ceil(data.total / pageSize))}</span><div className="pagination-actions"><button disabled={page <= 1} onClick={() => update("page", String(page - 1))}>Previous</button><button disabled={page * pageSize >= data.total} onClick={() => update("page", String(page + 1))}>Next</button></div></div>
    </>}
  </section>;
}
