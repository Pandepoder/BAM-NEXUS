import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { MARCA } from "@/lib/marca";

export default function PrivacidadPage() {
  return (
    <div className="min-h-screen bg-bam-paper py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-bam-line shadow-sm overflow-hidden">
        <div className="px-6 py-8 sm:p-10">
          <div className="flex items-center justify-between gap-4 mb-8 pb-6 border-b border-bam-line">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-bam-petrol text-[#FBBF48] shrink-0">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-bam-flameDark">{MARCA.sistema}</p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-bam-petrol">Política de Privacidad</h1>
              </div>
            </div>
            <img src={MARCA.monograma.color} alt={MARCA.firma} width={40} height={40} className="h-10 w-10 object-contain shrink-0" />
          </div>

          <div className="max-w-none text-slate-600 space-y-6 text-sm sm:text-base leading-relaxed">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Última actualización: Diciembre 2026</p>

            <section className="space-y-2">
              <h2 className="text-lg font-extrabold text-bam-petrol">1. Aviso de Privacidad y Manejo de Datos Sensibles</h2>
              <p>
                En cumplimiento con la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP)
                y la normatividad aplicable, <strong>{MARCA.firma}</strong> a través de <strong>{MARCA.sistema}</strong> se compromete
                a proteger la información de identificación personal (PII) y corporativa de clientes, contactos, especialistas,
                project managers y administradores registrados en la plataforma.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-extrabold text-bam-petrol">2. Seguridad Criptográfica Aplicada</h2>
              <p>
                Para garantizar la integridad y confidencialidad de la información operativa y comercial, {MARCA.sistema} implementa
                <strong> cifrado autenticado AES-256-GCM </strong> a nivel de aplicación para datos en reposo.
              </p>
              <ul className="list-disc pl-5 space-y-2 mt-2">
                <li>Los datos de contacto sensibles (teléfonos, correos y direcciones) se resguardan cifrados en la base de datos.</li>
                <li>Las contraseñas de acceso del personal y clientes se almacenan mediante <em>hashing</em> Argon2id, siendo irrecuperables en texto plano.</li>
                <li>Toda comunicación entre el navegador y los servidores se realiza sobre canales cifrados con protección CSRF y sesiones HttpOnly.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-extrabold text-bam-petrol">3. Uso de la Información</h2>
              <p>
                Los datos recolectados se utilizan exclusivamente para la gestión de tickets, proyectos digitales, coordinación de equipos
                de Diseño, Marketing, Multimedia, Programación y Soporte IT, así como seguimiento operativo y facturación interna.
                Bajo ninguna circunstancia esta información será vendida o compartida con terceros externos no autorizados.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-extrabold text-bam-petrol">4. Responsabilidad de los Usuarios Autorizados</h2>
              <p>
                Todo colaborador o usuario con acceso al sistema actúa como <strong>encargado</strong> del tratamiento de la información
                a la que tiene permisos. Está prohibida la extracción masiva no autorizada o la difusión de datos de clientes o proyectos
                fuera de los canales oficiales de {MARCA.firma}. Cualquier acción relevante queda registrada en las bitácoras de auditoría.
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
