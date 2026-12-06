import { Suspense } from "react";
import { FileClock, Lock, UsersRound, Zap } from "lucide-react";

import "../publico.css";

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
            <span className="login-escudo"><Zap size={22} aria-hidden="true" /></span>
            <span className="login-etiqueta">BAM NEXUS</span>
            <h1 id="login-title">Entra a tu <span>nexo.</span></h1>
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

          <footer className="login-pie">BAM NEXUS <span>Existimos para servir, creamos para vivir.</span></footer>
        </div>
      </section>
    </main>
  );
}
