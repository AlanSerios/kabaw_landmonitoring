"use client";

import { useAppStore } from "@/store";
import { Button } from "@/components/base/buttons/button";
import { RiFileTextLine } from "@remixicon/react";

export default function WeeklyReportView() {
  const { savedObservations, monitoredBases, setActiveReportMode, openObservation } = useAppStore();
  const cutoff = Date.now() - 7 * 86400000;
  const recent = savedObservations.filter(item => {
    const retrieved = Date.parse(item.retrievedAt);
    return Number.isFinite(retrieved) && retrieved >= cutoff;
  });
  return <div className="farmer-workspace">
    <div className="field-heading">
      <div><h1>Weekly field records</h1><p>Observations retrieved in the last seven days</p></div>
      <Button variant="secondary" onClick={() => setActiveReportMode("scan")}>Field report</Button>
    </div>
    <section className="farmer-panel">
      <div className="farmer-panel-head">
        <div><h2>Saved observations</h2><p>{recent.length} records · {monitoredBases.length} saved fields</p></div>
        <RiFileTextLine className="size-6 text-text-secondary"/>
      </div>
      {recent.length ? <div className="saved-records">{recent.map(item => <article key={item.id} className="rounded-xl border border-border-button-default p-4">
        <h3 className="font-semibold">{item.name}</h3>
        <p className="farmer-source">Observation: {item.result.observation_date || "Date unavailable"} · {item.result.observation_period || "Period unavailable"}</p>
        <p className="text-sm">NDVI {item.result.ndvi_score?.toFixed(3) ?? "—"} · NDWI {item.result.ndwi_score?.toFixed(3) ?? "—"}</p>
        <Button className="mt-2" variant="secondary" onClick={() => {openObservation(item.id); setActiveReportMode("scan"); useAppStore.getState().setActiveTab("dashboard");}}>Open field map</Button>
      </article>)}</div> : <p className="farmer-empty">No saved satellite observations were retrieved this week.</p>}
      <p className="farmer-source">Source: Sentinel-2. Retrieval dates may differ from satellite observation dates.</p>
    </section>
  </div>;
}
