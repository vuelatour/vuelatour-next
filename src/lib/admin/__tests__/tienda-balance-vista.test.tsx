import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { VistaBalanceTiendaChips } from "@/components/admin/tienda/vista-balance-chips";
import { PeriodoTiendaChips } from "@/components/admin/tienda/cabecera-dinero-tienda";
import {
  ARCHIVO_EXCEL_BALANCE_TIENDA,
  ETIQUETA_EXCEL_BALANCE_TIENDA,
  RUTA_EXCEL_BALANCE_TIENDA,
  hrefPeriodoTienda,
} from "@/lib/admin/tienda-dinero";
import {
  AYUDA_VISTA_EXCEL_TIENDA,
  CLAVE_ANCHOS_BALANCE_TIENDA,
  ETIQUETA_GRUPO_VISTA_BALANCE,
  ETIQUETA_VER_RESUMEN,
  PARAM_VISTA_BALANCE_TIENDA,
  VISTAS_BALANCE_TIENDA,
  VISTA_BALANCE_TIENDA_DEFAULT,
  descargaLibroBalanceTienda,
  errorVistaBalanceTienda,
  hrefBalanceTienda,
  parametrosVistaBalanceTienda,
  vistaBalanceTiendaDeUrl,
} from "@/lib/admin/tienda-balance-vista";

/**
 * AIR SHOP → BALANCE: «Resumen» y «Vista Excel» (11-dic-2026, API 0.0.161,
 * invariante 154 del API). Pedido del cliente: «en la tienda, en el balance,
 * falta la vista como en excel como se ve en los otros balances». Aquí se
 * congela: las dos vistas y sus enlaces (periodo y vista se conservan uno al
 * otro), que la descarga de la barra del libro es la MISMA de «Descargar
 * Excel», cómo se lee un error y el cableado de la pantalla (leído del fuente:
 * el runner no tiene sesión): cada vista pide SOLO lo suyo.
 */
const leer = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");
const BASE = "/admin/inventory/balance";

describe("las dos vistas y la URL", () => {
  it("«Resumen» (default, no se escribe) y «Vista Excel» (`?vista=excel`)", () => {
    expect(VISTAS_BALANCE_TIENDA.map((v) => [v.valor, v.etiqueta])).toEqual([
      ["resumen", "Resumen"],
      ["excel", "Vista Excel"],
    ]);
    expect(VISTA_BALANCE_TIENDA_DEFAULT).toBe("resumen");
    expect(PARAM_VISTA_BALANCE_TIENDA).toBe("vista");
    expect(ETIQUETA_GRUPO_VISTA_BALANCE).toBe("Cómo ver el balance");
    for (const v of VISTAS_BALANCE_TIENDA) expect(v.titulo.length).toBeGreaterThan(20);
  });

  it("lo que no está en el catálogo se ignora: nunca tumba la pantalla", () => {
    expect(vistaBalanceTiendaDeUrl("excel")).toBe("excel");
    expect(vistaBalanceTiendaDeUrl("resumen")).toBe("resumen");
    expect(vistaBalanceTiendaDeUrl(["excel", "resumen"])).toBe("excel");
    for (const v of [undefined, null, "", "EXCEL", "xlsx", "general", ["otra"]]) {
      expect(vistaBalanceTiendaDeUrl(v as string | undefined), String(v)).toBe("resumen");
    }
  });

  it("cada enlace conserva lo otro: la vista al cambiar de periodo y el periodo al cambiar de vista", () => {
    expect(hrefBalanceTienda("todo", "resumen")).toBe(BASE);
    expect(hrefBalanceTienda("mes", "resumen")).toBe(`${BASE}?periodo=mes`);
    expect(hrefBalanceTienda("todo", "excel")).toBe(`${BASE}?vista=excel`);
    expect(hrefBalanceTienda("mes-anterior", "excel")).toBe(`${BASE}?periodo=mes-anterior&vista=excel`);
    expect(parametrosVistaBalanceTienda("resumen")).toEqual({ vista: undefined });
    expect(parametrosVistaBalanceTienda("excel")).toEqual({ vista: "excel" });
  });

  it("`hrefPeriodoTienda` sin nada que conservar es el de siempre (Ventas, Gastos y Bancos no cambian)", () => {
    expect(hrefPeriodoTienda(BASE, "todo")).toBe(BASE);
    expect(hrefPeriodoTienda(BASE, "mes")).toBe(`${BASE}?periodo=mes`);
    expect(hrefPeriodoTienda(BASE, "mes", {})).toBe(`${BASE}?periodo=mes`);
    // Los vacíos no se escriben y nadie pisa el periodo por esa puerta.
    expect(hrefPeriodoTienda(BASE, "mes", { vista: undefined, otra: null, x: "" })).toBe(`${BASE}?periodo=mes`);
    expect(hrefPeriodoTienda(BASE, "todo", { periodo: "mes", vista: "excel" })).toBe(`${BASE}?vista=excel`);
  });

  it("los botones de vista: enlaces con el periodo, el activo marcado y solo clases `brand-*`", () => {
    const html = renderToStaticMarkup(<VistaBalanceTiendaChips periodo="mes" vista="excel" />);
    expect(html).toContain(`aria-label="${ETIQUETA_GRUPO_VISTA_BALANCE}"`);
    expect(html).toContain('data-vista-balance-chips="excel"');
    expect(html).toContain(`href="${BASE}?periodo=mes"`);
    expect(html).toContain(`href="${BASE}?periodo=mes&amp;vista=excel"`);
    // Uno solo activo, y es «Vista Excel».
    expect(html.split('aria-current="true"').length - 1).toBe(1);
    expect(/aria-current="true"[^>]*>(?:<svg[\s\S]*?<\/svg>)?Vista Excel/.test(html)).toBe(true);
    expect(html).not.toMatch(/violet-|purple-|#[0-9a-fA-F]{6}\b/);

    const resumen = renderToStaticMarkup(<VistaBalanceTiendaChips periodo="todo" vista="resumen" />);
    expect(resumen).toContain(`href="${BASE}"`);
    expect(resumen).toContain(`href="${BASE}?vista=excel"`);
    expect(/aria-current="true"[^>]*>(?:<svg[\s\S]*?<\/svg>)?Resumen/.test(resumen)).toBe(true);
  });

  it("los chips de periodo conservan la vista (y sin ella, los enlaces de siempre)", () => {
    const conVista = renderToStaticMarkup(
      <PeriodoTiendaChips base={BASE} periodo="mes" conservar={parametrosVistaBalanceTienda("excel")} />,
    );
    expect(conVista).toContain(`href="${BASE}?vista=excel"`);
    expect(conVista).toContain(`href="${BASE}?periodo=mes&amp;vista=excel"`);
    expect(conVista).toContain(`href="${BASE}?periodo=mes-anterior&amp;vista=excel"`);

    const sinVista = renderToStaticMarkup(<PeriodoTiendaChips base={BASE} periodo="mes" />);
    expect(sinVista).toContain(`href="${BASE}"`);
    expect(sinVista).toContain(`href="${BASE}?periodo=mes"`);
    expect(sinVista).not.toContain("vista=");
    expect(
      renderToStaticMarkup(
        <PeriodoTiendaChips base={BASE} periodo="mes" conservar={parametrosVistaBalanceTienda("resumen")} />,
      ),
    ).toBe(sinVista);
  });
});

describe("el libro que se ve es el que se descarga", () => {
  it("la descarga de la barra del libro = la de «Descargar Excel»: misma ruta, nombre y periodo", () => {
    expect(descargaLibroBalanceTienda({ desde: "2026-12-01", hasta: "2026-12-11" })).toEqual({
      path: RUTA_EXCEL_BALANCE_TIENDA,
      filename: ARCHIVO_EXCEL_BALANCE_TIENDA,
      query: { desde: "2026-12-01", hasta: "2026-12-11" },
      label: ETIQUETA_EXCEL_BALANCE_TIENDA,
    });
    // «Todo» = sin fechas: no viaja ninguna (ni vacía).
    expect(descargaLibroBalanceTienda(null).query).toEqual({});
  });

  it("la ruta del libro es la de la descarga + `/libro` y el lector manda el MISMO periodo", () => {
    const src = leer("src/lib/api/inventory-server.ts");
    expect(RUTA_EXCEL_BALANCE_TIENDA).toBe("/v1/inventory/tienda/balance.xlsx");
    expect(src).toContain('export const RUTA_LIBRO_BALANCE_TIENDA = "/v1/inventory/tienda/balance/libro";');
    expect(src).toContain("apiServer<TiendaBalanceLibroResponse>(RUTA_LIBRO_BALANCE_TIENDA, {");
    const lector = src.slice(src.indexOf("export function getTiendaBalanceLibro("));
    expect(lector.slice(0, lector.indexOf("\n}\n"))).toContain('cache: "no-store"');
  });

  it("los anchos de columna del libro de la tienda no se mezclan con los de los aviones", () => {
    expect(CLAVE_ANCHOS_BALANCE_TIENDA).toBe("tienda");
    for (const otra of ["mensual", "general", "avion"]) expect(CLAVE_ANCHOS_BALANCE_TIENDA).not.toBe(otra);
  });

  it("la ayuda de la vista dice que es el libro de la descarga y dónde se cambia de hoja, en UN renglón", () => {
    expect(AYUDA_VISTA_EXCEL_TIENDA).toContain("mismo libro que se descarga");
    expect(AYUDA_VISTA_EXCEL_TIENDA).toContain("hoja abajo");
    // Más larga envuelve en una laptop y le quita un renglón a la cuadrícula.
    expect(AYUDA_VISTA_EXCEL_TIENDA.length).toBeLessThanOrEqual(80);
    expect(ETIQUETA_VER_RESUMEN).toBe("Ver el resumen");
  });
});

describe("si el libro no llega, se dice por qué (por el status, no por el texto)", () => {
  it("401 / 403 ⇒ permiso (recargar no lo arregla)", () => {
    for (const status of [401, 403]) {
      const e = errorVistaBalanceTienda({ status, message: "Forbidden resource" });
      expect(e.motivo).toBe("permiso");
      expect(e.descripcion).toContain("Dirección, Administración y Coordinación");
    }
  });

  it("404 «Cannot GET» ⇒ el API todavía no tiene la ruta; se manda al resumen y a la descarga", () => {
    const e = errorVistaBalanceTienda({ status: 404, message: "Cannot GET /v1/inventory/tienda/balance/libro" });
    expect(e.motivo).toBe("api-viejo");
    expect(e.titulo).toBe("Disponible cuando se actualice el servidor");
    expect(e.descripcion).toContain("usa el resumen o descarga el Excel");
  });

  it("400 ⇒ el periodo, con el texto del API tal cual (o uno propio si viene vacío)", () => {
    expect(errorVistaBalanceTienda({ status: 400, message: " desde debe ser YYYY-MM-DD " })).toEqual({
      motivo: "periodo",
      titulo: "El periodo no es válido",
      descripcion: "desde debe ser YYYY-MM-DD",
    });
    expect(errorVistaBalanceTienda({ status: 400 }).descripcion).toBe("Elige otro periodo y vuelve a intentarlo.");
  });

  it("lo demás (pyservices caído, 502, 500, sin status, otro 404) ⇒ fallo pasajero con «Reintentar»", () => {
    for (const e of [
      { status: 502, message: "pyservices respondio 404: Not Found" },
      { status: 500 },
      { status: 404, message: "Not Found" },
      {},
    ]) {
      const r = errorVistaBalanceTienda(e);
      expect(r.motivo, JSON.stringify(e)).toBe("fallo");
      expect(r.titulo).toBe("No se pudo armar el libro");
      expect(r.descripcion).toContain("pulsa Reintentar");
    }
  });
});

describe("cableado de la pantalla (leído del fuente)", () => {
  const pagina = leer("src/app/admin/inventory/balance/page.tsx");
  const libro = leer("src/components/admin/tienda/balance-tienda-libro.tsx");

  it("la vista sale de la URL y la del Excel se resuelve ANTES de pedir el resumen (cada vista pide lo suyo)", () => {
    expect(pagina).toContain("searchParams: Promise<{ periodo?: string | string[]; vista?: string | string[] }>;");
    expect(pagina).toContain("const vista = vistaBalanceTiendaDeUrl(sp.vista);");
    const candado = pagina.indexOf("if (!puedeVerDineroTienda(me.rol)) {");
    const excel = pagina.indexOf('if (vista === "excel") {');
    const resumen = pagina.indexOf("principal(getTiendaBalance(rango ?? {}))");
    expect(candado).toBeGreaterThan(-1);
    // Rol ⇒ vista Excel (regresa) ⇒ consulta del resumen.
    expect(excel).toBeGreaterThan(candado);
    expect(resumen).toBeGreaterThan(excel);
    const ramaExcel = pagina.slice(excel, resumen);
    expect(ramaExcel).toContain("<BalanceTiendaLibro periodo={periodo} rango={rango} />");
    expect(ramaExcel).toContain("ayuda={AYUDA_VISTA_EXCEL_TIENDA}");
    expect(ramaExcel).toContain("return (");
    // En la vista Excel la descarga va en la barra del libro, no en la cabecera.
    expect(ramaExcel).not.toContain("<ExcelExportButton");
    expect(ramaExcel).not.toContain("getTiendaBalance(");
  });

  it("las dos vistas llevan los botones de vista y sus chips de periodo conservan la vista", () => {
    expect(pagina.split("<VistaBalanceTiendaChips periodo={periodo} vista={vista} />").length - 1).toBe(2);
    expect(pagina.split("conservar={conservar}").length - 1).toBe(2);
    expect(pagina).toContain("const conservar = parametrosVistaBalanceTienda(vista);");
    expect(pagina.split("data-vista-balance={vista}").length - 1).toBe(2);
    // El resumen conserva su botón de descarga de siempre.
    expect(pagina).toContain("path={RUTA_EXCEL_BALANCE_TIENDA}");
  });

  it("el libro llena la pantalla: su propio `--xl-pantalla-offset` por ancho y tiempo para pyservices", () => {
    expect(pagina).toContain("className={CLASE_VISTA_EXCEL}");
    const clase = /const CLASE_VISTA_EXCEL =\s*"([^"]+)"/.exec(pagina)?.[1] ?? "";
    expect(clase).toMatch(/(^| )\[--xl-pantalla-offset:\d+px\]/);
    expect(clase).toMatch(/ sm:\[--xl-pantalla-offset:\d+px\]/);
    expect(clase).toMatch(/ xl:\[--xl-pantalla-offset:\d+px\]/);
    // Con más cosas encima que el balance de los aviones, el mínimo de 60vh
    // mandaba las pestañas de las hojas debajo del borde en una laptop.
    expect(clase).toMatch(/(^| )\[--xl-pantalla-min:\d+px\]/);
    expect(leer("src/styles/libro-excel.css")).toContain("min-height: var(--xl-pantalla-min, 60vh);");
    expect(pagina).toContain("export const maxDuration = 60;");
  });

  it("el libro: UNA llamada, el `LibroExcel` de los balances en modo pantalla y cero cálculos", () => {
    expect(libro.split("getTiendaBalanceLibro(").length - 1).toBe(1);
    expect(libro).toContain("await getTiendaBalanceLibro(rango ?? {})");
    expect(libro).toContain(
      "<LibroExcel libro={libro} descarga={descarga} pantalla claveAnchos={CLAVE_ANCHOS_BALANCE_TIENDA} />",
    );
    expect(libro).toContain("const descarga = descargaLibroBalanceTienda(rango);");
    expect(libro).not.toContain("apiServer");
    expect(libro).not.toContain("getTiendaBalance(");
    for (const cuenta of [/\.reduce\(/, /\bMath\./, /\.toFixed\(/, /\bparseFloat\(/]) expect(libro).not.toMatch(cuenta);
  });

  it("si falla se DICE (nunca una hoja vacía) y se ofrecen el resumen y la descarga; sin permiso, solo el resumen", () => {
    expect(libro).toContain("if (esErrorDeNext(e)) throw e;");
    expect(libro).toContain(
      "error = errorVistaBalanceTienda(isApiError(e) ? { status: e.status, message: e.message } : {});",
    );
    expect(libro).toContain("<TarjetaErrorCarga titulo={error.titulo} descripcion={error.descripcion} />");
    expect(libro).toContain("href={hrefBalanceTienda(periodo, VISTA_BALANCE_TIENDA_DEFAULT)}");
    expect(libro).toContain('{error.motivo !== "permiso" && (');
    expect(libro).toContain("{ETIQUETA_VER_RESUMEN}");
  });
});
