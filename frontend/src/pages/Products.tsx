import { FormEvent, useEffect, useState } from "react";
import { api } from "../api";
import SearchableSelect from "../components/SearchableSelect";

type Product = { product_id: string; name: string; category: string; total_quantity: number };
type Store = { store_id: string; name: string; city: string; region: string };

export default function Products() {
  const [items, setItems] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  async function load() { try { const [products, storeData] = await Promise.all([api.products(), api.stores()]); setItems(products); setStores(storeData.items); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Could not load products"); } }
  useEffect(() => { void load(); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const form = new FormData(event.currentTarget);
    try { await api.createProduct({ product_id: String(form.get("product_id")).trim(), name: String(form.get("name")).trim(), category: String(form.get("category")).trim(), store_id: String(form.get("store_id")), opening_quantity: String(form.get("opening_quantity")), reorder_point: String(form.get("reorder_point") || "").trim() || null }); setOpen(false); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not add product"); }
    finally { setSaving(false); }
  }
  const categories = [...new Set(items.map(product => product.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const visible = items.filter(p => (!category || p.category === category) && `${p.product_id} ${p.name} ${p.category}`.toLowerCase().includes(query.toLowerCase()));
  return <section><div className="page-heading"><div><h1>Products</h1><p>Product catalog and current operational stock across stores.</p></div><button className="primary" onClick={() => setOpen(true)}>Add product</button></div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="audit-filter-panel product-filter-panel">
      <label className="audit-filter">Search products<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, product ID, or category" /></label>
      <label className="audit-filter">Category<SearchableSelect aria-label="Filter products by category" value={category} onValueChange={setCategory} options={[{ value: "", label: "All categories" }, ...categories.map(value => ({ value, label: value }))]} /></label>
    </div>
    <div className="table-wrap"><table><thead><tr><th>Product ID</th><th>Name</th><th>Category</th><th className="numeric">Current stock</th></tr></thead><tbody>{visible.map(p => <tr key={p.product_id}><td>{p.product_id}</td><td>{p.name}</td><td>{p.category}</td><td className="numeric">{Number(p.total_quantity).toLocaleString()}</td></tr>)}{visible.length === 0 && <tr><td colSpan={4} className="filter-empty">No products match these filters.</td></tr>}</tbody></table></div>
    {open && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="product-form-title"><div className="modal-heading"><div><h2 id="product-form-title">Add product</h2><p>Choose a store and set its opening stock and optional reorder point.</p></div><button onClick={() => setOpen(false)} aria-label="Close">×</button></div><form onSubmit={submit}><label>Product ID<input name="product_id" required maxLength={64} /></label><label>Name<input name="name" required maxLength={255} /></label><label>Category<input name="category" required maxLength={128} /></label><label>Store<SearchableSelect aria-label="Select store" name="store_id" required placeholder="Select store" options={stores.map(store => ({ value: store.store_id, label: `${store.name} · ${store.city}, ${store.region}` }))} /></label><label>Opening quantity<input name="opening_quantity" type="number" min="0" step="0.001" required defaultValue="0" /></label><label>Reorder point<input name="reorder_point" type="number" min="0" step="0.001" placeholder="Optional" /></label>{error && <p className="form-error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary" onClick={() => setOpen(false)}>Cancel</button><button className="primary" disabled={saving || stores.length === 0}>{saving ? "Saving…" : "Add product"}</button></div></form></section></div>}
  </section>;
}
