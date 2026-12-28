import Link from "next/link";
import { ArrowLeft, Scale } from "lucide-react";

import { MARCA } from "@/lib/marca";

export default function TerminosPage() {
  return (
    <div className="min-h-screen bg-bam-paper py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-bam-line shadow-sm overflow-hidden">
        <div className="px-6 py-8 sm:p-10">
          <div className="flex items-center justify-between gap-4 mb-8 pb-6 border-b border-bam-line">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-bam-petrol text-[#FBBF48] shrink-0">
                <Scale className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-bam-flameDark">{MARCA.sistema}</p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-bam-petrol">Términos y Condiciones de Uso</h1>
              </div>
            </div>
            <img src={MARCA.monograma.color} alt={MARCA.firma} width={56} height={56} className="h-14 w-14 object-contain shrink-0" />
          </div>

          <div className="max-w-none text-slate-600 space-y-6 text-sm sm:text-base leading-relaxed">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Última actualización: Diciembre 2026</p>

            <section className="space-y-2">
              <h2 className="text-lg font-extrabold text-bam-petrol">1. Aceptación de los Términos</h2>
              <p>
                Al acceder y utilizar la plataforma <strong>{MARCA.sistema}</strong> de <strong>{MARCA.firma}</strong> (en adelante, &ldquo;el Sistema&rdquo;),
                usted acepta quedar sujeto a estos Términos y Condiciones. Si no está de acuerdo con alguna disposición, debe abstenerse de utilizar el Sistema.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-extrabold text-bam-petrol">2. Uso Autorizado</h2>
              <p>
                El acceso está restringido exclusivamente a administradores, project managers, especialistas de las áreas de
                Diseño, Marketing, Multimedia, Programación y Soporte IT, así como clientes con cuenta autorizada. Usted se compromete a:
              </p>
              <ul className="list-disc pl-5 space-y-2 mt-2">
                <li>Mantener la confidencialidad estricta de sus credenciales de acceso.</li>
                <li>Utilizar la plataforma únicamente para la gestión de tickets, entregables y proyectos asignados dentro de {MARCA.firma}.</li>
                <li>Registrar información verídica, completa y oportuna en tickets, contactos y evidencias adjuntas.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-extrabold text-bam-petrol">3. Privacidad y Protección de Datos</h2>
              <p>
                El tratamiento de la información de clientes y colaboradores se rige por las políticas de seguridad de {MARCA.firma}.
                Al utilizar el Sistema, usted acepta cumplir íntegramente con nuestra{" "}
                <Link href="/privacidad" className="text-bam-crimsonDark font-bold hover:underline">
                  Política de Privacidad
                </Link>
                .
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-extrabold text-bam-petrol">4. Auditoría y Trazabilidad</h2>
              <p>
                El Sistema registra de forma trazable (mediante <em>Audit Logs</em>) las operaciones críticas realizadas
                (inicios de sesión, creación y cambio de estado de tickets, modificación de permisos y exportaciones).
                {MARCA.firma} se reserva el derecho de revisar dichas bitácoras para asegurar el cumplimiento operativo y la seguridad de la información.
              </p>
            </section>
          </div>

          <div className="mt-10 pt-6 border-t border-bam-line flex justify-center">
            <Link href="/login" className="inline-flex items-center gap-2 px-5 py-2.5 border border-bam-line rounded-xl text-sm font-bold text-bam-petrol hover:bg-bam-paper transition-colors">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Volver al Acceso
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
