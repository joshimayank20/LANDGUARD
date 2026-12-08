import districtsJson from "@/data/districts.json";
import zonesJson from "@/data/zones.json";
import roadsJson from "@/data/roads.json";
import metaJson from "@/data/meta.json";
import type { DatasetMeta, District, Road, Zone } from "@/types";
import { fromSource } from "./client";

export const DISTRICTS = districtsJson as District[];
export const ZONES = zonesJson as Zone[];
export const ROADS = roadsJson as Road[];
export const META = metaJson as DatasetMeta;

export const STATES = [
  "Sikkim",
  "Meghalaya",
  "Arunachal Pradesh",
  "Assam",
  "Nagaland",
  "Manipur",
  "Mizoram",
  "Tripura",
];

export const districtsOf = (state: string) =>
  DISTRICTS.filter((d) => state === "All" || d.state === state).map((d) => d.district);

// GET /api/zones · /api/roads · /api/districts once a backend exists
export const geoService = {
  zones: () => fromSource<Zone[]>("/zones", () => ZONES),
  roads: () => fromSource<Road[]>("/roads", () => ROADS),
  districts: () => fromSource<District[]>("/districts", () => DISTRICTS),
};
