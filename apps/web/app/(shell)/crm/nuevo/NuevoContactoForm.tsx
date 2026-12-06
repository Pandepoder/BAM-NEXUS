"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle, ArrowLeft, CheckCircle2, CloudOff, Save, User, MapPin, Briefcase, HeartHandshake, Calendar, MessageSquare, UserPlus
} from "lucide-react";
import { PredictiveCombobox } from "@/components/PredictiveCombobox";
import { celebrar } from "@/lib/celebraciones";
import { enviarOEncolar, nuevaClave, TEXTO_DE_ESPERA } from "@/lib/cola-de-envios";

/**
 * Hoy en Jalisco, AAAA-MM-DD. Con `toISOString()` era el día en UTC: después de las 18:00 la «fecha de
 * primer contacto» proponía mañana (F5). Con la zona fija, el servidor y el teléfono pintan lo mismo.
 */
function hoyEnJalisco(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export default function NuevoContactoForm({
  userOptions,
  currentUserId
}: {
  userOptions: { value: string; label: string; badge?: string }[];
  currentUserId: string;
}) {
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  // Se genera al abrir el formulario y cambia solo después de un alta confirmada o guardada en el
  // teléfono: un doble toque o un reintento llega con la misma clave y el servidor devuelve el mismo
  // ciudadano en vez de crear otro (R16).
  const [clave, setClave] = useState(() => nuevaClave());
  // Cambiarla vuelve a montar el formulario entero, vacío: «registrar otro».
  const [version, setVersion] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enEspera, setEnEspera] = useState<string | null>(null);
  /**
   * El alta quedó guardada en el servidor. Antes se saltaba al directorio sin decir nada (F1): quien
   * capturaba no sabía si había funcionado, y para el siguiente vecino tenía que volver a empezar.
   */
  const [listo, setListo] = useState<{ nombre: string; contactoId: string | null } | null>(null);
  const zonaEnviada = useRef<{ colonia: string; seccion: string; municipio: string } | null>(null);
  const [municipio, setMunicipio] = useState("");
  const [colony, setColony] = useState("");
  const [address, setAddress] = useState("");
  // El teléfono ya está en otra ficha: el servidor avisa y quien captura decide (familias que comparten
  // teléfono). `confirmarTelefono` viaja solo en el envío que sigue a «Es otra persona: guardar».
  const [telefonoRepetido, setTelefonoRepetido] = useState<{ mensaje: string; contactoId: string | null } | null>(null);
  const confirmarTelefono = useRef(false);
  /** El mismo aviso, pero en cuanto se termina de escribir el número, junto al campo (F15). */
  const [avisoTelefono, setAvisoTelefono] = useState<{ mensaje: string; contactoId: string | null } | null>(null);
  const ultimoTelefonoRevisado = useRef("");

  async function revisarTelefono(valor: string) {
    const telefono = valor.trim();
    if (telefono.replace(/\D/g, "").length < 7 || telefono === ultimoTelefonoRevisado.current) return;
    ultimoTelefonoRevisado.current = telefono;
    try {
      // En el cuerpo, no en la dirección: un teléfono no debe quedar en las bitácoras.
      const res = await fetch("/api/crm/contacts/telefono-repetido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telefono }),
        cache: "no-store"
      });
      if (!res.ok) return;
      const datos = (await res.json()) as { repetido?: boolean; message?: string; contactoExistenteId?: string | null };
      setAvisoTelefono(datos.repetido && datos.message ? { mensaje: datos.message, contactoId: datos.contactoExistenteId ?? null } : null);
    } catch {
      // Sin señal no se revisa: el alta avisa igual al guardar.
    }
  }

  /**
   * Antes el formulario se enviaba a una acción de servidor que lanzaba sus errores: en producción
   * Next oculta ese mensaje y lleva a la pantalla de fallo, así que una sección mal tecleada hacía
   * perder todo lo capturado sin decir por qué. Ahora el error vuelve aquí, con el campo, y lo
   * capturado se queda. Sin señal, el alta se guarda en el teléfono y se envía sola.
   */
  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (guardando) return;
    setError(null);
    setTelefonoRepetido(null);
    const confirmado = confirmarTelefono.current;
    confirmarTelefono.current = false;
    const datos = new FormData(e.currentTarget);
    const campos: Record<string, unknown> = {};
    const encuesta: Record<string, unknown> = {};
    for (const [nombre, valor] of datos.entries()) {
      if (typeof valor !== "string") continue;
      if (nombre.startsWith("survey_")) encuesta[nombre.slice("survey_".length)] = valor;
      else campos[nombre] = valor;
    }
    const nombre = [campos.firstName, campos.lastName].filter((v) => typeof v === "string" && v.trim()).join(" ");

    setGuardando(true);
    const r = await enviarOEncolar({
      clave,
      tipo: "ciudadano",
      url: "/api/crm/contacts",
      cuerpo: {
        ...campos,
        survey: encuesta,
        clientRequestId: clave,
        ...(confirmado ? { confirmarTelefonoRepetido: true } : {})
      },
      descripcion: `Contacto: ${nombre || "sin nombre"}`,
      usuarioId: currentUserId || null
    });
    setGuardando(false);

    if (r.estado === "enviado") {
      // La zona tal como se envió (también la colonia escrita a mano, que el selector no le avisa al
      // formulario): es la que conserva «Registrar a un vecino».
      zonaEnviada.current = {
        colonia: typeof campos.colony === "string" ? campos.colony : "",
        seccion: typeof campos.sectionNum === "string" ? campos.sectionNum : "",
        municipio: typeof campos.municipality === "string" ? campos.municipality : ""
      };
      const id = r.datos.contactId;
      setListo({ nombre: nombre || "El contacto", contactoId: typeof id === "string" ? id : null });
      // Un reintento que el servidor reconoce (`repetido`) es el mismo ciudadano: no se celebra dos veces.
      if (!r.datos.repetido) celebrar({ tipo: "registro", titulo: "Contacto registrado" });
      router.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (r.estado === "encolado") {
      setEnEspera(TEXTO_DE_ESPERA[r.motivo]);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (r.estado === "rechazado" && r.codigo === "telefono_repetido") {
      const id = r.datos.contactoExistenteId;
      setTelefonoRepetido({ mensaje: r.error, contactoId: typeof id === "string" ? id : null });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setError(r.error);
    // El foco va al campo que el servidor señaló, si está a la vista en el formulario.
    const campo = r.estado === "rechazado" && r.campo ? formulario.current?.querySelector<HTMLElement>(`[name="${r.campo}"]`) : null;
    if (campo && campo.getAttribute("type") !== "hidden") campo.focus();
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /**
   * Formulario nuevo y vacío. Con `conservarZona`, se quedan la ciudad y la colonia: el siguiente
   * contacto suele ser de la misma zona.
   */
  function registrarOtro(conservarZona = false) {
    setClave(nuevaClave());
    setVersion((v) => v + 1);
    setAvisoTelefono(null);
    ultimoTelefonoRevisado.current = "";
    setEnEspera(null);
    setListo(null);
    setError(null);
    setTelefonoRepetido(null);
    const zona = conservarZona ? zonaEnviada.current : null;
    setColony(zona?.colonia ?? "");
    setMunicipio(zona?.municipio ?? "");
    setAddress("");
    window.scrollTo({ top: 0 });
  }

  const days = Array.from({ length: 31 }, (_, i) => String(i + 1));
  const months = [
    { num: "1", name: "Enero" },
    { num: "2", name: "Febrero" },
    { num: "3", name: "Marzo" },
    { num: "4", name: "Abril" },
    { num: "5", name: "Mayo" },
    { num: "6", name: "Junio" },
    { num: "7", name: "Julio" },
    { num: "8", name: "Agosto" },
    { num: "9", name: "Septiembre" },
    { num: "10", name: "Octubre" },
    { num: "11", name: "Noviembre" },
    { num: "12", name: "Diciembre" },
  ];

  if (listo) {
    return (
      <div className="workspace-page citizen-page p-4 md:p-6 max-w-2xl mx-auto space-y-5">
        <div role="status" className="bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-3xl p-6 space-y-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 size={30} className="shrink-0 text-emerald-600" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="text-xl font-black">¡Listo! {listo.nombre} quedó registrado.</h1>
              <p className="text-sm font-semibold text-emerald-900">
                Ya aparece en el directorio de tu equipo. ¿Registras otro de la misma zona? La ciudad y la colonia se quedan puestas.
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => registrarOtro(true)}
              className="min-h-[52px] px-5 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-extrabold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus size={20} aria-hidden="true" /> Registrar otro contacto
            </button>
            {listo.contactoId && (
              <Link
                href={`/crm/contacts/${listo.contactoId}`}
                className="min-h-[52px] px-5 rounded-2xl border border-emerald-300 bg-white text-emerald-900 font-bold text-sm inline-flex items-center justify-center"
              >
                Ver su ficha
              </Link>
            )}
            <Link
              href="/crm/contacts"
              className="min-h-[52px] px-5 rounded-2xl border border-emerald-300 bg-white text-emerald-900 font-bold text-sm inline-flex items-center justify-center"
            >
              Ir al directorio
            </Link>
          </div>
          <button type="button" onClick={() => registrarOtro(false)} className="text-sm font-bold text-emerald-800 underline underline-offset-4 cursor-pointer">
            Registrar a alguien de otra zona
          </button>
        </div>
      </div>
    );
  }

  if (enEspera) {
    return (
      <div className="workspace-page citizen-page p-4 md:p-6 max-w-2xl mx-auto space-y-5">
        <div role="status" className="bg-amber-50 border border-amber-200 text-amber-900 rounded-3xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CloudOff size={22} className="shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="text-lg font-black">El registro está a salvo</h1>
              <p className="text-sm font-semibold">{enEspera}</p>
              <p className="text-xs font-medium">Puedes seguir registrando: el aviso de arriba dice cuándo se envió.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => registrarOtro(true)} className="px-5 py-3 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-extrabold text-sm cursor-pointer">Registrar a un vecino</button>
            <Link href="/crm/contacts" className="px-5 py-3 rounded-2xl border border-amber-300 bg-white text-amber-900 font-bold text-sm">Ir al directorio</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-page citizen-page p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      {/* HEADER */}
      <div className="workspace-hero flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/crm/contacts"
            aria-label="Volver al directorio"
            className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-600 shadow-sm transition-colors cursor-pointer"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-gray-950 tracking-tight">Registrar contacto</h1>
            <p className="text-xs text-gray-600 font-medium">Solo lo marcado con * es obligatorio. Clientes, prospectos y aliados de BAM en un solo directorio.</p>
          </div>
        </div>
      </div>

      <form key={version} ref={formulario} onSubmit={guardar} className="space-y-6">
        {telefonoRepetido && (
          <div role="alert" className="p-4 bg-amber-50 border border-amber-200 text-amber-900 text-sm font-bold rounded-2xl space-y-3">
            <div className="flex items-start gap-2">
              <AlertCircle size={18} className="shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
              <span>{telefonoRepetido.mensaje}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {telefonoRepetido.contactoId && (
                <Link href={`/crm/contacts/${telefonoRepetido.contactoId}`} target="_blank" className="px-4 py-2 rounded-xl border border-amber-300 bg-white text-amber-900 text-xs font-extrabold">
                  Ver la ficha que ya existe
                </Link>
              )}
              <button
                type="button"
                disabled={guardando}
                onClick={() => {
                  confirmarTelefono.current = true;
                  formulario.current?.requestSubmit();
                }}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                Es otra persona: guardar
              </button>
            </div>
          </div>
        )}
        {error && (
          <div role="alert" className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold rounded-2xl flex items-start gap-2">
            <AlertCircle size={18} className="shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
            <span>{error} Lo que capturaste sigue aquí.</span>
          </div>
        )}
        {/* El recuadro «Un registro claro, de principio a fin» repetía lo que ya dice el encabezado (L6): se
            quitó para que el primer campo quede más arriba en el teléfono. */}
        {/* SECCIÓN B: DATOS DE CONTACTO */}
        <section className="bg-white p-5 md:p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <User className="text-blue-600" size={18} />
            <h2 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider">1. Datos del contacto</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="citizen-firstName" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Nombre(s) *</label>
              <input id="citizen-firstName"
                type="text"
                name="firstName" autoComplete="off"
                required
                placeholder="Ej. Juan Carlos"
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="citizen-lastName" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Primer Apellido *</label>
              <input id="citizen-lastName"
                type="text"
                name="lastName" autoComplete="off"
                required
                placeholder="Ej. Hernández"
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="citizen-maternalLastName" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Segundo Apellido</label>
              <input id="citizen-maternalLastName"
                type="text"
                name="maternalLastName"
                placeholder="Ej. López"
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="citizen-phone" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Teléfono Principal *</label>
              <input id="citizen-phone"
                type="tel"
                name="phone" autoComplete="off" inputMode="tel"
                required
                placeholder="10 dígitos"
                aria-describedby={avisoTelefono ? "citizen-phone-aviso" : undefined}
                onChange={() => { if (avisoTelefono) setAvisoTelefono(null); }}
                onBlur={(e) => void revisarTelefono(e.currentTarget.value)}
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
              {/* Se avisa al terminar de escribir el número, no hasta guardar (F15). Avisa y deja seguir:
                  una familia puede compartir teléfono (regla del dueño). */}
              {avisoTelefono && (
                <p id="citizen-phone-aviso" role="status" className="mt-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  {avisoTelefono.mensaje}{" "}
                  {avisoTelefono.contactoId && (
                    <Link href={`/crm/contacts/${avisoTelefono.contactoId}`} className="font-extrabold underline">Ver su ficha</Link>
                  )}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="citizen-preferredContactMethod" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Medio Preferido</label>
              <select id="citizen-preferredContactMethod"
                name="preferredContactMethod"
                defaultValue="whatsapp"
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 outline-none focus:bg-white"
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="llamada">Llamada telefónica</option>
                <option value="visita">Visita domiciliaria</option>
                <option value="otro">Otro</option>
              </select>
            </div>

            <div>
              <label htmlFor="citizen-preferredContactTime" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Horario Preferido</label>
              <select id="citizen-preferredContactTime"
                name="preferredContactTime"
                defaultValue="indiferente"
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 outline-none focus:bg-white"
              >
                <option value="indiferente">Indiferente / Cualquier hora</option>
                <option value="manana">Mañana (9:00 - 13:00)</option>
                <option value="tarde">Tarde (13:00 - 18:00)</option>
                <option value="noche">Noche (18:00 - 21:00)</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="citizen-email" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Correo Electrónico (Opcional)</label>
              <input id="citizen-email"
                type="email"
                name="email" autoComplete="off"
                placeholder="correo@ejemplo.com"
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* CUMPLEAÑOS OBLIGATORIO DÍA Y MES */}
          <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-100 space-y-2">
            <label className="block text-[11px] font-extrabold text-blue-950 uppercase flex items-center gap-1.5">
              <Calendar size={13} className="text-blue-600" />
              <span>Fecha de Cumpleaños * (Día y Mes obligatorios)</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <select
                name="birthDay" aria-label="Día de nacimiento"
                required
                className="p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 outline-none"
              >
                <option value="">Día *</option>
                {days.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                name="birthMonth" aria-label="Mes de nacimiento"
                required
                className="p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 outline-none"
              >
                <option value="">Mes *</option>
                {months.map(m => (
                  <option key={m.num} value={m.num}>{m.name}</option>
                ))}
              </select>

              <input
                type="number"
                name="birthYear"
                placeholder="Año (Opcional)"
                className="p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 outline-none"
              />
            </div>
          </div>
        </section>

        {/* SECCIÓN A: ORIGEN Y RESPONSABLE */}
        <section className="bg-white p-5 md:p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <HeartHandshake className="text-blue-600" size={18} />
            <h2 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider">2. Origen y responsable</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="citizen-origin" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Origen del Registro</label>
              <select id="citizen-origin"
                name="origin"
                defaultValue="toca_toca"
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              >
                <option value="toca_toca">Prospección directa</option>
                <option value="enlace_personal">Contacto personal</option>
                <option value="recomendacion">Recomendación</option>
                <option value="evento">Evento o presentación</option>
                <option value="visita">Reunión o visita</option>
                <option value="otro">Otro</option>
              </select>
            </div>

            <div>
              <label htmlFor="citizen-firstContactDate" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Fecha de Primer Contacto</label>
              <input id="citizen-firstContactDate"
                type="date"
                name="firstContactDate"
                defaultValue={hoyEnJalisco()}
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 outline-none focus:bg-white"
              />
            </div>

            <div>
              <PredictiveCombobox
                name="actualContactUserId"
                label="Integrante que tuvo el contacto"
                required
                allowCustom={false}
                defaultValue={currentUserId}
                options={userOptions}
                icon={<User size={13} className="text-blue-600" />}
              />
            </div>
          </div>
        </section>

        {/* SECCIÓN C: INFORMACIÓN TERRITORIAL */}
        <section className="bg-white p-5 md:p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <MapPin className="text-blue-600" size={18} />
            <h2 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider">3. Domicilio</h2>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="citizen-municipality" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Ciudad / Sede *
                </label>
                <input
                  id="citizen-municipality"
                  type="text"
                  name="municipality"
                  required
                  maxLength={100}
                  placeholder="Ej. Guadalajara"
                  value={municipio}
                  onChange={(e) => setMunicipio(e.target.value)}
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-sm"
                />
              </div>

              <div>
                <label htmlFor="citizen-colony" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Colonia / Zona (opcional)
                </label>
                <input
                  id="citizen-colony"
                  type="text"
                  name="colony"
                  maxLength={150}
                  placeholder="Ej. Centro"
                  value={colony}
                  onChange={(e) => setColony(e.target.value)}
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="citizen-address" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                Dirección *
              </label>
              <input id="citizen-address"
                type="text"
                name="address"
                required
                maxLength={300}
                placeholder="Ej. Calle Juárez #145 interior B"
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 shadow-sm"
              />
            </div>
          </div>
        </section>

        {/* SECCIÓN D: OCUPACIÓN */}
        <details className="optional-fields"><summary>Puesto u ocupación <span>Opcional</span></summary>
        <section className="bg-white p-5 md:p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <Briefcase className="text-bam-petrol" size={18} />
            <h2 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider">4. Puesto u ocupación</h2>
          </div>
          <div>
            <label htmlFor="citizen-profession" className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Puesto, ocupación o giro</label>
            <input id="citizen-profession"
              type="text"
              name="profession"
              maxLength={200}
              placeholder="Ej. Directora de marketing, dueño de restaurante…"
              className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 outline-none focus:bg-white"
            />
          </div>
        </section>
        </details>


        {/* SECCIÓN F: CONÓCEME MEJOR & NOTAS FECHADAS */}
        <details className="optional-fields"><summary>Intereses y notas <span>Opcional</span></summary>
        <section className="bg-white p-5 md:p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <MessageSquare className="text-blue-600" size={18} />
            <h2 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider">6. Conóceme Mejor y Notas Fechadas</h2>
          </div>

          <div className="space-y-4">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
              <label className="flex items-start gap-1.5 text-xs font-extrabold text-slate-900">
                <MessageSquare size={14} className="shrink-0 mt-0.5 text-slate-500" />
                <span>Nos gustaría conocerte un poquito mejor. ¿Qué disfrutas hacer, qué temas te interesan o qué te gustaría que recordáramos de ti?</span>
              </label>
              <textarea
                name="knowMeBetter"
                rows={2}
                placeholder="Gustos, causas, temas de interés personal..."
                className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="citizen-initialNote" className="block text-[11px] font-extrabold text-gray-700 uppercase mb-1">Primera nota (no se podrá editar)</label>
              <textarea id="citizen-initialNote"
                name="initialNote"
                rows={2}
                placeholder="Escribe la primera nota de conversación con fecha y autor..."
                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 outline-none focus:bg-white"
              />
            </div>
          </div>
        </section>
        </details>

        {/* SUBMIT BUTTON */}
        <div className="form-savebar">
          {/* Con algo escrito, pregunta antes de salir (F10): «Cancelar» descartaba todo sin avisar. */}
          <button
            type="button"
            onClick={() => {
              const campos = formulario.current?.elements;
              const escrito = ["firstName", "lastName", "phone", "address", "email"].some(
                (n) => ((campos?.namedItem(n) as HTMLInputElement | null)?.value ?? "").trim() !== ""
              );
              if (escrito && !window.confirm("¿Salir sin guardar? Lo que capturaste se perderá.")) return;
              router.push("/crm/contacts");
            }}
            className="min-h-[48px] px-5 py-3 rounded-2xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-bold text-sm shadow-sm transition-colors cursor-pointer"
          >
            Cancelar
          </button>

          <button type="submit" disabled={guardando} className="contact-save"><Save size={18} />{guardando ? "Guardando contacto…" : "Guardar contacto"}</button>
        </div>
      </form>
    </div>
  );
}
