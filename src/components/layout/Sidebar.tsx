import { NavLink } from "react-router-dom";
import {
  BarChart3,
  BellRing,
  ChevronsLeft,
  ChevronsRight,
  CloudRain,
  Gauge,
  History,
  LayoutDashboard,
  MapPin,
  Navigation,
  Settings,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import type { ComponentType } from "react";
import { cn } from "@/lib/utils";
import type { TKey } from "@/lib/i18n";
import type { Role } from "@/types";
import { useApp } from "@/context/AppState";

export interface NavItem {
  key: TKey;
  path: string;
  icon: ComponentType<{ className?: string }>;
  roles?: Role[]; // omitted = all roles
}

export const NAV: NavItem[] = [
  { key: "overview", path: "/", icon: LayoutDashboard },
  { key: "liveMap", path: "/map", icon: MapPin },
  { key: "prediction", path: "/prediction", icon: Gauge, roles: ["Administrator", "Field Officer"] },
  { key: "weather", path: "/weather", icon: CloudRain },
  { key: "history", path: "/history", icon: History, roles: ["Administrator", "Field Officer"] },
  { key: "incidents", path: "/incidents", icon: TriangleAlert },
  { key: "roads", path: "/roads", icon: Navigation },
  { key: "analytics", path: "/analytics", icon: BarChart3, roles: ["Administrator", "Field Officer"] },
  { key: "alerts", path: "/alerts", icon: BellRing },
  { key: "settings", path: "/settings", icon: Settings },
];

export function Brand({ compact }: { compact?: boolean }) {
  const { t } = useApp();
  return (
    <div className="flex items-center gap-2.5" data-testid="brand-logo">
      <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-teal-500/15 ring-1 ring-teal-500/40">
        <ShieldAlert className="size-4.5 text-teal-400" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-[0.18em] text-white">LANDGUARD</div>
          <div className="text-[10px] text-slate-400">{t("tagline")}</div>
        </div>
      )}
    </div>
  );
}

export function SidebarNav({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { t, role } = useApp();
  return (
    <nav className="flex flex-col gap-0.5" data-testid="sidebar-nav">
      {NAV.filter((n) => !n.roles || n.roles.includes(role)).map((n) => (
        <NavLink
          key={n.path}
          to={n.path}
          end={n.path === "/"}
          onClick={onNavigate}
          title={t(n.key)}
          data-testid={`nav-${n.key}`}
          className={({ isActive }) =>
            cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150",
              isActive
                ? "bg-teal-500/10 text-teal-300 ring-1 ring-inset ring-teal-500/30"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100",
              collapsed && "justify-center px-0",
            )
          }
        >
          <n.icon className="size-4 shrink-0" />
          {!collapsed && <span className="truncate">{t(n.key)}</span>}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <aside
      data-testid="sidebar"
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-800 bg-[#0D1527] transition-[width] duration-300 lg:flex",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <div className={cn("flex h-14 items-center border-b border-slate-800 px-4", collapsed && "justify-center px-0")}>
        <Brand compact={collapsed} />
      </div>
      <div className="lg-scroll flex-1 overflow-y-auto px-2 py-3">
        <SidebarNav collapsed={collapsed} />
      </div>
      {!collapsed && (
        <div className="mx-3 mb-3 rounded-lg border border-slate-800 bg-[#101B2D] p-3 text-[11px] leading-relaxed text-slate-400">
          <div className="mb-1 font-semibold text-slate-300">SIH26001 · MDoNER</div>
          Demonstration build. All telemetry and scores are illustrative.
        </div>
      )}
      <button
        onClick={onToggle}
        data-testid="sidebar-collapse-toggle"
        className="flex h-10 items-center justify-center gap-2 border-t border-slate-800 text-xs text-slate-400 transition-colors hover:text-slate-100"
      >
        {collapsed ? <ChevronsRight className="size-4" /> : <><ChevronsLeft className="size-4" /> Collapse</>}
      </button>
    </aside>
  );
}
