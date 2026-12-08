// Domain types for LANDGUARD. They mirror the local demo JSON in src/data and are the
// contract a future backend must honour (see src/services/*).

export type RiskLevel = "Low" | "Moderate" | "High" | "Critical";
export type Role = "Administrator" | "Field Officer" | "Citizen";
export type Lang = "en" | "hi" | "as";

export interface District {
  state: string;
  district: string;
  code: string;
  hq: string;
  latitude: number;
  longitude: number;
}

export interface Zone {
  grid_id: string;
  name: string;
  latitude: number;
  longitude: number;
  state: string;
  district: string;
  rainfall_24h_mm: number;
  rainfall_7d_mm: number;
  soil_moisture: number;
  elevation_m: number;
  slope_degrees: number;
  land_cover: string;
  distance_to_road_km: number;
  population_density: number;
  historical_landslide_count: number;
  landslide_occurred: boolean;
  risk_score: number;
  risk_level: RiskLevel;
  last_updated: string;
}

export type RoadStatus = "Open" | "Partially open" | "Restricted" | "Blocked";

export interface Road {
  road_id: string;
  name: string;
  state: string;
  path: number[][];
  status: RoadStatus;
  importance: string;
  population_served: number;
  vulnerable_km: number;
  active_blockages: number;
  nearest_incident_km: number;
  nearby_settlements: string[];
  risk_level: RiskLevel;
  estimated_clearance_hrs: number;
  last_updated: string;
}

export interface WeatherDay {
  date: string;
  rainfall_mm: number;
  temperature_c: number;
  humidity_pct: number;
  soil_moisture: number;
}

export interface WeatherStation {
  station_id: string;
  name: string;
  state: string;
  district: string;
  latitude: number;
  longitude: number;
  current: {
    rainfall_1h_mm: number;
    rainfall_24h_mm: number;
    temperature_c: number;
    humidity_pct: number;
    soil_moisture: number;
    wind_kmph: number;
  };
  trend_7d: WeatherDay[];
  hourly_24h: { hour: string; rainfall_mm: number }[];
  source: string;
  timestamp: string;
}

export type HistSeverity = "Minor" | "Moderate" | "Major" | "Severe";

export interface HistoryRecord {
  record_id: string;
  date: string;
  year: number;
  month: number;
  state: string;
  district: string;
  latitude: number;
  longitude: number;
  trigger_rainfall_mm: number | null;
  slope_degrees: number;
  severity: HistSeverity;
  road_affected: boolean;
  record_type: "illustrative" | "reference";
  source_note: string;
  description: string;
}

export type AlertStatus = "Active" | "Acknowledged" | "Resolved";

export interface Alert {
  alert_id: string;
  grid_id: string;
  location: string;
  state: string;
  district: string;
  latitude: number;
  longitude: number;
  risk_category: RiskLevel;
  risk_score: number;
  description: string;
  timestamp: string;
  affected_population: number;
  recommended_action: string;
  status: AlertStatus;
  updated_by?: string;
  updated_at?: string;
}

export const INCIDENT_CATEGORIES = [
  "Ground cracks",
  "Slope movement",
  "Landslide occurrence",
  "Road blockage",
  "Rockfall",
  "Other",
] as const;
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

export const INCIDENT_STATUSES = ["Reported", "Under verification", "Team dispatched", "Resolved"] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export interface Incident {
  id: string;
  reporter_name: string;
  contact: string;
  state: string;
  district: string;
  category: string;
  description: string;
  latitude: number;
  longitude: number;
  photo: string | null;
  occurred_at: string;
  road_blocked: boolean;
  severity: RiskLevel;
  status: IncidentStatus;
  sync_status: "synced" | "queued";
  created_at: string;
  seeded?: boolean;
}

export interface ActivityEntry {
  id: string;
  at: string;
  text: string;
  kind: "alert" | "incident" | "system" | "prediction";
}

export interface DatasetMeta {
  dataset: string;
  snapshot: string;
  disclaimer: string;
  counts: Record<string, number>;
}
