"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAppStore } from "@/store";

type Observation = { date: string; ndvi?: number | null; ndwi?: number | null };
const reading = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value.toFixed(2) : "—";

export default function MonitoringOverview() {
  const { scanResult, setActiveTab } = useAppStore();
  const [period, setPeriod] = useState<"days" | "months" | "years">("months");
  const history = scanResult?.history;
  const source: Observation[] = Array.isArray(history) ? (period === "days" ? history : []) : history?.[period] ?? [];
  const observations = source.map(row => ({ date: row.date, ndvi: Number.isFinite(row.ndvi) ? row.ndvi : null, ndwi: Number.isFinite(row.ndwi) ? row.ndwi : null }));
  const available = observations.some(row => row.ndvi !== null || row.ndwi !== null);

  return <section className="monitor-overview" aria-label="Observation overview">
    <div className="monitor-trend">
      <header className="overview-heading"><div><p className="overview-eyebrow">Satellite record</p><h2>Changes over time</h2></div>
        <div className="overview-periods" role="group" aria-label="Observation period">{(["days", "months", "years"] as const).map(value => <button key={value} aria-pressed={period === value} onClick={() => setPeriod(value)}>{value === "days" ? "Daily" : value === "months" ? "Monthly" : "Yearly"}</button>)}</div>
      </header>
      <div className="overview-legend"><span><i />NDVI · Vegetation</span><span><i />NDWI · Surface water</span></div>
      <div className="overview-chart">{available ? <ResponsiveContainer width="100%" height="100%"><LineChart data={observations} margin={{ top: 12, right: 16, bottom: 4, left: -20 }}><CartesianGrid vertical={false} stroke="var(--kabaw-line)" /><XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={35} /><YAxis domain={[-1, 1]} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} /><Tooltip /><Line dataKey="ndvi" name="NDVI" stroke="#287449" strokeWidth={2} dot={false} isAnimationActive={false} /><Line dataKey="ndwi" name="NDWI" stroke="#42849a" strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer> : <div className="overview-empty"><strong>No {period === "days" ? "daily" : period === "months" ? "monthly" : "yearly"} observations available</strong><p>Select a field on the map to check its available satellite history.</p></div>}</div>
      <p className="overview-note">Observations describe their recorded dates. Gaps indicate unavailable values.</p>
    </div>
    <div className="monitor-recent"><header className="overview-heading"><div><p className="overview-eyebrow">Selected field</p><h2>Recent observations</h2></div><button className="overview-link" onClick={() => setActiveTab("dashboard")}>View history ↗</button></header>
      <div className="overview-table-wrap"><table><caption className="sr-only">Recent satellite observations for the selected period</caption><thead><tr><th scope="col">Period</th><th scope="col">NDVI</th><th scope="col">NDWI</th></tr></thead><tbody>{observations.length ? observations.slice(-5).reverse().map((row, index) => <tr key={`${row.date}-${index}`}><th scope="row">{row.date}</th><td>{reading(row.ndvi)}</td><td>{reading(row.ndwi)}</td></tr>) : <tr><td colSpan={3}>No observations in this period.</td></tr>}</tbody></table></div>
      <p className="overview-note">Source · KABAW satellite analysis. Index values range from −1 to 1.</p>
    </div>
  </section>;
}
