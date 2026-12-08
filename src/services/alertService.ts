import alertsJson from "@/data/alerts.json";
import type { ActivityEntry, Alert, AlertStatus } from "@/types";
import { KEYS, readJSON, writeJSON } from "@/lib/storage";
import { fromSource } from "./client";

const SEED = alertsJson as Alert[];
type Override = { status: AlertStatus; updated_by: string; updated_at: string };

export const alertService = {
  // GET /api/alerts
  list: () =>
    fromSource<Alert[]>("/alerts", () => {
      const ov = readJSON<Record<string, Override>>(KEYS.alertStatus, {});
      return SEED.map((a) => ({ ...a, ...(ov[a.alert_id] ?? {}) }));
    }),
  // PATCH /api/alerts/{id} — persisted locally in the demo. No SMS/email/push is sent.
  async setStatus(id: string, status: AlertStatus, by: string): Promise<void> {
    const ov = readJSON<Record<string, Override>>(KEYS.alertStatus, {});
    ov[id] = { status, updated_by: by, updated_at: new Date().toISOString() };
    writeJSON(KEYS.alertStatus, ov);
    logActivity(`${by} marked ${id} as ${status}`, "alert");
  },
};

const SEED_ACTIVITY: ActivityEntry[] = [
  { id: "seed-1", at: "2026-07-14T05:52:00+05:30", text: "Demo snapshot loaded: 120 monitored grid cells refreshed", kind: "system" },
  { id: "seed-2", at: "2026-07-14T05:40:00+05:30", text: "Field Officer acknowledged LG-AL-2404 (Dima Hasao)", kind: "alert" },
  { id: "seed-3", at: "2026-07-14T05:18:00+05:30", text: "Road blockage reported on NH-37 near Noney", kind: "incident" },
  { id: "seed-4", at: "2026-07-14T04:55:00+05:30", text: "Simulated scoring rerun for Meghalaya after rainfall update", kind: "prediction" },
];

export function logActivity(text: string, kind: ActivityEntry["kind"]): void {
  const list = readJSON<ActivityEntry[]>(KEYS.activity, []);
  list.unshift({ id: crypto.randomUUID(), at: new Date().toISOString(), text, kind });
  writeJSON(KEYS.activity, list.slice(0, 50));
}

export const activityService = {
  list: () => fromSource<ActivityEntry[]>("/activity", () => [...readJSON<ActivityEntry[]>(KEYS.activity, []), ...SEED_ACTIVITY]),
};
