import { useQuery } from "@tanstack/react-query";
import { geoService } from "@/services/geoService";
import { historyService, weatherService } from "@/services/weatherService";
import { activityService, alertService } from "@/services/alertService";
import { incidentService } from "@/services/incidentService";

// Query keys are shared so mutations can invalidate them.
export const QK = {
  zones: ["zones"],
  roads: ["roads"],
  weather: ["weather"],
  history: ["history"],
  alerts: ["alerts"],
  incidents: ["incidents"],
  activity: ["activity"],
} as const;

const STATIC = { staleTime: Infinity } as const;

export const useZones = () => useQuery({ queryKey: QK.zones, queryFn: geoService.zones, ...STATIC });
export const useRoads = () => useQuery({ queryKey: QK.roads, queryFn: geoService.roads, ...STATIC });
export const useWeather = () => useQuery({ queryKey: QK.weather, queryFn: weatherService.stations, ...STATIC });
export const useHistory = () => useQuery({ queryKey: QK.history, queryFn: historyService.records, ...STATIC });
export const useAlerts = () => useQuery({ queryKey: QK.alerts, queryFn: alertService.list });
export const useIncidents = () => useQuery({ queryKey: QK.incidents, queryFn: incidentService.list });
export const useActivity = () => useQuery({ queryKey: QK.activity, queryFn: activityService.list });
