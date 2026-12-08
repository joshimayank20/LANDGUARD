import { Link } from "react-router-dom";
import { MapPinOff } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto mt-20 max-w-md text-center" data-testid="not-found-page">
      <MapPinOff className="mx-auto mb-3 size-8 text-slate-500" />
      <h1 className="text-lg font-semibold text-slate-100">Page not found</h1>
      <p className="mt-1 text-sm text-slate-400">This location is outside the monitored area.</p>
      <Link to="/" className={buttonVariants({ className: "mt-5" })} data-testid="not-found-home">Back to Overview</Link>
    </div>
  );
}
