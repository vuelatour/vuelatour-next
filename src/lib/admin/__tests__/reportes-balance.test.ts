/**
 * Card «Balance mensual» de `/admin/reportes` (6-oct-2026, API 0.0.64; desde
 * el 23-oct-2026 SIN la opción «Balance general»). Pedido del cliente del
 * 23-oct: «eliminar porfis esta opción de balance general (este era un
 * balance abreviado en donde no aparecían los costos individuales de cada
 * vuelo) pero ya no se necesita». El API sigue aceptando `modo=general`; el
 * panel ya no lo ofrece y la vista redirige el enlace viejo al mensual.
 *
 * Se custodia:
 *  1. los textos (título, la línea del libro, nota y etiqueta: copia del
 *     contrato) y que el general YA NO se ofrece;
 *  2. archivo y parámetros del botón: la ruta, `modo=mensual` y el periodo
 *     de la página;
 *  3. la paridad de los modos y de la ruta con el API (si el repo hermano
 *     está al lado): lo que el panel ofrece lo acepta el API;
 *  4. el cableado de la página: un botón, todo sale del helper y ni el
 *     título viejo ni el general se pintan.
 *
 * Desde el 12-oct-2026 («los balances a un clic») además: el hero de
 * balances va ANTES del cierre, los aviones llegan a la grilla ORDENADOS, un
 * catálogo que no cargó se DICE (nunca «sin aviones»/«sin vuelos»), y los
 * balances solo se OFRECEN a quien puede abrirlos (ADMIN y ANALISTA, como el
 * API); sin `/me` se ofrece todo.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MODOS_BALANCE_VUELATOUR,
  MODO_BALANCE_RETIRADO,
  NOTA_BALANCE_VUELATOUR,
  RUTA_BALANCE_VUELATOUR,
  TITULO_CARD_BALANCE_VUELATOUR,
  TITULO_DETALLE_LIBROS,
  archivoBalanceVuelaTour,
  esModoBalanceRetirado,
  librosBalanceVuelaTour,
  lineaDescripcionBalance,
} from "../reportes-balance";
import { TEXTO_BALANCES_SIN_PERMISO, textoPeriodoVista } from "../balance-vista";
import {
  DESCRIPCION_BALANCE_POR_AVION_SOLO_CIERRE,
  SUBTITULO_REPORTES,
  SUBTITULO_REPORTES_SIN_BALANCES,
  TEXTO_BALANCES_SOLO_CIERRE,
  muestraSeccionBalances,
  type AvionBalanceItem,
} from "../reportes-ui";
import type { CargaCierres } from "@/lib/api/cierres-server";
import type { CierresRespuesta, MesCierre } from "@/types/cierres";

/** Lo que recibe cada `ExcelExportButton` de la página (testigo). */
interface PropsBotonExcel {
  path: string;
  filename: string;
  label?: string;
  query?: Record<string, string | undefined>;
}
const botonesExcel: PropsBotonExcel[] = [];

/** Lo que recibe la grilla de aviones (testigo). */
interface PropsPicker {
  aircraft: AvionBalanceItem[];
  disponibles?: boolean;
  desde: string;
  hasta: string;
  rol?: string | null;
  mesCierre?: MesCierre | null;
  periodo?: { mes: string; enCurso: boolean } | null;
  modoCierre?: "POR_AVION" | "GLOBAL";
}
const pickerProps: PropsPicker[] = [];

/** Lo que recibe el selector de vuelo (testigo). */
interface PropsVuelos {
  flights: unknown[];
  fallo?: boolean;
}
const vueloProps: PropsVuelos[] = [];

/** Septiembre 2026 PARCIAL (3 de 7 cerrados) tal como lo normaliza `getCierres` (API 0.0.104). */
const SEP_PARCIAL: MesCierre = {
  periodo: "2026-09",
  estado: "PARCIAL",
  cerrado_at: null,
  cerrado_por: null,
  reabierto_at: null,
  reabierto_por: null,
  reabierto_motivo: null,
  version: 0,
  puede_cerrar: true,
  motivo_no_cerrable: null,
  totales: null,
  aviones_activos: 7,
  aviones_cerrados: 3,
};
const CIERRES_POR_AVION: CargaCierres<CierresRespuesta> = {
  estado: "ok",
  datos: { disponible: true, por_avion: true, inicio_oficial: "2026-09-01", mes_en_curso: "2026-10", meses: [SEP_PARCIAL], siguiente_a_cerrar: "2026-09" },
};

/** Respuestas del API, reemplazables por prueba (se restauran en `afterEach`). */
const api = {
  aviones: async (): Promise<{ data: unknown[]; count: number }> => ({ data: [], count: 0 }),
  vuelos: async (): Promise<{ data: unknown[]; count: number }> => ({ data: [], count: 0 }),
  me: async (): Promise<{ rol: string }> => ({ rol: "ADMIN" }),
  cierres: async (): Promise<CargaCierres<CierresRespuesta>> => CIERRES_POR_AVION,
};
const apiDefault = { ...api };

// La página real descarga con la sesión del navegador y lee el API: aquí
// solo se registra con qué se pintó cada botón y lo demás se apaga.
vi.mock("@/components/admin/excel-export-button", () => ({
  ExcelExportButton: (p: PropsBotonExcel) => {
    botonesExcel.push(p);
    return null;
  },
}));
vi.mock("@/components/admin/profit-sharing/period-selector", () => ({
  PeriodSelector: () => null,
}));
vi.mock("@/components/admin/profit-sharing/mes-reporte-select", () => ({
  CierreRepartoSection: () => null,
}));
vi.mock("@/components/admin/flights/flight-report-picker", () => ({
  FlightReportPicker: (p: PropsVuelos) => {
    vueloProps.push(p);
    return null;
  },
}));
vi.mock("@/components/admin/reportes/aircraft-balance-picker", () => ({
  AircraftBalancePicker: (p: PropsPicker) => {
    pickerProps.push(p);
    return null;
  },
}));
vi.mock("@/components/admin/reportes/pre-cierre-card", () => ({
  PreCierreCard: () => null,
}));
// CIERRE POR AVIÓN (23-oct-2026, API 0.0.104): la página lee `GET /v1/cierres`
// (`getCierres` → `apiServer` → `@/lib/env`) y monta los botones del cierre
// (cliente: server actions, sonner, router). Aquí se simulan.
vi.mock("@/lib/api/cierres-server", () => ({
  getCierres: () => api.cierres(),
}));
vi.mock("@/app/admin/reportes/actions", () => ({
  previaCierreAction: async () => ({ ok: false }),
  cerrarMesAction: async () => ({ ok: false }),
  reabrirMesAction: async () => ({ ok: false }),
}));
vi.mock("sonner", () => ({ toast: Object.assign(() => {}, { error: () => {}, success: () => {} }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }));
vi.mock("@/lib/api/flights-server", () => ({
  listFlights: () => api.vuelos(),
}));
vi.mock("@/lib/api/aircraft", () => ({
  listAircraft: () => api.aviones(),
}));
// IMPRESCINDIBLE: `@/lib/api/me` → `./server` → `@/lib/supabase/server` →
// `@/lib/env`, que LANZA «Missing required env var» al importar.
vi.mock("@/lib/api/me", () => ({
  getMe: () => api.me(),
}));

const { default: ReportesPage } = await import("@/app/admin/reportes/page");

afterEach(() => {
  api.aviones = apiDefault.aviones;
  api.vuelos = apiDefault.vuelos;
  api.me = apiDefault.me;
  api.cierres = apiDefault.cierres;
  vi.restoreAllMocks();
});

/**
 * COPIA del contrato (§4, 23-oct-2026) — si cambia un texto, se cambia aquí y en el helper.
 * 10-dic-2026 (API 0.0.159): la tienda es otro negocio (Air Shop); el libro ya
 * no trae el inventario de bodega ni la utilidad de la tienda y los textos lo dicen.
 */
const CONTRATO = {
  titulo: "Balance mensual",
  ruta: "/v1/aircraft/balance-general.xlsx",
  mensual: {
    etiqueta: "Descargar balance mensual (Excel)",
    linea:
      "Balance mensual: el libro completo de siempre — resumen por avión, hoja de vuelos (reporte de horas) con el desglose de operación, piloto, otros y permiso AFAC, otros movimientos, cobranza, otros gastos de la empresa, repartidos a aviones, balance por avión con sus socios y pendientes de captura. La bodega y la utilidad de la tienda ya no van aquí: Air Shop lleva su propio balance.",
    resumen:
      "El libro de siempre: resumen por avión, vuelos con desglose, cobranza, gastos y socios. La tienda (Air Shop) va aparte.",
  },
  tienda: {
    linea: "Air Shop lleva su propio balance.",
    detalle: "La utilidad, las compras y los gastos de la tienda ya no entran en el balance de VuelaTour.",
    enlace: "Ver el balance de Air Shop",
    ruta: "/admin/inventory/balance",
  },
  nota: "Consolida toda la flota en el periodo elegido arriba; el libro de un solo avión se descarga en «Balance por avión».",
  tituloDetalle: "¿Qué trae cada libro?",
} as const;

/** Lo que se OFRECÍA hasta el 22-oct-2026 y ya no debe pintarse. */
const RETIRADO = {
  tituloViejo: "Balance mensual y balance general",
  etiqueta: "Descargar balance general (Excel)",
  linea:
    "Balance general: el mismo libro con la hoja de vuelos resumida a costo total y costo por hora (sin desglose de operación/piloto/AFAC). Costo por hora = costo total ÷ tiempo volado ÷ tipo de cambio ÷ 1.16 (dólares sin IVA).",
  resumen:
    "El mismo libro con la hoja de vuelos a costo total y costo por hora. En pantalla puede tardar hasta un minuto.",
  notaVieja: "Los dos consolidan toda la flota en el periodo elegido arriba; el libro de un solo avión se descarga en «Balance por avión».",
} as const;

const EXPORTS = [
  "/v1/inventory/items/export",
  "/v1/inventory/movimientos/export",
  "/v1/dashboards/horas-piloto/export",
  "/v1/expenses/export",
];
/** «Horas por piloto» es `@Roles(ADMIN, COORDINADOR)` en el API: a los demás roles no se les ofrece. */
const EXPORTS_SIN_HORAS_PILOTO = EXPORTS.filter((p) => p !== "/v1/dashboards/horas-piloto/export");

describe("textos de la card", () => {
  it("título «Balance mensual» (los viejos eran «Balance mensual y balance general» y «Balance general VuelaTour»)", () => {
    expect(TITULO_CARD_BALANCE_VUELATOUR).toBe(CONTRATO.titulo);
    expect(TITULO_CARD_BALANCE_VUELATOUR).not.toBe(RETIRADO.tituloViejo);
  });

  it("UNA línea (el mensual) y la nota ajustada", () => {
    const libros = librosBalanceVuelaTour("2026-09-01", "2026-09-30");
    expect(libros.map(lineaDescripcionBalance)).toEqual([CONTRATO.mensual.linea]);
    expect(NOTA_BALANCE_VUELATOUR).toBe(CONTRATO.nota);
    expect(NOTA_BALANCE_VUELATOUR).not.toBe(RETIRADO.notaVieja);
  });

  it("el «Balance general» YA NO se ofrece (23-oct-2026): queda solo el mensual de siempre, con su desglose", () => {
    const libros = librosBalanceVuelaTour("2026-09-01", "2026-09-30");
    expect(libros).toHaveLength(1);
    const [mensual] = libros;
    expect(mensual.nombre).toBe("Balance mensual");
    expect(mensual.detalle.startsWith("el libro completo de siempre")).toBe(true);
    expect(mensual.detalle).toContain("operación, piloto, otros y permiso AFAC");
    expect(libros.some((l) => l.nombre === "Balance general" || /general/i.test(l.etiqueta))).toBe(false);
    expect(MODOS_BALANCE_VUELATOUR).toEqual(["mensual"]);
    expect(MODO_BALANCE_RETIRADO).toBe("general");
    // El enlace viejo se reconoce para redirigir (`?modo=` o `?tipo=`).
    for (const v of ["general", "GENERAL", " general "]) expect(esModoBalanceRetirado(v)).toBe(true);
    for (const v of ["mensual", "", "anual", null, undefined]) expect(esModoBalanceRetirado(v)).toBe(false);
  });

  it("etiqueta del botón", () => {
    expect(librosBalanceVuelaTour("2026-09-01", "2026-09-30").map((l) => l.etiqueta)).toEqual([
      CONTRATO.mensual.etiqueta,
    ]);
  });

  it("una línea CORTA para el tile y el título del plegable (12-oct-2026)", () => {
    expect(librosBalanceVuelaTour("2026-09-01", "2026-09-30").map((l) => l.resumen)).toEqual([
      CONTRATO.mensual.resumen,
    ]);
    expect(TITULO_DETALLE_LIBROS).toBe(CONTRATO.tituloDetalle);
  });
});

describe("archivo y parámetros del libro", () => {
  it("la ruta del API; el `modo` viaja SIEMPRE (mensual)", () => {
    expect(RUTA_BALANCE_VUELATOUR).toBe(CONTRATO.ruta);
    const libros = librosBalanceVuelaTour("2026-09-01", "2026-09-30");
    expect(libros.map((l) => [l.modo, l.path, l.query])).toEqual([
      ["mensual", CONTRATO.ruta, { desde: "2026-09-01", hasta: "2026-09-30", modo: "mensual" }],
    ]);
  });

  it("nombre del archivo con el libro y el periodo (el mismo que pone el API)", () => {
    expect(archivoBalanceVuelaTour("mensual", "2026-09-01", "2026-09-30")).toBe(
      "balance-mensual-vuelatour-2026-09-01-a-2026-09-30.xlsx",
    );
    // El API sigue nombrando así el general (no se tocó); el panel ya no lo pide.
    expect(archivoBalanceVuelaTour("general", "2026-10-01", "2026-10-06")).toBe(
      "balance-general-vuelatour-2026-10-01-a-2026-10-06.xlsx",
    );
    expect(librosBalanceVuelaTour("2026-09-01", "2026-09-30").map((l) => l.filename)).toEqual([
      "balance-mensual-vuelatour-2026-09-01-a-2026-09-30.xlsx",
    ]);
  });

  it("cada llamada arma objetos nuevos (mover el periodo no arrastra el anterior)", () => {
    const a = librosBalanceVuelaTour("2026-09-01", "2026-09-30");
    const b = librosBalanceVuelaTour("2026-08-01", "2026-08-31");
    expect(a[0].query).not.toBe(b[0].query);
    expect(a[0].query.desde).toBe("2026-09-01");
    expect(b[0].filename).toBe("balance-mensual-vuelatour-2026-08-01-a-2026-08-31.xlsx");
  });
});

/** Repo hermano del API (solo existe en el workspace local). */
const API = path.resolve(__dirname, "../../../../../vuelatour-api/src");
const leerApi = (rel: string): string | null => {
  const p = path.join(API, rel);
  return existsSync(p) ? readFileSync(p, "utf8") : null;
};

describe("paridad con el API", () => {
  const utilModo = leerApi("modules/aircraft/balance-general-modo.util.ts");
  it.skipIf(!utilModo)("lo que el panel ofrece (mensual) lo acepta el API, que sigue aceptando el general retirado (el enlace viejo no da 400)", () => {
    const bloque = utilModo!.match(/MODOS_BALANCE_GENERAL\s*=\s*\[([\s\S]*?)\]/)?.[1];
    expect(bloque, "no se encontró MODOS_BALANCE_GENERAL en el API").toBeTruthy();
    const modosApi = [...bloque!.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    for (const modo of MODOS_BALANCE_VUELATOUR) expect(modosApi).toContain(modo);
    expect(modosApi).toContain(MODO_BALANCE_RETIRADO);
    expect(modosApi[0]).toBe("mensual");
  });

  const controller = leerApi("modules/aircraft/aircraft.controller.ts");
  it.skipIf(!controller)("la ruta es la del controlador del API (`/v1` + aircraft + balance-general.xlsx)", () => {
    expect(controller).toMatch(/@Controller\(\{\s*path:\s*'aircraft',\s*version:\s*'1'\s*\}\)/);
    expect(controller).toContain("@Get('balance-general.xlsx')");
    expect(RUTA_BALANCE_VUELATOUR).toBe("/v1/aircraft/balance-general.xlsx");
  });
});

/** Texto visible del marcado (sin etiquetas ni entidades básicas). */
function textoVisible(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

async function pintarPagina(sp: { desde?: string; hasta?: string }) {
  botonesExcel.length = 0;
  pickerProps.length = 0;
  vueloProps.length = 0;
  const el = await ReportesPage({ searchParams: Promise.resolve(sp) });
  return textoVisible(renderToStaticMarkup(el));
}

/** Un fallo del API con su `status` (lo que `apiFetch` lanza). */
const falla = (status: number) => async () => {
  throw Object.assign(new Error(`HTTP ${status}`), { status });
};

const UUID = (n: number) => `3f9a1c2e-0000-4000-8000-00000000000${n}`;

/** La flota real como la manda `GET /v1/aircraft` (solo los campos que usa la página), DESORDENADA. */
const FLOTA_API = [
  { id: UUID(1), matricula: "XB-PEV", modelo: "Cessna 205", activa: true, color_calendario: "#3B82F6" },
  { id: UUID(7), matricula: "XB-IJP", modelo: "Cessna 210", activa: false, color_calendario: null },
  { id: UUID(3), matricula: "N4142R", modelo: "Piper Seneca V", activa: true, color_calendario: "" },
  { id: UUID(2), matricula: "XA-VGV", modelo: "Cessna 206", activa: true, color_calendario: "#22C55E" },
];

const RUTA_PAGINA = path.resolve(__dirname, "../../../app/admin/reportes/page.tsx");
const RUTA_VISTA = path.resolve(__dirname, "../../../app/admin/reportes/balance/page.tsx");

describe("cableado de la página /admin/reportes", () => {
  it("UN botón con `modo=mensual` en la card; los exports de operación siguen igual", async () => {
    await pintarPagina({ desde: "2026-09-01", hasta: "2026-09-30" });
    expect(botonesExcel.map((b) => b.path)).toEqual([CONTRATO.ruta, ...EXPORTS]);
    const balance = botonesExcel.filter((b) => b.path === CONTRATO.ruta);
    expect(balance).toEqual([
      {
        path: CONTRATO.ruta,
        filename: "balance-mensual-vuelatour-2026-09-01-a-2026-09-30.xlsx",
        label: CONTRATO.mensual.etiqueta,
        query: { desde: "2026-09-01", hasta: "2026-09-30", modo: "mensual" },
      },
    ]);
  });

  it("pinta el título, la línea del mensual y la nota; los títulos viejos ya no", async () => {
    const texto = await pintarPagina({ desde: "2026-09-01", hasta: "2026-09-30" });
    expect(texto).toContain(CONTRATO.titulo);
    expect(texto).toContain(CONTRATO.mensual.linea);
    expect(texto).toContain(CONTRATO.nota);
    expect(texto).not.toContain("Balance general VuelaTour");
    expect(texto).not.toContain(RETIRADO.tituloViejo);
  });

  it("dice que Air Shop lleva su propio balance y lo enlaza SOLO a quien ve el dinero de la tienda (10-dic-2026)", async () => {
    const pintarHtml = async () =>
      renderToStaticMarkup(await ReportesPage({ searchParams: Promise.resolve({ desde: "2026-09-01", hasta: "2026-09-30" }) }));
    // ADMIN (el default del arnés): la línea y el enlace al balance de la tienda.
    const admin = await pintarHtml();
    expect(admin).toContain('data-aviso="tienda-aparte"');
    expect(textoVisible(admin)).toContain(CONTRATO.tienda.linea);
    expect(textoVisible(admin)).toContain(CONTRATO.tienda.detalle);
    expect(admin).toMatch(new RegExp(`href="${CONTRATO.tienda.ruta}"[^>]*>${CONTRATO.tienda.enlace}<`));
    // Dirección ve todo.
    api.me = async () => ({ rol: "DIRECCION" });
    expect(await pintarHtml()).toContain(`href="${CONTRATO.tienda.ruta}"`);
    // Analista abre los libros pero NO ve el dinero de la tienda: la línea sí, el enlace no.
    api.me = async () => ({ rol: "ANALISTA" });
    const analista = await pintarHtml();
    expect(textoVisible(analista)).toContain(CONTRATO.tienda.linea);
    expect(analista).not.toContain(`href="${CONTRATO.tienda.ruta}"`);
    // Quien no abre los balances (Facturación) no ve la línea: no tiene libro al que se refiera.
    api.me = async () => ({ rol: "FACTURACION" });
    expect(await pintarHtml()).not.toContain('data-aviso="tienda-aparte"');
    // Los textos y la ruta salen de la identidad de la tienda, no escritos a mano.
    const src = readFileSync(RUTA_PAGINA, "utf8");
    expect(src).toContain("{`${TEXTO_TIENDA_LLEVA_SU_BALANCE}.`}");
    expect(src).toContain("href={RUTAS_TIENDA.balance}");
    expect(src).toContain("{puedeVerDineroTienda(rol) && (");
    expect(src).not.toContain("Air Shop");
  });

  it("la card YA NO ofrece el «Balance general» (23-oct-2026): ni botón, ni tile, ni línea en «¿Qué trae cada libro?»; la vista redirige el enlace viejo", async () => {
    const texto = await pintarPagina({ desde: "2026-09-01", hasta: "2026-09-30" });
    expect(botonesExcel.filter((b) => b.query?.modo === "general")).toEqual([]);
    expect(botonesExcel.filter((b) => b.label?.toLowerCase().includes("general"))).toEqual([]);
    expect(texto).not.toContain(RETIRADO.etiqueta);
    expect(texto).not.toContain(RETIRADO.resumen);
    expect(texto).not.toContain(RETIRADO.linea);
    expect(texto).not.toContain("Balance general");
    expect(texto).toContain(CONTRATO.tituloDetalle);
    const vista = readFileSync(RUTA_VISTA, "utf8");
    expect(vista).toContain('if (modoRetiradoEnUrl(sp) && destino.tipo === "vuelatour")');
    expect(vista).toContain("redirect(hrefVistaBalance({ tipo: \"vuelatour\", modo: MODO_VISTA_BALANCE_DEFAULT }, desde, hasta, { gasto }))");
    expect(vista).not.toContain("MODOS_BALANCE_VUELATOUR.map(");
    expect(vista).not.toContain('aria-label="Libro"');
  });

  it("el botón recibe el periodo YA validado de la página (fechas al revés se ordenan)", async () => {
    await pintarPagina({ desde: "2026-09-30", hasta: "2026-09-01" });
    const balance = botonesExcel.filter((b) => b.path === CONTRATO.ruta);
    expect(balance.map((b) => b.query)).toEqual([{ desde: "2026-09-01", hasta: "2026-09-30", modo: "mensual" }]);
    expect(balance.map((b) => b.filename)).toEqual(["balance-mensual-vuelatour-2026-09-01-a-2026-09-30.xlsx"]);
  });

  it("los textos y los botones salen del helper (ni el título ni las etiquetas se escriben a mano)", () => {
    const src = readFileSync(RUTA_PAGINA, "utf8");
    expect(src).toContain('from "@/lib/admin/reportes-balance"');
    expect(src).toContain("librosBalanceVuelaTour(desde, hasta)");
    expect(src).toContain("{TITULO_CARD_BALANCE_VUELATOUR}");
    expect(src).toContain("NOTA_BALANCE_VUELATOUR");
    expect(src).not.toContain("Descargar balance general VuelaTour");
    expect(src).not.toContain("balance-general-vuelatour-");
    expect(src).not.toMatch(/modo[=:]\s*["']/);
  });
});

describe("los balances al frente (12-oct-2026)", () => {
  it("el hero (flota y avión) va ANTES del cierre; el resumen corto de cada libro y el periodo en palabras se pintan", async () => {
    const texto = await pintarPagina({ desde: "2026-10-01", hasta: "2026-10-12" });
    const cierre = texto.indexOf("Cierre y reparto del periodo");
    expect(cierre).toBeGreaterThan(0);
    expect(texto.indexOf(CONTRATO.titulo)).toBeLessThan(cierre);
    expect(texto.indexOf("Balance por avión")).toBeLessThan(cierre);
    expect(texto).toContain(CONTRATO.mensual.resumen);
    expect(texto).not.toContain(RETIRADO.resumen);
    expect(texto).toContain(CONTRATO.tituloDetalle);
    expect(texto).toContain(textoPeriodoVista("2026-10-01", "2026-10-12"));
    expect(texto).toContain("Revisa primero el pre-cierre de arriba.");
    expect(texto).toContain(SUBTITULO_REPORTES);
    expect(texto).not.toContain(SUBTITULO_REPORTES_SIN_BALANCES);
    // El picker y el selector de vuelo reciben el periodo y «todo cargó».
    expect(pickerProps.at(-1)).toMatchObject({ disponibles: true, aircraft: [], desde: "2026-10-01", hasta: "2026-10-12" });
    expect(vueloProps.at(-1)).toMatchObject({ flights: [], fallo: false });
  });

  it("los aviones llegan a la grilla ORDENADOS (activos A–Z, inactivos al final) y con sus 5 campos", async () => {
    api.aviones = async () => ({ data: FLOTA_API, count: FLOTA_API.length });
    await pintarPagina({ desde: "2026-10-01", hasta: "2026-10-12" });
    const p = pickerProps.at(-1)!;
    expect(p.disponibles).toBe(true);
    expect(p.aircraft.map((a) => a.matricula)).toEqual(["N4142R", "XA-VGV", "XB-PEV", "XB-IJP"]);
    expect(p.aircraft[0]).toEqual({ id: UUID(3), matricula: "N4142R", modelo: "Piper Seneca V", activa: true, color: null });
    expect(p.aircraft[3]).toEqual({ id: UUID(7), matricula: "XB-IJP", modelo: "Cessna 210", activa: false, color: null });
  });

  it("los aviones NO cargaron (502) ⇒ la grilla lo sabe y la página AVISA; un 403 degrada en silencio", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    api.aviones = falla(502);
    const texto = await pintarPagina({ desde: "2026-10-01", hasta: "2026-10-12" });
    expect(pickerProps.at(-1)).toMatchObject({ disponibles: false, aircraft: [] });
    expect(texto).toContain("No se pudieron cargar los aviones");
    // El resto de la pantalla sigue: los 5 botones de siempre.
    expect(botonesExcel.map((b) => b.path)).toEqual([CONTRATO.ruta, ...EXPORTS]);

    api.aviones = falla(403);
    const silencio = await pintarPagina({ desde: "2026-10-01", hasta: "2026-10-12" });
    expect(pickerProps.at(-1)).toMatchObject({ disponibles: false, aircraft: [] });
    expect(silencio).not.toContain("No se pudieron cargar los aviones");
  });

  it("los vuelos NO cargaron (502) ⇒ el selector lo dice (`fallo`), nunca «Sin vuelos»", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    api.vuelos = falla(502);
    const texto = await pintarPagina({ desde: "2026-10-01", hasta: "2026-10-12" });
    expect(vueloProps.at(-1)).toMatchObject({ flights: [], fallo: true });
    expect(texto).toContain("No se pudieron cargar los vuelos recientes");
  });

  it("cableado del fuente: default del periodo, atajos, degradación por tarjeta y el plegable; sin try/catch mudo", () => {
    const src = readFileSync(RUTA_PAGINA, "utf8");
    expect(src).toContain("<TextoPlegable titulo={TITULO_DETALLE_LIBROS}>");
    expect(src).toContain("degradado.opcional(");
    // Inicio oficial (16-oct-2026): los atajos reciben la fecha (sin «Mes pasado» antes del inicio).
    expect(src).toContain("<AtajosPeriodoReportes hoy={hoy} desde={desde} hasta={hasta} inicio={inicio} />");
    expect(src).toContain("periodoDefaultVista(hoy)");
    expect(src).toContain("<PeriodSelector initial={{ desde, hasta }} />");
    expect(src).toContain("<AvisoDegradado faltantes={degradado.faltantes} />");
    expect(src).toContain("fallo={vuelosFallaron}");
    expect(src).toContain("disponibles={avionesDisponibles}");
    // Las dos grillas son listas de verdad para VoiceOver (el preflight quita las viñetas).
    expect(src).toContain('role="list"');
    expect(src).toContain('aria-labelledby="reportes-balances-flota"');
    expect(src).not.toContain("catch {");
    expect(src).not.toContain("currentMonth");
    expect(src).not.toContain("atajoMesPasado");
    expect(src).not.toContain("opacity-");
  });
});

describe("los balances solo se OFRECEN a quien puede abrirlos (ADMIN y ANALISTA, como el API)", () => {
  it("FACTURACION (desde el cierre por avión, 23-oct-2026): ve la sección con los tiles y el cierre de la flota, SIN los libros; quedan los exports que su rol puede usar", async () => {
    api.me = async () => ({ rol: "FACTURACION" });
    const texto = await pintarPagina({ desde: "2026-09-01", hasta: "2026-09-30" });
    // Sin el botón del libro mensual ni «Horas por piloto» (`@Roles(ADMIN, COORDINADOR)`).
    expect(botonesExcel.map((b) => b.path)).toEqual(EXPORTS_SIN_HORAS_PILOTO);
    expect(texto).not.toContain(CONTRATO.mensual.resumen);
    expect(texto).not.toContain("Ver en pantalla");
    expect(texto).not.toContain(CONTRATO.tituloDetalle);
    expect(texto).not.toContain(TEXTO_BALANCES_SIN_PERMISO.titulo);
    // Las dos cards siguen, con la descripción de «solo cierre».
    expect(texto).toContain(CONTRATO.titulo);
    expect(texto).toContain(TEXTO_BALANCES_SOLO_CIERRE);
    expect(texto).toContain("Balance por avión");
    expect(texto).toContain(DESCRIPCION_BALANCE_POR_AVION_SOLO_CIERRE);
    // El picker recibe el rol (sin enlaces), el mes y el modo.
    expect(pickerProps).toHaveLength(1);
    expect(pickerProps[0]).toMatchObject({ rol: "FACTURACION", mesCierre: SEP_PARCIAL, periodo: { mes: "2026-09", enCurso: false }, modoCierre: "POR_AVION" });
    // El cierre de la flota: chip y botón de cerrar; sin «Reabrir» (solo ADMIN).
    expect(texto).toContain("Parcial · 3 de 7");
    expect(texto).toContain("Cerrar septiembre 2026 (los 4 aviones abiertos)");
    expect(texto).not.toContain("Reabrir");
    // La cabecera no lo invita a abrir balances.
    expect(texto).toContain(SUBTITULO_REPORTES_SIN_BALANCES);
    expect(texto).not.toContain(SUBTITULO_REPORTES);
    // El pre-cierre, las descargas del cierre y los demás reportes siguen.
    expect(texto).toContain("Cierre y reparto del periodo");
    expect(texto).toContain("Reporte por vuelo");
    expect(muestraSeccionBalances("FACTURACION")).toBe(true);
    expect(muestraSeccionBalances("SOCIO")).toBe(false);
  });

  it("ADMIN: la card «Balance mensual» lleva el chip de la flota y «Cerrar … (los N aviones abiertos)» + «Reabrir los N aviones cerrados»; la burbuja ya no existe", async () => {
    const texto = await pintarPagina({ desde: "2026-09-01", hasta: "2026-09-30" });
    expect(texto).toContain("Cierre de septiembre 2026");
    expect(texto).toContain("Parcial · 3 de 7");
    expect(texto).toContain("Cerrar septiembre 2026 (los 4 aviones abiertos)");
    expect(texto).toContain("Reabrir los 3 aviones cerrados");
    expect(texto).not.toContain("Cierre formal del mes");
    // El bloque de la flota vive en «Balance mensual», ANTES de la card de los aviones.
    expect(texto.indexOf("Cierre de septiembre 2026")).toBeLessThan(texto.indexOf("El libro completo de cada avión"));
    expect(pickerProps[0]).toMatchObject({ rol: "ADMIN", mesCierre: SEP_PARCIAL, periodo: { mes: "2026-09", enCurso: false }, modoCierre: "POR_AVION" });
  });

  it("FALLBACK (`por_avion` false, API previo): el flujo global de siempre («Cerrar septiembre 2026») y los tiles en modo GLOBAL", async () => {
    const global: MesCierre = { ...SEP_PARCIAL, estado: "ABIERTO", aviones_activos: undefined, aviones_cerrados: undefined };
    api.cierres = async () => ({ estado: "ok", datos: { ...CIERRES_POR_AVION.datos, por_avion: false, meses: [global] } });
    const texto = await pintarPagina({ desde: "2026-09-01", hasta: "2026-09-30" });
    expect(texto).toContain("Cerrar septiembre 2026");
    expect(texto).not.toContain("aviones abiertos");
    expect(texto).not.toContain("Parcial");
    expect(pickerProps[0]).toMatchObject({ modoCierre: "GLOBAL", mesCierre: global });
  });

  it("`GET /v1/cierres` no se pudo leer: la línea que lo dice, ningún botón de cierre y el picker sin mes", async () => {
    api.cierres = async () => ({ estado: "error" });
    const texto = await pintarPagina({ desde: "2026-09-01", hasta: "2026-09-30" });
    expect(texto).toContain("No se pudo leer el estado del cierre");
    expect(texto).not.toContain("Cerrar septiembre 2026");
    expect(pickerProps[0]).toMatchObject({ mesCierre: null, modoCierre: "GLOBAL" });
  });

  it("ANALISTA abre los balances; «Horas por piloto» no se le ofrece (el API se lo niega); ve el chip de la flota sin botones", async () => {
    api.me = async () => ({ rol: "ANALISTA" });
    const texto = await pintarPagina({ desde: "2026-09-01", hasta: "2026-09-30" });
    expect(botonesExcel.map((b) => b.path)).toEqual([CONTRATO.ruta, ...EXPORTS_SIN_HORAS_PILOTO]);
    expect(pickerProps).toHaveLength(1);
    expect(texto).toContain(SUBTITULO_REPORTES);
    expect(texto).toContain("Parcial · 3 de 7");
    expect(texto).not.toContain("Cerrar septiembre 2026");
  });

  it("COORDINADOR (sin balances ni cierre): la card con candado y «Horas por piloto»", async () => {
    api.me = async () => ({ rol: "COORDINADOR" });
    const texto = await pintarPagina({ desde: "2026-10-01", hasta: "2026-10-12" });
    expect(botonesExcel.map((b) => b.path)).toEqual(EXPORTS);
    expect(pickerProps).toHaveLength(0);
    expect(texto).toContain(TEXTO_BALANCES_SIN_PERMISO.titulo);
    expect(texto).not.toContain(CONTRATO.titulo);
  });

  it("`/me` caído (502): se ofrece TODO (el API es el candado) y se avisa", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    api.me = falla(502);
    const texto = await pintarPagina({ desde: "2026-10-01", hasta: "2026-10-12" });
    expect(botonesExcel.map((b) => b.path)).toEqual([CONTRATO.ruta, ...EXPORTS]);
    expect(texto).toContain("No se pudo cargar tu usuario");
    expect(texto).not.toContain(TEXTO_BALANCES_SIN_PERMISO.titulo);
  });

  it("cableado del fuente: la decisión y el rol viajan por el helper", () => {
    const src = readFileSync(RUTA_PAGINA, "utf8");
    expect(src).toContain("puedeAbrirBalances(rol)");
    expect(src).toContain("muestraSeccionBalances(rol)");
    expect(src).toContain("puedeExportarHorasPiloto(rol)");
    expect(src).toContain("rol={rol ?? undefined}");
    expect(src).toContain("{TEXTO_BALANCES_SIN_PERMISO.titulo}");
    expect(src).toContain("{abreBalances ? SUBTITULO_REPORTES : SUBTITULO_REPORTES_SIN_BALANCES}");
    expect(src).toContain("{abreBalances ? NOTA_BALANCE_VUELATOUR : TEXTO_BALANCES_SOLO_CIERRE}");
  });
});
