import { ReactNode, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, InventoryRecord } from "../api";
import CoverBar from "../components/CoverBar";
import SearchableSelect from "../components/SearchableSelect";

type Result = { items: InventoryRecord[]; total: number; page: number; page_size: number };
type Balance = { store_id: string; store_name: string; product_id: string; product_name: string; category: string; quantity: number; reorder_point: number | null; updated_at: string };
const fields = ["search", "risk", "status", "category", "store", "supplier", "priority"];
const fieldLabels: Record<string, string> = { search: "Search", risk: "Risk", status: "Stock status", category: "Category", store: "Store ID", supplier: "Supplier ID", priority: "Priority" };

export default function Inventory() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<Result | null>(null);
  const [balanceData, setBalanceData] = useState<Balance[] | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const isBalanceView = params.get("view") === "balances";

  useEffect(() => {
    let live = true;
    if (isBalanceView) {
      setData(null);
      return () => { live = false; };
    }
    setError("");
    setData(null);
    api.inventory(params).then(result => { if (live) setData(result); }).catch(e => { if (live) setError(e instanceof Error ? e.message : "Unable to load inventory"); });
    return () => { live = false; };
  }, [params, isBalanceView, reloadKey]);

  useEffect(() => {
    let live = true;
    if (!isBalanceView) {
      setBalanceData(null);
      return () => { live = false; };
    }
    setError("");
    setBalanceData(null);
    api.balances().then((rows: Balance[]) => { if (live) setBalanceData(rows); }).catch(e => { if (live) setError(e instanceof Error ? e.message : "Unable to load live balances"); });
    return () => { live = false; };
  }, [isBalanceView, reloadKey]);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  };
  const clear = () => setParams(isBalanceView ? new URLSearchParams("view=balances") : new URLSearchParams());
  const page = Number(params.get("page") || 1);
  const pageSize = Number(params.get("page_size") || 20);
  const chips = fields.filter(key => params.has(key) && params.get(key));
  const value = (key: string) => params.get(key) || "";
  const field = (key: string, control: ReactNode) => <label className="inventory-filter" key={key}><span>{fieldLabels[key]}</span>{control}</label>;
  const allBalances = balanceData || [];
  const balanceSearch = value("search").trim().toLowerCase();
  const selectedStore = value("store");
  const belowReorderOnly = value("balance_status") === "below_reorder";
  const needsReorder = (balance: Balance) => balance.reorder_point !== null && Number(balance.quantity) < Number(balance.reorder_point);
  const visibleBalances = allBalances.filter(balance => {
    const matchesSearch = !balanceSearch || `${balance.product_name} ${balance.product_id} ${balance.category} ${balance.store_name} ${balance.store_id}`.toLowerCase().includes(balanceSearch);
    return matchesSearch && (!selectedStore || balance.store_id === selectedStore) && (!belowReorderOnly || needsReorder(balance));
  });
  const balanceStores = [...new Map(allBalances.map(balance => [balance.store_id, balance.store_name])).entries()];
  const formatQuantity = (quantity: number) => Number(quantity).toLocaleString("en-IN", { maximumFractionDigits: 3 });

  if (error && (isBalanceView ? balanceData === null : data === null)) return <div className="state"><div><h2>Inventory could not be loaded</h2><p className="muted">{error}</p><button className="primary" onClick={() => setReloadKey(value => value + 1)}>Try again</button></div></div>;
  if (isBalanceView && balanceData === null) return <div className="state" aria-label="Loading live balances"><div><span className="spinner" /> Loading live balances…</div></div>;
  if (!isBalanceView && data === null) return <div className="state" aria-label="Loading inventory"><div><span className="spinner" /> Loading inventory…</div></div>;

  if (isBalanceView) return <section>
    <div className="page-heading">
      <div><h1>Inventory</h1><p>Live operational quantities by product and store.</p></div>
      <nav className="inventory-mode-switch" aria-label="Inventory data view">
        <Link to="/inventory">Snapshot</Link><Link className="active" aria-current="page" to="/inventory?view=balances">Live balances</Link>
      </nav>
    </div>
    <div className="inventory-filter-panel">
      <div className="inventory-filter-heading"><h2>Live balance filters</h2><button type="button" className="clear-button" onClick={clear}>Clear all</button></div>
      <div className="inventory-filter-grid balance-filter-grid">
        <label className="inventory-filter"><span>Product</span><input aria-label="Search live balances by product" placeholder="Name, ID, or category" value={value("search")} onChange={event => update("search", event.target.value)} /></label>
        <label className="inventory-filter"><span>Store</span><SearchableSelect aria-label="Filter live balances by store" value={selectedStore} onValueChange={next => update("store", next)} options={[{ value: "", label: "All stores" }, ...balanceStores.map(([storeId, storeName]) => ({ value: storeId, label: storeName }))]} /></label>
        <label className="inventory-filter"><span>Reorder status</span><SearchableSelect aria-label="Filter live balances by reorder status" value={value("balance_status")} onValueChange={next => update("balance_status", next)} options={[{ value: "", label: "All balances" }, { value: "below_reorder", label: "Below reorder point" }]} /></label>
      </div>
    </div>
    <p className="balance-result-count" role="status">Showing {visibleBalances.length.toLocaleString("en-IN")} of {allBalances.length.toLocaleString("en-IN")} balance records</p>
    {visibleBalances.length === 0 ? <div className="state"><div><h2>{allBalances.length ? "No matching balances" : "No live balances yet"}</h2><p className="muted">{allBalances.length ? "Clear or change filters to see live balances." : "Create a product with opening stock or import operational balances."}</p>{allBalances.length > 0 && <button className="inline-button" onClick={clear}>Clear filters</button>}</div></div> : <div className="table-wrap"><table><thead><tr><th>Store</th><th>Product</th><th>Product ID</th><th className="numeric">Units on hand</th><th className="numeric">Reorder point</th><th className="numeric">Units to reorder</th></tr></thead><tbody>
      {visibleBalances.map(balance => {
        const quantity = Number(balance.quantity);
        const reorderPoint = balance.reorder_point === null ? null : Number(balance.reorder_point);
        const shortfall = reorderPoint === null ? null : Math.max(0, reorderPoint - quantity);
        return <tr key={`${balance.store_id}:${balance.product_id}`}><td>{balance.store_name}</td><td>{balance.product_name}</td><td>{balance.product_id}</td><td className="numeric">{formatQuantity(quantity)}</td><td className="numeric">{reorderPoint === null ? "Not set" : formatQuantity(reorderPoint)}</td><td className="numeric">{shortfall === null || shortfall === 0 ? "—" : formatQuantity(shortfall)}</td></tr>;
      })}
    </tbody></table></div>}
  </section>;

  return <section>
    <div className="page-heading">
      <div><h1>Inventory</h1><p>Latest record per product and store. Suggested quantities are synthetic estimates.</p></div>
      <nav className="inventory-mode-switch" aria-label="Inventory data view">
        <Link className="active" aria-current="page" to="/inventory">Snapshot</Link><Link to="/inventory?view=balances">Live balances</Link>
      </nav>
    </div>
    <div className="inventory-filter-panel">
      <div className="inventory-filter-heading"><h2>Filters</h2><button className="clear-button" onClick={clear}>Clear all</button></div>
      <div className="inventory-filter-grid">
        {field("search", <input aria-label="Search products" placeholder="Name or keyword" value={value("search")} onChange={e => update("search", e.target.value)} />)}
        {field("risk", <SearchableSelect aria-label="Risk" value={value("risk")} onValueChange={next => update("risk", next)} options={[{ value: "", label: "Any risk" }, { value: "Yes", label: "High risk" }, { value: "No", label: "No risk" }]} />)}
        {field("status", <SearchableSelect aria-label="Stock status" value={value("status")} onValueChange={next => update("status", next)} options={[{ value: "", label: "Any status" }, { value: "Critical", label: "Critical" }, { value: "Below Reorder Point", label: "Below Reorder Point" }, { value: "Sufficient", label: "Sufficient" }]} />)}
        {field("category", <input aria-label="Category" placeholder="Any category" value={value("category")} onChange={e => update("category", e.target.value)} />)}
        {field("store", <input aria-label="Store ID" placeholder="Enter store ID" value={value("store")} onChange={e => update("store", e.target.value)} />)}
        {field("supplier", <input aria-label="Supplier ID" placeholder="Enter supplier ID" value={value("supplier")} onChange={e => update("supplier", e.target.value)} />)}
        {field("priority", <SearchableSelect aria-label="Priority" value={value("priority")} onValueChange={next => update("priority", next)} options={[{ value: "", label: "Any priority" }, { value: "P1 - Urgent", label: "P1 - Urgent" }, { value: "P2 - High", label: "P2 - High" }, { value: "P3 - Monitor", label: "P3 - Monitor" }, { value: "P4 - Normal", label: "P4 - Normal" }]} />)}
      </div>
      <div className="inventory-sort"><label>Sort by<SearchableSelect aria-label="Sort inventory" value={params.get("sort") || "product_name"} onValueChange={next => update("sort", next)} options={[{ value: "product_name", label: "Product name" }, { value: "current_stock", label: "Stock" }, { value: "daily_demand", label: "Daily demand" }, { value: "replenishment_priority", label: "Priority" }, { value: "stockout_risk", label: "Risk" }, { value: "record_date", label: "Record date" }]} /></label><label>Order<SearchableSelect aria-label="Sort direction" value={params.get("direction") || "asc"} onValueChange={next => update("direction", next)} options={[{ value: "asc", label: "Ascending" }, { value: "desc", label: "Descending" }]} /></label></div>
      {chips.length > 0 && <div className="filter-chips" aria-label="Active filters">{chips.map(key => <button className="chip" key={key} onClick={() => update(key, "")}>{fieldLabels[key]}: {value(key)} ×</button>)}</div>}
    </div>
    {error ? <div className="state"><div><h2>Inventory could not be loaded</h2><p className="muted">{error}</p><button className="primary" onClick={() => setParams(new URLSearchParams(params))}>Try again</button></div></div> : !data ? <div className="state" aria-label="Loading inventory"><div><span className="spinner" /> Loading inventory…</div></div> : data.items.length === 0 ? <div className="state"><div><h2>No matching inventory records</h2><p className="muted">Clear or change filters to see records.</p><button className="inline-button" onClick={clear}>Clear filters</button></div></div> : <>
      <div className="table-wrap"><table className="inventory-table"><thead><tr><th className="inventory-index">#</th><th className="sticky-product">Product</th><th>Store</th><th className="numeric">Stock</th><th className="numeric">Daily demand</th><th>Stock cover <span className="chart-hint" aria-hidden="true">ⓘ</span></th><th>Risk</th><th>Priority</th><th className="numeric">Suggested reorder</th></tr></thead><tbody>{data.items.map((r, index) => {
        const rowNumber = (data.page - 1) * pageSize + index + 1;
        return <tr key={r.inventory_record_id}><td className="inventory-index">{rowNumber}</td><td className="sticky-product"><Link className="product-link" title={r.product_name} to={`/inventory/${r.inventory_record_id}`}>{r.product_name}</Link></td><td>{r.store_name || r.store_id}</td><td className="numeric">{r.current_stock}</td><td className="numeric">{r.daily_demand}</td><td><CoverBar cover={r.days_of_stock_cover} leadTime={r.lead_time_days} demand={r.daily_demand} currentStock={r.current_stock} /></td><td><span className={`badge ${r.stockout_risk === "Yes" ? "badge-risk" : "badge-ok"}`}>{r.stockout_risk === "Yes" ? "● High risk" : "✓ No risk"}</span></td><td>{r.replenishment_priority}</td><td className="numeric">{r.recommended_reorder_qty}</td></tr>;
      })}</tbody></table></div>
      <div className="mobile-records">{data.items.map((r, index) => <article className="mobile-record" key={r.inventory_record_id}><Link className="product-link" title={r.product_name} to={`/inventory/${r.inventory_record_id}`}><strong><span className="mobile-record-index">{(data.page - 1) * pageSize + index + 1}.</span> {r.product_name}</strong><span className="muted">{r.store_name || r.store_id}</span></Link><span className={`badge ${r.stockout_risk === "Yes" ? "badge-risk" : "badge-ok"}`}>{r.stockout_risk === "Yes" ? "High risk" : "No risk"}</span><CoverBar cover={r.days_of_stock_cover} leadTime={r.lead_time_days} demand={r.daily_demand} currentStock={r.current_stock} /><dl><div><dt>Stock</dt><dd>{r.current_stock}</dd></div><div><dt>Daily demand</dt><dd>{r.daily_demand}</dd></div><div><dt>Priority</dt><dd>{r.replenishment_priority}</dd></div><div><dt>Suggested reorder</dt><dd>{r.recommended_reorder_qty}</dd></div></dl></article>)}</div>
      <div className="pagination"><span>{data.total} records · Page {data.page} of {Math.max(1, Math.ceil(data.total / pageSize))}</span><div className="pagination-actions"><button disabled={page <= 1} onClick={() => update("page", String(page - 1))}>Previous</button><button disabled={page * pageSize >= data.total} onClick={() => update("page", String(page + 1))}>Next</button></div></div>
    </>}
  </section>;
}
