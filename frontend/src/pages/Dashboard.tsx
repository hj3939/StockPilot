import { useEffect, useState } from "react";
import { Bar, BarChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.dashboard().then(setData).catch((e) => setError(e.message));
  }, []);
  if (error) return <div className="error">Unable to load dashboard: {error}</div>;
  if (!data) return <div className="loading">Loading dashboard...</div>;
  return (
    <section>
      <h1>Inventory dashboard</h1>
      <p className="muted">Latest snapshot per product and store</p>
      <div className="kpis">
        <article><span>Total records</span><strong>{data.total_records}</strong></article>
        <article><span>Supplied high risk</span><strong>{data.high_risk_count}</strong></article>
        <article><span>High-risk percentage</span><strong>{data.high_risk_percentage}%</strong></article>
        <article><span>Low stock</span><strong>{data.low_stock_count}</strong></article>
      </div>
      <div className="charts">
        <article><h2>Status</h2><ResponsiveContainer width="100%" height={260}><PieChart><Pie data={data.status_distribution} dataKey="count" nameKey="name" fill="#2563eb" label /><Tooltip /></PieChart></ResponsiveContainer></article>
        <article><h2>Priority</h2><ResponsiveContainer width="100%" height={260}><BarChart data={data.priority_distribution}><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="count" fill="#14b8a6" /></BarChart></ResponsiveContainer></article>
        <article><h2>Risk by store</h2><ResponsiveContainer width="100%" height={260}><BarChart data={data.store_risk}><XAxis dataKey="store_name" hide /><YAxis /><Tooltip /><Bar dataKey="high_risk_count" fill="#ef4444" /></BarChart></ResponsiveContainer></article>
      </div>
      <p className="muted">Synthetic priority and replenishment quantities are demo estimates, not forecasts or purchase orders.</p>
    </section>
  );
}
