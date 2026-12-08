import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FlaskConical, Info, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DemoBadge, FilterSelect, PageHeader, Panel, RestrictedNotice, RiskBadge, axisProps, chartTooltip } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useApp } from "@/context/AppState";
import { QK } from "@/hooks/useData";
import { ZONES } from "@/services/geoService";
import { logActivity } from "@/services/alertService";
import { LAND_COVERS, RISK_COLOR, levelFor, simulatedRiskScore, type PredictionInput, type PredictionResult } from "@/lib/risk";

type NumKey = Exclude<keyof PredictionInput, "land_cover">;
const FIELDS: { key: NumKey; label: string; unit: string; min: number; max: number; step: number }[] = [
  { key: "rainfall_24h_mm", label: "Rainfall — 24 hours", unit: "mm", min: 0, max: 300, step: 1 },
  { key: "rainfall_7d_mm", label: "Rainfall — 7 days", unit: "mm", min: 0, max: 900, step: 5 },
  { key: "soil_moisture", label: "Soil moisture", unit: "%", min: 0, max: 100, step: 1 },
  { key: "slope_degrees", label: "Slope angle", unit: "°", min: 0, max: 60, step: 0.5 },
  { key: "elevation_m", label: "Elevation", unit: "m", min: 0, max: 4500, step: 10 },
  { key: "historical_landslide_count", label: "Historical landslide frequency", unit: "events", min: 0, max: 20, step: 1 },
];

const PRESETS: Record<string, { label: string; v: PredictionInput }> = {
  monsoon: { label: "Monsoon peak", v: { rainfall_24h_mm: 185, rainfall_7d_mm: 620, soil_moisture: 92, slope_degrees: 38, elevation_m: 1400, land_cover: "Agriculture / jhum", historical_landslide_count: 9 } },
  moderate: { label: "Wet spell", v: { rainfall_24h_mm: 70, rainfall_7d_mm: 260, soil_moisture: 68, slope_degrees: 26, elevation_m: 1100, land_cover: "Open forest", historical_landslide_count: 3 } },
  dry: { label: "Dry season", v: { rainfall_24h_mm: 4, rainfall_7d_mm: 20, soil_moisture: 32, slope_degrees: 18, elevation_m: 600, land_cover: "Dense forest", historical_landslide_count: 1 } },
};

const toInput = (z: (typeof ZONES)[number]): PredictionInput => ({
  rainfall_24h_mm: z.rainfall_24h_mm,
  rainfall_7d_mm: z.rainfall_7d_mm,
  soil_moisture: z.soil_moisture,
  slope_degrees: z.slope_degrees,
  elevation_m: z.elevation_m,
  land_cover: z.land_cover,
  historical_landslide_count: z.historical_landslide_count,
});

function Gauge({ score }: { score: number }) {
  const level = levelFor(score);
  const r = 80;
  const c = Math.PI * r;
  const pct = score / 100;
  return (
    <div className="relative mx-auto w-56" data-testid="prediction-gauge">
      <svg viewBox="0 0 200 115" className="w-full">
        <defs>
          <linearGradient id="lg-gauge" x1="0" x2="1">
            <stop offset="0%" stopColor="#22C55E" />
            <stop offset="40%" stopColor="#EAB308" />
            <stop offset="70%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#EF4444" />
          </linearGradient>
        </defs>
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#1E293B" strokeWidth="16" strokeLinecap="round" />
        <path
          d="M20 100 A80 80 0 0 1 180 100"
          fill="none"
          stroke="url(#lg-gauge)"
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`}
          style={{ transition: "stroke-dasharray 0.7s ease-out" }}
        />
        {[35, 55, 75].map((t) => {
          const a = Math.PI * (1 - t / 100);
          return <line key={t} x1={100 + 66 * Math.cos(a)} y1={100 - 66 * Math.sin(a)} x2={100 + 58 * Math.cos(a)} y2={100 - 58 * Math.sin(a)} stroke="#475569" strokeWidth="2" />;
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <div className="text-4xl font-semibold tabular-nums" style={{ color: RISK_COLOR[level] }} data-testid="prediction-score">
          {score}
        </div>
        <div className="text-[10px] uppercase tracking-wider text-slate-500">Simulated index / 100</div>
      </div>
    </div>
  );
}

export default function RiskPrediction() {
  const { role, t } = useApp();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const zoneParam = params.get("zone");
  const [zoneId, setZoneId] = useState<string>(zoneParam ?? "custom");
  const [input, setInput] = useState<PredictionInput>(() => {
    const z = ZONES.find((x) => x.grid_id === zoneParam);
    return z ? toInput(z) : PRESETS.moderate.v;
  });
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const z = ZONES.find((x) => x.grid_id === zoneParam);
    if (z) {
      setZoneId(z.grid_id);
      setInput(toInput(z));
      setResult(simulatedRiskScore(toInput(z)));
    }
  }, [zoneParam]);

  const zone = ZONES.find((z) => z.grid_id === zoneId);
  const live = useMemo(() => simulatedRiskScore(input), [input]);
  const stale = result !== null && result.score !== live.score;

  if (role === "Citizen") return <RestrictedNotice feature="Risk Prediction" />;

  const set = (k: keyof PredictionInput, v: number | string) => setInput((s) => ({ ...s, [k]: v }));

  const predict = () => {
    setRunning(true);
    setTimeout(() => {
      const r = simulatedRiskScore(input);
      setResult(r);
      setRunning(false);
      logActivity(`Simulated risk scoring run${zone ? ` for ${zone.grid_id}` : ""}: ${r.score} (${r.level})`, "prediction");
      qc.invalidateQueries({ queryKey: QK.activity });
    }, 550);
  };

  return (
    <div className="animate-lg-fade-up" data-testid="prediction-page">
      <PageHeader
        testId="prediction-header"
        title={t("prediction")}
        description="What-if scoring for a slope cell. Adjust conditioning and triggering factors, then run the simulated scoring function."
        actions={<DemoBadge kind="simulated" label="Simulated scoring function" />}
      />
      <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-100" data-testid="prediction-disclaimer">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-amber-400" />
        <div>
          <b>Simulated scoring function — not a trained AI model.</b> Score = 100 × Σ(weight × normalised factor) with weights: 24h rain 0.22,
          slope 0.22, soil moisture 0.18, 7-day rain 0.16, land cover 0.08, historical frequency 0.08, elevation band 0.06. Thresholds:
          Low &lt; 35 ≤ Moderate &lt; 55 ≤ High &lt; 75 ≤ Critical. Not validated against observed events.
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <Panel
          testId="prediction-inputs-panel"
          title="Input parameters"
          subtitle={zone ? `Pre-filled from ${zone.name} (${zone.grid_id}) — demo telemetry` : "Custom scenario"}
          actions={
            <FilterSelect
              testId="prediction-zone-select"
              className="w-48"
              value={zoneId}
              onChange={(v) => {
                setZoneId(v);
                const z = ZONES.find((x) => x.grid_id === v);
                if (z) setInput(toInput(z));
              }}
              options={[{ value: "custom", label: "Custom scenario" }, ...ZONES.map((z) => ({ value: z.grid_id, label: `${z.grid_id} · ${z.name}` }))]}
            />
          }
        >
          <div className="mb-4 flex flex-wrap gap-2">
            {Object.entries(PRESETS).map(([k, p]) => (
              <Button key={k} size="xs" variant="outline" data-testid={`prediction-preset-${k}`} onClick={() => { setZoneId("custom"); setInput(p.v); }}>
                {p.label}
              </Button>
            ))}
          </div>
          <div className="space-y-4">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <label className="text-xs font-medium text-slate-300" htmlFor={`in-${f.key}`}>{f.label}</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id={`in-${f.key}`}
                      type="number"
                      min={f.min}
                      max={f.max}
                      step={f.step}
                      value={input[f.key]}
                      onChange={(e) => set(f.key, Math.max(f.min, Math.min(f.max, Number(e.target.value) || 0)))}
                      data-testid={`prediction-input-${f.key}`}
                      className="h-7 w-20 rounded-md border border-slate-700 bg-[#0B1120] px-2 text-right text-xs tabular-nums text-slate-100 focus:border-teal-500/60 focus:outline-none"
                    />
                    <span className="w-10 text-[11px] text-slate-500">{f.unit}</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={input[f.key]}
                  onChange={(e) => set(f.key, Number(e.target.value))}
                  data-testid={`prediction-slider-${f.key}`}
                  className="w-full accent-teal-500"
                />
              </div>
            ))}
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-300">Land cover</div>
              <FilterSelect testId="prediction-input-land-cover" className="w-full" value={input.land_cover} onChange={(v) => set("land_cover", v)} options={LAND_COVERS.map((l) => ({ value: l, label: l }))} />
            </div>
          </div>
          <Button className="mt-5 w-full" size="lg" onClick={predict} disabled={running} data-testid="predict-risk-button">
            {running ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {running ? "Scoring…" : t("predictRisk")}
          </Button>
        </Panel>

        <div className="space-y-5">
          <Panel testId="prediction-output-panel" title="Prediction output" subtitle={stale ? "Inputs changed — run Predict Risk to update" : "Simulated result"} actions={result && <RiskBadge level={result.level} testId="prediction-level" />}>
            {result ? (
              <div className={stale ? "opacity-60 transition-opacity" : "transition-opacity"}>
                <Gauge score={result.score} />
                <div className="mt-3 text-center text-sm text-slate-300" data-testid="prediction-category">
                  Category: <b style={{ color: RISK_COLOR[result.level] }}>{result.level}</b>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-sm text-slate-400" data-testid="prediction-empty">
                <Info className="mx-auto mb-2 size-5 text-slate-500" />
                Set the inputs and press <b>{t("predictRisk")}</b>.
              </div>
            )}
          </Panel>

          {result && (
            <>
              <Panel testId="prediction-breakdown-panel" title="Contributing factors" subtitle="Points contributed to the 0–100 index">
                <div className="h-56">
                  <ResponsiveContainer>
                    <BarChart data={[...result.factors].sort((a, b) => b.contribution - a.contribution)} layout="vertical" margin={{ left: 10, right: 16 }}>
                      <CartesianGrid stroke="#1E293B" horizontal={false} />
                      <XAxis type="number" domain={[0, 22]} {...axisProps} label={{ value: "Points", position: "insideBottom", offset: -2, fill: "#64748B", fontSize: 10 }} height={32} />
                      <YAxis type="category" dataKey="label" width={130} {...axisProps} />
                      <Tooltip {...chartTooltip} formatter={(v: number) => [`${v} pts`, "Contribution"]} />
                      <Bar dataKey="contribution" name="Contribution" radius={[0, 4, 4, 0]}>
                        {result.factors.map((f) => (
                          <Cell key={f.key} fill={f.normalized > 0.75 ? "#EF4444" : f.normalized > 0.5 ? "#F97316" : f.normalized > 0.3 ? "#EAB308" : "#14B8A6"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-slate-400 md:grid-cols-3">
                  {result.factors.map((f) => (
                    <div key={f.key} className="rounded border border-slate-800 px-2 py-1" data-testid={`factor-${f.key}`}>
                      {f.label}: <span className="tabular-nums text-slate-200">{Math.round(f.normalized * 100)}%</span> × {f.weight}
                    </div>
                  ))}
                </div>
              </Panel>
              <Panel testId="prediction-recommendations-panel" title={<span className="flex items-center gap-2"><ShieldCheck className="size-4 text-teal-400" /> Recommended actions</span>} subtitle="Guidance for district authorities — advisory only">
                <ul className="space-y-2">
                  {result.recommendations.map((r, i) => (
                    <li key={i} className="flex gap-2 text-sm text-slate-300" data-testid="prediction-recommendation">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: RISK_COLOR[result.level] }} />
                      {r}
                    </li>
                  ))}
                </ul>
              </Panel>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
