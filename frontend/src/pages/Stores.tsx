import { useEffect, useState } from "react";
import { api } from "../api";

export default function Stores() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => { api.stores().then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <div className="error">Unable to load stores: {error}</div>;
  if (!data) return <div className="loading">Loading stores...</div>;
  return <section><h1>Stores</h1><p className="muted">Synthetic locations</p><table><thead><tr><th>Name</th><th>City</th><th>Region</th><th>Status</th><th>Inventory</th><th>High risk</th></tr></thead><tbody>{data.items.map((s: any) => <tr key={s.store_id}><td>{s.name}</td><td>{s.city}</td><td>{s.region}</td><td>{s.status}</td><td>{s.inventory_count}</td><td>{s.high_risk_count}</td></tr>)}</tbody></table></section>;
}
