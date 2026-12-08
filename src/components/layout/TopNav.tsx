import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Menu, Search, UserCircle2, Wifi, WifiOff, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useApp } from "@/context/AppState";
import { DISTRICTS, STATES, ZONES } from "@/services/geoService";
import { useAlerts } from "@/hooks/useData";
import { FilterSelect, RiskBadge, fmtTime } from "@/components/common";
import { LANG_LABEL } from "@/lib/i18n";
import type { Lang, Role } from "@/types";
import { Brand, SidebarNav } from "./Sidebar";

const ROLES: Role[] = ["Administrator", "Field Officer", "Citizen"];

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="hidden text-right leading-tight xl:block" data-testid="topnav-clock">
      <div className="text-xs font-medium tabular-nums text-slate-100">
        {now.toLocaleTimeString("en-IN", { hour12: false, timeZone: "Asia/Kolkata" })} IST
      </div>
      <div className="text-[10px] text-slate-400">
        {now.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}
      </div>
    </div>
  );
}

function LocationSearch() {
  const { t } = useApp();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const ds = DISTRICTS.filter((d) => `${d.district} ${d.hq} ${d.state}`.toLowerCase().includes(s)).map((d) => ({
      id: `d-${d.code}`,
      label: `${d.district} (${d.hq})`,
      sub: `District · ${d.state}`,
      to: `/map?district=${encodeURIComponent(d.district)}`,
    }));
    const zs = ZONES.filter((z) => `${z.name} ${z.grid_id}`.toLowerCase().includes(s)).map((z) => ({
      id: `z-${z.grid_id}`,
      label: z.name,
      sub: `Zone ${z.grid_id} · ${z.district}`,
      to: `/map?zone=${z.grid_id}`,
    }));
    return [...ds, ...zs].slice(0, 8);
  }, [q]);

  return (
    <div className="relative w-full max-w-xs">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-500" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={t("searchLocation")}
        data-testid="topnav-location-search"
        className="h-8 w-full rounded-lg border border-slate-700 bg-[#0B1120] pr-7 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-500/60 focus:outline-none"
      />
      {q && (
        <button className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-500 hover:text-slate-200" onClick={() => setQ("")} data-testid="topnav-search-clear">
          <X className="size-3.5" />
        </button>
      )}
      {open && q.trim().length >= 2 && (
        <div className="absolute top-9 z-[1200] w-full overflow-hidden rounded-lg border border-slate-700 bg-[#101B2D] shadow-xl" data-testid="topnav-search-results">
          {results.length === 0 && <div className="px-3 py-2 text-xs text-slate-400">No matching district or zone</div>}
          {results.map((r) => (
            <button
              key={r.id}
              data-testid={`search-result-${r.id}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                nav(r.to);
                setQ("");
                setOpen(false);
              }}
              className="block w-full px-3 py-2 text-left transition-colors hover:bg-slate-800"
            >
              <div className="text-xs font-medium text-slate-100">{r.label}</div>
              <div className="text-[10px] text-slate-400">{r.sub}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationBell() {
  const { t } = useApp();
  const nav = useNavigate();
  const { data } = useAlerts();
  const active = (data ?? []).filter((a) => a.status === "Active").sort((a, b) => b.risk_score - a.risk_score);
  return (
    <Popover>
      <PopoverTrigger
        data-testid="topnav-notification-bell"
        className="relative grid size-8 place-items-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
      >
        <Bell className="size-4" />
        {active.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white" data-testid="notification-count">
            {active.length}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0" data-testid="notification-panel">
        <div className="border-b border-slate-800 px-3 py-2 text-xs font-semibold text-slate-200">
          {t("notifications")} · {active.length} {t("activeAlerts").toLowerCase()}
        </div>
        <div className="lg-scroll max-h-80 overflow-y-auto">
          {active.slice(0, 6).map((a) => (
            <button
              key={a.alert_id}
              onClick={() => nav(`/alerts?id=${a.alert_id}`)}
              data-testid={`notification-item-${a.alert_id}`}
              className="block w-full border-b border-slate-800/60 px-3 py-2 text-left transition-colors hover:bg-slate-800/60"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-slate-100">{a.location}</span>
                <RiskBadge level={a.risk_category} />
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {a.alert_id} · {fmtTime(a.timestamp)}
              </div>
            </button>
          ))}
          {active.length === 0 && <div className="px-3 py-4 text-center text-xs text-slate-400">No active alerts</div>}
        </div>
        <button onClick={() => nav("/alerts")} className="w-full px-3 py-2 text-xs font-medium text-teal-300 hover:bg-slate-800/60" data-testid="notification-view-all">
          Open Alert Centre
        </button>
      </PopoverContent>
    </Popover>
  );
}

function ProfileMenu() {
  const { role, setRole, lang, setLang, t } = useApp();
  const nav = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-testid="topnav-profile-menu"
        className="flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-800"
      >
        <UserCircle2 className="size-6 text-slate-300" />
        <div className="hidden text-left leading-tight md:block">
          <div className="text-xs font-medium text-slate-100">Demo User</div>
          <div className="text-[10px] text-teal-300" data-testid="topnav-role-indicator">
            {role}
          </div>
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-[11px] text-amber-300">Demo role selector — not secure authentication</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={role} onValueChange={(v) => setRole(v as Role)}>
            {ROLES.map((r) => (
              <DropdownMenuRadioItem key={r} value={r} data-testid={`profile-role-${r.toLowerCase().replace(" ", "-")}`}>
                {r}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-[11px]">{t("language")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={lang} onValueChange={(v) => setLang(v as Lang)}>
            {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
              <DropdownMenuRadioItem key={l} value={l} data-testid={`profile-lang-${l}`}>
                {LANG_LABEL[l]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => nav("/settings")} data-testid="profile-open-settings">
          {t("settings")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function TopNav() {
  const { region, setRegion, t, online } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <header className="sticky top-0 z-[1000] flex h-14 items-center gap-2 border-b border-slate-800 bg-[#0F1A2E]/95 px-3 backdrop-blur md:gap-3 md:px-4" data-testid="topnav">
      <button className="grid size-8 place-items-center rounded-lg text-slate-300 hover:bg-slate-800 lg:hidden" onClick={() => setMobileOpen(true)} data-testid="mobile-menu-button">
        <Menu className="size-5" />
      </button>
      <div className="lg:hidden">
        <Brand compact />
      </div>
      <FilterSelect
        testId="topnav-region-selector"
        value={region}
        onChange={setRegion}
        className="hidden min-w-40 sm:flex"
        options={[{ value: "All", label: t("allRegions") }, ...STATES.map((s) => ({ value: s, label: s }))]}
      />
      <div className="hidden flex-1 md:block">
        <LocationSearch />
      </div>
      <div className="ml-auto flex items-center gap-2 md:gap-3">
        <span
          data-testid="topnav-connectivity"
          className={`hidden items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] sm:inline-flex ${online ? "border-emerald-500/30 text-emerald-300" : "border-amber-500/40 text-amber-300"}`}
        >
          {online ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
          {online ? t("online") : t("offline")}
        </span>
        <Clock />
        <NotificationBell />
        <ProfileMenu />
      </div>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 border-slate-800 bg-[#0D1527] p-4" data-testid="mobile-sidebar">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="mb-4">
            <Brand />
          </div>
          <div className="mb-3 space-y-2 md:hidden">
            <LocationSearch />
          </div>
          <div className="mb-3 sm:hidden">
            <FilterSelect
              testId="mobile-region-selector"
              value={region}
              onChange={setRegion}
              className="w-full"
              options={[{ value: "All", label: t("allRegions") }, ...STATES.map((s) => ({ value: s, label: s }))]}
            />
          </div>
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
    </header>
  );
}
