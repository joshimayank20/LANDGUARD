/* oxlint-disable react/only-export-components */
import type { ReactNode } from "react";
import { AlertTriangle, Database, FlaskConical, Inbox, Lock, RotateCw } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { RiskLevel } from "@/types";
import { RISK_BADGE, RISK_COLOR } from "@/lib/risk";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/context/AppState";

export function PageHeader({
  title,
  description,
  actions,
  testId,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  testId: string;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between" data-testid={testId}>
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-50 md:text-2xl" data-testid={`${testId}-title`}>
          {title}
        </h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  actions,
  children,
  className,
  testId,
  bodyClassName,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  testId?: string;
}) {
  return (
    <section
      data-testid={testId}
      className={cn("min-w-0 rounded-xl border border-slate-800/80 bg-[#101B2D] shadow-lg shadow-black/20", className)}
    >
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-slate-100">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function DemoBadge({ label, kind = "demo" }: { label?: string; kind?: "demo" | "simulated" }) {
  const { t } = useApp();
  const Icon = kind === "simulated" ? FlaskConical : Database;
  return (
    <span
      data-testid={`${kind}-data-badge`}
      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/60 px-2 py-0.5 text-[11px] font-medium text-slate-300"
    >
      <Icon className="size-3 text-teal-400" />
      {label ?? (kind === "simulated" ? t("simulated") : t("demoData"))}
    </span>
  );
}

export function RiskBadge({ level, testId }: { level: RiskLevel; testId?: string }) {
  const { t } = useApp();
  return (
    <span
      data-testid={testId}
      className={cn("inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium", RISK_BADGE[level])}
    >
      <span className="size-1.5 rounded-full" style={{ background: RISK_COLOR[level] }} />
      {t(level)}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  icon,
  tone = "#14B8A6",
  hint,
  testId,
  to,
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: string;
  hint?: ReactNode;
  testId: string;
  to?: string;
}) {
  const body = (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</span>
        <span className="rounded-lg p-1.5" style={{ background: `${tone}1f`, color: tone }}>
          {icon}
        </span>
      </div>
      <div>
        <div className="text-2xl font-semibold tabular-nums tracking-tight text-white" data-testid={`${testId}-value`}>
          {value}
        </div>
        {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
      </div>
    </div>
  );
  const cls =
    "block rounded-xl border border-slate-800/80 bg-[#101B2D] p-4 shadow-lg shadow-black/20 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-slate-600";
  return to ? (
    <Link to={to} className={cls} data-testid={testId} style={{ borderLeft: `3px solid ${tone}` }}>
      {body}
    </Link>
  ) : (
    <div className={cls} data-testid={testId} style={{ borderLeft: `3px solid ${tone}` }}>
      {body}
    </div>
  );
}

export function LoadingBlock({ className, testId = "loading-block" }: { className?: string; testId?: string }) {
  return (
    <div data-testid={testId} className={cn("animate-pulse rounded-lg bg-slate-800/50", className ?? "h-40")} />
  );
}

export function ErrorBlock({ onRetry, text }: { onRetry?: () => void; text?: string }) {
  return (
    <div
      data-testid="error-block"
      className="flex flex-col items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-6 text-center text-sm text-red-200"
    >
      <AlertTriangle className="size-5" />
      {text ?? "Data source unavailable."}
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} data-testid="error-retry-button">
          <RotateCw className="size-3.5" /> Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ text, testId = "empty-state" }: { text: string; testId?: string }) {
  return (
    <div data-testid={testId} className="flex flex-col items-center justify-center gap-2 py-8 text-center text-sm text-slate-400">
      <Inbox className="size-5 text-slate-500" />
      {text}
    </div>
  );
}

export function RestrictedNotice({ feature }: { feature: string }) {
  const { role } = useApp();
  return (
    <div className="mx-auto mt-16 max-w-md rounded-xl border border-slate-800 bg-[#101B2D] p-8 text-center" data-testid="restricted-notice">
      <Lock className="mx-auto mb-3 size-6 text-amber-400" />
      <h2 className="text-base font-semibold text-slate-100">{feature} is not available to the {role} demo role</h2>
      <p className="mt-2 text-sm text-slate-400">
        Switch to Administrator or Field Officer from the profile menu or Settings. Role switching is a demonstration
        feature, not secure authentication.
      </p>
      <Link to="/settings" className={cn(buttonVariants({ size: "sm" }), "mt-4")} data-testid="restricted-go-settings">
        Open Settings
      </Link>
    </div>
  );
}

export function FilterSelect({
  value,
  onChange,
  options,
  testId,
  className,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  testId: string;
  className?: string;
  placeholder?: string;
}) {
  const labels = Object.fromEntries(options.map((o) => [o.value, o.label]));
  return (
    <Select value={value} onValueChange={(v: string) => onChange(v)}>
      <SelectTrigger className={cn("h-8 min-w-36 bg-[#0B1120] text-xs", className)} data-testid={testId}>
        <SelectValue placeholder={placeholder}>{(v) => labels[v as string] ?? placeholder}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} data-testid={`${testId}-option-${o.value.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function Stat({ label, value, testId }: { label: string; value: ReactNode; testId?: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-[#0B1120]/60 px-3 py-2" data-testid={testId}>
      <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-100">{value}</div>
    </div>
  );
}

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

export const chartTooltip = {
  contentStyle: { background: "#0B1120", border: "1px solid #334155", borderRadius: 8, fontSize: 12, color: "#F1F5F9" },
  labelStyle: { color: "#CBD5E1" },
  itemStyle: { color: "#F1F5F9" },
};
export const axisProps = { stroke: "#64748B", tick: { fill: "#94A3B8", fontSize: 11 }, tickLine: false } as const;
