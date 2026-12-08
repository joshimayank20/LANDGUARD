import { useMemo, useState } from "react";
import { Ambulance, Ban, Navigation, Route, Users } from "lucide-react";
import GeoMap, { MapLegend, ROAD_STATUS_COLOR } from "@/components/GeoMap";
import { DemoBadge, KpiCard, LoadingBlock, PageHeader, Panel, RiskBadge, Stat, fmtTime } from "@/components/common";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApp } from "@/context/AppState";
import { useRoads, useZones } from "@/hooks/useData";
import { DISTRICTS } from "@/services/geoService";
import { fmtNum } from "@/lib/risk";
import { cn } from "@/lib/utils";
import type { Road } from "@/types";

const STATUS_SEV: Record<Road["status"], number> = { Blocked: 1, Restricted: 0.75, "Partially open": 0.5, Open: 0.1 };
const IMPORTANCE: Record<string, number> = { "National lifeline": 1, "Strategic / border": 0.9, "Trade corridor": 0.7, "State connector": 0.6, "District road": 0.4 };

type Weights = { severity: number; population: number; importance: number; proximity: number };

export function priorityScore(r: Road, w: Weights, maxPop: number): number {
  const total = w.severity + w.population + w.importance + w.proximity || 1;
  const s =
    w.severity * STATUS_SEV[r.status] +
    w.population * (r.population_served / maxPop) +
    w.importance * (IMPORTANCE[r.importance] ?? 0.5) +
    w.proximity * Math.max(0, 1 - r.nearest_incident_km / 15);
  return Math.round((s / total) * 100);
}

export default function RoadConnectivity() {
  const { region } = useApp();
  const roadsQ = useRoads();
  const zonesQ = useZones();
  const [sel, setSel] = useState<string | null>(null);
  const [w, setW] = useState<Weights>({ severity: 40, population: 25, importance: 20, proximity: 15 });

  const roads = useMemo(() => (roadsQ.data ?? []).filter((r) => region === "All" || r.state === region), [roadsQ.data, region]);
  const zones = useMemo(() => (zonesQ.data ?? []).filter((z) => (region === "All" || z.state === region) && (z.risk_level === "Critical" || z.risk_level === "High")), [zonesQ.data, region]);
  const settlements = useMemo(() => DISTRICTS.filter((d) => region === "All" || d.state === region), [region]);
  const maxPop = Math.max(1, ...(roadsQ.data ?? []).map((r) => r.population_served));
  const ranked = roads
    .filter((r) => r.status !== "Open")
    .map((r) => ({ r, p: priorityScore(r, w, maxPop) }))
    .sort((a, b) => b.p - a.p);
  const selected = roads.find((r) => r.road_id === sel) ?? null;
  const fitTo = useMemo<[number, number][]>(() => (selected ? selected.path : roads.flatMap((r) => r.path)).map((p) => [p[0], p[1]]), [roads, selected]);

  return (
    <div className="animate-lg-fade-up space-y-5" data-testid="roads-page">
      <PageHeader
        testId="roads-header"
        title="Road Connectivity"
        description="Monitored highway corridors, blockages and accessibility of settlements. Corridor routes are approximate; status values are illustrative."
        actions={<DemoBadge />}
      />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard testId="roads-kpi-monitored" label="Monitored corridors" value={roads.length} icon={<Route className="size-4" />} />
        <KpiCard testId="roads-kpi-blocked" label="Blocked" value={roads.filter((r) => r.status === "Blocked").length} icon={<Ban className="size-4" />} tone="#EF4444" />
        <KpiCard testId="roads-kpi-blockages" label="Active blockages" value={roads.reduce((a, r) => a + r.active_blockages, 0)} icon={<Navigation className="size-4" />} tone="#F97316" />
        <KpiCard testId="roads-kpi-population" label="Population on affected routes" value={fmtNum(roads.filter((r) => r.status !== "Open").reduce((a, r) => a + r.population_served, 0))} icon={<Users className="size-4" />} tone="#38BDF8" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Panel testId="roads-map-panel" title="Affected roads and settlements" subtitle="Roads coloured by accessibility; high/critical grid cells and district HQ settlements overlaid" bodyClassName="p-2">
          {roadsQ.isLoading ? <LoadingBlock className="h-[480px]" /> : (
            <GeoMap
              roads={roads}
              zones={zones}
              settlements={settlements}
              layers={{ roads: true, markers: true, settlements: true }}
              selectedRoadId={sel}
              onRoadClick={(r) => setSel(r.road_id)}
              fitKey={`${region}|${sel ?? ""}|${roads.length}`}
              fitTo={fitTo}
              className="h-[480px]"
              testId="roads-map"
            />
          )}
          <div className="px-2 pt-2"><MapLegend /></div>
        </Panel>

        <Panel testId="roads-priority-panel" title={<span className="flex items-center gap-2"><Ambulance className="size-4 text-teal-400" /> Response prioritisation</span>} subtitle="Weighted clearance priority (simulated). Adjust weights to explore trade-offs.">
          <div className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2">
            {(Object.keys(w) as (keyof Weights)[]).map((k) => (
              <label key={k} className="text-[11px] text-slate-400">
                <span className="flex justify-between capitalize"><span>{k === "proximity" ? "Distance to incident" : k === "severity" ? "Risk severity" : k === "population" ? "Population affected" : "Road importance"}</span><span className="tabular-nums text-slate-200">{w[k]}</span></span>
                <input type="range" min={0} max={60} value={w[k]} onChange={(e) => setW({ ...w, [k]: Number(e.target.value) })} className="w-full accent-teal-500" data-testid={`priority-weight-${k}`} />
              </label>
            ))}
          </div>
          <ol className="space-y-2">
            {ranked.map(({ r, p }, i) => (
              <li key={r.road_id}>
                <button
                  onClick={() => setSel(r.road_id)}
                  data-testid={`priority-item-${r.road_id}`}
                  className={cn("flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors", sel === r.road_id ? "border-teal-500/50 bg-teal-500/10" : "border-slate-800 bg-[#0B1120]/60 hover:border-slate-600")}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-800 text-[11px] font-semibold text-slate-200">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-slate-100">{r.road_id} · {r.name}</span>
                    <span className="text-[10px] text-slate-500">{r.status} · {fmtNum(r.population_served)} people · {r.nearest_incident_km} km to incident</span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-teal-300" data-testid={`priority-score-${r.road_id}`}>{p}</span>
                </button>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      {selected && (
        <Panel testId="road-detail-panel" title={`${selected.road_id} — ${selected.name}`} subtitle={`${selected.state} · ${selected.importance}`} actions={<button className="text-xs text-slate-400 hover:text-white" onClick={() => setSel(null)} data-testid="road-detail-close">Clear selection</button>}>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
            <Stat label="Accessibility" value={<span style={{ color: ROAD_STATUS_COLOR[selected.status] }}>{selected.status}</span>} />
            <Stat label="Active blockages" value={selected.active_blockages} />
            <Stat label="Vulnerable stretch" value={`${selected.vulnerable_km} km`} />
            <Stat label="Population served" value={fmtNum(selected.population_served)} />
            <Stat label="Est. clearance" value={selected.estimated_clearance_hrs ? `${selected.estimated_clearance_hrs} h` : "—"} />
            <Stat label="Nearby settlements" value={selected.nearby_settlements.join(", ")} />
            <Stat label="Updated" value={fmtTime(selected.last_updated)} />
          </div>
        </Panel>
      )}

      <Panel testId="roads-table-panel" title="Corridor register" bodyClassName="p-0">
        <Table>
          <TableHeader>
            <TableRow className="border-slate-800">
              <TableHead>Road</TableHead><TableHead>Corridor</TableHead><TableHead>Importance</TableHead><TableHead>Status</TableHead><TableHead>Risk</TableHead><TableHead>Settlements</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roads.map((r) => (
              <TableRow key={r.road_id} className={cn("cursor-pointer border-slate-800 text-xs", sel === r.road_id && "bg-teal-500/5")} onClick={() => setSel(r.road_id)} data-testid={`road-row-${r.road_id}`}>
                <TableCell className="font-semibold text-slate-100">{r.road_id}</TableCell>
                <TableCell>{r.name}</TableCell>
                <TableCell>{r.importance}</TableCell>
                <TableCell><span style={{ color: ROAD_STATUS_COLOR[r.status] }}>{r.status}</span></TableCell>
                <TableCell><RiskBadge level={r.risk_level} /></TableCell>
                <TableCell className="text-slate-400">{r.nearby_settlements.join(", ")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </div>
  );
}
