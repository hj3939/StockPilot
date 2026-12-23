import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, InventoryRecord } from "../api";

type Distribution={name:string;count:number};
type DashboardData={total_records:number;high_risk_count:number;high_risk_percentage:number;low_stock_count:number;status_distribution:Distribution[];priority_distribution:Distribution[];store_risk:{store_id:string;store_name:string;high_risk_count:number;inventory_count:number}[];snapshot_basis:string};
const number=(value:number)=>new Intl.NumberFormat().format(value);
function Runway({item}:{item:InventoryRecord}) {
  const cover=Math.max(0,item.days_of_stock_cover||0);const lead=Math.max(0,item.lead_time_days||0);const max=Math.max(cover,lead,14);const short=cover<lead;
  return <div className="runway-row"><Link className="runway-product" title={`${item.product_name} · ${item.store_name||item.store_id}`} to={`/inventory/${item.inventory_record_id}`}>{item.product_name}<span>{item.store_name||item.store_id}</span></Link><div className={`runway-bar ${short?"runway-short":""}`} role="img" aria-label={`${cover.toFixed(1)} days cover; supplier lead time ${lead} days`}><span className="runway-fill" style={{width:`${Math.min(100,cover/max*100)}%`}}/>{short&&<span className="runway-gap" style={{left:`${Math.min(100,cover/max*100)}%`,width:`${Math.max(0,Math.min(100,(lead-cover)/max*100))}%`}}/>}<span className="runway-marker" style={{left:`${Math.min(100,lead/max*100)}%`}}/></div><div className="runway-status">{(item.daily_demand||0)<=0?"No current demand":short?`Runs out ${Math.ceil(lead-cover)} days before restock`:`${cover.toFixed(1)} days cover`}<small>Estimate</small></div></div>;
}
export default function Dashboard() {
 const [data,setData]=useState<DashboardData|null>(null);const [critical,setCritical]=useState<InventoryRecord[]>([]);const [error,setError]=useState("");
 const load=()=>{setError("");Promise.all([api.dashboard(),api.critical()]).then(([summary,items])=>{setData(summary);setCritical(items.items.slice(0,5));}).catch(e=>setError(e instanceof Error?e.message:"Unable to load dashboard"));};useEffect(load,[]);
 if(error)return <div className="state"><div><h2>Dashboard data could not be loaded</h2><p className="muted">{error}</p><button className="primary" onClick={load}>Try again</button></div></div>;
 if(!data)return <div aria-label="Loading dashboard"><div className="kpis">{[1,2,3,4].map(i=><article key={i}><span className="skeleton"/><strong className="skeleton"/></article>)}</div><div className="charts"><article className="skeleton-block"/></div></div>;
 const cards=[{label:"Total records",value:number(data.total_records),filter:""},{label:"High risk",value:number(data.high_risk_count),filter:"risk=Yes"},{label:"High-risk share",value:`${data.high_risk_percentage}%`,filter:"risk=Yes"},{label:"Need reorder",value:number(data.low_stock_count),filter:"status=Below+Reorder+Point"}];
 return <section className="dashboard-page"><div className="page-heading"><div><h1>Dashboard</h1><p>Latest record per product and store · {data.snapshot_basis}</p></div></div>
  <div className="kpis">{cards.map(({label,value,filter})=><Link className="kpi-link" key={label} to={`/inventory${filter?`?${filter}`:""}`}><article><strong>{value}</strong><span>{label}</span></article></Link>)}</div>
  <article className="runway-panel"><h2>Most urgent items</h2><p className="runway-explainer">Solid fill: stock cover. Marker: supplier lead time. Hatched area: estimated gap. Latest record per product and store. Synthetic data.</p>{critical.length?critical.map(item=><Runway key={item.inventory_record_id} item={item}/>):<p className="muted">No urgent records were returned.</p>}</article>
  <div className="summary-panels"><article className="summary-panel"><h2>By priority</h2>{data.priority_distribution.map(entry=><Link className="summary-line" key={entry.name} to={`/inventory?priority=${encodeURIComponent(entry.name)}`}><span>{entry.name}</span><strong>{number(entry.count)}</strong></Link>)}</article>
   <article className="summary-panel"><h2>Stock status</h2>{data.status_distribution.map(entry=><Link className="summary-line" key={entry.name} to={`/inventory?status=${encodeURIComponent(entry.name)}`}><span>{entry.name}</span><strong>{number(entry.count)}</strong></Link>)}</article>
   <article className="summary-panel"><h2>High risk by store</h2>{[...data.store_risk].sort((a,b)=>b.high_risk_count-a.high_risk_count).slice(0,5).map(entry=><Link className="summary-line" key={entry.store_id} to={`/inventory?store=${encodeURIComponent(entry.store_id)}&risk=Yes`}><span>{entry.store_name}</span><strong>{number(entry.high_risk_count)}</strong></Link>)}</article></div>
 </section>;
}
