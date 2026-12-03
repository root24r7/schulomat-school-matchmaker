import { createFileRoute } from "@tanstack/react-router";
import { AdminPanel } from "@/components/schulomat/AdminPanel";

export const Route = createFileRoute("/schuldaten")({
  head: () => ({
    meta: [{ title: "Schuldaten verwalten – Schul-O-Mat" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPanel,
});
