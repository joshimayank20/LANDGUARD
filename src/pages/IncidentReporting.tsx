import { useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CloudOff, ImagePlus, Loader2, LocateFixed, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import GeoMap from "@/components/GeoMap";
import { DemoBadge, EmptyState, FilterSelect, LoadingBlock, PageHeader, Panel, RiskBadge, fmtTime } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { CAN, FIELD_OFFICER_AREAS, useApp } from "@/context/AppState";
import { QK, useIncidents } from "@/hooks/useData";
import { incidentService, type NewIncident } from "@/services/incidentService";
import { DISTRICTS, STATES, districtsOf } from "@/services/geoService";
import { LEVELS } from "@/lib/risk";
import { INCIDENT_CATEGORIES, INCIDENT_STATUSES, type Incident, type IncidentStatus, type RiskLevel } from "@/types";

interface FormState {
  reporter_name: string;
  contact: string;
  state: string;
  district: string;
  category: string;
  description: string;
  latitude: string;
  longitude: string;
  photo: string | null;
  occurred_at: string;
  road_blocked: boolean;
  severity: RiskLevel;
}

const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

const EMPTY: FormState = {
  reporter_name: "",
  contact: "",
  state: "",
  district: "",
  category: "",
  description: "",
  latitude: "",
  longitude: "",
  photo: null,
  occurred_at: "",
  road_blocked: false,
  severity: "Moderate",
};

function validate(f: FormState): Partial<Record<keyof FormState, string>> {
  const e: Partial<Record<keyof FormState, string>> = {};
  if (f.reporter_name.trim().length < 2) e.reporter_name = "Enter the reporter's name";
  const c = f.contact.trim();
  if (!/^(\+91[\s-]?)?[6-9]\d{9}$/.test(c.replace(/\s/g, "")) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) e.contact = "Enter a valid 10-digit mobile number or email";
  if (!f.state) e.state = "Select a state";
  if (!f.district) e.district = "Select a district";
  if (!f.category) e.category = "Select an incident category";
  if (f.description.trim().length < 10) e.description = "Describe the incident (at least 10 characters)";
  const lat = Number(f.latitude);
  const lon = Number(f.longitude);
  if (f.latitude === "" || Number.isNaN(lat) || lat < 21.5 || lat > 29.6) e.latitude = "Latitude must be within North-East India (21.5–29.6)";
  if (f.longitude === "" || Number.isNaN(lon) || lon < 87.9 || lon > 97.5) e.longitude = "Longitude must be within North-East India (87.9–97.5)";
  if (!f.occurred_at) e.occurred_at = "Enter date and time";
  else if (new Date(f.occurred_at).getTime() > Date.now() + 60_000) e.occurred_at = "Date/time cannot be in the future";
  return e;
}

async function compressImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, 800 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Field({ label, error, children, testId }: { label: string; error?: string; children: ReactNode; testId: string }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-300">{label}</label>
      {children}
      {error && <p className="mt-1 text-[11px] text-red-400" data-testid={`${testId}-error`}>{error}</p>}
    </div>
  );
}

const inputCls = "h-9 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-500/60 focus:outline-none";

function ReportForm({ onDone }: { onDone: (i: Incident) => void }) {
  const { online, t } = useApp();
  const qc = useQueryClient();
  const [f, setF] = useState<FormState>(() => ({ ...EMPTY, occurred_at: nowLocal() }));
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});
  const [locating, setLocating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const submit = useMutation({
    mutationFn: (d: NewIncident) => incidentService.submit(d, online),
    onSuccess: (inc) => {
      qc.invalidateQueries({ queryKey: QK.incidents });
      qc.invalidateQueries({ queryKey: QK.activity });
      setF({ ...EMPTY, occurred_at: nowLocal() });
      setErrors({});
      if (fileRef.current) fileRef.current.value = "";
      onDone(inc);
    },
    onError: () => toast.error("Could not save the report on this device"),
  });

  const locate = () => {
    if (!("geolocation" in navigator)) return toast.error("Geolocation is not supported by this browser");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        set("latitude", p.coords.latitude.toFixed(5));
        set("longitude", p.coords.longitude.toFixed(5));
        toast.success(`Location captured (±${Math.round(p.coords.accuracy)} m)`);
      },
      (err) => {
        setLocating(false);
        toast.error(err.code === err.PERMISSION_DENIED ? "Location permission denied — enter coordinates or pick on the map" : "Unable to get location — enter coordinates manually");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const onPhoto = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file");
    if (file.size > 10 * 1024 * 1024) return toast.error("Image must be under 10 MB");
    try {
      set("photo", await compressImage(file));
    } catch {
      toast.error("Could not read the image");
    }
  };

  const doSubmit = () => {
    const e = validate(f);
    setErrors(e);
    if (Object.keys(e).length) return toast.error("Please correct the highlighted fields");
    submit.mutate({
      reporter_name: f.reporter_name.trim(),
      contact: f.contact.trim(),
      state: f.state,
      district: f.district,
      category: f.category,
      description: f.description.trim(),
      latitude: Number(f.latitude),
      longitude: Number(f.longitude),
      photo: f.photo,
      occurred_at: f.occurred_at,
      road_blocked: f.road_blocked,
      severity: f.severity,
    });
  };

  const pickPoint = useMemo(
    () => (f.latitude && f.longitude && !Number.isNaN(Number(f.latitude)) ? [{ id: "pick", lat: Number(f.latitude), lon: Number(f.longitude), label: "Reported location", color: "#F59E0B" }] : []),
    [f.latitude, f.longitude],
  );

  return (
    <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
      <Panel testId="incident-form" title="New field report" subtitle="All fields except photo are required" actions={!online && <span className="inline-flex items-center gap-1 text-xs text-amber-300"><CloudOff className="size-3.5" /> Offline — will queue</span>}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Reporter name" error={errors.reporter_name} testId="incident-reporter">
            <input className={inputCls} value={f.reporter_name} onChange={(e) => set("reporter_name", e.target.value)} placeholder="Full name" data-testid="incident-reporter-input" />
          </Field>
          <Field label="Contact (mobile or email)" error={errors.contact} testId="incident-contact">
            <input className={inputCls} value={f.contact} onChange={(e) => set("contact", e.target.value)} placeholder="98XXXXXXXX" data-testid="incident-contact-input" />
          </Field>
          <Field label="State" error={errors.state} testId="incident-state">
            <FilterSelect testId="incident-state-select" className="h-9 w-full" value={f.state} placeholder="Select state" onChange={(v) => setF((s) => ({ ...s, state: v, district: "" }))} options={STATES.map((s) => ({ value: s, label: s }))} />
          </Field>
          <Field label="District" error={errors.district} testId="incident-district">
            <FilterSelect
              testId="incident-district-select"
              className="h-9 w-full"
              value={f.district}
              placeholder={f.state ? "Select district" : "Select state first"}
              onChange={(v) => {
                const d = DISTRICTS.find((x) => x.district === v);
                setF((s) => ({ ...s, district: v, latitude: s.latitude || (d ? d.latitude.toFixed(4) : ""), longitude: s.longitude || (d ? d.longitude.toFixed(4) : "") }));
              }}
              options={(f.state ? districtsOf(f.state) : []).map((d) => ({ value: d, label: d }))}
            />
          </Field>
          <Field label="Incident category" error={errors.category} testId="incident-category">
            <FilterSelect testId="incident-category-select" className="h-9 w-full" value={f.category} placeholder="Select category" onChange={(v) => set("category", v)} options={INCIDENT_CATEGORIES.map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label="Severity" testId="incident-severity">
            <FilterSelect testId="incident-severity-select" className="h-9 w-full" value={f.severity} onChange={(v) => set("severity", v as RiskLevel)} options={LEVELS.map((l) => ({ value: l, label: l }))} />
          </Field>
          <div className="md:col-span-2">
            <Field label="Description" error={errors.description} testId="incident-description">
              <Textarea value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="What did you observe? Size, movement, damage, people at risk…" className="min-h-20 border-slate-700 bg-[#0B1120]" data-testid="incident-description-input" />
            </Field>
          </div>
          <Field label="Latitude" error={errors.latitude} testId="incident-latitude">
            <input className={inputCls} inputMode="decimal" value={f.latitude} onChange={(e) => set("latitude", e.target.value)} placeholder="e.g. 25.5788" data-testid="incident-latitude-input" />
          </Field>
          <Field label="Longitude" error={errors.longitude} testId="incident-longitude">
            <input className={inputCls} inputMode="decimal" value={f.longitude} onChange={(e) => set("longitude", e.target.value)} placeholder="e.g. 91.8933" data-testid="incident-longitude-input" />
          </Field>
          <div className="md:col-span-2">
            <Button variant="outline" size="sm" onClick={locate} disabled={locating} data-testid="incident-use-location">
              {locating ? <Loader2 className="size-3.5 animate-spin" /> : <LocateFixed className="size-3.5" />} Use my current location
            </Button>
            <span className="ml-2 text-[11px] text-slate-500">Browser will ask for permission. Or click on the map to pick a point.</span>
          </div>
          <Field label="Date & time of observation" error={errors.occurred_at} testId="incident-datetime">
            <input type="datetime-local" className={inputCls} value={f.occurred_at} max={nowLocal()} onChange={(e) => set("occurred_at", e.target.value)} data-testid="incident-datetime-input" />
          </Field>
          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
              <Checkbox checked={f.road_blocked} onCheckedChange={(v) => set("road_blocked", Boolean(v))} data-testid="incident-road-blocked" />
              Road is blocked
            </label>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-300">Photo (optional)</label>
            <div className="flex items-center gap-3">
              <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} data-testid="incident-photo-input" />
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} data-testid="incident-photo-button">
                <ImagePlus className="size-3.5" /> {f.photo ? "Replace photo" : "Upload photo"}
              </Button>
              {f.photo && (
                <div className="relative">
                  <img src={f.photo} alt="Preview" className="h-20 w-28 rounded-lg border border-slate-700 object-cover" data-testid="incident-photo-preview" />
                  <button onClick={() => { set("photo", null); if (fileRef.current) fileRef.current.value = ""; }} className="absolute -top-2 -right-2 grid size-5 place-items-center rounded-full bg-red-500 text-white" data-testid="incident-photo-remove">
                    <Trash2 className="size-3" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <Button className="mt-5 w-full md:w-auto" onClick={doSubmit} disabled={submit.isPending} data-testid="incident-submit-button">
          {submit.isPending && <Loader2 className="size-4 animate-spin" />}
          {t("submitReport")}
        </Button>
      </Panel>
      <Panel testId="incident-map-picker" title="Location picker" subtitle="Click the map to set coordinates" bodyClassName="p-2">
        <GeoMap
          points={pickPoint}
          layers={{ points: true, settlements: true }}
          settlements={DISTRICTS}
          onMapClick={(lat, lon) => {
            set("latitude", lat.toFixed(5));
            set("longitude", lon.toFixed(5));
          }}
          fitKey={pickPoint.length ? undefined : "init"}
          className="h-[420px]"
          testId="incident-map"
        />
      </Panel>
    </div>
  );
}

export default function IncidentReporting() {
  const { role, online, simulateOffline, setSimulateOffline } = useApp();
  const qc = useQueryClient();
  const q = useIncidents();
  const [tab, setTab] = useState("new");
  const [done, setDone] = useState<Incident | null>(null);
  const [detail, setDetail] = useState<Incident | null>(null);
  const [stateF, setStateF] = useState("All");
  const [statusF, setStatusF] = useState("All");
  const [mine, setMine] = useState(false);
  const canUpdate = CAN.updateIncidents(role);

  const statusMut = useMutation({
    mutationFn: ({ id, s }: { id: string; s: IncidentStatus }) => incidentService.setStatus(id, s, role),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: QK.incidents });
      qc.invalidateQueries({ queryKey: QK.activity });
      toast.success(`${v.id} updated to "${v.s}"`);
    },
  });
  const syncMut = useMutation({
    mutationFn: incidentService.flushQueue,
    onSuccess: (n) => {
      qc.invalidateQueries({ queryKey: QK.incidents });
      qc.invalidateQueries({ queryKey: QK.activity });
      toast.success(n ? `${n} queued report(s) synchronised` : "Queue is empty");
    },
  });

  const list = (q.data?.incidents ?? []).filter(
    (i) =>
      (stateF === "All" || i.state === stateF) &&
      (statusF === "All" || i.status === statusF) &&
      (!mine || FIELD_OFFICER_AREAS.includes(i.state)),
  );
  const queue = q.data?.queue ?? [];

  return (
    <div className="animate-lg-fade-up" data-testid="incidents-page">
      <PageHeader
        testId="incidents-header"
        title="Incident Reporting"
        description="Field and citizen reports of ground cracks, slope movement and blockages. Reports are stored in this browser (local storage) for the demonstration."
        actions={<DemoBadge label="Stored locally" />}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-[#101B2D] px-4 py-2.5 text-xs" data-testid="offline-queue-bar">
        <span className={online ? "text-emerald-300" : "text-amber-300"} data-testid="incident-connectivity-status">
          {online ? "● Online — reports sync immediately" : "● Offline — reports are queued on this device"}
        </span>
        <span className="text-slate-400">Queued: <b className="text-slate-100" data-testid="offline-queue-count">{queue.length}</b></span>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-slate-300">
          <Checkbox checked={simulateOffline} onCheckedChange={(v) => setSimulateOffline(Boolean(v))} data-testid="simulate-offline-toggle" />
          Simulate offline mode
        </label>
        <Button size="xs" variant="outline" disabled={!online || queue.length === 0 || syncMut.isPending} onClick={() => syncMut.mutate()} data-testid="sync-queue-button">
          <RefreshCw className="size-3" /> Sync now
        </Button>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <TabsList className="mb-4">
          <TabsTrigger value="new" data-testid="incidents-tab-new">New report</TabsTrigger>
          <TabsTrigger value="history" data-testid="incidents-tab-history">Incident history ({q.data?.incidents.length ?? 0})</TabsTrigger>
          <TabsTrigger value="queue" data-testid="incidents-tab-queue">Offline queue ({queue.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="new">
          <ReportForm onDone={setDone} />
        </TabsContent>
        <TabsContent value="history">
          <Panel
            testId="incident-history-panel"
            title="Incident history"
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {role === "Field Officer" && (
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                    <Checkbox checked={mine} onCheckedChange={(v) => setMine(Boolean(v))} data-testid="incident-filter-assigned" /> My areas ({FIELD_OFFICER_AREAS.join(", ")})
                  </label>
                )}
                <FilterSelect testId="incident-filter-state" value={stateF} onChange={setStateF} options={[{ value: "All", label: "All states" }, ...STATES.map((s) => ({ value: s, label: s }))]} />
                <FilterSelect testId="incident-filter-status" value={statusF} onChange={setStatusF} options={[{ value: "All", label: "All statuses" }, ...INCIDENT_STATUSES.map((s) => ({ value: s, label: s }))]} />
              </div>
            }
            bodyClassName="p-0"
          >
            {q.isLoading ? <LoadingBlock className="m-4 h-40" /> : list.length === 0 ? <EmptyState text="No incidents match the filters" /> : (
              <Table>
                <TableHeader>
                  <TableRow className="border-slate-800">
                    <TableHead>ID</TableHead><TableHead>Category</TableHead><TableHead>Location</TableHead><TableHead>Severity</TableHead><TableHead>Observed</TableHead><TableHead>Status</TableHead><TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((i) => (
                    <TableRow key={i.id} className="border-slate-800 text-xs" data-testid={`incident-row-${i.id}`}>
                      <TableCell className="font-mono text-[11px] text-slate-400">{i.id}</TableCell>
                      <TableCell>{i.category}{i.road_blocked && <span className="ml-1.5 rounded bg-red-500/15 px-1 text-[10px] text-red-300">road blocked</span>}</TableCell>
                      <TableCell>{i.district}, {i.state}</TableCell>
                      <TableCell><RiskBadge level={i.severity} /></TableCell>
                      <TableCell className="tabular-nums">{i.occurred_at.replace("T", " ")}</TableCell>
                      <TableCell>
                        {canUpdate ? (
                          <FilterSelect testId={`incident-status-${i.id}`} className="h-7 min-w-36" value={i.status} onChange={(s) => statusMut.mutate({ id: i.id, s: s as IncidentStatus })} options={INCIDENT_STATUSES.map((s) => ({ value: s, label: s }))} />
                        ) : (
                          <span data-testid={`incident-status-text-${i.id}`}>{i.status}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button size="xs" variant="ghost" onClick={() => setDetail(i)} data-testid={`incident-view-${i.id}`}>View</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="queue">
          <Panel testId="offline-queue-panel" title="Unsent reports" subtitle="Captured while offline; synchronised automatically when connectivity returns">
            {queue.length === 0 ? <EmptyState text="No queued reports. Enable 'Simulate offline mode' and submit a report to test the queue." testId="offline-queue-empty" /> : (
              <ul className="space-y-2">
                {queue.map((i) => (
                  <li key={i.id} className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs" data-testid={`queued-item-${i.id}`}>
                    <span><b className="text-slate-100">{i.id}</b> · {i.category} · {i.district}</span>
                    <span className="text-amber-300">Queued {fmtTime(i.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </TabsContent>
      </Tabs>

      <Dialog open={!!done} onOpenChange={(o) => !o && setDone(null)}>
        <DialogContent data-testid="incident-success-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className={done?.sync_status === "synced" ? "size-5 text-emerald-400" : "size-5 text-amber-400"} />
              {done?.sync_status === "synced" ? "Report submitted" : "Report saved offline"}
            </DialogTitle>
            <DialogDescription>
              Reference <b data-testid="incident-success-id">{done?.id}</b>.{" "}
              {done?.sync_status === "synced"
                ? "Saved to the local demonstration store. No message has been sent to any authority."
                : "Queued on this device and will synchronise automatically when connectivity returns."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDone(null); setTab(done?.sync_status === "synced" ? "history" : "queue"); }} data-testid="incident-success-view-history">
              {done?.sync_status === "synced" ? "View history" : "View queue"}
            </Button>
            <Button onClick={() => setDone(null)} data-testid="incident-success-new">New report</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent data-testid="incident-detail-dialog">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle>{detail.category} — {detail.district}</DialogTitle>
                <DialogDescription>{detail.id} · {detail.seeded ? "Seeded demo report" : "Submitted in this browser"}</DialogDescription>
              </DialogHeader>
              {detail.photo && <img src={detail.photo} alt="Incident" className="max-h-56 w-full rounded-lg object-cover" data-testid="incident-detail-photo" />}
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                <div>Reporter: <b>{detail.reporter_name}</b></div>
                <div>Contact: {detail.contact}</div>
                <div>Coordinates: {detail.latitude.toFixed(4)}, {detail.longitude.toFixed(4)}</div>
                <div>Observed: {detail.occurred_at.replace("T", " ")}</div>
                <div>Road blocked: {detail.road_blocked ? "Yes" : "No"}</div>
                <div>Status: {detail.status}</div>
              </div>
              <p className="text-sm text-slate-300">{detail.description}</p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
