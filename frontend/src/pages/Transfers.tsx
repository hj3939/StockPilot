import { FormEvent, useEffect, useState } from "react";
import { api } from "../api";

type Product = { product_id: string; name: string; category: string; total_quantity: number };
type Store = { store_id: string; name: string };
type Balance = { store_id: string; store_name: string; product_id: string; product_name: string; quantity: number };
type Transfer = { transfer_id: string; product_name: string; from_store_name: string; to_store_name: string; quantity: number; reason: string | null; created_at: string };

export default function Transfers() {
  const [products, setProducts] = useState<Product[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [history, setHistory] = useState<Transfer[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [balanceProductQuery, setBalanceProductQuery] = useState("");
  const [balanceStoreId, setBalanceStoreId] = useState("");

  async function load() {
    try {
      const [productData, storeData, balanceData, transferData] = await Promise.all([
        api.products(),
        api.stores(),
        api.balances(),
        api.transfers(),
      ]);
      setProducts(productData);
      setStores(storeData.items);
      setBalances(balanceData);
      setHistory(transferData);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load transfer data");
    }
  }

  useEffect(() => { void load(); }, []);

  const visibleBalances = balances.filter(balance => {
    const query = balanceProductQuery.trim().toLowerCase();
    const matchesProduct = !query || `${balance.product_name} ${balance.product_id}`.toLowerCase().includes(query);
    return matchesProduct && (!balanceStoreId || balance.store_id === balanceStoreId);
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setError("");
    try {
      await api.transferStock({
        product_id: String(form.get("product_id")),
        from_store_id: String(form.get("from_store_id")),
        to_store_id: String(form.get("to_store_id")),
        quantity: String(form.get("quantity")),
        reason: String(form.get("reason") || ""),
      });
      formElement.reset();
      setTransferOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transfer failed");
    } finally {
      setSaving(false);
    }
  }

  return <section>
    <div className="page-heading">
      <div>
        <h1>Stock transfers</h1>
        <p>Move available stock between stores and keep an auditable transfer history.</p>
      </div>
      <button className="primary" onClick={() => { setError(""); setTransferOpen(true); }}>New transfer</button>
    </div>
    {error && !transferOpen && <p className="error" role="alert">{error}</p>}

    <article className="summary-panel transfer-table-panel">
      <div className="filter-section-heading"><h2>Current balances</h2><span className="muted">{visibleBalances.length} of {balances.length}</span></div>
      <div className="page-filter-panel">
        <label className="page-filter">Product<input aria-label="Search current balances by product" value={balanceProductQuery} onChange={event => setBalanceProductQuery(event.target.value)} placeholder="Product name or ID" /></label>
        <label className="page-filter">Store<select aria-label="Filter current balances by store" value={balanceStoreId} onChange={event => setBalanceStoreId(event.target.value)}><option value="">All stores</option>{stores.map(store => <option key={store.store_id} value={store.store_id}>{store.name}</option>)}</select></label>
        <button type="button" className="clear-button" disabled={!balanceProductQuery && !balanceStoreId} onClick={() => { setBalanceProductQuery(""); setBalanceStoreId(""); }}>Clear filters</button>
      </div>
      <div className="table-wrap"><table><thead><tr><th>Store</th><th>Product</th><th>Product ID</th><th className="numeric">Quantity</th></tr></thead><tbody>
        {visibleBalances.map(balance => <tr key={`${balance.store_id}:${balance.product_id}`}><td>{balance.store_name}</td><td>{balance.product_name}</td><td>{balance.product_id}</td><td className="numeric">{Number(balance.quantity).toLocaleString()}</td></tr>)}
        {visibleBalances.length === 0 && <tr><td colSpan={4} className="filter-empty">{balances.length === 0 ? "No stock balances yet." : "No balances match these filters."}</td></tr>}
      </tbody></table></div>
    </article>

    <article className="summary-panel transfer-table-panel">
      <h2>Transfer history</h2>
      <div className="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>From</th><th>To</th><th className="numeric">Quantity</th><th>Reason</th></tr></thead><tbody>
        {history.map(transfer => <tr key={transfer.transfer_id}><td>{new Date(transfer.created_at).toLocaleString()}</td><td>{transfer.product_name}</td><td>{transfer.from_store_name}</td><td>{transfer.to_store_name}</td><td className="numeric">{Number(transfer.quantity).toLocaleString()}</td><td>{transfer.reason || "—"}</td></tr>)}
        {history.length === 0 && <tr><td colSpan={6} className="filter-empty">No transfers have been recorded.</td></tr>}
      </tbody></table></div>
    </article>

    {transferOpen && <div className="modal-backdrop" role="presentation">
      <section className="modal modal-transfer" role="dialog" aria-modal="true" aria-labelledby="transfer-form-title">
        <div className="modal-heading">
          <div><h2 id="transfer-form-title">New transfer</h2><p>Move available stock between stores.</p></div>
          <button type="button" onClick={() => setTransferOpen(false)} aria-label="Close">×</button>
        </div>
        <form className="transfer-form" onSubmit={submit}>
          <label>Product<select name="product_id" required defaultValue=""><option value="" disabled>Select product</option>{products.map(product => <option key={product.product_id} value={product.product_id}>{product.name} ({product.product_id})</option>)}</select></label>
          <label>From store<select name="from_store_id" required defaultValue=""><option value="" disabled>Select source</option>{stores.map(store => <option key={store.store_id} value={store.store_id}>{store.name}</option>)}</select></label>
          <label>To store<select name="to_store_id" required defaultValue=""><option value="" disabled>Select destination</option>{stores.map(store => <option key={store.store_id} value={store.store_id}>{store.name}</option>)}</select></label>
          <label>Quantity<input name="quantity" type="number" min="0.001" step="0.001" required /></label>
          <label>Reason<input name="reason" maxLength={500} placeholder="Optional" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="secondary" onClick={() => setTransferOpen(false)}>Cancel</button>
            <button className="primary" disabled={saving || products.length === 0}>{saving ? "Transferring…" : "Transfer stock"}</button>
          </div>
        </form>
      </section>
    </div>}
  </section>;
}
