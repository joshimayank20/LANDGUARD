import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { DemoBadge, FilterSelect, LoadingBlock, PageHeader, Panel, RestrictedNotice, axisProps, chartTooltip } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useApp } from "@/context/AppState";
import { useHistory, useZones } from "@/hooks/useData";
import { STATES } from "@/services/geoService";
import { downloadCSV } from "@/lib/csv";
import { RISK_COLOR, levelFor } from "@/lib/risk";
import type { HistSeverity, Zone } from "@/types";
import { MONTHS, SEVERITIES, SEV_COLOR, binned } from "./HistoricalLandslides";

const YEARS = Array.from({ length: 11 }, (_, i) => 2015 + i);
const SEV_INDEX: Record<HistSeverity, number> = { Minor: 1, Moderate: 2, Major: 3, Severe: 4 };

const FEATURES: { key: keyof Zone; label: string }[] = [
  { key: "rainfall_24h_mm", label: "Rain 24h" },
  { key: "rainfall_7d_mm", label: "Rain 7d" },
  { key: "soil_moisture", label: "Soil moist." },
  { key: "slope_degrees", label: "Slope" },
  { key: "elevation_m", label: "Elevation" },
  { key: "historical_landslide_count", label: "Hist. count" },
  { key: "risk_score", label: "Risk index" },
];

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  if (n < 3) return 0;
  const ma = a.reduce((s, x) => s + x, 0) / n;
  const mb = b.reduce((s, x) => s + x, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

function corrColor(r: number): string {
  const a = Math.min(1, Math.abs(r));
  return r >= 0 ? `rgba(20,184,166,${0.12 + a * 0.75})` : `rgba(239,68,68,${0.12 + a * 0.75})`;
}

function ChartPanel({ title, subtitle, testId, children, h = "h-64" }: { title: string; subtitle: string; testId: string; children: React.ReactElement; h?: string }) {
  return (
    <Panel title={title} subtitle={subtitle} testId={testId}>
      <div className={h}>
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </Panel>
  );
}

export default function AnalyticsReports() {
  const { role, region, t } = useApp();
  const hQ = useHistory();
  const zQ = useZones();
  const [state, setState] = useState(region);
  const [from, setFrom] = useState("2015");
  const [to, setTo] = useState("2025");

  const hist = useMemo(
    () => (hQ.data ?? []).filter((r) => (state === "All" || r.state === state) && r.year >= Number(from) && r.year <= Number(to)),
    [hQ.data, state, from, to],
  );
  const zones = useMemo(() => (zQ.data ?? []).filter((z) => state === "All" || z.state === state), [zQ.data, state]);

  const corr = useMemo(
    () => FEATURES.map((f1) => FEATURES.map((f2) => pearson(zones.map((z) => Number(z[f1.key])), zones.map((z) => Number(z[f2.key]))))),
    [zones],
  );

  if (role === "Citizen") return <RestrictedNotice feature="Analytics & Reports" />;

  const yrs = YEARS.filter((y) => y >= Number(from) && y <= Number(to));
  const rainHist = binned(hist, (r) => r.trigger_rainfall_mm, [0, 40, 80, 120, 160, 200, 240, 280, 320], "mm");
  const byState = STATES.filter((s) => state === "All" || s === state).map((s) => ({ state: s.replace("Arunachal Pradesh", "Arunachal"), count: hist.filter((r) => r.state === s).length }));
  const monthly = MONTHS.map((m, i) => {
    const row: Record<string, number | string> = { month: m };
    row.all = hist.filter((r) => r.month === i + 1).length;
    row.road = hist.filter((r) => r.month === i + 1 && r.road_affected).length;
    return row;
  });
  const sevPie = SEVERITIES.map((s) => ({ name: s, value: hist.filter((r) => r.severity === s).length }));
  const scatter = zones.map((z) => ({ x: z.rainfall_7d_mm, y: z.historical_landslide_count, z: z.risk_score, name: z.name, occurred: z.landslide_occurred }));
  const slope = binned(hist, (r) => r.slope_degrees, [0, 10, 20, 30, 40, 50], "°");
  const trend = yrs.map((y) => {
    const ys = hist.filter((r) => r.year === y);
    return { year: String(y), index: ys.length ? +(ys.reduce((a, r) => a + SEV_INDEX[r.severity], 0) / ys.length * 25).toFixed(1) : 0, events: ys.length };
  });
  const districtCmp = (() => {
    const m = new Map<string, number[]>();
    zones.forEach((z) => m.set(z.district, [...(m.get(z.district) ?? []), z.risk_score]));
    return [...m.entries()].map(([d, v]) => ({ district: d, avg: Math.round(v.reduce((a, b) => a + b, 0) / v.length), max: Math.max(...v) })).sort((a, b) => b.avg - a.avg).slice(0, 12);
  })();

  const exportCsv = (kind: "events" | "zones" | "districts") => {
    const rows: Record<string, unknown>[] =
      kind === "events" ? (hist as unknown as Record<string, unknown>[]) : kind === "zones" ? (zones as unknown as Record<string, unknown>[]) : districtCmp;
    if (!rows.length) return toast.error("Nothing to export for the current filters");
    downloadCSV(`landguard_${kind}_${state.replace(/ /g, "_")}_${from}-${to}.csv`, rows);
    toast.success(`Exported ${rows.length} rows`);
  };

  const loading = hQ.isLoading || zQ.isLoading;

  return (
    <div className="animate-lg-fade-up space-y-5" data-testid="analytics-page">
      <PageHeader
        testId="analytics-header"
        title={t("analytics")}
        description="Exploratory analytics on the demonstration inventory and grid telemetry. Correlations describe the synthetic dataset only."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => exportCsv("zones")} data-testid="analytics-export-zones"><Download className="size-3.5" /> Zones CSV</Button>
            <Button size="sm" variant="outline" onClick={() => exportCsv("districts")} data-testid="analytics-export-districts"><Download className="size-3.5" /> Districts CSV</Button>
            <Button size="sm" onClick={() => exportCsv("events")} data-testid="analytics-export-events"><Download className="size-3.5" /> {t("exportCsv")}</Button>
          </>
        }
      />
      <Panel testId="analytics-filters" bodyClassName="flex flex-wrap items-center gap-2 p-3">
        <span className="text-xs text-slate-400">Location</span>
        <FilterSelect testId="analytics-filter-state" value={state} onChange={setState} options={[{ value: "All", label: "All states" }, ...STATES.map((s) => ({ value: s, label: s }))]} />
        <span className="ml-2 text-xs text-slate-400">From</span>
        <FilterSelect testId="analytics-filter-from" className="min-w-24" value={from} onChange={(v) => { setFrom(v); if (Number(v) > Number(to)) setTo(v); }} options={YEARS.map((y) => ({ value: String(y), label: String(y) }))} />
        <span className="text-xs text-slate-400">To</span>
        <FilterSelect testId="analytics-filter-to" className="min-w-24" value={to} onChange={(v) => { setTo(v); if (Number(v) < Number(from)) setFrom(v); }} options={YEARS.map((y) => ({ value: String(y), label: String(y) }))} />
        <span className="ml-auto text-xs text-slate-400" data-testid="analytics-record-count">{hist.length} events · {zones.length} grid cells</span>
        <DemoBadge />
      </Panel>

      {loading ? <LoadingBlock className="h-96" /> : (
        <>
          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
            <ChartPanel testId="chart-rainfall-histogram" title="Rainfall histogram" subtitle="Trigger rainfall of events (mm), count per band">
              <BarChart data={rainHist}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="bin" {...axisProps} label={{ value: "Rainfall (mm)", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={36} /><YAxis {...axisProps} allowDecimals={false} label={{ value: "Events", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} /><Tooltip {...chartTooltip} /><Legend wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="count" name="Events" fill="#38BDF8" radius={[4, 4, 0, 0]} /></BarChart>
            </ChartPanel>
            <ChartPanel testId="chart-incidents-by-state" title="Incidents by state" subtitle="Landslide events in selected period">
              <BarChart data={byState}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="state" {...axisProps} interval={0} angle={-30} textAnchor="end" height={55} /><YAxis {...axisProps} allowDecimals={false} label={{ value: "Events", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} /><Tooltip {...chartTooltip} /><Legend wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="count" name="Events" fill="#14B8A6" radius={[4, 4, 0, 0]} /></BarChart>
            </ChartPanel>
            <ChartPanel testId="chart-monthly-trend" title="Monthly trend" subtitle="Events per calendar month (aggregated over period)">
              <LineChart data={monthly}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="month" {...axisProps} label={{ value: "Month", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={36} /><YAxis {...axisProps} allowDecimals={false} label={{ value: "Events", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} /><Tooltip {...chartTooltip} /><Legend wrapperStyle={{ fontSize: 11 }} /><Line dataKey="all" name="All events" stroke="#14B8A6" strokeWidth={2} /><Line dataKey="road" name="Road affected" stroke="#F59E0B" strokeWidth={2} /></LineChart>
            </ChartPanel>
            <ChartPanel testId="chart-severity-pie" title="Severity distribution" subtitle="Share of events by severity class">
              <PieChart><Pie data={sevPie} dataKey="value" nameKey="name" outerRadius={85} innerRadius={40} stroke="none" label={{ fill: "#CBD5E1", fontSize: 11 }}>{sevPie.map((s) => <Cell key={s.name} fill={SEV_COLOR[s.name as HistSeverity]} />)}</Pie><Tooltip {...chartTooltip} /><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart>
            </ChartPanel>
            <ChartPanel testId="chart-rainfall-scatter" title="Rainfall vs landslide frequency" subtitle="Grid cells: 7-day rainfall vs historical landslide count (size = risk index)">
              <ScatterChart margin={{ bottom: 10 }}><CartesianGrid stroke="#1E293B" /><XAxis type="number" dataKey="x" name="7-day rainfall" unit=" mm" {...axisProps} label={{ value: "7-day rainfall (mm)", position: "insideBottom", offset: -6, fill: "#64748B", fontSize: 10 }} height={40} /><YAxis type="number" dataKey="y" name="Landslides" {...axisProps} label={{ value: "Historical count", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} /><ZAxis type="number" dataKey="z" range={[20, 140]} name="Risk index" /><Tooltip {...chartTooltip} cursor={{ strokeDasharray: "3 3" }} /><Legend wrapperStyle={{ fontSize: 11 }} /><Scatter name="Landslide observed" data={scatter.filter((s) => s.occurred)} fill="#EF4444" /><Scatter name="No recent landslide" data={scatter.filter((s) => !s.occurred)} fill="#14B8A6" /></ScatterChart>
            </ChartPanel>
            <ChartPanel testId="chart-slope-incidents" title="Slope vs incidents" subtitle="Events per slope band (degrees)">
              <BarChart data={slope}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="bin" {...axisProps} label={{ value: "Slope (°)", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={36} /><YAxis {...axisProps} allowDecimals={false} label={{ value: "Events", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} /><Tooltip {...chartTooltip} /><Legend wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="count" name="Events" fill="#F97316" radius={[4, 4, 0, 0]} /></BarChart>
            </ChartPanel>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel testId="chart-correlation-heatmap" title="Correlation heatmap" subtitle="Pearson r between grid-cell features (demo data) — teal positive, red negative">
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-0.5 text-[10px]">
                  <thead>
                    <tr>
                      <th />
                      {FEATURES.map((f) => <th key={f.key} className="px-1 pb-1 font-medium text-slate-400">{f.label}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {FEATURES.map((f, i) => (
                      <tr key={f.key}>
                        <th className="pr-2 text-right font-medium whitespace-nowrap text-slate-400">{f.label}</th>
                        {corr[i].map((r, j) => (
                          <td key={j} title={`${f.label} × ${FEATURES[j].label}: r = ${r.toFixed(2)}`} className="h-9 min-w-12 rounded text-center tabular-nums text-white" style={{ background: corrColor(r) }} data-testid={`corr-cell-${i}-${j}`}>
                            {r.toFixed(2)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-400">
                  <span>−1</span><span className="h-2 w-24 rounded" style={{ background: "linear-gradient(90deg, rgba(239,68,68,.87), rgba(20,184,166,.12), rgba(20,184,166,.87))" }} /><span>+1</span>
                </div>
              </div>
            </Panel>
            <ChartPanel testId="chart-risk-trend" title="Historical risk trend" subtitle="Mean severity index (0–100) and event count per year" h="h-72">
              <LineChart data={trend}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="year" {...axisProps} label={{ value: "Year", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={36} /><YAxis yAxisId="l" domain={[0, 100]} {...axisProps} label={{ value: "Severity index", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} /><YAxis yAxisId="r" orientation="right" {...axisProps} allowDecimals={false} label={{ value: "Events", angle: 90, position: "insideRight", fill: "#64748B", fontSize: 10 }} /><Tooltip {...chartTooltip} /><Legend wrapperStyle={{ fontSize: 11 }} /><Line yAxisId="l" dataKey="index" name="Severity index" stroke="#EF4444" strokeWidth={2} /><Line yAxisId="r" dataKey="events" name="Events" stroke="#14B8A6" strokeWidth={2} strokeDasharray="4 3" /></LineChart>
            </ChartPanel>
          </div>

          <ChartPanel testId="chart-district-comparison" title="District-wise risk comparison" subtitle="Mean and maximum simulated index per district (top 12)" h="h-80">
            <BarChart data={districtCmp}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="district" {...axisProps} interval={0} angle={-30} textAnchor="end" height={70} /><YAxis domain={[0, 100]} {...axisProps} label={{ value: "Risk index", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} /><Tooltip {...chartTooltip} /><Legend wrapperStyle={{ fontSize: 11 }} /><Bar dataKey="avg" name="Mean index" radius={[4, 4, 0, 0]}>{districtCmp.map((d) => <Cell key={d.district} fill={RISK_COLOR[levelFor(d.avg)]} />)}</Bar><Bar dataKey="max" name="Max index" fill="#475569" radius={[4, 4, 0, 0]} /></BarChart>
          </ChartPanel>
        </>
      )}
    </div>
  );
}
