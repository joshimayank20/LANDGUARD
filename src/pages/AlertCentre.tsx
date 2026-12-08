import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BellOff, Check, CheckCheck, Eye, Mail, MessageSquare, Search, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { DemoBadge, EmptyState, FilterSelect, LoadingBlock, PageHeader, Panel, RiskBadge, fmtTime } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CAN, useApp } from "@/context/AppState";
import { QK, useAlerts } from "@/hooks/useData";
import { alertService } from "@/services/alertService";
import { STATES } from "@/services/geoService";
import { LEVELS, RISK_COLOR, fmtNum } from "@/lib/risk";
import { cn } from "@/lib/utils";
import type { Alert, AlertStatus } from "@/types";

const STATUS_CLS: Record<AlertStatus, string> = {
  Active: "text-red-300 bg-red-500/10 border-red-500/30",
  Acknowledged: "text-amber-300 bg-amber-500/10 border-amber-500/30",
  Resolved: "text-emerald-300 bg-emerald-500/10 border-emerald-500/30",
};

export default function AlertCentre() {
  const { role, region, t } = useApp();
  const qc = useQueryClient();
  const q = useAlerts();
  const [params, setParams] = useSearchParams();
  const [cat, setCat] = useState("All");
  const [status, setStatus] = useState("All");
  const [state, setState] = useState(region);
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<Alert | null>(null);

  useEffect(() => setState(region), [region]);
  useEffect(() => {
    const id = params.get("id");
    if (id && q.data) {
      const a = q.data.find((x) => x.alert_id === id);
      if (a) setDetail(a);
    }
  }, [params, q.data]);

  const mut = useMutation({
    mutationFn: ({ id, s }: { id: string; s: AlertStatus }) => alertService.setStatus(id, s, role),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: QK.alerts });
      qc.invalidateQueries({ queryKey: QK.activity });
      toast.success(`${v.id} marked ${v.s}`);
      setDetail((d) => (d && d.alert_id === v.id ? { ...d, status: v.s } : d));
    },
  });

  const all = useMemo(() => q.data ?? [], [q.data]);
  const list = all
    .filter(
      (a) =>
        (cat === "All" || a.risk_category === cat) &&
        (status === "All" || a.status === status) &&
        (state === "All" || a.state === state) &&
        (!search || `${a.alert_id} ${a.location} ${a.description}`.toLowerCase().includes(search.toLowerCase())),
    )
    .sort((a, b) => b.risk_score - a.risk_score);

  const canAck = CAN.acknowledgeAlerts(role);
  const canResolve = CAN.manageAlerts(role);

  const closeDetail = () => {
    setDetail(null);
    if (params.get("id")) {
      params.delete("id");
      setParams(params, { replace: true });
    }
  };

  const actions = (a: Alert, size: "xs" | "sm" = "xs") => (
    <div className="flex items-center gap-1.5">
      {canAck && a.status === "Active" && (
        <Button size={size} variant="outline" onClick={() => mut.mutate({ id: a.alert_id, s: "Acknowledged" })} data-testid={`alert-ack-${a.alert_id}`}>
          <Check className="size-3" /> {t("acknowledge")}
        </Button>
      )}
      {canResolve && a.status !== "Resolved" && (
        <Button size={size} variant="outline" className="border-emerald-500/40 text-emerald-300" onClick={() => mut.mutate({ id: a.alert_id, s: "Resolved" })} data-testid={`alert-resolve-${a.alert_id}`}>
          <CheckCheck className="size-3" /> {t("resolve")}
        </Button>
      )}
    </div>
  );

  return (
    <div className="animate-lg-fade-up space-y-5" data-testid="alerts-page">
      <PageHeader
        testId="alerts-header"
        title={t("alerts")}
        description={
          role === "Citizen"
            ? "Public landslide warnings for North-East India (demonstration). Follow instructions from your district administration."
            : "Simulated early-warning alerts generated from the demo risk index. Acknowledge and resolve actions are stored in this browser."
        }
        actions={<DemoBadge kind="simulated" label="Simulated alerts" />}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {LEVELS.slice().reverse().map((l) => {
          const n = all.filter((a) => a.risk_category === l && a.status !== "Resolved").length;
          return (
            <button
              key={l}
              onClick={() => setCat(cat === l ? "All" : l)}
              data-testid={`alert-category-card-${l.toLowerCase()}`}
              className={cn(
                "rounded-xl border bg-[#101B2D] p-4 text-left transition-[border-color,transform] duration-200 hover:-translate-y-0.5",
                cat === l ? "border-teal-500/60" : "border-slate-800",
              )}
              style={{ borderLeft: `3px solid ${RISK_COLOR[l]}` }}
            >
              <div className="text-[11px] uppercase tracking-wider text-slate-400">{t(l)}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-white">{n}</div>
              <div className="text-[11px] text-slate-500">open alerts</div>
            </button>
          );
        })}
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-slate-800 bg-[#101B2D] px-4 py-2.5 text-xs text-slate-400" data-testid="alerts-channel-notice">
        <BellOff className="mt-0.5 size-3.5 shrink-0 text-slate-500" />
        <span>Notification channels (SMS, email, app push) are prepared in the data model but <b className="text-slate-200">not connected</b> in this demonstration. No external messages are sent by any action on this page.</span>
      </div>

      <Panel
        testId="alerts-table-panel"
        title={`Alerts (${list.length})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-slate-500" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search alerts" data-testid="alerts-search-input" className="h-8 w-44 rounded-lg border border-slate-700 bg-[#0B1120] pr-2 pl-7 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none" />
            </div>
            <FilterSelect testId="alerts-filter-category" value={cat} onChange={setCat} options={[{ value: "All", label: "All categories" }, ...LEVELS.map((l) => ({ value: l, label: l }))]} />
            <FilterSelect testId="alerts-filter-status" value={status} onChange={setStatus} options={[{ value: "All", label: "All statuses" }, { value: "Active", label: "Active" }, { value: "Acknowledged", label: "Acknowledged" }, { value: "Resolved", label: "Resolved" }]} />
            <FilterSelect testId="alerts-filter-state" value={state} onChange={setState} options={[{ value: "All", label: "All states" }, ...STATES.map((s) => ({ value: s, label: s }))]} />
          </div>
        }
        bodyClassName="p-0"
      >
        {q.isLoading ? <LoadingBlock className="m-4 h-48" /> : list.length === 0 ? <EmptyState text="No alerts match the filters" /> : (
          <Table>
            <TableHeader>
              <TableRow className="border-slate-800">
                <TableHead>Alert ID</TableHead><TableHead>Location</TableHead><TableHead>Category</TableHead><TableHead>Affected pop.</TableHead><TableHead>Issued</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((a) => (
                <TableRow key={a.alert_id} className="border-slate-800 text-xs" data-testid={`alert-row-${a.alert_id}`}>
                  <TableCell className="font-mono text-[11px] text-slate-300">{a.alert_id}</TableCell>
                  <TableCell className="max-w-60"><div className="truncate text-slate-100">{a.location}</div><div className="truncate text-[10px] text-slate-500">{a.state}</div></TableCell>
                  <TableCell><RiskBadge level={a.risk_category} /></TableCell>
                  <TableCell className="tabular-nums">{fmtNum(a.affected_population)}</TableCell>
                  <TableCell className="tabular-nums">{fmtTime(a.timestamp)}</TableCell>
                  <TableCell><span className={cn("rounded border px-1.5 py-0.5 text-[10px]", STATUS_CLS[a.status])} data-testid={`alert-status-${a.alert_id}`}>{a.status}</span></TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Button size="xs" variant="ghost" onClick={() => setDetail(a)} data-testid={`alert-view-${a.alert_id}`}><Eye className="size-3" /> {t("viewDetails")}</Button>
                      {actions(a)}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Dialog open={!!detail} onOpenChange={(o) => !o && closeDetail()}>
        <DialogContent className="sm:max-w-lg" data-testid="alert-detail-dialog">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">{detail.alert_id} <RiskBadge level={detail.risk_category} /></DialogTitle>
                <DialogDescription>{detail.location}, {detail.state}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <p className="text-slate-300">{detail.description}</p>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                  <div>Simulated index: <b className="text-slate-100">{detail.risk_score}/100</b></div>
                  <div>Affected population (est.): <b className="text-slate-100">{fmtNum(detail.affected_population)}</b></div>
                  <div>Issued: {fmtTime(detail.timestamp)} IST</div>
                  <div>Status: <b className="text-slate-100" data-testid="alert-detail-status">{detail.status}</b>{detail.updated_by && ` (by ${detail.updated_by})`}</div>
                  <div>Grid cell: {detail.grid_id}</div>
                  <div>Coordinates: {detail.latitude.toFixed(3)}, {detail.longitude.toFixed(3)}</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0B1120]/70 p-3 text-xs">
                  <div className="mb-1 font-medium text-slate-200">Recommended action</div>
                  <div className="text-slate-300">{detail.recommended_action}</div>
                </div>
                {role !== "Citizen" && (
                  <div className="rounded-lg border border-dashed border-slate-700 p-3 text-xs text-slate-400" data-testid="alert-notification-draft">
                    <div className="mb-1.5 font-medium text-slate-300">Notification draft — not sent</div>
                    <div className="mb-2 italic">"LANDGUARD {detail.risk_category.toUpperCase()} landslide alert for {detail.location}. {detail.recommended_action}"</div>
                    <div className="flex flex-wrap gap-3">
                      <span className="inline-flex items-center gap-1"><MessageSquare className="size-3" /> SMS: not connected</span>
                      <span className="inline-flex items-center gap-1"><Mail className="size-3" /> Email: not connected</span>
                      <span className="inline-flex items-center gap-1"><Smartphone className="size-3" /> App push: not connected</span>
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                {actions(detail, "sm")}
                <Button variant="ghost" onClick={closeDetail} data-testid="alert-detail-close">Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
