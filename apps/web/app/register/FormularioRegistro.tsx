"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle, ArrowLeft, ArrowRight, Building2, Check, Eye, EyeOff, Loader2, Lock, Mail, Phone, ShieldCheck, User, UserCheck
} from "lucide-react";

import type { InvitacionPublica } from "@/lib/invitaciones";

const MINIMO_CONTRASENA = 6;

export function FormularioRegistro({
  token,
  invitacion
}: {
  token: string | null;
  invitacion: InvitacionPublica | null;
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [intentos, setIntentos] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activated, setActivated] = useState(false);
  const tituloListo = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (!activated) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    tituloListo.current?.focus();
  }, [activated]);

  // Sin token o invitación inválida/expirada: el registro público está cerrado.
  if (!token || !invitacion) {
    return (
      <div className="registro-listo">
        <div className="login-encabezado" style={{ justifyItems: "center", textAlign: "center", display: "grid", gridTemplateColumns: "1fr" }}>
          <span className="login-escudo"><ShieldCheck size={22} aria-hidden="true" /></span>
          <span className="login-etiqueta" style={{ marginTop: 10 }}>ACCESO RESTRINGIDO · BAM</span>
          <h1 id="registro-titulo">
            {token ? "Invitación no válida" : "Solo por invitación"}
          </h1>
          <p>
            {token
              ? "Este enlace de invitación ya fue usado, revocado o expiró. Solicita un nuevo enlace a tu administrador de BAM."
              : "El alta de cuentas en BAM NEXUS es únicamente por invitación de un administrador. Si eres cliente o colaborador de BAM, solicita tu enlace personal."}
          </p>
        </div>

        <Link href="/login" className="login-boton registro-volver">
          <ArrowLeft size={18} aria-hidden="true" /> Ir a iniciar sesión
        </Link>
      </div>
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < MINIMO_CONTRASENA) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      setIntentos((n) => n + 1);
      return;
    }
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      setIntentos((n) => n + 1);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ inviteToken: token, password, phone })
      });
      const data = (await response.json()) as { message?: string; ok?: boolean };
      if (!response.ok) {
        setError(data.message ?? "No se pudo activar tu cuenta.");
        setIntentos((n) => n + 1);
        return;
      }
      setActivated(true);
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
      setIntentos((n) => n + 1);
    } finally {
      setLoading(false);
    }
  }

  if (activated) {
    return (
      <div className="registro-listo">
        <svg className="registro-sello" viewBox="0 0 88 88" aria-hidden="true">
          <circle cx="44" cy="44" r="40" />
          <path d="M27 45.5 39 57 61 33" />
        </svg>

        <h1 id="registro-titulo" ref={tituloListo} tabIndex={-1}>¡Cuenta activada!</h1>
        <p className="registro-listo-texto">
          Tu acceso para <strong>{invitacion.email}</strong> ({invitacion.roleName}) ya está listo. Inicia sesión con tu correo y la contraseña que acabas de definir.
        </p>

        <Link href="/login" className="login-boton registro-volver" style={{ marginTop: 24 }}>
          Entrar a BAM NEXUS <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="login-encabezado">
        <span className="login-escudo"><UserCheck size={22} aria-hidden="true" /></span>
        <span className="login-etiqueta">INVITACIÓN PERSONAL · BAM</span>
        <h1 id="registro-titulo">Activa tu<br /><span>acceso.</span></h1>
        <p>Un administrador de BAM te invitó a <strong>BAM NEXUS</strong> con el rol <strong>{invitacion.roleName}</strong>.</p>
      </div>

      <form className="login-formulario registro-formulario" aria-busy={loading} onSubmit={(e) => { void onSubmit(e); }}>
        {error ? (
          <div key={intentos} id="registro-error" role="alert" className="login-aviso login-aviso--error">
            <AlertCircle size={18} aria-hidden="true" />
            {error}
          </div>
        ) : null}

        <div className="login-campo">
          <label htmlFor="inv-name">Nombre</label>
          <div className="login-campo-caja">
            <input id="inv-name" type="text" readOnly value={invitacion.displayName} className="login-entrada" style={{ opacity: 0.85 }} />
            <User size={18} className="login-campo-icono" aria-hidden="true" />
          </div>
        </div>

        <div className="login-campo">
          <label htmlFor="inv-email">Correo asignado</label>
          <div className="login-campo-caja">
            <input id="inv-email" type="email" readOnly value={invitacion.email} className="login-entrada" style={{ opacity: 0.85 }} />
            <Mail size={18} className="login-campo-icono" aria-hidden="true" />
          </div>
        </div>

        {invitacion.companyName ? (
          <div className="login-campo">
            <label htmlFor="inv-company">Empresa / marca</label>
            <div className="login-campo-caja">
              <input id="inv-company" type="text" readOnly value={invitacion.companyName} className="login-entrada" style={{ opacity: 0.85 }} />
              <Building2 size={18} className="login-campo-icono" aria-hidden="true" />
            </div>
          </div>
        ) : null}

        <div className="login-campo">
          <label htmlFor="phone">Teléfono <span className="registro-opcional">(opcional)</span></label>
          <div className="login-campo-caja">
            <input
              id="phone" name="phone" type="tel" inputMode="tel" maxLength={20}
              value={phone} onChange={(e) => setPhone(e.target.value)}
              placeholder="33 1122 3344" className="login-entrada"
            />
            <Phone size={18} className="login-campo-icono" aria-hidden="true" />
          </div>
        </div>

        <div className="login-campo">
          <label htmlFor="password">Crea tu contraseña</label>
          <div className="login-campo-caja">
            <input
              id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={MINIMO_CONTRASENA}
              value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres" className="login-entrada"
            />
            <Lock size={18} className="login-campo-icono" aria-hidden="true" />
            <button
              type="button" className="login-ver-clave" onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <p className="registro-pista" data-ok={password.length >= MINIMO_CONTRASENA}>
            <Check size={14} aria-hidden="true" /> Al menos {MINIMO_CONTRASENA} caracteres
          </p>
        </div>

        <div className="login-campo">
          <label htmlFor="confirmPassword">Confirma tu contraseña</label>
          <div className="login-campo-caja">
            <input
              id="confirmPassword" name="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={MINIMO_CONTRASENA}
              value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repite tu contraseña" className="login-entrada"
            />
            <Lock size={18} className="login-campo-icono" aria-hidden="true" />
          </div>
        </div>

        <div className="login-acepto">
          <span className="login-acepto-casilla">
            <input type="checkbox" id="invite-terms" required />
            <span aria-hidden="true"><Check size={15} strokeWidth={3.5} /></span>
          </span>
          <label htmlFor="invite-terms">
            Acepto los <Link href="/terminos">Términos de Uso</Link> y la <Link href="/privacidad">Política de Privacidad</Link> de BAM NEXUS.
          </label>
        </div>

        <button className="login-boton" type="submit" disabled={loading}>
          {loading ? (
            <><Loader2 className="login-girando" size={20} aria-hidden="true" /> Activando cuenta…</>
          ) : (
            <>Activar mi cuenta <ArrowRight className="login-boton-flecha" size={20} aria-hidden="true" /></>
          )}
        </button>
      </form>
    </>
  );
}
