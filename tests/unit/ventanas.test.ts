import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Toda ventana del panel se anuncia como ventana y guarda el foco del teclado.
 *
 * El QA de diseño (docs/auditoria-ux/fase-7) encontró 14 ventanas de las que Tab se salía a la pantalla de
 * atrás; varias no cerraban con Escape. Aquí se busca cada capa a pantalla completa (`fixed inset-0 z-[110]`
 * o el cajón del teléfono) y se exige, antes de la siguiente, `role="dialog"` y `<GuardaFoco`.
 *
 * También: adjuntar un archivo o abrir una foto solo se podía con el ratón, porque eran `<div onClick>`.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CARPETAS = ["apps/web/app", "apps/web/src", "packages/ui"];
const CAPA = /<div\s+(?:className="(?=[^"]*(?:fixed[^"]*inset-0|mobile-drawer-overlay))(?=[^"]*(?:z-\[110\]|mobile-drawer-overlay))|onClick=\{[^}]*\}\s+style=\{\{\s*position: "fixed",\s*inset: 0)/g;

function pantallas(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === "node_modules" || e.name.startsWith(".next")) return [];
    const ruta = path.join(dir, e.name);
    return e.isDirectory() ? pantallas(ruta) : e.name.endsWith(".tsx") ? [ruta] : [];
  });
}

const archivos = CARPETAS.flatMap((c) => pantallas(path.join(raiz, c)));
const ventanas = archivos.flatMap((archivo) => {
  const codigo = fs.readFileSync(archivo, "utf8");
  const inicios = [...codigo.matchAll(CAPA)].map((m) => m.index);
  return inicios.map((desde, i) => ({
    donde: `${path.relative(raiz, archivo).replaceAll("\\", "/")}:${codigo.slice(0, desde).split("\n").length}`,
    trozo: codigo.slice(desde, inicios[i + 1])
  }));
});

describe("ventanas: el teclado no se escapa", () => {
  it("encuentra las ventanas que hay", () => {
    expect(ventanas.length).toBeGreaterThanOrEqual(16);
  });

  it.each(ventanas)("$donde se anuncia y guarda el foco", ({ trozo }) => {
    expect(trozo).toContain('role="dialog"');
    expect(trozo).toContain('aria-modal="true"');
    expect(trozo).toContain("<GuardaFoco");
  });
});

/** Etiquetas que ya se enfocan solas, o donde el clic solo acompaña al de un campo de dentro. */
const YA_SE_ENFOCAN = new Set(["button", "a", "input", "select", "textarea", "label", "summary", "option", "form", "dialog"]);

function soloConRaton(archivo: string): string[] {
  const fuente = ts.createSourceFile(archivo, fs.readFileSync(archivo, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const hallazgos: string[] = [];
  const mirar = (nodo: ts.Node) => {
    if ((ts.isJsxOpeningElement(nodo) || ts.isJsxSelfClosingElement(nodo)) && /^[a-z]/.test(nodo.tagName.getText()) && !YA_SE_ENFOCAN.has(nodo.tagName.getText())) {
      const texto = new Map(nodo.attributes.properties.filter(ts.isJsxAttribute).map((a) => [a.name.getText(), a.initializer?.getText() ?? ""]));
      const clic = texto.get("onClick");
      // El fondo de una ventana se cierra también con Escape, y frenar un clic no es una acción.
      const fondo = /inset-0|overlay/.test(texto.get("className") ?? "") || /position: "fixed",\s*inset: 0/.test(texto.get("style") ?? "");
      if (clic && !texto.has("onKeyDown") && !clic.includes("stopPropagation") && !fondo) {
        hallazgos.push(`${path.relative(raiz, archivo).replaceAll("\\", "/")}:${fuente.getLineAndCharacterOfPosition(nodo.getStart()).line + 1} <${nodo.tagName.getText()}>`);
      }
    }
    ts.forEachChild(nodo, mirar);
  };
  mirar(fuente);
  return hallazgos;
}

describe("lo que se toca también se usa con el teclado", () => {
  it("ningún elemento con clic queda fuera del Tab", () => {
    expect(archivos.flatMap(soloConRaton)).toEqual([]);
  });
});
