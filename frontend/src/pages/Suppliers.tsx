import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import SearchableSelect from "../components/SearchableSelect";

type Supplier = {
  supplier_id: string;
  name: string;
  contact_email: string;
  region: string;
  contract_status: string;
  reference_reliability_score: number;
  inventory_count: number;
  high_risk_count: number;
};
type SuppliersData = { items: Supplier[]; snapshot_basis: string };

export default function Suppliers() {
  const [data, setData] = useState<SuppliersData | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [contractFilter, setContractFilter] = useState("");

  async function load() {
    try {
      const result = await api.suppliers() as SuppliersData;
      setData(result);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load suppliers");
    }
  }

  useEffect(() => { void load(); }, []);

  const visibleSuppliers = (data?.items || []).filter(supplier => {
    const search = query.trim().toLowerCase();
    const matchesSearch = !search || `${supplier.supplier_id} ${supplier.name} ${supplier.contact_email} ${supplier.region} ${supplier.contract_status}`.toLowerCase().includes(search);
    return matchesSearch && (!contractFilter || supplier.contract_status === contractFilter);
  });
  const contractStatuses = [...new Set((data?.items || []).map(supplier => supplier.contract_status))].sort();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      await api.createSupplier({
        supplier_id: String(form.get("supplier_id")).trim(),
        name: String(form.get("name")).trim(),
        contact_email: String(form.get("contact_email")).trim(),
        region: String(form.get("region")).trim(),
        contract_status: String(form.get("contract_status")).trim(),
        reference_reliability_score: Number(form.get("reference_reliability_score")),
      });
      setOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add supplier");
    } finally {
      setSaving(false);
    }
  }

  if (!data && error) return <div className="state"><div><h2>Suppliers could not be loaded</h2><p>{error}</p><button className="primary" onClick={() => void load()}>Try again</button></div></div>;
  if (!data) return <div className="state"><span className="spinner" /> Loading suppliers…</div>;

  return <section>
    <div className="page-heading">
      <div><h1>Suppliers</h1><p>Synthetic supplier data · {data.snapshot_basis}</p></div>
      <button className="primary" onClick={() => { setError(""); setOpen(true); }}>Add supplier</button>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="page-filter-panel">
      <label className="page-filter">Search suppliers<input aria-label="Search suppliers" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name, ID, email, or region" /></label>
      <label className="page-filter">Contract status<SearchableSelect aria-label="Filter suppliers by contract status" value={contractFilter} onValueChange={setContractFilter} options={[{ value: "", label: "All statuses" }, ...contractStatuses.map(status => ({ value: status, label: status }))]} /></label>
      <span className="filter-result-count" role="status">Showing {visibleSuppliers.length} of {data.items.length}</span>
      <button type="button" className="clear-button" disabled={!query && !contractFilter} onClick={() => { setQuery(""); setContractFilter(""); }}>Clear filters</button>
    </div>
    <div className="table-wrap"><table><thead><tr><th>Name</th><th>Region</th><th>Contract</th><th className="numeric">Reference reliability</th><th className="numeric">Linked records</th><th className="numeric">High risk</th><th>Action</th></tr></thead><tbody>
      {visibleSuppliers.map(supplier => <tr key={supplier.supplier_id}><td>{supplier.name}</td><td>{supplier.region}</td><td>{supplier.contract_status}</td><td className="numeric">{supplier.reference_reliability_score}</td><td className="numeric">{supplier.inventory_count}</td><td className="numeric">{supplier.high_risk_count}</td><td><Link to={`/inventory?supplier=${encodeURIComponent(supplier.supplier_id)}`}>View inventory</Link></td></tr>)}
      {visibleSuppliers.length === 0 && <tr><td colSpan={7} className="filter-empty">{data.items.length ? "No suppliers match these filters." : "No suppliers have been added yet."}</td></tr>}
    </tbody></table></div>
    <div className="mobile-records">{visibleSuppliers.map(supplier => <article className="mobile-record" key={supplier.supplier_id}><strong>{supplier.name}</strong><span className="badge">{supplier.contract_status}</span><dl><div><dt>Region</dt><dd>{supplier.region}</dd></div><div><dt>Reliability</dt><dd>{supplier.reference_reliability_score}</dd></div><div><dt>Records</dt><dd>{supplier.inventory_count}</dd></div><div><dt>High risk</dt><dd>{supplier.high_risk_count}</dd></div></dl><Link to={`/inventory?supplier=${encodeURIComponent(supplier.supplier_id)}`}>View inventory</Link></article>)}</div>
    {open && <div className="modal-backdrop" role="presentation">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="supplier-form-title">
        <div className="modal-heading"><div><h2 id="supplier-form-title">Add supplier</h2><p>Enter the supplier details to add it to your workspace.</p></div><button type="button" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
        <form onSubmit={submit}>
          <label>Supplier ID<input name="supplier_id" required maxLength={64} /></label>
          <label>Name<input name="name" required maxLength={255} /></label>
          <label>Contact email<input name="contact_email" type="email" required maxLength={255} /></label>
          <label>Region<input name="region" required maxLength={255} /></label>
          <label>Contract status<input name="contract_status" required maxLength={64} defaultValue="Active" /></label>
          <label>Reference reliability score<input name="reference_reliability_score" type="number" min="0" max="1" step="0.01" required defaultValue="0.9" /><small>Enter a value between 0 and 1.</small></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="secondary" onClick={() => setOpen(false)}>Cancel</button><button className="primary" disabled={saving}>{saving ? "Saving…" : "Add supplier"}</button></div>
        </form>
      </section>
    </div>}
  </section>;
}
