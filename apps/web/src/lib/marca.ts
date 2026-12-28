/**
 * Identidad oficial de BAM / CRM-BAM en un solo lugar.
 *
 * Basada en el BAM Identity Book (diciembre de 2026):
 * - En las pantallas de Nexus va la firma «Bam» con la llama (`/brand/bam-firma-*.svg`, en arena sobre oscuro o en rojo sobre claro)
 * - Lema: «Existimos para servir, creamos para vivir», escrito en Century Gothic
 * - Paleta: #0C3148 (azul noche), #D72828 (rojo fuego), #F07F12 (naranja brasa), #FBBF48 (amarillo llama), #EAE2B7 (crema papel)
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
  /** La firma: llama, plumilla y «Bam». En arena sobre oscuro; en rojo sobre claro. */
  monograma: { blanco: "/brand/bam-firma-arena.svg", color: "/brand/bam-firma-rojo.svg" },
  /** La misma firma en dos capas, para que en la pantalla de carga arda el fuego y no se muevan las letras. */
  firmaEnCapas: { fuego: "/brand/bam-firma-fuego.svg", letras: "/brand/bam-firma-letras.svg" },
  /** Las tres capas del muro de llamas de la entrada (`entrada.css`). */
  muroDeFuego: ["/brand/bam-muro-rojo.svg", "/brand/bam-muro-naranja.svg", "/brand/bam-muro-dorado.svg"],
  /** Logotipo completo (isotipo + wordmark BAM + barra). */
  logoCompleto: { blanco: "/brand/bam-logo-blanco.svg", color: "/brand/bam-logo-rojo.svg" }
} as const;

/** El lema en una sola línea de texto (lectores de pantalla y metadatos). */
export const ESLOGAN_EN_TEXTO = MARCA.lema;

export const ESLOGAN_ES_LARGO = ESLOGAN_EN_TEXTO.length > 20;
