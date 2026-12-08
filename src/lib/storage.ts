// Tiny localStorage helpers — all persisted demo state is namespaced under "lg.".
export const KEYS = {
  role: "lg.role",
  lang: "lg.lang",
  region: "lg.region",
  simulateOffline: "lg.simulateOffline",
  incidents: "lg.incidents",
  queue: "lg.incidentQueue",
  incidentStatus: "lg.incidentStatus",
  alertStatus: "lg.alertStatus",
  activity: "lg.activity",
  mapDim: "lg.mapDim",
} as const;

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function clearDemoState(): void {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
}
