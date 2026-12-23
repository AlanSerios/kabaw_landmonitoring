"use client";

import { useState } from "react";
import { ChartLineUp, Drop, Leaf, MapPin, Rows } from "@phosphor-icons/react";
import { useReducedMotion } from "framer-motion";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAppStore } from "@/store";
import { Button } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { StatCard } from "@/components/ui/boardui/dashboard";
import { Table, TableHeader, TableColumn, TableBody, TableRow, TableCell } from "@/components/base/table/table";

type Period = "days" | "months" | "years";
type Metric = "ndvi" | "ndwi";
type Observation = { date: string; ndvi: number | null; ndwi: number | null };

const periods: Period[] = ["days", "months", "years"];
const metrics = [
  { id: "ndvi", acronym: "NDVI", title: "Vegetation greenness", tl: "Luntiang halaman", color: "var(--history-green)", icon: Leaf },
  { id: "ndwi", acronym: "NDWI", title: "Surface water indicator", tl: "Tubig sa ibabaw", color: "var(--history-water)", icon: Drop },
] as const;

const format = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(2) : "—";

function periodLabel(date: string, period: Period) {
  if (period === "years") return date.slice(0, 4);
  const parsed = new Date(date);
  if (!Number.isFinite(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    ...(period === "days" ? { day: "numeric" } : { year: "2-digit" }),
    timeZone: "UTC",
  }).format(parsed);
}

export default function AnalyticsTab() {
  const { scanResult, selectedLocation, locationName, timeframe, setTimeframe, language, setActiveTab } = useAppStore();
  const [activeMetric, setActiveMetric] = useState<Metric | "both">("both");
  const reduceMotion = useReducedMotion();
  const tl = language === "tl";
  const text = (en: string, fil: string) => tl ? fil : en;
  const history = scanResult?.history;
  const source: Observation[] = Array.isArray(history) ? (timeframe === "days" ? history : []) : history?.[timeframe] ?? [];
  const observations = source.map(row => ({
    ...row,
    ndvi: Number.isFinite(row.ndvi) ? row.ndvi : null,
    ndwi: Number.isFinite(row.ndwi) ? row.ndwi : null,
    label: periodLabel(row.date, timeframe),
  }));
  const available = observations.filter(row => row.ndvi !== null || row.ndwi !== null).length;
  const latest = [...observations].reverse().find(row => row.ndvi !== null || row.ndwi !== null);
  const place = locationName || (selectedLocation
    ? selectedLocation.lat.toFixed(4) + ", " + selectedLocation.lng.toFixed(4)
    : "Talakag, Bukidnon");

  return (
    <div className="history-workspace">
      <div className="field-heading">
        <div><h1>{text("Observation history", "Kasaysayan ng mga sukat")}</h1><p><MapPin weight="fill" />{place}</p></div>
        
      </div>
      {!scanResult ? (
        <section className="history-empty">
          <ChartLineUp size={40} weight="duotone" />
          <h2>{text("No observations yet", "Wala pang mga sukat")}</h2>
          <p>{text("Select a location on the map to explore its history.", "Pumili ng lugar sa mapa upang makita ang kasaysayan nito.")}</p>
          <Button onClick={() => setActiveTab("dashboard")}>{text("Choose a location", "Pumili ng lugar")}</Button>
        </section>
      ) : (
        <>
          <div className="history-kpis">
            {metrics.map(({ id, acronym, title, tl: translated, icon: Icon }) => {
              const reading = [...observations].reverse().find(row => row[id] !== null);
              return (
                <StatCard key={id} icon={<Icon weight="duotone" size={22} />} label={acronym} value={format(reading?.[id])} footer={<><span>{text(title, translated)}</span><span className="block mt-0.5">{reading?.date ?? text("Unavailable", "Walang datos")}</span></>} />
              );
            })}
            <StatCard icon={<Rows weight="duotone" size={22} />} label={text("Data coverage", "Saklaw ng datos")} value={<>{available}<small> / {observations.length}</small></>} footer={<>{text("Periods with readings", "Mga panahong may sukat")}<span className="block mt-0.5">{latest ? text("Latest", "Pinakabago") + " " + latest.date : "Sentinel-2"}</span></>} />
          </div>
          <section className="history-chart-panel">
            <div className="history-chart-head">
              <div><h2>{text("Readings over time", "Mga sukat sa paglipas ng panahon")}</h2><p>Sentinel-2</p></div>
              <SegmentedControl className="history-segments" aria-label={text("Observation period", "Saklaw ng panahon")} selectedKeys={[timeframe]} onSelectionChange={keys => { const key = [...keys][0]; if (periods.includes(key as Period)) setTimeframe(key as Period); }}>
                {periods.map((period, i) => (
                  <SegmentedControlItem key={period} id={period}>
                    {text(["Days", "Months", "Years"][i], ["Araw", "Buwan", "Taon"][i])}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
            <div className="history-legend">
              {metrics.map(metric => <span key={metric.id}><i style={{ background: metric.color }} />{metric.acronym}</span>)}
              <SegmentedControl className="history-segments history-metric-select" aria-label="Indicators shown" selectedKeys={[activeMetric]} onSelectionChange={keys => { const key = [...keys][0]; if (key === "both" || key === "ndvi" || key === "ndwi") setActiveMetric(key); }}>
                <SegmentedControlItem id="both">Both</SegmentedControlItem><SegmentedControlItem id="ndvi">NDVI</SegmentedControlItem><SegmentedControlItem id="ndwi">NDWI</SegmentedControlItem>
              </SegmentedControl>
            </div>
            {!available ? <p className="history-no-data">{text("No readings for this period.", "Walang sukat sa panahong ito.")}</p> : (
              <div className="history-chart" aria-label={text("Satellite readings bar chart", "Bar chart ng mga sukat")}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={observations} margin={{ top: 8, right: 10, left: -18, bottom: 3 }}>
                    <CartesianGrid vertical={false} stroke="var(--kabaw-line)" strokeDasharray="4 4" />
                    <XAxis dataKey="label" minTickGap={24} tickLine={false} axisLine={false} tick={{ fill: "var(--kabaw-muted)", fontSize: 11 }} />
                    <YAxis domain={[-1, 1]} ticks={[-1, -.5, 0, .5, 1]} tickLine={false} axisLine={false} tick={{ fill: "var(--kabaw-muted)", fontSize: 11 }} />
                    <ReferenceLine y={0} stroke="var(--kabaw-muted)" />
                    <Tooltip cursor={{ fill: "var(--kabaw-line)", fillOpacity: .55 }} formatter={(value) => format(Number(value))}
                      contentStyle={{ background: "var(--kabaw-panel)", border: "1px solid var(--kabaw-line)", borderRadius: 12, color: "var(--kabaw-ink)" }} />
                    {metrics.filter(m => activeMetric === "both" || activeMetric === m.id).map(m =>
                      <Bar key={m.id} dataKey={m.id} name={m.acronym} fill={m.color} radius={3} maxBarSize={26}
                        isAnimationActive={!reduceMotion} animationDuration={260} />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            {observations.some(row => row.ndvi === null || row.ndwi === null) &&
              <p className="history-chart-note">{text("Gaps show periods with missing readings.", "Ang mga puwang ay mga panahong may kulang na datos.")}</p>}
          </section>
          {observations.length > 0 && (
            <section className="history-table"><h2 className="text-base font-semibold">{text("Readings by date", "Mga sukat ayon sa petsa")}</h2>
              <Table size="sm" aria-label="Satellite readings by date" className="history-board-table">
                <TableHeader><TableColumn isRowHeader>{text("Period", "Panahon")}</TableColumn><TableColumn>NDVI</TableColumn><TableColumn>NDWI</TableColumn></TableHeader>
                <TableBody>{[...observations].reverse().map((row, index) => <TableRow id={`${row.date}-${index}`} key={row.date + index}><TableCell>{row.date}</TableCell><TableCell>{format(row.ndvi)}</TableCell><TableCell>{format(row.ndwi)}</TableCell></TableRow>)}</TableBody>
              </Table>
            </section>
          )}
        </>
      )}
    </div>
  );
}
