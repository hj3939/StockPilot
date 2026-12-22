import { useEffect, useState } from "react";
import { api } from "../api";

export default function Suppliers() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => { api.suppliers().then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <div className="error">Unable to load suppliers: {error}</div>;
  if (!data) return <div className="loading">Loading suppliers...</div>;
  return <section><h1>Suppliers</h1><p className="muted">Synthetic supplier data</p><table><thead><tr><th>Name</th><th>Region</th><th>Contract</th><th>Reference reliability</th><th>Linked records</th><th>High risk</th></tr></thead><tbody>{data.items.map((s: any) => <tr key={s.supplier_id}><td>{s.name}</td><td>{s.region}</td><td>{s.contract_status}</td><td>{s.reference_reliability_score}</td><td>{s.inventory_count}</td><td>{s.high_risk_count}</td></tr>)}</tbody></table></section>;
}
