/**
 * Identidad oficial de BAM / CRM-BAM en un solo lugar.
 *
 * Basada en el manual de marca (`ROUGH LOGO LEMA HEX.pdf`):
 * - Isologotipo: flama + plumilla + BAM (`/brand/bam-logo-*.svg`, `/brand/bam-isotipo-*.svg`)
 * - Lema: «Existimos para servir, creamos para vivir» (`/brand/bam-lema-oscuro.svg`)
 * - Paleta HEX: #0C3148 (petróleo), #D72828 (rojo BAM), #F07F12 (naranja), #FBBF48 (dorado), #EAE2B7 (arena)
 */
export const MARCA = {
  /** Nombre del sistema (pestaña, barra lateral, metadatos). */
  sistema: "BAM NEXUS",
  descriptor: "Pedidos, equipo y clientes en un solo lugar",
  /** Quien firma las pantallas de acceso y pies de página. */
  firma: "BAM",
  /**
   * El lema oficial en sus partes de texto (respaldo y lectores de pantalla).
   */
  eslogan: { inicio: "Existimos para servir,", suave: "creamos para", acento: "vivir.", comillas: false },
  lema: "Existimos para servir, creamos para vivir",
  referente: {
    nombre: "BAM",
    corto: "BAM",
    nombrePila: "BAM",
    cargo: "Servicios Digitales" as string | null
  },
  primeraPersona: false,
  redes: {
    instagram: null as string | null,
    facebook: null as string | null,
    youtube: null as string | null,
    tiktok: null as string | null,
    x: null as string | null,
    threads: null as string | null,
    whatsapp: null as string | null
  },
  retrato: null as string | null,
  retratoSinFondo: null as string | null,
  reel: null as { src: string; poster: string } | null,
  /** Isotipo (flama + plumilla) para barras compactas y cortinas de carga. */
  monograma: { blanco: "/brand/bam-isotipo-blanco.svg", color: "/brand/bam-isotipo-rojo.svg" },
  /** Logotipo completo (isotipo + wordmark BAM + barra). */
  logoCompleto: { blanco: "/brand/bam-logo-blanco.svg", color: "/brand/bam-logo-rojo.svg" },
  /** Lema oficial en curvas vectoriales para fondo oscuro #0C3148 (AAA). */
  lemaSvg: "/brand/bam-lema-oscuro.svg"
} as const;

/** El lema en una sola línea de texto (lectores de pantalla y metadatos). */
export const ESLOGAN_EN_TEXTO = MARCA.lema;

export const ESLOGAN_ES_LARGO = ESLOGAN_EN_TEXTO.length > 20;
