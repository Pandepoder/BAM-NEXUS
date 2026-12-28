import {
  AlertTriangle,
  BarChart,
  Bug,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  FilePlus2,
  History,
  LifeBuoy,
  MessageSquare,
  PieChart,
  Shield,
  User,
  UserPlus,
  Users,
  type LucideIcon
} from "lucide-react";

const ICONOS: Readonly<Record<string, LucideIcon>> = {
  resumen: BarChart,
  analytics: PieChart,
  crm: Users,
  "crm-nuevo": UserPlus,
  equipo: CalendarCheck,
  "admin-equipos": Users,
  "admin-usuarios": Shield,
  "admin-incidencias": AlertTriangle,
  "mis-tickets": ClipboardList,
  "mis-tickets-nuevo": FilePlus2,
  "mis-citas": CalendarClock,
  citas: CalendarClock,
  perfil: User,
  auditoria: History,
  "reportar-problema": LifeBuoy,
  "problemas-reportados": Bug
};

/** El icono de una entrada del menú, por su clave: el mismo en el riel, el teléfono y el buscador. */
export function IconoDelMenu({ clave, size = 18 }: Readonly<{ clave: string; size?: number }>) {
  const Icono = ICONOS[clave] ?? MessageSquare;
  return <Icono size={size} aria-hidden="true" />;
}
