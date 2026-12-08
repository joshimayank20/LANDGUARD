import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Database, Download, Globe2, HardDriveDownload, RotateCcw, ShieldQuestion, Users, WifiOff, X } from "lucide-react";
import { toast } from "sonner";
import { DemoBadge, PageHeader, Panel } from "@/components/common";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CAN, FIELD_OFFICER_AREAS, useApp } from "@/context/AppState";
import { LANG_LABEL } from "@/lib/i18n";
import { clearDemoState } from "@/lib/storage";
import { META } from "@/services/geoService";
import { USE_BACKEND } from "@/services/client";
import { cn } from "@/lib/utils";
import type { Lang, Role } from "@/types";

const ROLES: { role: Role; desc: string }[] = [
  { role: "Administrator", desc: "All dashboards, manage and resolve alerts, update incidents." },
  { role: "Field Officer", desc: `Submit reports, update incident status, acknowledge alerts. Assigned areas: ${FIELD_OFFICER_AREAS.join(", ")}.` },
  { role: "Citizen", desc: "Submit reports, view public warnings, map, weather and safety information." },
];

const CAPS: { label: string; check: (r: Role) => boolean }[] = [
  { label: "View risk map & weather", check: () => true },
  { label: "Submit incident reports", check: () => true },
  { label: "Risk prediction, history & analytics", check: CAN.analytics },
  { label: "Update incident status", check: CAN.updateIncidents },
  { label: "Acknowledge alerts", check: CAN.acknowledgeAlerts },
  { label: "Resolve / manage alerts", check: CAN.manageAlerts },
];

function useServiceWorkerStatus() {
  const [status, setStatus] = useState("checking");
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return setStatus("unsupported");
    navigator.serviceWorker.getRegistration().then((r) => setStatus(r?.active ? "active" : import.meta.env.PROD ? "installing" : "dev"));
  }, []);
  return status;
}

export default function Settings() {
  const { role, setRole, lang, setLang, simulateOffline, setSimulateOffline, t } = useApp();
  const qc = useQueryClient();
  const sw = useServiceWorkerStatus();
  const [confirm, setConfirm] = useState(false);

  const reset = () => {
    clearDemoState();
    qc.invalidateQueries();
    setConfirm(false);
    toast.success("Demo data reset — reloading");
    setTimeout(() => window.location.reload(), 600);
  };

  return (
    <div className="animate-lg-fade-up space-y-5" data-testid="settings-page">
      <PageHeader testId="settings-header" title={t("settings")} description="Language, demo role, offline behaviour and data-source information." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel testId="settings-language" title={<span className="flex items-center gap-2"><Globe2 className="size-4 text-teal-400" /> {t("language")}</span>} subtitle="Navigation, headings and main actions are translated; detailed text remains in English">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
              <Button key={l} variant={lang === l ? "default" : "outline"} onClick={() => setLang(l)} data-testid={`settings-lang-${l}`}>
                {LANG_LABEL[l]}
              </Button>
            ))}
          </div>
        </Panel>

        <Panel testId="settings-offline" title={<span className="flex items-center gap-2"><WifiOff className="size-4 text-teal-400" /> Offline & caching</span>}>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
            <Checkbox checked={simulateOffline} onCheckedChange={(v) => setSimulateOffline(Boolean(v))} data-testid="settings-simulate-offline" />
            Simulate offline mode (incident reports are queued until switched off)
          </label>
          <div className="mt-3 flex items-center gap-2 text-xs text-slate-400" data-testid="settings-sw-status">
            <HardDriveDownload className="size-3.5" />
            PWA offline cache:{" "}
            <b className="text-slate-200">
              {sw === "active" ? "Active — app shell and visited map tiles cached" : sw === "dev" ? "Enabled in production builds (npm run build)" : sw === "installing" ? "Installing…" : sw === "unsupported" ? "Not supported by this browser" : "Checking…"}
            </b>
          </div>
        </Panel>

        <Panel testId="settings-role" className="xl:col-span-2" title={<span className="flex items-center gap-2"><Users className="size-4 text-teal-400" /> Demo role selector</span>} subtitle="Role switching is a demonstration of role-based views — it is NOT secure authentication.">
          <div className="grid gap-3 md:grid-cols-3">
            {ROLES.map((r) => (
              <button
                key={r.role}
                onClick={() => { setRole(r.role); toast.success(`Viewing as ${r.role} (demo)`); }}
                data-testid={`settings-role-${r.role.toLowerCase().replace(" ", "-")}`}
                className={cn("rounded-xl border p-4 text-left transition-[border-color] duration-200", role === r.role ? "border-teal-500/60 bg-teal-500/5" : "border-slate-800 hover:border-slate-600")}
              >
                <div className="flex items-center justify-between text-sm font-semibold text-slate-100">{r.role}{role === r.role && <Check className="size-4 text-teal-400" />}</div>
                <p className="mt-1 text-xs text-slate-400">{r.desc}</p>
              </button>
            ))}
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-xs" data-testid="settings-capability-table">
              <thead><tr className="text-left text-slate-400"><th className="py-1.5 font-medium">Capability</th>{ROLES.map((r) => <th key={r.role} className="py-1.5 text-center font-medium">{r.role}</th>)}</tr></thead>
              <tbody>
                {CAPS.map((c) => (
                  <tr key={c.label} className="border-t border-slate-800">
                    <td className="py-1.5 text-slate-300">{c.label}</td>
                    {ROLES.map((r) => <td key={r.role} className="py-1.5 text-center">{c.check(r.role) ? <Check className="mx-auto size-3.5 text-emerald-400" /> : <X className="mx-auto size-3.5 text-slate-600" />}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel testId="settings-data-sources" title={<span className="flex items-center gap-2"><Database className="size-4 text-teal-400" /> Data sources</span>} actions={<DemoBadge />}>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-3"><dt className="text-slate-400">Dataset</dt><dd className="text-right text-slate-200">{META.dataset}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-400">Snapshot</dt><dd className="text-slate-200">{META.snapshot}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-400">Records</dt><dd className="text-right text-slate-200">{Object.entries(META.counts).map(([k, v]) => `${v} ${k}`).join(" · ")}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-400">Service mode</dt><dd className="text-slate-200" data-testid="settings-service-mode">{USE_BACKEND ? "Backend API (/api)" : "Local JSON (src/data)"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-400">Base map</dt><dd className="text-slate-200">© OpenStreetMap contributors</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-400">Prepared feeds (not connected)</dt><dd className="text-right text-slate-200">IMD AWS/ARG · NASA GPM IMERG · SMAP soil moisture · GSI inventory</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-400">Notification channels</dt><dd className="text-right text-slate-200">SMS · Email · App push — not connected</dd></div>
          </dl>
          <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] leading-relaxed text-amber-100">{META.disclaimer}</p>
        </Panel>

        <Panel testId="settings-reset" title={<span className="flex items-center gap-2"><ShieldQuestion className="size-4 text-teal-400" /> Demonstration state</span>} subtitle="Submitted reports, alert actions, preferences and activity are stored in this browser's local storage">
          <Button variant="destructive" onClick={() => setConfirm(true)} data-testid="settings-reset-button">
            <RotateCcw className="size-3.5" /> Reset demo data
          </Button>
        </Panel>

        <Panel testId="settings-download" title={<span className="flex items-center gap-2"><Download className="size-4 text-teal-400" /> Project source</span>} subtitle="Standalone React + Vite project. Run: npm install && npm run dev">
          <a href="/landguard.zip" download="landguard.zip" className={buttonVariants()} data-testid="settings-download-zip">
            <Download className="size-3.5" /> Download project (.zip)
          </a>
        </Panel>
      </div>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent data-testid="settings-reset-dialog">
          <DialogHeader>
            <DialogTitle>Reset demonstration data?</DialogTitle>
            <DialogDescription>This removes reports, queued items, alert status changes and preferences saved in this browser.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" data-testid="settings-reset-cancel" />}>Cancel</DialogClose>
            <Button variant="destructive" onClick={reset} data-testid="settings-reset-confirm">Reset</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
