import { EsqueletoDeCarga } from "@/components/EsqueletoDeCarga";

export default function Loading() {
  return <EsqueletoDeCarga titulo="Cargando el directorio…" filas={6} forma="tabla" />;
}
