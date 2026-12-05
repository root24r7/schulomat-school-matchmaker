import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Compass } from "lucide-react";
import { FeedbackActions } from "@/components/schulomat/FeedbackActions";
import { translate } from "@/lib/schulomat/i18n";
export const Route = createFileRoute("/schulen")({ staticData: { sitemap: false }, component: SchoolDirectoryLayout });
function SchoolDirectoryLayout() {
  return <><header className="app-header"><div className="page-width flex h-full items-center justify-between gap-4"><Link to="/" className="brand"><Compass className="text-primary" />Schul-O-Mat</Link><Link to="/" className="text-sm text-primary underline">Schulvergleich</Link></div></header><Outlet /><footer className="app-footer no-print"><div className="page-width flex flex-wrap items-center gap-5"><Link to="/">Schul-O-Mat – Finde deine Schule</Link><FeedbackActions t={(text, values) => translate("de", text, values)} /></div></footer></>;
}
