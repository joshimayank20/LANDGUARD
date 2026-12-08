import { useMemo, useState } from "react";
import { Download, FileCheck2, Mountain, Route, ShieldAlert } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { DemoBadge, EmptyState, ErrorBlock, FilterSelect, KpiCard, LoadingBlock, PageHeader, Panel, RestrictedNotice, axisProps, chartTooltip } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApp } from "@/context/AppState";
import { useHistory } from "@/hooks/useData";
import { STATES, districtsOf } from "@/services/geoService";
import { downloadCSV } from "@/lib/csv";
import type { HistSeverity, HistoryRecord } from "@/types";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const SEVERITIES: HistSeverity[] = ["Minor", "Moderate", "Major", "Severe"];
export const SEV_COLOR: Record<HistSeverity, string> = { Minor: "#22C55E", Moderate: "#EAB308", Major: "#F97316", Severe: "#EF4444" };

export function countBy<T>(rows: T[], key: (r: T) => string | number): Map<string | number, number> {
  const m = new Map<string | number, number>();
  rows.forEach((r) => m.set(key(r), (m.get(key(r)) ?? 0) + 1));
  return m;
}

export function binned(rows: HistoryRecord[], val: (r: HistoryRecord) => number | null, edges: number[], unit: string) {
  return edges.slice(0, -1).map((lo, i) => {
    const hi = edges[i + 1];
    return {
      bin: i === edges.length - 2 ? `${lo}+` : `${lo}–${hi}`,
      count: rows.filter((r) => {
        const v = val(r);
        return v !== null && v >= lo && (i === edges.length - 2 ? true : v < hi);
      }).length,
      unit,
    };
  });
}

const PAGE = 12;

export default function HistoricalLandslides() {
  const { role, t } = useApp();
  const q = useHistory();
  const [state, setState] = useState("All");
  const [district, setDistrict] = useState("All");
  const [year, setYear] = useState("All");
  const [month, setMonth] = useState("All");
  const [severity, setSeverity] = useState("All");
  const [rtype, setRtype] = useState("All");
  const [page, setPage] = useState(0);

  const rows = useMemo(
    () =>
      (q.data ?? []).filter(
        (r) =>
          (state === "All" || r.state === state) &&
          (district === "All" || r.district === district) &&
          (year === "All" || r.year === Number(year)) &&
          (month === "All" || r.month === Number(month)) &&
          (severity === "All" || r.severity === severity) &&
          (rtype === "All" || r.record_type === rtype),
      ),
    [q.data, state, district, year, month, severity, rtype],
  );

  if (role === "Citizen") return <RestrictedNotice feature="Historical Landslides" />;

  const years = Array.from({ length: 11 }, (_, i) => 2015 + i);
  const byState = STATES.map((s) => ({ state: s.replace("Arunachal Pradesh", "Arunachal"), count: rows.filter((r) => r.state === s).length }));
  const byDistrict = [...countBy(rows, (r) => r.district).entries()].map(([d, c]) => ({ district: String(d), count: c })).sort((a, b) => b.count - a.count).slice(0, 10);
  const byYear = years.map((y) => ({ year: String(y), count: rows.filter((r) => r.year === y).length, severe: rows.filter((r) => r.year === y && (r.severity === "Severe" || r.severity === "Major")).length }));
  const byMonth = MONTHS.map((m, i) => ({ month: m, count: rows.filter((r) => r.month === i + 1).length }));
  const bySev = SEVERITIES.map((s) => ({ name: s, value: rows.filter((r) => r.severity === s).length }));
  const byRain = binned(rows, (r) => r.trigger_rainfall_mm, [0, 50, 100, 150, 200, 250, 300], "mm");
  const bySlope = binned(rows, (r) => r.slope_degrees, [0, 10, 20, 30, 40, 50], "°");
  const pageRows = rows.slice(page * PAGE, page * PAGE + PAGE);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));

  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(0);
  };

  const exportCsv = () => {
    if (rows.length === 0) return toast.error("No records match the current filters");
    downloadCSV(`landguard_historical_landslides_${Date.now()}.csv`, rows as unknown as Record<string, unknown>[]);
    toast.success(`Exported ${rows.length} records to CSV`);
  };

  return (
    <div className="animate-lg-fade-up space-y-5" data-testid="history-page">
      <PageHeader
        testId="history-header"
        title={t("history")}
        description={
          <>
            Landslide event inventory 2015–2025. <b className="text-slate-200">Illustrative</b> records are synthetic demonstration data;
            <b className="text-teal-300"> Reference</b> records summarise publicly reported events and must be verified with GSI / NDMA.
          </>
        }
        actions={
          <Button size="sm" onClick={exportCsv} data-testid="history-export-csv">
            <Download className="size-3.5" /> {t("exportCsv")}
          </Button>
        }
      />
      <Panel testId="history-filters" bodyClassName="flex flex-wrap gap-2 p-3">
        <FilterSelect testId="history-filter-state" value={state} onChange={resetPage((v: string) => { setState(v); setDistrict("All"); })} options={[{ value: "All", label: "All states" }, ...STATES.map((s) => ({ value: s, label: s }))]} />
        <FilterSelect testId="history-filter-district" value={district} onChange={resetPage(setDistrict)} options={[{ value: "All", label: "All districts" }, ...districtsOf(state).map((d) => ({ value: d, label: d }))]} />
        <FilterSelect testId="history-filter-year" value={year} onChange={resetPage(setYear)} options={[{ value: "All", label: "All years" }, ...years.map((y) => ({ value: String(y), label: String(y) }))]} />
        <FilterSelect testId="history-filter-month" value={month} onChange={resetPage(setMonth)} options={[{ value: "All", label: "All months" }, ...MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))]} />
        <FilterSelect testId="history-filter-severity" value={severity} onChange={resetPage(setSeverity)} options={[{ value: "All", label: "All severities" }, ...SEVERITIES.map((s) => ({ value: s, label: s }))]} />
        <FilterSelect testId="history-filter-type" value={rtype} onChange={resetPage(setRtype)} options={[{ value: "All", label: "All record types" }, { value: "illustrative", label: "Illustrative (synthetic)" }, { value: "reference", label: "Reference (public reports)" }]} />
      </Panel>

      {q.isLoading ? (
        <LoadingBlock className="h-96" />
      ) : q.isError ? (
        <ErrorBlock onRetry={() => q.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <KpiCard testId="history-kpi-total" label="Total events" value={rows.length} icon={<Mountain className="size-4" />} />
            <KpiCard testId="history-kpi-reference" label="Reference records" value={rows.filter((r) => r.record_type === "reference").length} icon={<FileCheck2 className="size-4" />} tone="#38BDF8" hint="Publicly reported, verify" />
            <KpiCard testId="history-kpi-severe" label="Major / severe" value={rows.filter((r) => r.severity === "Severe" || r.severity === "Major").length} icon={<ShieldAlert className="size-4" />} tone="#EF4444" />
            <KpiCard testId="history-kpi-road" label="Road affected" value={rows.filter((r) => r.road_affected).length} icon={<Route className="size-4" />} tone="#F97316" />
          </div>

          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
            <Panel testId="history-chart-state" title="State-wise events">
              <div className="h-56"><ResponsiveContainer><BarChart data={byState}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="state" {...axisProps} interval={0} angle={-30} textAnchor="end" height={55} /><YAxis {...axisProps} allowDecimals={false} label={{ value: "Events", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} /><Tooltip {...chartTooltip} /><Bar dataKey="count" name="Events" fill="#14B8A6" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
            </Panel>
            <Panel testId="history-chart-district" title="District-wise (top 10)">
              <div className="h-56"><ResponsiveContainer><BarChart data={byDistrict} layout="vertical"><XAxis type="number" {...axisProps} allowDecimals={false} /><YAxis type="category" dataKey="district" width={120} {...axisProps} /><Tooltip {...chartTooltip} /><Bar dataKey="count" name="Events" fill="#38BDF8" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>
            </Panel>
            <Panel testId="history-chart-annual" title="Annual trend">
              <div className="h-56"><ResponsiveContainer><LineChart data={byYear}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="year" {...axisProps} /><YAxis {...axisProps} allowDecimals={false} /><Tooltip {...chartTooltip} /><Legend wrapperStyle={{ fontSize: 11 }} /><Line dataKey="count" name="All events" stroke="#14B8A6" strokeWidth={2} /><Line dataKey="severe" name="Major / severe" stroke="#EF4444" strokeWidth={2} /></LineChart></ResponsiveContainer></div>
            </Panel>
            <Panel testId="history-chart-monthly" title="Monthly distribution" subtitle="Monsoon concentration (Jun–Sep)">
              <div className="h-56"><ResponsiveContainer><BarChart data={byMonth}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="month" {...axisProps} /><YAxis {...axisProps} allowDecimals={false} /><Tooltip {...chartTooltip} /><Bar dataKey="count" name="Events" fill="#F59E0B" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
            </Panel>
            <Panel testId="history-chart-rainfall" title="Rainfall vs occurrence" subtitle="Trigger rainfall band (mm); reference records excluded">
              <div className="h-56"><ResponsiveContainer><BarChart data={byRain}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="bin" {...axisProps} label={{ value: "Rainfall (mm)", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={36} /><YAxis {...axisProps} allowDecimals={false} /><Tooltip {...chartTooltip} /><Bar dataKey="count" name="Events" fill="#38BDF8" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
            </Panel>
            <Panel testId="history-chart-slope" title="Slope vs occurrence" subtitle="Slope band (degrees)">
              <div className="h-56"><ResponsiveContainer><BarChart data={bySlope}><CartesianGrid stroke="#1E293B" vertical={false} /><XAxis dataKey="bin" {...axisProps} label={{ value: "Slope (°)", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={36} /><YAxis {...axisProps} allowDecimals={false} /><Tooltip {...chartTooltip} /><Bar dataKey="count" name="Events" fill="#F97316" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
            </Panel>
          </div>

          <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
            <Panel testId="history-chart-severity" title="Severity distribution">
              <div className="h-60"><ResponsiveContainer><PieChart><Pie data={bySev} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} stroke="none">{bySev.map((s) => <Cell key={s.name} fill={SEV_COLOR[s.name as HistSeverity]} />)}</Pie><Tooltip {...chartTooltip} /><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart></ResponsiveContainer></div>
            </Panel>
            <Panel testId="history-table-panel" title={`Records (${rows.length})`} actions={<DemoBadge label="Mixed: illustrative + reference" />} bodyClassName="p-0">
              {rows.length === 0 ? <EmptyState text="No records match the filters" /> : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-slate-800">
                        <TableHead>ID</TableHead><TableHead>Date</TableHead><TableHead>Location</TableHead><TableHead>Severity</TableHead><TableHead>Rain (mm)</TableHead><TableHead>Type</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pageRows.map((r) => (
                        <TableRow key={r.record_id} className="border-slate-800 text-xs" data-testid={`history-row-${r.record_id}`}>
                          <TableCell className="font-mono text-[11px] text-slate-400">{r.record_id}</TableCell>
                          <TableCell>{r.date}</TableCell>
                          <TableCell className="max-w-64"><div className="truncate text-slate-200" title={r.description}>{r.district}, {r.state}</div><div className="truncate text-[10px] text-slate-500">{r.description}</div></TableCell>
                          <TableCell><span style={{ color: SEV_COLOR[r.severity] }}>{r.severity}</span></TableCell>
                          <TableCell className="tabular-nums">{r.trigger_rainfall_mm ?? "—"}</TableCell>
                          <TableCell>
                            {r.record_type === "reference" ? (
                              <span className="rounded border border-sky-500/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-300" title={r.source_note}>Reference</span>
                            ) : (
                              <span className="rounded border border-slate-700 bg-slate-800/60 px-1.5 py-0.5 text-[10px] text-slate-400" title={r.source_note}>Illustrative</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2 text-xs text-slate-400">
                    <span data-testid="history-page-indicator">Page {page + 1} of {pages}</span>
                    <div className="flex gap-2">
                      <Button size="xs" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)} data-testid="history-prev-page">Previous</Button>
                      <Button size="xs" variant="outline" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} data-testid="history-next-page">Next</Button>
                    </div>
                  </div>
                </>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
