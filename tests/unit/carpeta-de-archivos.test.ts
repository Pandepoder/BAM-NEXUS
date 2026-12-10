import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Los archivos subidos (entregables, fotos, documentos) caen en el volumen persistente de producción.
 *
 * Hasta el 2026-12-08, docker-compose.yml montaba el volumen `tonala_os_uploads` en /app/public/uploads,
 * pero la aplicación nunca escribió ahí: /api/upload guarda en `process.cwd()/public/uploads` y el
 * server.js de Next (salida standalone) hace `process.chdir(__dirname)` al arrancar, así que en la imagen
 * cwd es /app/apps/web. Todo lo subido vivía dentro del contenedor y se perdía en cada despliegue.
 *
 * Esta prueba recompone la carpeta real a partir de lo que dicen el Dockerfile (WORKDIR y CMD de la
 * última etapa), el server.js que genera Next y las dos rutas, y exige que el volumen apunte ahí.
 */

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const leer = (relativo: string) => fs.readFileSync(path.join(raiz, relativo), "utf8");
const EXPRESION_DE_LA_CARPETA = 'path.join(process.cwd(), "public", "uploads")';

/** Carpeta del server.js que arranca la imagen: WORKDIR y CMD de la última etapa del Dockerfile. */
function carpetaDelServidorEnLaImagen(): string {
  const etapas = leer("Dockerfile").split(/^FROM /m);
  const ultima = etapas[etapas.length - 1] ?? "";
  const workdir = [...ultima.matchAll(/^WORKDIR\s+(\S+)/gm)].map((m) => m[1]).pop();
  const cmd = /^CMD\s+(\[.*\])\s*$/m.exec(ultima)?.[1];
  if (!workdir || !cmd) throw new Error("La última etapa del Dockerfile debe tener WORKDIR y CMD en forma de lista");
  const servidor = (JSON.parse(cmd) as string[]).find((parte) => parte.endsWith("server.js"));
  if (!servidor) throw new Error("El CMD del Dockerfile ya no arranca un server.js: revisa esta prueba");
  return path.posix.join(workdir, path.posix.dirname(servidor));
}

describe("carpeta de los archivos subidos en producción", () => {
  it("las rutas que guardan y entregan archivos usan la misma carpeta, relativa a cwd", () => {
    for (const ruta of ["apps/web/app/api/upload/route.ts", "apps/web/app/api/uploads/[filename]/route.ts"]) {
      expect(leer(ruta), ruta).toContain(EXPRESION_DE_LA_CARPETA);
    }
  });

  it("el server.js que genera Next cambia cwd a su propia carpeta", () => {
    const requerirDesdeWeb = createRequire(path.join(raiz, "apps/web/package.json"));
    const plantilla = fs.readFileSync(requerirDesdeWeb.resolve("next/dist/build/utils.js"), "utf8");
    expect(plantilla).toContain("process.chdir(__dirname)");
  });

  it("docker-compose monta el volumen de archivos donde la aplicación escribe", () => {
    const destino = /^\s*-\s*tonala_os_uploads:(\S+)\s*$/m.exec(leer("docker-compose.yml"))?.[1];
    expect(destino).toBe(path.posix.join(carpetaDelServidorEnLaImagen(), "public", "uploads"));
  });
});
