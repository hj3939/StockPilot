import ChartTooltip, { TooltipDetail } from "./ChartTooltip";

type Props = { cover?: number | null; leadTime?: number | null; demand?: number | null; currentStock?: number | null };

export function coverTooltipDetails({ cover, leadTime, demand, currentStock }: Props): TooltipDetail[] {
  const days = Math.max(0, cover ?? 0);
  const lead = Math.max(0, leadTime ?? 0);
  const dailyDemand = Math.max(0, demand ?? 0);
  const format = (value: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 }).format(value);
  return [
    ...(currentStock == null ? [] : [{ label: "On hand", value: `${format(currentStock)} units` }]),
    { label: "Daily demand", value: dailyDemand > 0 ? `${format(dailyDemand)} units/day` : "No current demand" },
    { label: "Estimated cover", value: dailyDemand > 0 ? `${days.toFixed(1)} days` : "Not estimated" },
    { label: "Supplier lead time", value: `${format(lead)} days` },
    {
      label: "Lead-time comparison",
      value: dailyDemand <= 0
        ? "Cannot compare without demand"
        : days < lead
          ? `${(lead - days).toFixed(1)} days short`
          : `${(days - lead).toFixed(1)} days of buffer`,
    },
    { label: "Data basis", value: "Imported inventory snapshot" },
  ];
}

export default function CoverBar({ cover, leadTime, demand, currentStock }: Props) {
  const details = coverTooltipDetails({ cover, leadTime, demand, currentStock });
  if ((demand ?? 0) <= 0) return <div className="cover"><ChartTooltip label="Stock cover details" details={details}><span className="cover-label">No current demand</span></ChartTooltip><span className="cover-note">Estimate</span></div>;
  const days = Math.max(0, cover ?? 0);
  const lead = Math.max(0, leadTime ?? 0);
  const max = Math.max(days, lead, 14);
  const short = days < lead;
  return <div className={`cover ${short ? "cover-risk" : "cover-ok"}`}>
    <ChartTooltip label="Stock cover details" details={details}><div className="cover-track" aria-hidden="true"><span className="cover-fill" style={{ width: `${Math.min(100, days / max * 100)}%` }} />{short&&<span className="cover-gap" style={{ left:`${Math.min(100,days/max*100)}%`,width:`${Math.max(0,Math.min(100,(lead-days)/max*100))}%` }}/>}<span className="cover-marker" style={{ left: `${Math.min(100, lead / max * 100)}%` }} /></div></ChartTooltip>
    <span className="cover-label">{short ? `Runs out ${Math.ceil(lead - days)} days before restock` : `${days.toFixed(1)} days cover`}</span><span className="cover-note">Estimate</span>
  </div>;
}
