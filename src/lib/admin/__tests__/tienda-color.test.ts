import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ATRIBUTO_MODULO, CLASE_MODULO_TIENDA, NOMBRE_TIENDA, VALOR_MODULO_TIENDA } from "@/lib/admin/tienda";

/**
 * AIR SHOP — EL COLOR DEL MÓDULO (10-dic-2026). Pedido del cliente: «hacer el
 * módulo con otro color para dar a entender que eso de la tienda solo es de
 * la tienda».
 *
 * Cómo se resolvió (y lo que aquí se congela):
 *  1. La paleta de marca de Tailwind APUNTA a variables (`--color-brand-N:
 *     var(--brand-N)`); el rojo de siempre vive en `:root`, con los MISMOS
 *     diez hex. Fuera del módulo no cambia nada.
 *  2. UN solo bloque re-declara esas variables (y los tokens de acento) en
 *     violeta, con dos puertas: la clase del marco y, para los diálogos y
 *     menús que viven en portales fuera del marco, un atributo en <html>.
 *  3. Ningún componente escribe el violeta ni el nombre de la tienda a mano.
 *
 * El runner no tiene DOM: todo se lee del FUENTE.
 */
const RAIZ = process.cwd();
const leer = (rel: string) => readFileSync(path.join(RAIZ, rel), "utf8");
const css = leer("src/app/globals.css");

/** El bloque `selector { … }` (a columna 0) y sus declaraciones. */
function bloque(selector: string): string {
  const escapado = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = css.match(new RegExp(`(^|\\n)${escapado} \\{([\\s\\S]*?)\\n\\}`));
  expect(m, selector).not.toBeNull();
  return m![2];
}

function token(b: string, nombre: string): string {
  const m = b.match(new RegExp(`--${nombre}:\\s*([^;]+);`));
  expect(m, nombre).not.toBeNull();
  return m![1].trim();
}

/** Todas las variables que DECLARA un bloque, en orden. */
const declaradas = (b: string) => [...b.matchAll(/(?:^|\n)\s*--([a-z0-9-]+):/g)].map((m) => m[1]);

const TONOS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900"] as const;

/** El rojo del logo: los diez hex que el panel ha tenido siempre. */
const ROJO: Record<(typeof TONOS)[number], string> = {
  "50": "#fef2f2",
  "100": "#fee2e2",
  "200": "#fecaca",
  "300": "#fca5a5",
  "400": "#f87171",
  "500": "#e63946",
  "600": "#dc2626",
  "700": "#b91c1c",
  "800": "#991b1b",
  "900": "#7f1d1d",
};

/** El violeta de Air Shop. */
const VIOLETA: Record<(typeof TONOS)[number], string> = {
  "50": "#f5f3ff",
  "100": "#ede9fe",
  "200": "#ddd6fe",
  "300": "#c4b5fd",
  "400": "#a78bfa",
  "500": "#8b5cf6",
  "600": "#854ef2",
  "700": "#6d28d9",
  "800": "#5b21b6",
  "900": "#4c1d95",
};

const SELECTOR_TIENDA = `.${CLASE_MODULO_TIENDA},\nhtml[${ATRIBUTO_MODULO}="${VALOR_MODULO_TIENDA}"] [data-base-ui-portal]`;

describe("el resto del panel NO cambia: el rojo de siempre, ahora detrás de variables", () => {
  it("la paleta de Tailwind apunta a `--brand-N` (dentro de `@theme inline`), sin ningún hex incrustado", () => {
    const i = css.indexOf("@theme inline {");
    expect(i).toBeGreaterThan(-1);
    const tema = css.slice(i, css.indexOf("\n}", i));
    for (const t of TONOS) {
      expect(tema, t).toMatch(new RegExp(`--color-brand-${t}:\\s+var\\(--brand-${t}\\);`));
    }
    expect(tema).not.toMatch(/--color-brand-\d+:\s*#/);
  });

  it("`:root` conserva los MISMOS diez hex del rojo del logo", () => {
    const raiz = bloque(":root");
    for (const t of TONOS) expect(token(raiz, `brand-${t}`), t).toBe(ROJO[t]);
  });

  it("los temas no re-declaran la paleta: el rojo vale en claro, en oscuro y en la zona clara", () => {
    for (const tema of [".dark", ".dark .zona-clara"]) {
      expect(declaradas(bloque(tema)).filter((v) => v.startsWith("brand-")), tema).toEqual([]);
    }
  });

  it("los acentos por defecto siguen siendo los rojos de siempre", () => {
    expect(token(bloque(":root"), "primary")).toBe("#dc2626");
    expect(token(bloque(":root"), "ring")).toBe("#e63946");
    const oscuro = bloque(".dark");
    expect(token(oscuro, "primary")).toBe("#e63946");
    expect(token(oscuro, "ring")).toBe("#e63946");
    expect(token(oscuro, "sidebar-primary")).toBe("#e63946");
    expect(token(oscuro, "sidebar-ring")).toBe("#e63946");
  });

  it("el CSS a mano usa `--brand-N` y no `--color-brand-N` (esa se resuelve una vez en :root y llegaría roja al módulo)", () => {
    const fuera = css.slice(css.indexOf("\n}", css.indexOf("@theme inline {")));
    expect(fuera).not.toMatch(/var\(--color-brand-\d+\)/);
    expect(fuera).toContain("background: var(--brand-500);");
    expect(fuera).toContain("outline: 2px solid var(--brand-500);");
  });
});

describe("el ámbito de Air Shop: UN bloque, dos puertas", () => {
  const tienda = bloque(SELECTOR_TIENDA);

  it("el selector se arma con los nombres de la identidad: la clase del marco y el atributo de <html> para los portales", () => {
    expect(SELECTOR_TIENDA).toBe('.modulo-tienda,\nhtml[data-modulo="tienda"] [data-base-ui-portal]');
    expect(css.split(`${SELECTOR_TIENDA} {`).length - 1).toBe(1);
  });

  it("re-declara la paleta completa en violeta", () => {
    for (const t of TONOS) expect(token(tienda, `brand-${t}`), t).toBe(VIOLETA[t]);
  });

  it("y SOLO los tokens de acento: ni fondos, ni textos, ni bordes, ni el rojo de peligro", () => {
    expect(declaradas(tienda)).toEqual([
      ...TONOS.map((t) => `brand-${t}`),
      "primary",
      "primary-foreground",
      "ring",
      "fila-activa",
      "fila-activa-marca",
      "sidebar-primary",
      "sidebar-ring",
    ]);
    expect(token(tienda, "primary")).toBe(VIOLETA["600"]);
    expect(token(tienda, "primary-foreground")).toBe("#ffffff");
    expect(token(tienda, "ring")).toBe(VIOLETA["400"]);
    expect(token(tienda, "sidebar-primary")).toBe(VIOLETA["600"]);
    expect(token(tienda, "sidebar-ring")).toBe(VIOLETA["400"]);
  });

  it("la fila activa de las tablas se re-declara AQUÍ (un `var()` se resuelve donde se declara: heredada seguiría roja)", () => {
    expect(token(tienda, "fila-activa")).toBe("color-mix(in srgb, var(--ring) 14%, transparent)");
    expect(token(tienda, "fila-activa-marca")).toBe("var(--ring)");
    // El mismo porcentaje del tema oscuro (el admin siempre es oscuro).
    expect(token(tienda, "fila-activa")).toBe(token(bloque(".dark"), "fila-activa"));
  });

  it("va DESPUÉS de los temas y fuera de toda capa; nadie más declara `--brand-*`", () => {
    const pos = css.indexOf(`${SELECTOR_TIENDA} {`);
    expect(pos).toBeGreaterThan(css.indexOf("\n.dark .zona-clara {"));
    expect(pos).toBeLessThan(css.indexOf("@layer base {"));
    const declaraciones = [...css.matchAll(/(?:^|\n)\s*--brand-(\d+):/g)];
    // Diez en :root + diez en el ámbito de la tienda.
    expect(declaraciones).toHaveLength(20);
  });

  it("los portales de Base UI siguen llevando `data-base-ui-portal` (si la librería lo renombra, los diálogos del módulo saldrían rojos)", () => {
    const base = "node_modules/@base-ui/react/esm/floating-ui-react";
    expect(leer(`${base}/utils/createAttribute.js`)).toContain("return `data-base-ui-${name}`;");
    expect(leer(`${base}/components/FloatingPortal.js`)).toContain("createAttribute('portal')");
  });
});

// ---------------------------------------------------------------------------
// Contraste (WCAG) del violeta sobre el tema oscuro, con los tokens FINALES.
// Mismas cuentas que `filas-activas-cableado.test.ts`.
// ---------------------------------------------------------------------------

type Rgb = [number, number, number];

function hex(valor: string): Rgb {
  const m = valor.match(/^#([0-9a-f]{6})$/i);
  expect(m, valor).not.toBeNull();
  const n = parseInt(m![1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const encima = (fondo: Rgb, color: Rgb, a: number) => fondo.map((f, i) => f + a * (color[i] - f)) as Rgb;

function luminancia([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contraste(a: Rgb, b: Rgb): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe("contraste del violeta sobre el tema oscuro del panel", () => {
  const oscuro = bloque(".dark");
  const card = hex(token(oscuro, "card"));
  const fondo = hex(token(oscuro, "background"));
  const muted = hex(token(oscuro, "muted"));
  const blanco = hex("#ffffff");
  const v = (t: (typeof TONOS)[number]) => hex(VIOLETA[t]);
  const r = (t: (typeof TONOS)[number]) => hex(ROJO[t]);

  it("botón principal (600) con texto blanco: ≥ 4.5:1, y no peor que el rojo 600 de siempre", () => {
    expect(contraste(v("600"), blanco)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(v("600"), blanco)).toBeGreaterThanOrEqual(contraste(r("600"), blanco) - 0.05);
  });

  it("el botón (600) se distingue de la card y del fondo: ≥ 3:1, como el rojo", () => {
    expect(contraste(v("600"), card)).toBeGreaterThanOrEqual(3);
    expect(contraste(v("600"), fondo)).toBeGreaterThanOrEqual(3);
    expect(contraste(v("600"), card)).toBeGreaterThanOrEqual(contraste(r("600"), card) - 0.05);
  });

  it("los textos de acento (400 del título del grupo, 300 del nombre en la banda) se leen: ≥ 4.5:1", () => {
    expect(contraste(v("400"), card)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(v("400"), fondo)).toBeGreaterThanOrEqual(4.5);
    // La banda es `bg-brand-600/10` sobre el fondo o sobre una card.
    expect(contraste(v("300"), encima(fondo, v("600"), 0.1))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(v("300"), encima(card, v("600"), 0.1))).toBeGreaterThanOrEqual(4.5);
  });

  it("la marca de la fila activa (--ring = 400): ≥ 3:1 contra la card, la fila activa y la vecina con hover", () => {
    const tienda = bloque(SELECTOR_TIENDA);
    const ring = hex(token(tienda, "ring"));
    const tinte = Number(token(tienda, "fila-activa").match(/var\(--ring\) (\d+)%/)![1]) / 100;
    expect(contraste(ring, card)).toBeGreaterThanOrEqual(3);
    expect(contraste(ring, encima(card, ring, tinte))).toBeGreaterThanOrEqual(3);
    expect(contraste(ring, encima(card, muted, 0.5))).toBeGreaterThanOrEqual(3);
    expect(contraste(ring, encima(card, muted, 0.4))).toBeGreaterThanOrEqual(3);
  });
});

// ---------------------------------------------------------------------------
// Nadie escribe el nombre ni el color a mano.
// ---------------------------------------------------------------------------

/** Quita los comentarios (conserva los saltos de línea para ubicar el renglón). */
function sinComentarios(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
}

/** Todo el fuente que NO es prueba ni fixture. */
function* fuentes(dir: string): Generator<string> {
  for (const f of readdirSync(path.join(RAIZ, dir))) {
    const rel = `${dir}/${f}`;
    if (statSync(path.join(RAIZ, rel)).isDirectory()) {
      if (f === "__tests__" || f === "__fixtures__") continue;
      yield* fuentes(rel);
    } else if (/\.(ts|tsx|css)$/.test(f) && !/\.test\.tsx?$/.test(f)) {
      yield rel;
    }
  }
}

const TODO = [...fuentes("src")].map((rel) => ({ rel, codigo: sinComentarios(leer(rel)) }));

/** Los renglones de código (sin comentarios) donde aparece `re`, como `archivo:línea`. */
function apariciones(re: RegExp, salvo: readonly string[] = []): string[] {
  const out: string[] = [];
  for (const { rel, codigo } of TODO) {
    if (salvo.includes(rel)) continue;
    codigo.split("\n").forEach((linea, i) => {
      if (re.test(linea)) out.push(`${rel}:${i + 1}`);
    });
  }
  return out;
}

describe("identidad única: el nombre y el color se escriben UNA vez", () => {
  it("el recorrido ve el fuente del panel (si esto falla, las pruebas de abajo no vigilan nada)", () => {
    expect(TODO.length).toBeGreaterThan(300);
    expect(TODO.some((f) => f.rel === "src/lib/admin/tienda.ts")).toBe(true);
    expect(TODO.some((f) => f.rel === "src/app/globals.css")).toBe(true);
  });

  it(`«${NOMBRE_TIENDA}» solo se escribe en lib/admin/tienda.ts: los demás lo importan`, () => {
    expect(NOMBRE_TIENDA).toBe("Air Shop");
    expect(apariciones(/Air ?Shop/i, ["src/lib/admin/tienda.ts"])).toEqual([]);
    expect(apariciones(/Air Shop/).filter((a) => a.startsWith("src/lib/admin/tienda.ts"))).toHaveLength(1);
  });

  it("los nombres viejos ya no se pintan: «Compras de la tienda» y «Mover a la tienda»", () => {
    expect(apariciones(/Compras de la tienda|Mover a la tienda/)).toEqual([]);
  });

  it("la clase y el atributo del ámbito solo viven en la identidad y en globals.css", () => {
    expect(apariciones(/modulo-tienda/, ["src/lib/admin/tienda.ts", "src/app/globals.css"])).toEqual([]);
    expect(apariciones(/data-modulo/, ["src/lib/admin/tienda.ts", "src/app/globals.css"])).toEqual([]);
  });

  it("el violeta de la tienda (600 propio) solo se escribe en globals.css", () => {
    expect(apariciones(/#854ef2/i, ["src/app/globals.css"])).toEqual([]);
  });

  it("las piezas del módulo no fijan colores de acento: usan `brand-*`/`primary` y el ámbito los vuelve violetas", () => {
    const delModulo = TODO.filter(
      (f) =>
        f.rel.startsWith("src/components/admin/tienda/") ||
        f.rel === "src/app/admin/inventory/layout.tsx" ||
        /^src\/app\/admin\/inventory\/(balance|ventas|gastos|bancos)\//.test(f.rel) ||
        f.rel === "src/lib/admin/tienda.ts" ||
        f.rel === "src/lib/admin/tienda-dinero.ts" ||
        f.rel === "src/lib/admin/tienda-gastos.ts",
    );
    expect(delModulo.length).toBeGreaterThanOrEqual(15);
    for (const { rel, codigo } of delModulo) {
      expect(codigo, rel).not.toMatch(/\b(violet|purple|fuchsia|indigo)-\d/);
      expect(codigo, rel).not.toMatch(/#[0-9a-fA-F]{6}\b/);
      // Ni el rojo fijo de Tailwind como acento (el de error es `destructive`/`red-*` de estado, no de marca).
      expect(codigo, rel).not.toMatch(/\b(bg|border|ring)-red-\d/);
    }
  });

  it("el menú y el marco ponen el ámbito con la constante (ninguna clase a mano)", () => {
    for (const rel of ["src/components/admin/sidebar-nav.tsx", "src/app/admin/page.tsx", "src/app/admin/inventory/layout.tsx"]) {
      expect(leer(rel), rel).toContain("CLASE_MODULO_TIENDA");
    }
  });
});
