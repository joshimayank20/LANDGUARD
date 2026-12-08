import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Crosshair, Layers, MapPin, X } from "lucide-react";
import GeoMap, { MapLegend } from "@/components/GeoMap";
import { DemoBadge, FilterSelect, LoadingBlock, PageHeader, Panel, RiskBadge, Stat, fmtTime } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useApp } from "@/context/AppState";
import { useRoads, useZones } from "@/hooks/useData";
import { DISTRICTS, STATES, districtsOf } from "@/services/geoService";
import { LEVELS, RISK_COLOR, fmtNum } from "@/lib/risk";
import { KEYS, readJSON, writeJSON } from "@/lib/storage";
import type { Road, Zone } from "@/types";

export function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function nearbyFor(z: Zone, roads: Road[]) {
  const pt: [number, number] = [z.latitude, z.longitude];
  const nearRoads = roads
    .map((r) => ({ r, d: Math.min(...r.path.map((p) => haversineKm(pt, [p[0], p[1]]))) }))
    .filter((x) => x.d < 45)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  const nearSettlements = DISTRICTS.map((d) => ({ d, km: haversineKm(pt, [d.latitude, d.longitude]) }))
    .filter((x) => x.km < 60)
    .sort((a, b) => a.km - b.km)
    .slice(0, 4);
  return { nearRoads, nearSettlements };
}

function ZoneDetail({ zone, roads, onClose }: { zone: Zone; roads: Road[]; onClose: () => void }) {
  const { t } = useApp();
  const nav = useNavigate();
  const { nearRoads, nearSettlements } = nearbyFor(zone, roads);
  return (
    <Panel
      testId="zone-detail-panel"
      title={<span data-testid="zone-detail-name">{zone.name}</span>}
      subtitle={`${zone.grid_id} · ${zone.district}, ${zone.state}`}
      actions={
        <button onClick={onClose} className="text-slate-400 hover:text-white" data-testid="zone-detail-close">
          <X className="size-4" />
        </button>
      }
    >
      <div className="mb-3 flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B1120]/70 p-3">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500">Simulated risk index</div>
          <div className="text-3xl font-semibold tabular-nums" style={{ color: RISK_COLOR[zone.risk_level] }} data-testid="zone-detail-score">
            {zone.risk_score}
            <span className="text-sm text-slate-500">/100</span>
          </div>
        </div>
        <RiskBadge level={zone.risk_level} testId="zone-detail-level" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Latitude" value={zone.latitude.toFixed(4)} />
        <Stat label="Longitude" value={zone.longitude.toFixed(4)} />
        <Stat label="Rainfall 24h" value={`${zone.rainfall_24h_mm} mm`} testId="zone-detail-rain24" />
        <Stat label="Rainfall 7-day" value={`${zone.rainfall_7d_mm} mm`} />
        <Stat label="Soil moisture" value={`${zone.soil_moisture}%`} />
        <Stat label="Elevation" value={`${fmtNum(zone.elevation_m)} m`} />
        <Stat label="Slope" value={`${zone.slope_degrees}°`} />
        <Stat label="Past landslides" value={zone.historical_landslide_count} />
        <Stat label="Land cover" value={zone.land_cover} />
        <Stat label="Pop. density" value={`${fmtNum(zone.population_density)}/km²`} />
      </div>
      <div className="mt-3 space-y-2 text-xs">
        <div>
          <div className="mb-1 font-medium text-slate-300">Nearby roads</div>
          {nearRoads.length === 0 ? (
            <div className="text-slate-500">No monitored corridor within 45 km</div>
          ) : (
            nearRoads.map(({ r, d }) => (
              <div key={r.road_id} className="flex justify-between text-slate-400">
                <span>{r.road_id} · {r.status}</span>
                <span className="tabular-nums">{d.toFixed(1)} km</span>
              </div>
            ))
          )}
        </div>
        <div>
          <div className="mb-1 font-medium text-slate-300">Nearby settlements</div>
          {nearSettlements.map(({ d, km }) => (
            <div key={d.code} className="flex justify-between text-slate-400">
              <span>{d.hq}</span>
              <span className="tabular-nums">{km.toFixed(1)} km</span>
            </div>
          ))}
        </div>
        <div className="text-slate-500">Last updated {fmtTime(zone.last_updated)} IST (demo snapshot)</div>
      </div>
      <Button className="mt-4 w-full" onClick={() => nav(`/prediction?zone=${zone.grid_id}`)} data-testid="zone-view-analysis-button">
        {t("viewAnalysis")}
      </Button>
    </Panel>
  );
}

export default function RiskMap() {
  const { region } = useApp();
  const [params, setParams] = useSearchParams();
  const zonesQ = useZones();
  const roadsQ = useRoads();
  const [state, setState] = useState(region);
  const [district, setDistrict] = useState("All");
  const [severity, setSeverity] = useState("All");
  const [layers, setLayers] = useState({ heat: true, markers: true, roads: true, settlements: true, points: false });
  const [dim, setDim] = useState(() => readJSON<boolean>(KEYS.mapDim, true));
  const [q, setQ] = useState("");
  const selectedId = params.get("zone");

  useEffect(() => setState(region), [region]);

  // deep links: ?zone=ID or ?district=Name (runs after the region sync above)
  useEffect(() => {
    const d = params.get("district");
    if (d) {
      const dd = DISTRICTS.find((x) => x.district === d);
      if (dd) {
        setState(dd.state);
        setDistrict(d);
      }
    }
    const zid = params.get("zone");
    if (zid) {
      const z = zonesQ.data?.find((x) => x.grid_id === zid);
      if (z) setState((s) => (s === "All" || s === z.state ? s : z.state));
    }
  }, [params, zonesQ.data]);

  const zones = useMemo(
    () =>
      (zonesQ.data ?? []).filter(
        (z) =>
          (state === "All" || z.state === state) &&
          (district === "All" || z.district === district) &&
          (severity === "All" || z.risk_level === severity) &&
          (!q || `${z.name} ${z.district} ${z.grid_id}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [zonesQ.data, state, district, severity, q],
  );
  const roads = useMemo(() => (roadsQ.data ?? []).filter((r) => state === "All" || r.state === state), [roadsQ.data, state]);
  const settlements = useMemo(() => DISTRICTS.filter((d) => state === "All" || d.state === state), [state]);
  const selected = (zonesQ.data ?? []).find((z) => z.grid_id === selectedId) ?? null;

  const fitTo = useMemo<[number, number][]>(() => zones.map((z) => [z.latitude, z.longitude]), [zones]);
  const fitKey = `${state}|${district}|${severity}|${q}|${zonesQ.data ? 1 : 0}`;
  const focus = useMemo(() => (selected ? { lat: selected.latitude, lon: selected.longitude, zoom: 10 } : null), [selected]);

  const selectZone = (z: Zone | null) => {
    const p = new URLSearchParams(params);
    p.delete("district");
    if (z) p.set("zone", z.grid_id);
    else p.delete("zone");
    setParams(p, { replace: true });
  };

  const toggle = (k: keyof typeof layers) => setLayers((l) => ({ ...l, [k]: !l[k] }));

  return (
    <div className="animate-lg-fade-up" data-testid="risk-map-page">
      <PageHeader
        testId="risk-map-header"
        title="Interactive GIS Risk Map"
        description="North-East India landslide susceptibility grid. District locations are real; cell telemetry and risk indices are illustrative demonstration values."
        actions={<><DemoBadge /><DemoBadge kind="simulated" label="Simulated index" /></>}
      />
      <div className="grid gap-4 xl:grid-cols-[260px_1fr_340px]">
        <div className="space-y-4">
          <Panel testId="map-filters-panel" title={<span className="flex items-center gap-2"><Layers className="size-4 text-teal-400" /> Filters & layers</span>}>
            <div className="space-y-2.5">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search zone / district"
                data-testid="map-search-input"
                className="h-8 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-500/60 focus:outline-none"
              />
              <FilterSelect testId="map-filter-state" className="w-full" value={state} onChange={(v) => { setState(v); setDistrict("All"); }} options={[{ value: "All", label: "All states" }, ...STATES.map((s) => ({ value: s, label: s }))]} />
              <FilterSelect testId="map-filter-district" className="w-full" value={district} onChange={setDistrict} options={[{ value: "All", label: "All districts" }, ...districtsOf(state).map((d) => ({ value: d, label: d }))]} />
              <FilterSelect testId="map-filter-severity" className="w-full" value={severity} onChange={setSeverity} options={[{ value: "All", label: "All severities" }, ...LEVELS.map((l) => ({ value: l, label: l }))]} />
            </div>
            <div className="mt-4 space-y-2 text-xs text-slate-300">
              {(
                [
                  ["heat", "Risk zones (heat)"],
                  ["markers", "Grid cell markers"],
                  ["roads", "Vulnerable roads"],
                  ["settlements", "Settlements (district HQ)"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="flex cursor-pointer items-center gap-2">
                  <Checkbox checked={layers[k]} onCheckedChange={() => toggle(k)} data-testid={`map-layer-${k}`} />
                  {label}
                </label>
              ))}
              <label className="flex cursor-pointer items-center gap-2">
                <Checkbox checked={dim} onCheckedChange={() => { setDim(!dim); writeJSON(KEYS.mapDim, !dim); }} data-testid="map-layer-dim" />
                Dim base map
              </label>
            </div>
            <Button variant="outline" size="sm" className="mt-4 w-full" data-testid="map-reset-filters" onClick={() => { setState("All"); setDistrict("All"); setSeverity("All"); setQ(""); selectZone(null); }}>
              <Crosshair className="size-3.5" /> Reset view
            </Button>
          </Panel>
          <Panel testId="map-zone-list" title={`Zones (${zones.length})`} subtitle="Sorted by simulated index" bodyClassName="p-0">
            <ul className="lg-scroll max-h-72 overflow-y-auto">
              {[...zones].sort((a, b) => b.risk_score - a.risk_score).slice(0, 40).map((z) => (
                <li key={z.grid_id}>
                  <button
                    onClick={() => selectZone(z)}
                    data-testid={`map-zone-item-${z.grid_id}`}
                    className={`flex w-full items-center justify-between gap-2 border-b border-slate-800/60 px-4 py-2 text-left text-xs transition-colors hover:bg-slate-800/50 ${z.grid_id === selectedId ? "bg-teal-500/10" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-slate-100">{z.name}</span>
                      <span className="text-[10px] text-slate-500">{z.grid_id}</span>
                    </span>
                    <span className="flex items-center gap-2 tabular-nums" style={{ color: RISK_COLOR[z.risk_level] }}>
                      {z.risk_score}
                      <MapPin className="size-3" />
                    </span>
                  </button>
                </li>
              ))}
              {zones.length === 0 && <li className="px-4 py-6 text-center text-xs text-slate-500">No zones match filters</li>}
            </ul>
          </Panel>
        </div>

        <Panel bodyClassName="p-2" testId="map-panel">
          {zonesQ.isLoading ? (
            <LoadingBlock className="h-[560px]" testId="map-loading" />
          ) : (
            <GeoMap
              zones={zones}
              roads={roads}
              settlements={settlements}
              layers={layers}
              selectedZoneId={selectedId}
              onZoneClick={selectZone}
              fitKey={fitKey}
              fitTo={fitTo}
              focus={focus}
              dim={dim}
              className="h-[460px] md:h-[600px]"
              testId="risk-map-canvas"
            />
          )}
          <div className="px-2 pt-2 pb-1">
            <MapLegend />
          </div>
        </Panel>

        <div>
          {selected ? (
            <ZoneDetail zone={selected} roads={roadsQ.data ?? []} onClose={() => selectZone(null)} />
          ) : (
            <Panel testId="zone-detail-empty" title="Zone details">
              <p className="text-sm text-slate-400">Click a marker on the map or a zone in the list to view its telemetry, nearby roads and settlements.</p>
              <div className="mt-4 space-y-2 text-xs text-slate-400">
                {LEVELS.map((l) => (
                  <div key={l} className="flex items-center justify-between">
                    <RiskBadge level={l} />
                    <span className="tabular-nums">{zones.filter((z) => z.risk_level === l).length} cells</span>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
