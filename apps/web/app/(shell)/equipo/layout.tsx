import { requirePageAccess } from "@/lib/authorization";

export default async function Layout({ children }: { children: React.ReactNode }) {
  // La Agenda la usan los roles internos (`INTERNOS`). La guarda vive aquí para cubrir también lo que se
  // cuelgue debajo; la lista debe seguir igual a la de equipo/page.tsx.
  await requirePageAccess("/equipo");
  return <>{children}</>;
}
