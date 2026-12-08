import type { RiskLevel } from "@/types";

export const LEVELS: RiskLevel[] = ["Low", "Moderate", "High", "Critical"];

export const RISK_COLOR: Record<RiskLevel, string> = {
  Low: "#22C55E",
  Moderate: "#EAB308",
  High: "#F97316",
  Critical: "#EF4444",
};

export const RISK_BADGE: Record<RiskLevel, string> = {
  Low: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  Moderate: "bg-yellow-500/10 text-yellow-300 border-yellow-500/30",
  High: "bg-orange-500/10 text-orange-300 border-orange-500/30",
  Critical: "bg-red-500/15 text-red-300 border-red-500/40",
};

export const LAND_COVER_FACTOR: Record<string, number> = {
  "Dense forest": 0.2,
  "Open forest": 0.45,
  Grassland: 0.5,
  "Agriculture / jhum": 0.6,
  "Built-up": 0.7,
  "Barren / rocky": 0.75,
};
export const LAND_COVERS = Object.keys(LAND_COVER_FACTOR);

export function levelFor(score: number): RiskLevel {
  if (score >= 75) return "Critical";
  if (score >= 55) return "High";
  if (score >= 35) return "Moderate";
  return "Low";
}

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

export function elevationFactor(e: number): number {
  if (e < 300) return 0.15;
  if (e < 1000) return 0.15 + ((e - 300) / 700) * 0.55;
  if (e < 2500) return 0.7 + ((e - 1000) / 1500) * 0.3;
  return 0.85;
}

export interface PredictionInput {
  rainfall_24h_mm: number;
  rainfall_7d_mm: number;
  soil_moisture: number;
  slope_degrees: number;
  elevation_m: number;
  land_cover: string;
  historical_landslide_count: number;
}

export interface FactorContribution {
  key: keyof PredictionInput;
  label: string;
  weight: number;
  normalized: number;
  contribution: number; // points out of 100
}

export interface PredictionResult {
  score: number;
  level: RiskLevel;
  factors: FactorContribution[];
  recommendations: string[];
}

/**
 * SIMULATED SCORING FUNCTION — a transparent weighted index for demonstration only.
 * It is NOT a trained machine-learning model and has not been validated against
 * observed landslides. The same formula generated the demo zone scores.
 */
export function simulatedRiskScore(i: PredictionInput): PredictionResult {
  const raw: Omit<FactorContribution, "contribution">[] = [
    { key: "rainfall_24h_mm", label: "Rainfall (24h)", weight: 0.22, normalized: clamp(i.rainfall_24h_mm / 200) },
    { key: "rainfall_7d_mm", label: "Rainfall (7-day)", weight: 0.16, normalized: clamp(i.rainfall_7d_mm / 600) },
    { key: "soil_moisture", label: "Soil moisture", weight: 0.18, normalized: clamp(i.soil_moisture / 100) },
    { key: "slope_degrees", label: "Slope", weight: 0.22, normalized: clamp(i.slope_degrees / 45) },
    { key: "elevation_m", label: "Elevation band", weight: 0.06, normalized: elevationFactor(i.elevation_m) },
    { key: "land_cover", label: "Land cover", weight: 0.08, normalized: LAND_COVER_FACTOR[i.land_cover] ?? 0.5 },
    {
      key: "historical_landslide_count",
      label: "Historical frequency",
      weight: 0.08,
      normalized: clamp(i.historical_landslide_count / 10),
    },
  ];
  const factors = raw.map((f) => ({ ...f, contribution: +(f.weight * f.normalized * 100).toFixed(1) }));
  const score = Math.round(factors.reduce((s, f) => s + f.contribution, 0));
  const level = levelFor(score);
  return { score, level, factors, recommendations: recommendationsFor(level, factors) };
}

const BASE_ACTIONS: Record<RiskLevel, string[]> = {
  Critical: [
    "Recommend evacuation of households on slope toe and debris path (district authority decision).",
    "Close or regulate the nearest road segment; position earth-moving equipment.",
    "Request SDRF / NDRF standby and open relief shelter.",
  ],
  High: [
    "Issue community warning through local administration and village councils.",
    "Restrict heavy vehicle movement on adjoining roads during rainfall.",
    "Field verification by officer within 6 hours.",
  ],
  Moderate: [
    "Increase monitoring frequency and check rain gauge readings every 3 hours.",
    "Inspect drainage, culverts and retaining walls.",
  ],
  Low: ["Continue routine monitoring.", "Share public slope-safety advisory."],
};

function recommendationsFor(level: RiskLevel, factors: FactorContribution[]): string[] {
  const out = [...BASE_ACTIONS[level]];
  const get = (k: FactorContribution["key"]) => factors.find((f) => f.key === k)!.normalized;
  if (get("rainfall_24h_mm") > 0.6) out.push("Intense 24h rainfall: watch for cloudburst-triggered debris flows.");
  if (get("soil_moisture") > 0.75) out.push("Soil near saturation: clear blocked drains to reduce pore pressure.");
  if (get("slope_degrees") > 0.7) out.push("Steep slope: avoid fresh toe cutting; inspect for tension cracks.");
  if (get("historical_landslide_count") > 0.5) out.push("Recurring failure site: prioritise for slope stabilisation survey.");
  return out;
}

export const fmtNum = (n: number) => n.toLocaleString("en-IN");
