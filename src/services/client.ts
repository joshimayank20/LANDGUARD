import { apiGet } from "@/lib/api";

/**
 * Data-source switch for every service in this folder.
 * Today all reads resolve against the bundled local JSON demo datasets (src/data).
 * Set VITE_USE_BACKEND=true and implement the matching /api/* endpoints to switch to a
 * real backend — components only talk to services, so no component needs rewriting.
 */
export const USE_BACKEND = import.meta.env.VITE_USE_BACKEND === "true";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fromSource<T>(path: string, local: () => T): Promise<T> {
  if (USE_BACKEND) return apiGet<T>(path);
  await sleep(180 + Math.random() * 220); // emulate network latency so loading states are visible
  return local();
}
