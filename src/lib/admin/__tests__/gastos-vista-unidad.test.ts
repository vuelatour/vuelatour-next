/**
 * GASTOS DE VUELATOUR SIN LO DE AIR SHOP (10-dic-2026, API 0.0.159, invariante
 * 153 del API). La tienda es otro negocio: la lista, los contadores de pestaña
 * y el Excel de Gastos mandan SIEMPRE `unidad=VUELATOUR` (lo que salió por la
 * tienda vive en Air Shop → Gastos), salvo la vista ENFOCADA (`?gasto=` de
 * Conciliación o el foco del pre-cierre), donde el gasto buscado puede ser de
 * la tienda. Con un API previo el campo se suelta (sale la lista de siempre).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CAMPOS_OPCIONALES_GASTOS,
  DESCRIPCION_COMPRAS_FUERA_DE_GASTOS,
  TITULO_COMPRAS_FUERA_DE_GASTOS,
  leerFiltrosGastos,
  queryBaseGastos,
  queryExcelGastos,
  queryListaGastos,
} from "@/lib/admin/gastos-vista";
import { CAMPO_UNIDAD, ETIQUETA_MOVER_A_TIENDA, UNIDAD_TIENDA, UNIDAD_VUELATOUR } from "@/lib/admin/tienda";

const HOY = "2026-12-10";
const leer = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");
const filtros = (qs: string) => {
  const p = new URLSearchParams(qs);
  return leerFiltrosGastos((k) => p.get(k));
};

describe("la lista de Gastos manda `unidad=VUELATOUR`", () => {
  it("el nombre del campo y sus dos valores son los del API", () => {
    expect(CAMPO_UNIDAD).toBe("unidad");
    expect(UNIDAD_VUELATOUR).toBe("VUELATOUR");
    expect(UNIDAD_TIENDA).toBe("TIENDA");
  });

  it("la base (lista y contadores de pestaña) lo lleva SIEMPRE, junto a los otros tres candados", () => {
    for (const qs of ["", "f=pendientes", "f=duplicados&categoria=OTRO", "desde=2026-12-01&hasta=2026-12-10&medio=TARJETA_CORP"]) {
      const f = filtros(qs);
      expect(queryBaseGastos(f, HOY), qs).toMatchObject({
        unidad: "VUELATOUR",
        sin_compras: true,
        sin_refacciones: true,
        excluir_categoria: "NOMINA",
      });
      expect(queryListaGastos(f, HOY), qs).toMatchObject({ unidad: "VUELATOUR" });
    }
    // Las pestañas conservan el candado.
    expect(queryListaGastos(filtros("f=pendientes"), HOY)).toMatchObject({ unidad: "VUELATOUR", pendientes: true });
    expect(queryListaGastos(filtros("f=duplicados"), HOY)).toMatchObject({ unidad: "VUELATOUR", duplicados: true });
  });

  it("JAMÁS pide lo de la tienda: ningún filtro de la URL cambia la unidad", () => {
    for (const qs of ["unidad=TIENDA", "unidad=", "unidad_negocio=TIENDA", "categoria=REFACCION"]) {
      expect(queryBaseGastos(filtros(qs), HOY).unidad, qs).toBe("VUELATOUR");
      expect(queryExcelGastos(filtros(qs), HOY).unidad, qs).toBe("VUELATOUR");
    }
  });

  it("vista ENFOCADA (`conCompras`): no viaja (el gasto buscado puede ser de la tienda); los demás filtros siguen", () => {
    const f = filtros("desde=2026-12-02&hasta=2026-12-02");
    const enfocada = queryBaseGastos(f, HOY, { conCompras: true });
    expect(enfocada).not.toHaveProperty("unidad");
    expect(enfocada).not.toHaveProperty("sin_compras");
    expect(enfocada).not.toHaveProperty("sin_refacciones");
    expect(enfocada).toMatchObject({ excluir_categoria: "NOMINA", desde: "2026-12-02", hasta: "2026-12-02" });
    expect(queryListaGastos(f, HOY, { conCompras: true })).not.toHaveProperty("unidad");
    expect(queryBaseGastos(f, HOY, { conCompras: false })).toMatchObject({ unidad: "VUELATOUR" });
  });

  it("el Excel es el reporte del periodo: SIEMPRE solo VuelaTour (también desde una pestaña)", () => {
    expect(queryExcelGastos(filtros(""), HOY)).toMatchObject({
      unidad: "VUELATOUR",
      sin_compras: "true",
      sin_refacciones: "true",
      excluir_categoria: "NOMINA",
    });
    expect(queryExcelGastos(filtros("f=pendientes&categoria=OTRO"), HOY)).toMatchObject({
      unidad: "VUELATOUR",
      pendientes: "true",
      categoria: "OTRO",
    });
  });

  it("con un API previo el campo se SUELTA (la descarga del Excel y el lector lo toleran)", () => {
    expect(CAMPOS_OPCIONALES_GASTOS).toContain("unidad");
    expect([...CAMPOS_OPCIONALES_GASTOS]).toEqual(["excluir_categoria", "sin_compras", "sin_refacciones", "unidad"]);
  });
});

describe("la nota de Gastos dice dónde quedó lo de la tienda", () => {
  it("nombra el módulo, su balance propio, Conciliación y cómo mover un gasto", () => {
    expect(TITULO_COMPRAS_FUERA_DE_GASTOS).toBe("Lo de la tienda se lleva en Air Shop");
    expect(DESCRIPCION_COMPRAS_FUERA_DE_GASTOS).toContain("se llevan en Air Shop, que tiene su propio balance");
    expect(DESCRIPCION_COMPRAS_FUERA_DE_GASTOS).toContain("En Conciliación sí aparecen.");
    expect(DESCRIPCION_COMPRAS_FUERA_DE_GASTOS).toContain(`«${ETIQUETA_MOVER_A_TIENDA}»`);
    // Ya no promete que esos gastos cuentan en el balance de VuelaTour.
    expect(DESCRIPCION_COMPRAS_FUERA_DE_GASTOS).not.toMatch(/siguen contando|balance general/i);
  });
});

describe("cableado (leído del fuente)", () => {
  const pagina = leer("src/app/admin/expenses/page.tsx");
  const lector = leer("src/lib/api/expenses-server.ts");
  const vista = leer("src/lib/admin/gastos-vista.ts");

  it("la página arma la lista, los dos contadores y el Excel con los helpers (ninguna consulta a mano de la lista)", () => {
    expect(pagina).toContain("const base = queryBaseGastos(filtros, hoy, { conCompras });");
    expect(pagina).toContain("principal(listGastosAll(queryListaGastos(filtros, hoy, { conCompras })))");
    expect(pagina).toContain("listGastos({ ...base, pendientes: true, limit: 1 })");
    expect(pagina).toContain("listGastos({ ...base, duplicados: true, limit: 1 })");
    expect(pagina).toContain("query={queryExcelGastos(filtros, hoy)}");
    expect(pagina).toContain("camposOpcionales={CAMPOS_OPCIONALES_GASTOS}");
    // La vista enfocada es la ÚNICA que abre el candado.
    expect(pagina).toContain("const conCompras = !!foco || !!gastoEnfocado;");
    // Y la página no escribe la unidad por su cuenta.
    expect(pagina).not.toContain("UNIDAD_TIENDA");
    expect(pagina).not.toMatch(/unidad:\s/);
  });

  it("el candado vive en UN lugar: el spread de la vista no enfocada", () => {
    expect(vista).toContain(
      "...(opts.conCompras ? {} : { sin_compras: true, sin_refacciones: true, unidad: UNIDAD_VUELATOUR }),",
    );
    expect(vista.split("UNIDAD_VUELATOUR").length - 1).toBe(2); // el import y el spread
    expect(vista).toContain("unidad: b.unidad,");
  });

  it("el lector tolera un API previo SOLO para VUELATOUR: pedir TIENDA a un API viejo falla (no pinta los gastos de VuelaTour como de la tienda)", () => {
    expect(lector).toContain("unidad?: UnidadNegocio;");
    expect(lector).toContain("CAMPO_UNIDAD");
    const tolera = lector.slice(lector.indexOf("function seTolera("));
    expect(tolera.slice(0, 400)).toContain("UNIDAD_VUELATOUR");
    expect(tolera.slice(0, 400)).not.toContain("UNIDAD_TIENDA");
  });
});
