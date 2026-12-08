import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertOctagon,
  BellRing,
  CloudRain,
  Grid3x3,
  LifeBuoy,
  Mountain,
  Navigation,
  Siren,
  TriangleAlert,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, ComposedChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApp } from "@/context/AppState";
import { useActivity, useAlerts, useIncidents, useRoads, useWeather, useZones } from "@/hooks/useData";
import { DemoBadge, EmptyState, ErrorBlock, KpiCard, LoadingBlock, PageHeader, Panel, RiskBadge, axisProps, chartTooltip, fmtTime } from "@/components/common";
import { LEVELS, RISK_COLOR, fmtNum, levelFor } from "@/lib/risk";
import { STATES, META } from "@/services/geoService";
import { ROAD_STATUS_COLOR } from "@/components/GeoMap";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SAFETY_TIPS = [
  "Watch for new cracks on slopes, walls or roads, and tilting trees or poles.",
  "Avoid river banks and steep road cuts during heavy rainfall.",
  "Keep an emergency kit: torch, drinking water, medicines, documents.",
  "Follow instructions from the District Disaster Management Authority.",
  "Emergency numbers: 112 (all emergencies), 1070 (State EOC), 1077 (District control room).",
];

export default function Overview() {
  const { t, region, role } = useApp();
  const zonesQ = useZones();
  const alertsQ = useAlerts();
  const incQ = useIncidents();
  const roadsQ = useRoads();
  const wxQ = useWeather();
  const actQ = useActivity();

  const inRegion = <T extends { state: string }>(x: T) => region === "All" || x.state === region;
  const zones = useMemo(() => (zonesQ.data ?? []).filter(inRegion), [zonesQ.data, region]); // eslint-disable-line react-hooks/exhaustive-deps
  const alerts = (alertsQ.data ?? []).filter(inRegion);
  const activeAlerts = alerts.filter((a) => a.status !== "Resolved");
  const incidents = (incQ.data?.incidents ?? []).filter(inRegion);
  const roads = (roadsQ.data ?? []).filter(inRegion);
  const stations = (wxQ.data ?? []).filter(inRegion);
  const emergency = activeAlerts.filter((a) => a.risk_category === "Critical").sort((a, b) => b.risk_score - a.risk_score)[0];

  const dist = LEVELS.map((l) => ({ name: l, value: zones.filter((z) => z.risk_level === l).length }));

  const stateRows = STATES.filter((s) => region === "All" || s === region).map((s) => {
    const zs = (zonesQ.data ?? []).filter((z) => z.state === s);
    const avg = zs.length ? Math.round(zs.reduce((a, z) => a + z.risk_score, 0) / zs.length) : 0;
    return { state: s, zones: zs.length, avg, level: levelFor(avg), counts: LEVELS.map((l) => zs.filter((z) => z.risk_level === l).length) };
  });

  const rainSeries = useMemo(() => {
    if (!stations.length) return [];
    return stations[0].trend_7d.map((d, i) => {
      const vals = stations.map((s) => s.trend_7d[i].rainfall_mm);
      return {
        date: d.date.slice(5),
        avg: +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1),
        max: Math.max(...vals),
      };
    });
  }, [stations]);

  const districtRank = useMemo(() => {
    const m = new Map<string, { district: string; state: string; total: number; n: number; max: number }>();
    zones.forEach((z) => {
      const e = m.get(z.district) ?? { district: z.district, state: z.state, total: 0, n: 0, max: 0 };
      e.total += z.risk_score;
      e.n += 1;
      e.max = Math.max(e.max, z.risk_score);
      m.set(z.district, e);
    });
    return [...m.values()].map((e) => ({ ...e, avg: Math.round(e.total / e.n) })).sort((a, b) => b.avg - a.avg).slice(0, 6);
  }, [zones]);

  const weatherAlerts = stations
    .filter((s) => s.current.rainfall_24h_mm > 60 || s.current.soil_moisture > 80)
    .sort((a, b) => b.current.rainfall_24h_mm - a.current.rainfall_24h_mm)
    .slice(0, 5);

  const loading = zonesQ.isLoading;

  return (
    <div className="animate-lg-fade-up space-y-5" data-testid="overview-page">
      <PageHeader
        testId="overview-header"
        title={`${t("overview")} — ${region === "All" ? t("allRegions") : region}`}
        description={
          <>
            Operational summary across monitored grid cells. Demo snapshot {fmtTime(META.snapshot)} IST. Values are{" "}
            <span className="text-amber-300">simulated demonstration data</span>, not live feeds.
          </>
        }
        actions={<><DemoBadge /><DemoBadge kind="simulated" label="Simulated risk index" /></>}
      />

      {emergency && (
        <div
          data-testid="emergency-alert-banner"
          className="flex flex-col gap-3 rounded-xl border border-red-500/50 bg-[#3B0D12] p-4 md:flex-row md:items-center"
        >
          <div className="grid size-10 shrink-0 animate-lg-pulse place-items-center rounded-full bg-red-500/20 text-red-300">
            <Siren className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-red-300">
              {t("emergencyAlert")} · {emergency.alert_id} · Simulated
            </div>
            <div className="mt-0.5 text-sm font-medium text-red-50">
              {emergency.location} — risk index {emergency.risk_score}/100. {emergency.recommended_action}
            </div>
            <div className="mt-0.5 text-xs text-red-200/80">
              Est. affected population {fmtNum(emergency.affected_population)} · {fmtTime(emergency.timestamp)} IST · Status {emergency.status}
            </div>
          </div>
          <Link to={`/alerts?id=${emergency.alert_id}`} className={cn(buttonVariants({ size: "sm", variant: "destructive" }))} data-testid="emergency-alert-view">
            {t("viewDetails")}
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => <LoadingBlock key={i} className="h-28" />)
        ) : (
          <>
            <KpiCard testId="kpi-monitored-zones" label={t("monitoredZones")} value={zones.length} icon={<Grid3x3 className="size-4" />} hint={`${new Set(zones.map((z) => z.district)).size} districts`} to="/map" />
            <KpiCard testId="kpi-high-risk-zones" label={t("highRiskZones")} value={zones.filter((z) => z.risk_level === "High").length} tone={RISK_COLOR.High} icon={<Mountain className="size-4" />} hint="Index 55–74" to="/map" />
            <KpiCard testId="kpi-critical-zones" label={t("criticalZones")} value={zones.filter((z) => z.risk_level === "Critical").length} tone={RISK_COLOR.Critical} icon={<AlertOctagon className="size-4" />} hint="Index ≥ 75" to="/map" />
            <KpiCard testId="kpi-active-alerts" label={t("activeAlerts")} value={alerts.filter((a) => a.status === "Active").length} tone="#F59E0B" icon={<BellRing className="size-4" />} hint={`${alerts.filter((a) => a.status === "Acknowledged").length} acknowledged`} to="/alerts" />
            <KpiCard testId="kpi-reported-incidents" label={t("reportedIncidents")} value={incidents.length} tone="#38BDF8" icon={<TriangleAlert className="size-4" />} hint={`${incidents.filter((i) => i.status !== "Resolved").length} open`} to="/incidents" />
            <KpiCard testId="kpi-roads-attention" label={t("roadsAttention")} value={roads.filter((r) => r.status !== "Open").length} tone={RISK_COLOR.High} icon={<Navigation className="size-4" />} hint={`${roads.filter((r) => r.status === "Blocked").length} blocked`} to="/roads" />
          </>
        )}
      </div>

      {role === "Citizen" && (
        <Panel testId="citizen-safety-panel" title={<span className="flex items-center gap-2"><LifeBuoy className="size-4 text-teal-400" /> Public safety information</span>} subtitle="General landslide safety guidance for residents">
          <ul className="grid gap-2 text-sm text-slate-300 md:grid-cols-2">
            {SAFETY_TIPS.map((s) => (
              <li key={s} className="rounded-lg border border-slate-800 bg-[#0B1120]/60 px-3 py-2">{s}</li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2" testId="regional-risk-overview" title="Regional risk overview" subtitle="Grid cells per severity and mean simulated index by state" actions={<DemoBadge kind="simulated" />}>
          {loading ? <LoadingBlock /> : zonesQ.isError ? <ErrorBlock onRetry={() => zonesQ.refetch()} /> : (
            <div className="space-y-2.5">
              {stateRows.map((r) => (
                <div key={r.state} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-xs" data-testid={`state-row-${r.state.toLowerCase().replace(/ /g, "-")}`}>
                  <span className="truncate text-slate-200">{r.state}</span>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-800">
                    {r.counts.map((c, i) => (
                      <div key={i} style={{ width: `${(c / Math.max(1, r.zones)) * 100}%`, background: RISK_COLOR[LEVELS[i]] }} />
                    ))}
                  </div>
                  <span className="flex items-center gap-2">
                    <span className="w-8 text-right tabular-nums text-slate-300">{r.avg}</span>
                    <RiskBadge level={r.level} />
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
        <Panel testId="risk-distribution-panel" title="Risk distribution by severity" subtitle={`${zones.length} grid cells`}>
          {loading ? <LoadingBlock /> : (
            <div className="h-56">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={dist} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={2} stroke="none">
                    {dist.map((d) => <Cell key={d.name} fill={RISK_COLOR[d.name as keyof typeof RISK_COLOR]} />)}
                  </Pie>
                  <Tooltip {...chartTooltip} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2" testId="rainfall-chart-panel" title="Rainfall — last 7 days" subtitle={`Mean and maximum daily rainfall across ${stations.length} demo stations (mm)`} actions={<DemoBadge />}>
          {wxQ.isLoading ? <LoadingBlock className="h-60" /> : rainSeries.length === 0 ? <EmptyState text="No stations in this region" /> : (
            <div className="h-60">
              <ResponsiveContainer>
                <ComposedChart data={rainSeries}>
                  <CartesianGrid stroke="#1E293B" vertical={false} />
                  <XAxis dataKey="date" {...axisProps} label={{ value: "Date (Jul 2026)", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={36} />
                  <YAxis {...axisProps} label={{ value: "mm", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} />
                  <Tooltip {...chartTooltip} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="avg" name="Mean rainfall" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                  <Line dataKey="max" name="Max station" stroke="#F59E0B" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel testId="weather-alerts-panel" title="Latest weather alerts" subtitle="Derived from demo station thresholds" actions={<Link to="/weather" className="text-xs text-teal-300 hover:underline" data-testid="weather-alerts-open">Open</Link>}>
          {wxQ.isLoading ? <LoadingBlock /> : weatherAlerts.length === 0 ? <EmptyState text="No threshold exceedance" /> : (
            <ul className="space-y-2">
              {weatherAlerts.map((s) => (
                <li key={s.station_id} className="flex items-start gap-3 rounded-lg border border-slate-800 bg-[#0B1120]/60 px-3 py-2" data-testid={`weather-alert-${s.station_id}`}>
                  <CloudRain className={cn("mt-0.5 size-4", s.current.rainfall_24h_mm > 100 ? "text-red-400" : "text-amber-400")} />
                  <div className="text-xs">
                    <div className="font-medium text-slate-100">{s.current.rainfall_24h_mm > 100 ? "Very heavy rainfall" : "Heavy rainfall / saturated soil"} — {s.name}</div>
                    <div className="text-slate-400">{s.current.rainfall_24h_mm} mm/24h · soil {s.current.soil_moisture}% · {s.state}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel testId="recent-incidents-panel" title="Recent incidents" actions={<Link to="/incidents" className="text-xs text-teal-300 hover:underline" data-testid="recent-incidents-open">All reports</Link>}>
          {incQ.isLoading ? <LoadingBlock /> : incidents.length === 0 ? <EmptyState text="No incidents in this region" /> : (
            <ul className="divide-y divide-slate-800">
              {incidents.slice(0, 5).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 py-2 text-xs" data-testid={`recent-incident-${i.id}`}>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-100">{i.category} · {i.district}</div>
                    <div className="text-slate-400">{i.id} · {i.status}</div>
                  </div>
                  <RiskBadge level={i.severity} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel testId="vulnerable-districts-panel" title="Most vulnerable districts" subtitle="Mean simulated index of grid cells">
          {loading ? <LoadingBlock /> : (
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={districtRank} layout="vertical" margin={{ left: 10 }}>
                  <XAxis type="number" domain={[0, 100]} {...axisProps} />
                  <YAxis type="category" dataKey="district" width={110} {...axisProps} />
                  <Tooltip {...chartTooltip} />
                  <Bar dataKey="avg" name="Mean index" radius={[0, 4, 4, 0]}>
                    {districtRank.map((d) => <Cell key={d.district} fill={RISK_COLOR[levelFor(d.avg)]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel testId="road-status-panel" title="Road connectivity status" actions={<Link to="/roads" className="text-xs text-teal-300 hover:underline" data-testid="road-status-open">Open</Link>}>
          {roadsQ.isLoading ? <LoadingBlock /> : roads.length === 0 ? <EmptyState text="No monitored corridors in this region" /> : (
            <ul className="space-y-1.5">
              {roads.slice(0, 6).map((r) => (
                <li key={r.road_id} className="flex items-center justify-between gap-2 text-xs" data-testid={`road-status-${r.road_id}`}>
                  <span className="min-w-0 truncate text-slate-200"><b className="text-slate-100">{r.road_id}</b> {r.name}</span>
                  <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium" style={{ color: ROAD_STATUS_COLOR[r.status], background: `${ROAD_STATUS_COLOR[r.status]}1a` }}>{r.status}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel testId="recent-activity-panel" title={<span className="flex items-center gap-2"><Activity className="size-4 text-teal-400" /> Recent activity</span>} subtitle="Actions performed in this demo session are recorded locally">
        {actQ.isLoading ? <LoadingBlock className="h-24" /> : (
          <ul className="grid gap-x-6 gap-y-1.5 md:grid-cols-2">
            {(actQ.data ?? []).slice(0, 8).map((a) => (
              <li key={a.id} className="flex gap-3 text-xs" data-testid="activity-entry">
                <span className="w-24 shrink-0 tabular-nums text-slate-500">{fmtTime(a.at)}</span>
                <span className="text-slate-300">{a.text}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
