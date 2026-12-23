import { useEffect, useState } from "react";
import { api } from "../api";
import { Link } from "react-router-dom";

export default function Suppliers() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => { api.suppliers().then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <div className="state"><div><h2>Suppliers could not be loaded</h2><p>{error}</p><button className="primary" onClick={()=>api.suppliers().then(setData).catch(e=>setError(e.message))}>Try again</button></div></div>;
  if (!data) return <div className="state"><span className="spinner"/> Loading suppliers…</div>;
  return <section><div className="page-heading"><div><h1>Suppliers</h1><p>Synthetic supplier data · {data.snapshot_basis}</p></div></div><div className="table-wrap"><table><thead><tr><th>Name</th><th>Region</th><th>Contract</th><th className="numeric">Reference reliability</th><th className="numeric">Linked records</th><th className="numeric">High risk</th><th>Action</th></tr></thead><tbody>{data.items.map((s: any) => <tr key={s.supplier_id}><td>{s.name}</td><td>{s.region}</td><td>{s.contract_status}</td><td className="numeric">{s.reference_reliability_score}</td><td className="numeric">{s.inventory_count}</td><td className="numeric">{s.high_risk_count}</td><td><Link to={`/inventory?supplier=${encodeURIComponent(s.supplier_id)}`}>View inventory</Link></td></tr>)}</tbody></table></div><div className="mobile-records">{data.items.map((s:any)=><article className="mobile-record" key={s.supplier_id}><strong>{s.name}</strong><span className="badge">{s.contract_status}</span><dl><div><dt>Region</dt><dd>{s.region}</dd></div><div><dt>Reliability</dt><dd>{s.reference_reliability_score}</dd></div><div><dt>Records</dt><dd>{s.inventory_count}</dd></div><div><dt>High risk</dt><dd>{s.high_risk_count}</dd></div></dl><Link to={`/inventory?supplier=${encodeURIComponent(s.supplier_id)}`}>View inventory</Link></article>)}</div></section>;
}
