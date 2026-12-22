import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";

export default function RecordDetail() {
  const { recordId } = useParams();
  const [record, setRecord] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => { if (recordId) api.record(recordId).then(setRecord).catch((e) => setError(e.message)); }, [recordId]);
  if (error) return <div className="error">Unable to load record: {error}</div>;
  if (!record) return <div className="loading">Loading record...</div>;
  return (
    <section>
      <h1>{record.product_name}</h1>
      <p className="badge">Synthetic demo record</p>
      <dl className="details">
        <div><dt>Record ID</dt><dd>{record.inventory_record_id}</dd></div>
        <div><dt>Store</dt><dd>{record.store_name || record.store_id}</dd></div>
        <div><dt>Supplier</dt><dd>{record.supplier_name}</dd></div>
        <div><dt>Current stock</dt><dd>{record.current_stock}</dd></div>
        <div><dt>Daily demand</dt><dd>{record.daily_demand}</dd></div>
        <div><dt>Lead time</dt><dd>{record.lead_time_days} days</dd></div>
        <div><dt>Reorder point</dt><dd>{record.reorder_point_units}</dd></div>
        <div><dt>Supplied stockout risk</dt><dd>{record.stockout_risk}</dd></div>
        <div><dt>Synthetic priority</dt><dd>{record.replenishment_priority}</dd></div>
        <div><dt>Recommended reorder quantity</dt><dd>{record.recommended_reorder_qty} units</dd></div>
      </dl>
      <h2>Formula basis</h2>
      <pre>{JSON.stringify(record.formula, null, 2)}</pre>
      <h2>History</h2>
      {record.history?.length <= 1 ? <p>No earlier snapshots are present in the supplied file.</p> : <p>{record.history.length} snapshots</p>}
    </section>
  );
}
