import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import SearchableSelect from "../components/SearchableSelect";

type Store = {
  store_id: string;
  name: string;
  city: string;
  region: string;
  status: string;
  inventory_count: number;
  high_risk_count: number;
  recommended_reorder_units: number;
};
type StoresData = { items: Store[]; snapshot_basis: string };

export default function Stores() {
  const [data, setData] = useState<StoresData | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  async function load() {
    try {
      const result = await api.stores() as StoresData;
      setData(result);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load stores");
    }
  }

  useEffect(() => { void load(); }, []);

  const visibleStores = (data?.items || []).filter(store => {
    const search = query.trim().toLowerCase();
    const matchesSearch = !search || `${store.store_id} ${store.name} ${store.city} ${store.region} ${store.status}`.toLowerCase().includes(search);
    return matchesSearch && (!statusFilter || store.status === statusFilter);
  });
  const statuses = [...new Set((data?.items || []).map(store => store.status))].sort();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      await api.createStore({
        store_id: String(form.get("store_id")).trim(),
        name: String(form.get("name")).trim(),
        city: String(form.get("city")).trim(),
        region: String(form.get("region")).trim(),
        status: String(form.get("status")).trim(),
      });
      setOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add store");
    } finally {
      setSaving(false);
    }
  }

  if (!data && error) return <div className="state"><div><h2>Stores could not be loaded</h2><p>{error}</p><button className="primary" onClick={() => void load()}>Try again</button></div></div>;
  if (!data) return <div className="state"><span className="spinner" /> Loading stores…</div>;

  return <section>
    <div className="page-heading">
      <div><h1>Stores</h1><p>Synthetic store data · {data.snapshot_basis}</p></div>
      <button className="primary" onClick={() => { setError(""); setOpen(true); }}>Add store</button>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="page-filter-panel">
      <label className="page-filter">Search stores<input aria-label="Search stores" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name, ID, city, or region" /></label>
      <label className="page-filter">Status<SearchableSelect aria-label="Filter stores by status" value={statusFilter} onValueChange={setStatusFilter} options={[{ value: "", label: "All statuses" }, ...statuses.map(status => ({ value: status, label: status }))]} /></label>
      <span className="filter-result-count" role="status">Showing {visibleStores.length} of {data.items.length}</span>
      <button type="button" className="clear-button" disabled={!query && !statusFilter} onClick={() => { setQuery(""); setStatusFilter(""); }}>Clear filters</button>
    </div>
    <div className="table-wrap"><table><thead><tr><th>Name</th><th>City</th><th>Region</th><th>Status</th><th className="numeric">Inventory</th><th className="numeric">High risk</th><th className="numeric">Suggested reorder units</th><th>Action</th></tr></thead><tbody>
      {visibleStores.map(store => <tr key={store.store_id}><td>{store.name}</td><td>{store.city}</td><td>{store.region}</td><td>{store.status}</td><td className="numeric">{store.inventory_count}</td><td className="numeric">{store.high_risk_count}</td><td className="numeric">{store.recommended_reorder_units}</td><td><Link to={`/inventory?store=${encodeURIComponent(store.store_id)}`}>View inventory</Link></td></tr>)}
      {visibleStores.length === 0 && <tr><td colSpan={8} className="filter-empty">{data.items.length ? "No stores match these filters." : "No stores have been added yet."}</td></tr>}
    </tbody></table></div>
    <div className="mobile-records">{visibleStores.map(store => <article className="mobile-record" key={store.store_id}><strong>{store.name}</strong><span className="badge">{store.status}</span><dl><div><dt>City</dt><dd>{store.city}</dd></div><div><dt>Region</dt><dd>{store.region}</dd></div><div><dt>Records</dt><dd>{store.inventory_count}</dd></div><div><dt>High risk</dt><dd>{store.high_risk_count}</dd></div></dl><Link to={`/inventory?store=${encodeURIComponent(store.store_id)}`}>View inventory</Link></article>)}</div>
    {open && <div className="modal-backdrop" role="presentation">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="store-form-title">
        <div className="modal-heading"><div><h2 id="store-form-title">Add store</h2><p>Enter the store details to add it to your workspace.</p></div><button type="button" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
        <form onSubmit={submit}>
          <label>Store ID<input name="store_id" required maxLength={64} /></label>
          <label>Name<input name="name" required maxLength={255} /></label>
          <label>City<input name="city" required maxLength={255} /></label>
          <label>Region<input name="region" required maxLength={255} /></label>
          <label>Status<input name="status" required maxLength={64} defaultValue="Active" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="secondary" onClick={() => setOpen(false)}>Cancel</button><button className="primary" disabled={saving}>{saving ? "Saving…" : "Add store"}</button></div>
        </form>
      </section>
    </div>}
  </section>;
}
