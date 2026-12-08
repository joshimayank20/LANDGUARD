import weatherJson from "@/data/weather.json";
import historyJson from "@/data/history.json";
import type { HistoryRecord, WeatherStation } from "@/types";
import { fromSource } from "./client";

export const STATIONS = weatherJson as WeatherStation[];
export const HISTORY = historyJson as HistoryRecord[];

// Future feeds: IMD AWS/ARG, NASA GPM IMERG rainfall, SMAP soil moisture → GET /api/weather
export const weatherService = {
  stations: () => fromSource<WeatherStation[]>("/weather", () => STATIONS),
};

// GET /api/history once a verified inventory (e.g. GSI landslide inventory) is connected
export const historyService = {
  records: () => fromSource<HistoryRecord[]>("/history", () => HISTORY),
};
