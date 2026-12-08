import { useEffect, useRef, useState } from "react";
import { Outlet } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { useApp } from "@/context/AppState";
import { incidentService } from "@/services/incidentService";
import { QK } from "@/hooks/useData";
import Sidebar from "./Sidebar";
import TopNav from "./TopNav";

/** Flushes the offline incident queue whenever connectivity returns. */
function OfflineSync() {
  const { online } = useApp();
  const qc = useQueryClient();
  const prev = useRef(online);
  useEffect(() => {
    if (online && !prev.current) {
      incidentService.flushQueue().then((n) => {
        if (n > 0) toast.success(`Connectivity restored — ${n} queued report(s) synchronised`);
        else toast.info("Connectivity restored");
        qc.invalidateQueries({ queryKey: QK.incidents });
        qc.invalidateQueries({ queryKey: QK.activity });
      });
    }
    if (!online && prev.current) toast.warning("Offline — new incident reports will be queued on this device");
    prev.current = online;
  }, [online, qc]);
  return null;
}

export default function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="flex min-h-screen bg-[#0B1120] text-slate-200">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav />
        <main className="flex-1 px-3 py-5 md:px-6" data-testid="main-content">
          <Outlet />
        </main>
        <footer className="border-t border-slate-800 px-6 py-3 text-[11px] text-slate-500">
          LANDGUARD demonstration · SIH26001 (MDoNER) · Map data © OpenStreetMap contributors · All risk values are
          simulated and not validated for operational use.
        </footer>
      </div>
      <OfflineSync />
      <Toaster richColors />
    </div>
  );
}
