import { Suspense } from "react";
import { FileClock, Lock, UsersRound } from "lucide-react";

import "../publico.css";
import "../entrada.css";

import { FormularioAcceso } from "./FormularioAcceso";
import { MarcaAcceso } from "@/components/MarcaAcceso";

/**
 * Lo que de verdad hace el sistema con los datos, sin promesas de más: `contacts.display_name` va en
 * claro para poder buscar, por eso aquí se habla de datos de contacto y no de «todo cifrado».
 */
const GARANTIAS = [
  { icono: Lock, texto: "Datos de contacto cifrados" },
  { icono: UsersRound, texto: "Acceso por rol y departamento" },
  { icono: FileClock, texto: "Bitácora de cambios auditada" }
];

export default function LoginPage() {
  return (
    <main className="pub login-pub">
      <MarcaAcceso />

      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-panel-interior">
          <div className="login-encabezado">
            <h1 id="login-title">Entra a <span>NEXUS</span></h1>
            <p>Tus pedidos, tu equipo y tus clientes te esperan.</p>
          </div>

          <Suspense fallback={<p role="status">Cargando formulario…</p>}><FormularioAcceso /></Suspense>

          <ul className="login-garantias">
            {GARANTIAS.map(({ icono: Icono, texto }) => (
              <li key={texto}>
                <span><Icono size={16} aria-hidden="true" /></span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
