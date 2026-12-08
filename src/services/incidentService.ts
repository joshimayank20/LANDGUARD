import incidentsJson from "@/data/incidents.json";
import type { Incident, IncidentStatus } from "@/types";
import { KEYS, readJSON, writeJSON } from "@/lib/storage";
import { fromSource } from "./client";
import { logActivity } from "./alertService";

const SEED = incidentsJson as Incident[];

export interface IncidentBundle {
  incidents: Incident[]; // synced to the (local demo) store
  queue: Incident[]; // captured offline, awaiting sync
}

export type NewIncident = Omit<Incident, "id" | "status" | "sync_status" | "created_at">;

function persist(list: Incident[]) {
  try {
    writeJSON(KEYS.incidents, list);
  } catch {
    // storage quota: keep the report, drop large photos
    writeJSON(KEYS.incidents, list.map((i) => ({ ...i, photo: null })));
  }
}

export const incidentService = {
  // GET /api/incidents
  list: () =>
    fromSource<IncidentBundle>("/incidents", () => {
      const status = readJSON<Record<string, IncidentStatus>>(KEYS.incidentStatus, {});
      const local = readJSON<Incident[]>(KEYS.incidents, []);
      const apply = (i: Incident) => ({ ...i, status: status[i.id] ?? i.status });
      return {
        incidents: [...local, ...SEED].map(apply),
        queue: readJSON<Incident[]>(KEYS.queue, []),
      };
    }),

  // POST /api/incidents — when offline the report is held in a local queue instead.
  async submit(data: NewIncident, online: boolean): Promise<Incident> {
    const inc: Incident = {
      ...data,
      id: `INC-${Date.now().toString(36).toUpperCase()}`,
      status: "Reported",
      sync_status: online ? "synced" : "queued",
      created_at: new Date().toISOString(),
    };
    if (online) {
      persist([inc, ...readJSON<Incident[]>(KEYS.incidents, [])]);
      logActivity(`Incident ${inc.id} (${inc.category}) reported in ${inc.district}`, "incident");
    } else {
      writeJSON(KEYS.queue, [inc, ...readJSON<Incident[]>(KEYS.queue, [])]);
    }
    return inc;
  },

  async flushQueue(): Promise<number> {
    const queue = readJSON<Incident[]>(KEYS.queue, []);
    if (queue.length === 0) return 0;
    const synced = queue.map((i) => ({ ...i, sync_status: "synced" as const }));
    persist([...synced, ...readJSON<Incident[]>(KEYS.incidents, [])]);
    writeJSON(KEYS.queue, []);
    logActivity(`${queue.length} offline incident report(s) synchronised`, "incident");
    return queue.length;
  },

  // PATCH /api/incidents/{id}
  async setStatus(id: string, status: IncidentStatus, by: string): Promise<void> {
    const map = readJSON<Record<string, IncidentStatus>>(KEYS.incidentStatus, {});
    map[id] = status;
    writeJSON(KEYS.incidentStatus, map);
    logActivity(`${by} set ${id} to "${status}"`, "incident");
  },
};
