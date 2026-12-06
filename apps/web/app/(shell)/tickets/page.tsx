import { redirect } from "next/navigation";

import { puedeAbrir } from "@tonala/ui";

import { requirePageAccess } from "@/lib/authorization";
import { getServerSession } from "@/lib/session-server";

export const dynamic = "force-dynamic";

/** Índice de `/tickets`: dirige a cada rol a su bandeja correspondiente. */
export default async function TicketsIndexPage() {
  await requirePageAccess("/tickets");
  const session = await getServerSession();
  if (session.roleKey === "cliente") redirect("/mis-tickets");
  if (puedeAbrir("/admin-incidencias", session.roleKey)) redirect("/admin-incidencias");
  redirect("/avisar-incidencia");
}
