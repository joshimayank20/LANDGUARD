import { useEffect, useRef } from "react";
import L from "leaflet";
import type { District, Road, Zone } from "@/types";
import { RISK_COLOR } from "@/lib/risk";

export const ROAD_STATUS_COLOR: Record<string, string> = {
  Open: "#22C55E",
  "Partially open": "#EAB308",
  Restricted: "#F97316",
  Blocked: "#EF4444",
};

export interface MapPoint {
  id: string;
  lat: number;
  lon: number;
  label: string;
  color?: string;
}

export interface GeoMapProps {
  zones?: Zone[];
  roads?: Road[];
  settlements?: District[];
  points?: MapPoint[];
  layers?: { heat?: boolean; markers?: boolean; roads?: boolean; settlements?: boolean; points?: boolean };
  selectedZoneId?: string | null;
  selectedRoadId?: string | null;
  onZoneClick?: (z: Zone) => void;
  onRoadClick?: (r: Road) => void;
  onMapClick?: (lat: number, lon: number) => void;
  /** change this value to re-fit the view to `fitTo` */
  fitKey?: string;
  fitTo?: [number, number][];
  focus?: { lat: number; lon: number; zoom: number } | null;
  dim?: boolean;
  className?: string;
  testId?: string;
}

const NE_BOUNDS: L.LatLngBoundsExpression = [
  [22.0, 88.0],
  [29.5, 97.4],
];

/** Leaflet + OpenStreetMap map, driven imperatively from props. */
export default function GeoMap({
  zones = [],
  roads = [],
  settlements = [],
  points = [],
  layers = { heat: true, markers: true, roads: true, settlements: false, points: true },
  selectedZoneId,
  selectedRoadId,
  onZoneClick,
  onRoadClick,
  onMapClick,
  fitKey,
  fitTo,
  focus,
  dim = true,
  className = "h-[520px]",
  testId = "geo-map",
}: GeoMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const group = useRef<L.LayerGroup | null>(null);
  const cb = useRef({ onZoneClick, onRoadClick, onMapClick });
  cb.current = { onZoneClick, onRoadClick, onMapClick };

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: true, minZoom: 5, maxBounds: [[19, 84], [32, 100]] });
    m.fitBounds(NE_BOUNDS);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    L.control.scale({ imperial: false }).addTo(m);
    group.current = L.layerGroup().addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => cb.current.onMapClick?.(e.latlng.lat, e.latlng.lng));
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  // redraw overlays
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    g.clearLayers();
    if (layers.heat) {
      zones.forEach((z) => {
        L.circle([z.latitude, z.longitude], {
          radius: 3500 + z.risk_score * 95,
          stroke: false,
          fillColor: RISK_COLOR[z.risk_level],
          fillOpacity: 0.12 + (z.risk_score / 100) * 0.28,
          interactive: false,
        }).addTo(g);
      });
    }
    if (layers.roads) {
      roads.forEach((r) => {
        const sel = r.road_id === selectedRoadId;
        const line = L.polyline(r.path as [number, number][], {
          color: ROAD_STATUS_COLOR[r.status],
          weight: sel ? 7 : 4,
          opacity: sel ? 1 : 0.85,
          dashArray: r.status === "Blocked" ? "8 6" : undefined,
        })
          .bindTooltip(`${r.road_id} · ${r.status}`, { sticky: true })
          .addTo(g);
        line.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          cb.current.onRoadClick?.(r);
        });
      });
    }
    if (layers.settlements) {
      settlements.forEach((d) => {
        L.circleMarker([d.latitude, d.longitude], {
          radius: 3.5,
          color: "#0B1120",
          weight: 1,
          fillColor: "#F8FAFC",
          fillOpacity: 0.95,
        })
          .bindTooltip(`${d.hq} (settlement)`, { direction: "top" })
          .addTo(g);
      });
    }
    if (layers.markers) {
      zones.forEach((z) => {
        const sel = z.grid_id === selectedZoneId;
        const mk = L.circleMarker([z.latitude, z.longitude], {
          radius: sel ? 10 : 6,
          color: sel ? "#FFFFFF" : "#0B1120",
          weight: sel ? 3 : 1.5,
          fillColor: RISK_COLOR[z.risk_level],
          fillOpacity: 0.95,
        })
          .bindTooltip(`<b>${z.name}</b><br/>${z.district} · score ${z.risk_score}`, { direction: "top" })
          .addTo(g);
        mk.on("click", (e) => {
          L.DomEvent.stopPropagation(e);
          cb.current.onZoneClick?.(z);
        });
      });
    }
    if (layers.points) {
      points.forEach((p) => {
        L.marker([p.lat, p.lon], {
          icon: L.divIcon({
            className: "",
            html: `<div style="width:12px;height:12px;transform:rotate(45deg);background:${p.color ?? "#38BDF8"};border:2px solid #0B1120"></div>`,
            iconSize: [12, 12],
            iconAnchor: [6, 6],
          }),
        })
          .bindTooltip(p.label, { direction: "top" })
          .addTo(g);
      });
    }
  }, [zones, roads, settlements, points, layers.heat, layers.markers, layers.roads, layers.settlements, layers.points, selectedZoneId, selectedRoadId]);

  useEffect(() => {
    if (!map.current || !fitKey) return;
    if (fitTo && fitTo.length > 1) map.current.fitBounds(L.latLngBounds(fitTo), { padding: [30, 30], maxZoom: 11 });
    else if (fitTo && fitTo.length === 1) map.current.setView(fitTo[0], 10);
    else map.current.fitBounds(NE_BOUNDS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  useEffect(() => {
    if (map.current && focus) map.current.flyTo([focus.lat, focus.lon], focus.zoom, { duration: 0.8 });
  }, [focus]);

  return <div ref={el} data-testid={testId} className={`${dim ? "lg-map-dim" : ""} z-0 w-full overflow-hidden rounded-lg ${className}`} />;
}

export function MapLegend({ showRoads = true }: { showRoads?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300" data-testid="map-legend">
      {Object.entries(RISK_COLOR).map(([k, c]) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: c }} /> {k}
        </span>
      ))}
      {showRoads && (
        <>
          <span className="text-slate-600">|</span>
          {Object.entries(ROAD_STATUS_COLOR).map(([k, c]) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4" style={{ background: c }} /> {k}
            </span>
          ))}
        </>
      )}
    </div>
  );
}
