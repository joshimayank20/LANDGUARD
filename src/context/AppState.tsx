/* oxlint-disable react/only-export-components -- provider + hook live together */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Lang, Role } from "@/types";
import { DICTIONARY, type TKey } from "@/lib/i18n";
import { KEYS, readJSON, writeJSON } from "@/lib/storage";

interface AppStateValue {
  role: Role;
  setRole: (r: Role) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  region: string; // "All" or a state name
  setRegion: (r: string) => void;
  simulateOffline: boolean;
  setSimulateOffline: (v: boolean) => void;
  online: boolean;
  t: (k: TKey) => string;
}

const Ctx = createContext<AppStateValue | null>(null);

function usePersisted<T>(key: string, initial: T): [T, (v: T) => void] {
  const [val, setVal] = useState<T>(() => readJSON<T>(key, initial));
  const set = useCallback(
    (v: T) => {
      setVal(v);
      writeJSON(key, v);
    },
    [key],
  );
  return [val, set];
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = usePersisted<Role>(KEYS.role, "Administrator");
  const [lang, setLang] = usePersisted<Lang>(KEYS.lang, "en");
  const [region, setRegion] = usePersisted<string>(KEYS.region, "All");
  const [simulateOffline, setSimulateOffline] = usePersisted<boolean>(KEYS.simulateOffline, false);
  const [netOnline, setNetOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const up = () => setNetOnline(true);
    const down = () => setNetOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<AppStateValue>(
    () => ({
      role,
      setRole,
      lang,
      setLang,
      region,
      setRegion,
      simulateOffline,
      setSimulateOffline,
      online: netOnline && !simulateOffline,
      t: (k) => DICTIONARY[lang][k] ?? DICTIONARY.en[k],
    }),
    [role, setRole, lang, setLang, region, setRegion, simulateOffline, setSimulateOffline, netOnline],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppStateProvider");
  return v;
}

/** Capability matrix for the demo role selector (NOT security — a UI-level demonstration). */
export const CAN = {
  manageAlerts: (r: Role) => r === "Administrator",
  acknowledgeAlerts: (r: Role) => r !== "Citizen",
  updateIncidents: (r: Role) => r !== "Citizen",
  analytics: (r: Role) => r !== "Citizen",
};

export const FIELD_OFFICER_AREAS = ["Meghalaya", "Assam"];
