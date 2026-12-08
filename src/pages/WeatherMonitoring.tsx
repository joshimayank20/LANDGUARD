import { useEffect, useMemo, useState } from "react";
import { CloudRain, Droplets, Gauge, Thermometer, Wind } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DemoBadge, ErrorBlock, FilterSelect, KpiCard, LoadingBlock, PageHeader, Panel, RiskBadge, axisProps, chartTooltip, fmtTime } from "@/components/common";
import { useApp } from "@/context/AppState";
import { useWeather } from "@/hooks/useData";
import type { RiskLevel, WeatherStation } from "@/types";

export function intensity(mm24: number): { label: string; level: RiskLevel } {
  if (mm24 >= 115.6) return { label: "Very heavy", level: "Critical" };
  if (mm24 >= 64.5) return { label: "Heavy", level: "High" };
  if (mm24 >= 15.6) return { label: "Moderate", level: "Moderate" };
  return { label: "Light", level: "Low" };
}

function indicators(s: WeatherStation) {
  const sum7 = s.trend_7d.reduce((a, d) => a + d.rainfall_mm, 0);
  const peakHr = Math.max(...s.hourly_24h.map((h) => h.rainfall_mm));
  const ind: { label: string; value: string; level: RiskLevel }[] = [
    { label: "24h rainfall trigger (≥ 100 mm)", value: `${s.current.rainfall_24h_mm} mm`, level: s.current.rainfall_24h_mm >= 100 ? "Critical" : s.current.rainfall_24h_mm >= 60 ? "High" : "Low" },
    { label: "7-day antecedent rainfall (≥ 350 mm)", value: `${sum7.toFixed(0)} mm`, level: sum7 >= 350 ? "High" : sum7 >= 200 ? "Moderate" : "Low" },
    { label: "Soil saturation (≥ 85%)", value: `${s.current.soil_moisture}%`, level: s.current.soil_moisture >= 85 ? "Critical" : s.current.soil_moisture >= 70 ? "Moderate" : "Low" },
    { label: "Peak hourly intensity (≥ 10 mm/h)", value: `${peakHr} mm/h`, level: peakHr >= 10 ? "High" : peakHr >= 6 ? "Moderate" : "Low" },
  ];
  return ind;
}

export default function WeatherMonitoring() {
  const { region, t } = useApp();
  const wxQ = useWeather();
  const stations = useMemo(() => wxQ.data ?? [], [wxQ.data]);
  const [sid, setSid] = useState<string>("");

  useEffect(() => {
    if (!stations.length) return;
    const pool = stations.filter((s) => region === "All" || s.state === region);
    setSid((cur) => (pool.find((s) => s.station_id === cur) ? cur : (pool[0] ?? stations[0]).station_id));
  }, [stations, region]);

  const st = stations.find((s) => s.station_id === sid);

  return (
    <div className="animate-lg-fade-up" data-testid="weather-page">
      <PageHeader
        testId="weather-header"
        title={t("weather")}
        description="Rainfall, temperature, humidity and soil moisture at hill stations, with rainfall-linked landslide indicators."
        actions={
          <FilterSelect
            testId="weather-station-select"
            className="w-56"
            value={sid}
            onChange={setSid}
            options={stations.map((s) => ({ value: s.station_id, label: `${s.name} · ${s.state}` }))}
            placeholder="Select location"
          />
        }
      />
      {wxQ.isLoading || !st ? (
        wxQ.isError ? <ErrorBlock onRetry={() => wxQ.refetch()} /> : <LoadingBlock className="h-96" />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#101B2D] px-4 py-2.5 text-xs text-slate-400" data-testid="weather-source">
            <DemoBadge />
            <span>Source: {st.source}</span>
            <span className="ml-auto">Dataset timestamp: <b className="text-slate-200">{fmtTime(st.timestamp)} IST</b></span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard testId="wx-rain-1h" label="Rainfall (last hour)" value={`${st.current.rainfall_1h_mm} mm`} icon={<CloudRain className="size-4" />} tone="#38BDF8" />
            <KpiCard testId="wx-rain-24h" label="Rainfall (24h)" value={`${st.current.rainfall_24h_mm} mm`} icon={<CloudRain className="size-4" />} tone="#14B8A6" hint={<RiskBadge level={intensity(st.current.rainfall_24h_mm).level} />} />
            <KpiCard testId="wx-temp" label="Temperature" value={`${st.current.temperature_c} °C`} icon={<Thermometer className="size-4" />} tone="#F59E0B" />
            <KpiCard testId="wx-humidity" label="Humidity" value={`${st.current.humidity_pct}%`} icon={<Droplets className="size-4" />} tone="#38BDF8" />
            <KpiCard testId="wx-soil" label="Soil moisture" value={`${st.current.soil_moisture}%`} icon={<Gauge className="size-4" />} tone={st.current.soil_moisture >= 85 ? "#EF4444" : "#22C55E"} />
            <KpiCard testId="wx-wind" label="Wind" value={`${st.current.wind_kmph} km/h`} icon={<Wind className="size-4" />} tone="#94A3B8" />
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <Panel className="xl:col-span-2" testId="wx-trend-panel" title={`7-day trend — ${st.name}`} subtitle="Daily rainfall (bars, mm) with soil moisture and humidity (lines, %)">
              <div className="h-72">
                <ResponsiveContainer>
                  <ComposedChart data={st.trend_7d.map((d) => ({ ...d, day: d.date.slice(5) }))}>
                    <CartesianGrid stroke="#1E293B" vertical={false} />
                    <XAxis dataKey="day" {...axisProps} label={{ value: "Date", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={36} />
                    <YAxis yAxisId="l" {...axisProps} label={{ value: "Rainfall (mm)", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} />
                    <YAxis yAxisId="r" orientation="right" domain={[0, 100]} {...axisProps} label={{ value: "%", angle: 90, position: "insideRight", fill: "#64748B", fontSize: 10 }} />
                    <Tooltip {...chartTooltip} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="l" dataKey="rainfall_mm" name="Rainfall (mm)" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                    <Line yAxisId="r" dataKey="soil_moisture" name="Soil moisture (%)" stroke="#F59E0B" strokeWidth={2} />
                    <Line yAxisId="r" dataKey="humidity_pct" name="Humidity (%)" stroke="#38BDF8" strokeWidth={2} strokeDasharray="4 3" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel testId="wx-indicators-panel" title="Weather-linked risk indicators" subtitle="Illustrative thresholds, not official IMD warnings">
              <ul className="space-y-2.5">
                {indicators(st).map((i) => (
                  <li key={i.label} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0B1120]/60 px-3 py-2" data-testid="wx-indicator">
                    <div className="text-xs">
                      <div className="text-slate-300">{i.label}</div>
                      <div className="font-semibold tabular-nums text-slate-100">{i.value}</div>
                    </div>
                    <RiskBadge level={i.level} />
                  </li>
                ))}
              </ul>
              <div className="mt-3 text-xs text-slate-400">
                Rainfall intensity (24h): <b className="text-slate-200" data-testid="wx-intensity">{intensity(st.current.rainfall_24h_mm).label}</b>
              </div>
            </Panel>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel testId="wx-hourly-panel" title="Hourly rainfall intensity — last 24h" subtitle="mm per hour">
              <div className="h-56">
                <ResponsiveContainer>
                  <AreaChart data={st.hourly_24h}>
                    <CartesianGrid stroke="#1E293B" vertical={false} />
                    <XAxis dataKey="hour" {...axisProps} interval={3} label={{ value: "Hour (IST)", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={36} />
                    <YAxis {...axisProps} label={{ value: "mm/h", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} />
                    <Tooltip {...chartTooltip} />
                    <Area dataKey="rainfall_mm" name="Rainfall (mm/h)" stroke="#38BDF8" fill="#38BDF8" fillOpacity={0.2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel testId="wx-stations-panel" title="All stations — 24h rainfall" subtitle="Click a bar to select a station">
              <div className="h-56">
                <ResponsiveContainer>
                  <BarChart data={stations.map((s) => ({ name: s.name.split(" ")[0], id: s.station_id, mm: s.current.rainfall_24h_mm }))}>
                    <CartesianGrid stroke="#1E293B" vertical={false} />
                    <XAxis dataKey="name" {...axisProps} interval={0} angle={-30} textAnchor="end" height={50} />
                    <YAxis {...axisProps} label={{ value: "mm", angle: -90, position: "insideLeft", fill: "#64748B", fontSize: 10 }} />
                    <Tooltip {...chartTooltip} />
                    <Bar dataKey="mm" name="24h rainfall (mm)" fill="#14B8A6" radius={[4, 4, 0, 0]} onClick={(d: { payload?: { id?: string } }) => d.payload?.id && setSid(d.payload.id)} cursor="pointer" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
