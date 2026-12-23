type Props = { cover?: number | null; leadTime?: number | null; demand?: number | null };

export default function CoverBar({ cover, leadTime, demand }: Props) {
  if ((demand ?? 0) <= 0) return <div className="cover"><span className="cover-label">No current demand</span><span className="cover-note">Estimate</span></div>;
  const days = Math.max(0, cover ?? 0);
  const lead = Math.max(0, leadTime ?? 0);
  const max = Math.max(days, lead, 14);
  const short = days < lead;
  return <div className={`cover ${short ? "cover-risk" : "cover-ok"}`}>
    <div className="cover-track" role="img" aria-label={`${days.toFixed(1)} days of stock cover; supplier lead time ${lead} days`}><span className="cover-fill" style={{ width: `${Math.min(100, days / max * 100)}%` }} />{short&&<span className="cover-gap" style={{ left:`${Math.min(100,days/max*100)}%`,width:`${Math.max(0,Math.min(100,(lead-days)/max*100))}%` }}/>}<span className="cover-marker" style={{ left: `${Math.min(100, lead / max * 100)}%` }} /></div>
    <span className="cover-label">{short ? `Runs out ${Math.ceil(lead - days)} days before restock` : `${days.toFixed(1)} days cover`}</span><span className="cover-note">Estimate</span>
  </div>;
}
