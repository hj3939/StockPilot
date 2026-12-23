import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, InventoryRecord } from "../api";
import ChartTooltip from "../components/ChartTooltip";
import { coverTooltipDetails } from "../components/CoverBar";

type Distribution = { name: string; count: number };
type StoreRisk = { store_id: string; store_name: string; high_risk_count: number; inventory_count: number };
type StoreStock = { store_id: string; store_name: string; below_reorder_count: number; reorder_units: number };
type DashboardData = {
  total_records: number;
  high_risk_count: number;
  high_risk_percentage: number;
  status_distribution: Distribution[];
  priority_distribution: Distribution[];
  store_risk: StoreRisk[];
  snapshot_basis: string;
  operational: {
    active_products: number;
    units_on_hand: number;
    below_reorder_count: number;
    stores_below_reorder_count: number;
    reorder_units: number;
    store_stock: StoreStock[];
  };
};

const number = (value: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value || 0);

function Runway({ item }: { item: InventoryRecord }) {
  const cover = Math.max(0, item.days_of_stock_cover || 0);
  const lead = Math.max(0, item.lead_time_days || 0);
  const max = Math.max(cover, lead, 14);
  const short = cover < lead;
  const chartDetails = coverTooltipDetails({
    cover: item.days_of_stock_cover,
    leadTime: item.lead_time_days,
    demand: item.daily_demand,
    currentStock: item.current_stock,
  });
  return <div className="runway-row">
    <Link className="runway-product" title={`${item.product_name} · ${item.store_name || item.store_id}`} to={`/inventory/${item.inventory_record_id}`}>
      {item.product_name}<span>{item.store_name || item.store_id}</span>
    </Link>
    <ChartTooltip label={`${item.product_name} · ${item.store_name || item.store_id}`} details={chartDetails}>
    <div className={`runway-bar ${short ? "runway-short" : ""}`} aria-hidden="true">
      <span className="runway-fill" style={{ width: `${Math.min(100, cover / max * 100)}%` }} />
      {short && <span className="runway-gap" style={{ left: `${Math.min(100, cover / max * 100)}%`, width: `${Math.max(0, Math.min(100, (lead - cover) / max * 100))}%` }} />}
      <span className="runway-marker" style={{ left: `${Math.min(100, lead / max * 100)}%` }} />
    </div>
    </ChartTooltip>
    <div className="runway-status">{(item.daily_demand || 0) <= 0 ? "No current demand" : short ? `Runs out ${Math.ceil(lead - cover)} days before restock` : `${cover.toFixed(1)} days cover`}<small>Stock: {number(item.current_stock)} units · Demand: {number(item.daily_demand || 0)} units/day</small><small>Snapshot estimate</small></div>
  </div>;
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [critical, setCritical] = useState<InventoryRecord[]>([]);
  const [error, setError] = useState("");
  const load = () => {
    setError("");
    Promise.all([api.dashboard(), api.critical()])
      .then(([summary, items]) => { setData(summary); setCritical(items.items.slice(0, 5)); })
      .catch(e => setError(e instanceof Error ? e.message : "Unable to load dashboard"));
  };
  useEffect(load, []);

  if (error) return <div className="state"><div><h2>Dashboard data could not be loaded</h2><p className="muted">{error}</p><button className="primary" onClick={load}>Try again</button></div></div>;
  if (!data) return <div aria-label="Loading dashboard"><div className="kpis">{[1, 2, 3, 4].map(i => <article key={i}><span className="skeleton" /><strong className="skeleton" /></article>)}</div><div className="charts"><article className="skeleton-block" /></div></div>;

  const cards = [
    { label: "Products", value: number(data.operational.active_products), note: "Operational catalog", to: "/products" },
    { label: "Units on hand", value: number(data.operational.units_on_hand), note: "Live store balances", to: "/inventory?view=balances" },
    { label: "Balances below reorder", value: number(data.operational.below_reorder_count), note: `${number(data.operational.stores_below_reorder_count)} stores affected`, to: "/inventory?view=balances&balance_status=below_reorder" },
    { label: "Units to reorder", value: number(data.operational.reorder_units), note: "Live balance shortfall", to: "/inventory?view=balances&balance_status=below_reorder" },
  ];

  return <section className="dashboard-page">
    <div className="page-heading"><div><h1>Dashboard</h1><p>Live stock metrics use operational balances. Risk metrics use the latest imported snapshot per product and store.</p></div></div>
    <div className="kpis">{cards.map(card => <Link className="kpi-link" key={card.label} to={card.to}><article><strong>{card.value}</strong><span>{card.label}</span><small>{card.note}</small></article></Link>)}</div>

    <article className="runway-panel"><h2>Snapshot risk · Most urgent items</h2><p className="runway-explainer">Solid fill: stock cover. Marker: supplier lead time. Hatched area: estimated gap. Hover or keyboard-focus a bar for its full values. Based on imported snapshots; transfers do not change this analysis.</p>{critical.length ? critical.map(item => <Runway key={item.inventory_record_id} item={item} />) : <p className="muted">No urgent snapshot records were returned.</p>}</article>

    <div className="summary-panels">
      <article className="summary-panel"><h2>Snapshot · By priority</h2>{data.priority_distribution.map(entry => <Link className="summary-line" key={entry.name} to={`/inventory?priority=${encodeURIComponent(entry.name)}`}><span>{entry.name}</span><strong>{number(entry.count)}</strong></Link>)}</article>
      <article className="summary-panel"><h2>Snapshot · Stock status</h2>{data.status_distribution.map(entry => <Link className="summary-line" key={entry.name} to={`/inventory?status=${encodeURIComponent(entry.name)}`}><span>{entry.name}</span><strong>{number(entry.count)}</strong></Link>)}</article>
      <article className="summary-panel"><h2>Snapshot · High risk by store</h2><p className="panel-context">{number(data.high_risk_count)} of {number(data.total_records)} records ({number(data.high_risk_percentage)}%) are marked high risk.</p>{[...data.store_risk].sort((a, b) => b.high_risk_count - a.high_risk_count).slice(0, 5).map(entry => <Link className="summary-line" key={entry.store_id} to={`/inventory?store=${encodeURIComponent(entry.store_id)}&risk=Yes`}><span>{entry.store_name}</span><strong>{number(entry.high_risk_count)}</strong></Link>)}</article>
      <article className="summary-panel"><h2>Live stock · Stores below reorder</h2>{data.operational.store_stock.length ? data.operational.store_stock.slice(0, 5).map(entry => <Link className="summary-line" key={entry.store_id} to={`/inventory?view=balances&balance_status=below_reorder&store=${encodeURIComponent(entry.store_id)}`}><span>{entry.store_name}<small className="metric-subline">{number(entry.below_reorder_count)} balances below threshold</small></span><strong>{number(entry.reorder_units)} units</strong></Link>) : <p className="muted">No balances with an unmet reorder point.</p>}</article>
    </div>
  </section>;
}
