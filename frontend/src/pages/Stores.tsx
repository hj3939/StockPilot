import { useEffect, useState } from "react";
import { api } from "../api";
import { Link } from "react-router-dom";

export default function Stores() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => { api.stores().then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <div className="state"><div><h2>Stores could not be loaded</h2><p>{error}</p><button className="primary" onClick={()=>api.stores().then(setData).catch(e=>setError(e.message))}>Try again</button></div></div>;
  if (!data) return <div className="state"><span className="spinner"/> Loading stores…</div>;
  return <section><div className="page-heading"><div><h1>Stores</h1><p>Synthetic store data · {data.snapshot_basis}</p></div></div><div className="table-wrap"><table><thead><tr><th>Name</th><th>City</th><th>Region</th><th>Status</th><th className="numeric">Inventory</th><th className="numeric">High risk</th><th className="numeric">Suggested reorder units</th><th>Action</th></tr></thead><tbody>{data.items.map((s: any) => <tr key={s.store_id}><td>{s.name}</td><td>{s.city}</td><td>{s.region}</td><td>{s.status}</td><td className="numeric">{s.inventory_count}</td><td className="numeric">{s.high_risk_count}</td><td className="numeric">{s.recommended_reorder_units}</td><td><Link to={`/inventory?store=${encodeURIComponent(s.store_id)}`}>View inventory</Link></td></tr>)}</tbody></table></div><div className="mobile-records">{data.items.map((s:any)=><article className="mobile-record" key={s.store_id}><strong>{s.name}</strong><span className="badge">{s.status}</span><dl><div><dt>City</dt><dd>{s.city}</dd></div><div><dt>Region</dt><dd>{s.region}</dd></div><div><dt>Records</dt><dd>{s.inventory_count}</dd></div><div><dt>High risk</dt><dd>{s.high_risk_count}</dd></div></dl><Link to={`/inventory?store=${encodeURIComponent(s.store_id)}`}>View inventory</Link></article>)}</div></section>;
}
