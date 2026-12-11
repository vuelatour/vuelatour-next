import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ATRIBUTO_MODULO,
  CAMPO_UNIDAD,
  CLASE_MODULO_TIENDA,
  DETALLE_TIENDA_LLEVA_SU_BALANCE,
  ETIQUETA_MOVER_A_TIENDA,
  ETIQUETA_NAVEGACION_TIENDA,
  ETIQUETA_REGRESAR_A_VUELATOUR,
  ETIQUETA_VER_BALANCE_TIENDA,
  LEMA_TIENDA,
  NOMBRE_COMPRAS_TIENDA,
  NOMBRE_EMPRESA_AVIONES,
  NOMBRE_TIENDA,
  ROLES_DINERO_TIENDA,
  ROLES_OPERACION_TIENDA,
  RUTAS_TIENDA,
  RUTA_TIENDA,
  SECCIONES_TIENDA,
  TEXTO_DINERO_TIENDA_SIN_PERMISO,
  TEXTO_TIENDA_LLEVA_SU_BALANCE,
  TITULO_DINERO_TIENDA_SIN_PERMISO,
  TONO_TIENDA,
  UNIDAD_TIENDA,
  UNIDAD_VUELATOUR,
  VALOR_MODULO_TIENDA,
  esRutaDeTienda,
  pantallaTienda,
  puedeVerDineroTienda,
  puedeVerSeccionTienda,
  seccionTienda,
  seccionTiendaActiva,
  seccionesTiendaParaRol,
  tituloBarraTienda,
  type ClaveSeccionTienda,
} from "@/lib/admin/tienda";
import { NAV_GROUPS, filterNavGroupsForRole, itemNavActivo, rolVeRuta } from "@/lib/admin/nav-items";
import { getPageTitleFromPathname } from "@/lib/admin/page-title";
import { TITULOS_TIENDA, tituloCompras } from "@/lib/admin/titulos-pestana";
import type { Rol } from "@/types/me";

/**
 * AIR SHOP — LA IDENTIDAD DEL MÓDULO (10-dic-2026, API 0.0.159, invariante 153
 * del API). Pedido del cliente: «Lo de la tienda debemos aislarlo como si
 * fuera un módulo de otra empresa completamente aparte… con otro color… que
 * esa tienda tenga sus propios gastos, balance, conciliación, ingresos… y
 * ponle otro nombre, como Air Shop.»
 *
 * Aquí se congela lo que NO debe moverse sin querer: el nombre, las seis
 * pantallas y su orden, quién ve el dinero de la tienda, el grupo del menú,
 * los títulos y el cableado del marco y de las cuatro pantallas de dinero
 * (leído del FUENTE: el runner no tiene DOM ni sesión).
 */
const leer = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");

const CLAVES: ClaveSeccionTienda[] = ["balance", "inventario", "compras", "ventas", "gastos", "bancos"];
const DINERO: ClaveSeccionTienda[] = ["balance", "ventas", "gastos", "bancos"];

describe("identidad única", () => {
  it("el nombre, la otra empresa y las dos unidades de negocio (espejo del API)", () => {
    expect(NOMBRE_TIENDA).toBe("Air Shop");
    expect(NOMBRE_EMPRESA_AVIONES).toBe("VuelaTour");
    expect(UNIDAD_TIENDA).toBe("TIENDA");
    expect(UNIDAD_VUELATOUR).toBe("VUELATOUR");
    // Nombre EXACTO del parámetro de `GET /v1/expenses`.
    expect(CAMPO_UNIDAD).toBe("unidad");
    expect(LEMA_TIENDA).toBe("La tienda es un negocio aparte: sus compras, ventas y gastos no se mezclan con VuelaTour.");
  });

  it("el ámbito de color se nombra aquí (la regla vive en globals.css)", () => {
    expect(CLASE_MODULO_TIENDA).toBe("modulo-tienda");
    expect(ATRIBUTO_MODULO).toBe("data-modulo");
    expect(VALOR_MODULO_TIENDA).toBe("tienda");
    expect(TONO_TIENDA).toBe("tienda");
  });

  it("cómo se nombra desde otras pantallas: «Air Shop → X», los dos pasos entre negocios y los títulos", () => {
    expect(pantallaTienda("compras")).toBe("Air Shop → Compras");
    expect(pantallaTienda("gastos")).toBe("Air Shop → Gastos");
    expect(NOMBRE_COMPRAS_TIENDA).toBe("Compras de Air Shop");
    expect(ETIQUETA_MOVER_A_TIENDA).toBe("Mover a Air Shop");
    expect(ETIQUETA_REGRESAR_A_VUELATOUR).toBe("Regresar a VuelaTour");
    expect(tituloBarraTienda("Gastos")).toBe("Air Shop · Gastos");
    expect(ETIQUETA_NAVEGACION_TIENDA).toBe("Secciones de Air Shop");
  });

  it("lo que VuelaTour dice donde antes mostraba la utilidad de la tienda", () => {
    expect(TEXTO_TIENDA_LLEVA_SU_BALANCE).toBe("Air Shop lleva su propio balance");
    expect(DETALLE_TIENDA_LLEVA_SU_BALANCE).toBe(
      "La utilidad, las compras y los gastos de la tienda ya no entran en el balance de VuelaTour.",
    );
    expect(ETIQUETA_VER_BALANCE_TIENDA).toBe("Ver el balance de Air Shop");
  });
});

describe("las seis pantallas del módulo", () => {
  it("en ESTE orden, con su ruta y su etiqueta; todas cuelgan de /admin/inventory", () => {
    expect(RUTA_TIENDA).toBe("/admin/inventory");
    expect(SECCIONES_TIENDA.map((s) => [s.clave, s.etiqueta, s.href])).toEqual([
      ["balance", "Balance", "/admin/inventory/balance"],
      ["inventario", "Inventario", "/admin/inventory"],
      ["compras", "Compras", "/admin/inventory/compras"],
      ["ventas", "Ventas", "/admin/inventory/ventas"],
      ["gastos", "Gastos", "/admin/inventory/gastos"],
      ["bancos", "Bancos", "/admin/inventory/bancos"],
    ]);
    for (const s of SECCIONES_TIENDA) {
      expect(RUTAS_TIENDA[s.clave], s.clave).toBe(s.href);
      expect(esRutaDeTienda(s.href), s.href).toBe(true);
    }
  });

  it("la lista es exhaustiva: cada clave tiene UNA sección (`seccionTienda` nunca devuelve undefined)", () => {
    expect(SECCIONES_TIENDA.map((s) => s.clave).sort()).toEqual([...CLAVES].sort());
    for (const c of CLAVES) expect(seccionTienda(c).clave).toBe(c);
  });

  it("Balance, Ventas, Gastos y Bancos son DINERO (ADMIN y COORDINADOR); Inventario y Compras conservan los roles de siempre", () => {
    expect([...ROLES_DINERO_TIENDA]).toEqual(["ADMIN", "COORDINADOR"]);
    expect([...ROLES_OPERACION_TIENDA]).toEqual(["ADMIN", "COORDINADOR", "MECANICO", "SOCIO"]);
    for (const s of SECCIONES_TIENDA) {
      const esDinero = DINERO.includes(s.clave);
      expect(s.dinero, s.clave).toBe(esDinero);
      expect([...s.roles], s.clave).toEqual(esDinero ? ["ADMIN", "COORDINADOR"] : ["ADMIN", "COORDINADOR", "MECANICO", "SOCIO"]);
    }
  });
});

describe("quién ve qué", () => {
  it("el dinero de la tienda: Dirección, Administración y Coordinación; nadie más, y sin rol tampoco", () => {
    for (const rol of ["DIRECCION", "ADMIN", "COORDINADOR"]) expect(puedeVerDineroTienda(rol), rol).toBe(true);
    for (const rol of ["MECANICO", "SOCIO", "FACTURACION", "ANALISTA", "PILOTO", "VISITANTE", "RARO", ""]) {
      expect(puedeVerDineroTienda(rol), rol).toBe(false);
    }
    expect(puedeVerDineroTienda(null)).toBe(false);
    expect(puedeVerDineroTienda(undefined)).toBe(false);
  });

  it("las pestañas del marco por rol: las seis para oficina y Dirección; solo Inventario y Compras para mecánico y socio", () => {
    const claves = (rol: string | null) => seccionesTiendaParaRol(rol).map((s) => s.clave);
    for (const rol of ["DIRECCION", "ADMIN", "COORDINADOR"]) expect(claves(rol), rol).toEqual(CLAVES);
    for (const rol of ["MECANICO", "SOCIO"]) expect(claves(rol), rol).toEqual(["inventario", "compras"]);
    for (const rol of ["FACTURACION", "ANALISTA", "PILOTO"]) expect(claves(rol), rol).toEqual([]);
    expect(claves(null)).toEqual([]);
  });

  it("`puedeVerSeccionTienda` es el mismo filtro, pantalla por pantalla", () => {
    expect(puedeVerSeccionTienda("balance", "MECANICO")).toBe(false);
    expect(puedeVerSeccionTienda("inventario", "MECANICO")).toBe(true);
    expect(puedeVerSeccionTienda("bancos", "DIRECCION")).toBe(true);
    expect(puedeVerSeccionTienda("compras", null)).toBe(false);
    expect(TITULO_DINERO_TIENDA_SIN_PERMISO).toBe("Solo Dirección, Administración y Coordinación");
    expect(TEXTO_DINERO_TIENDA_SIN_PERMISO).toContain("Tú sí puedes usar Inventario y Compras.");
  });
});

describe("qué ruta es de la tienda y qué pestaña enciende", () => {
  it("dentro: la raíz y todo lo que cuelga; fuera: lo demás (también un prefijo parecido)", () => {
    expect(esRutaDeTienda("/admin/inventory")).toBe(true);
    expect(esRutaDeTienda("/admin/inventory/gastos")).toBe(true);
    expect(esRutaDeTienda("/admin/inventory/compras/abc")).toBe(true);
    expect(esRutaDeTienda("/admin/inventoryx")).toBe(false);
    expect(esRutaDeTienda("/admin/expenses")).toBe(false);
    expect(esRutaDeTienda("/admin")).toBe(false);
    expect(esRutaDeTienda("")).toBe(false);
    expect(esRutaDeTienda(null)).toBe(false);
  });

  it("gana la sección MÁS específica: el detalle de un producto es Inventario y el de una compra, Compras", () => {
    expect(seccionTiendaActiva("/admin/inventory")).toBe("inventario");
    expect(seccionTiendaActiva("/admin/inventory/7b0e0e6c-0000-4000-8000-000000000001")).toBe("inventario");
    expect(seccionTiendaActiva("/admin/inventory/compras")).toBe("compras");
    expect(seccionTiendaActiva("/admin/inventory/compras/7b0e0e6c-0000-4000-8000-000000000001")).toBe("compras");
    expect(seccionTiendaActiva("/admin/inventory/balance")).toBe("balance");
    expect(seccionTiendaActiva("/admin/inventory/ventas")).toBe("ventas");
    expect(seccionTiendaActiva("/admin/inventory/gastos")).toBe("gastos");
    expect(seccionTiendaActiva("/admin/inventory/bancos")).toBe("bancos");
    expect(seccionTiendaActiva("/admin/expenses")).toBeNull();
    expect(seccionTiendaActiva(undefined)).toBeNull();
  });
});

describe("el menú: grupo «Air Shop»", () => {
  const grupo = NAV_GROUPS.find((g) => g.label === NOMBRE_TIENDA);
  const hrefsDe = (rol: Rol | undefined) =>
    filterNavGroupsForRole(rol)
      .find((g) => g.label === NOMBRE_TIENDA)
      ?.items.map((i) => i.href) ?? [];

  it("existe, lleva el tono de la tienda (el ÚNICO grupo con tono) y va justo después de «Flota»", () => {
    expect(grupo).toBeDefined();
    expect(grupo!.tono).toBe(TONO_TIENDA);
    expect(NAV_GROUPS.filter((g) => g.tono != null).map((g) => g.label)).toEqual(["Air Shop"]);
    const etiquetas = NAV_GROUPS.map((g) => g.label);
    expect(etiquetas.indexOf("Air Shop")).toBe(etiquetas.indexOf("Flota") + 1);
  });

  it("sus ítems son las MISMAS seis pantallas del marco: etiqueta, ruta, roles y un ícono cada una", () => {
    expect(grupo!.items.map((i) => [i.label, i.href, i.roles])).toEqual(
      SECCIONES_TIENDA.map((s) => [s.etiqueta, s.href, [...s.roles]]),
    );
    for (const i of grupo!.items) expect(i.icon, i.label).toBeTruthy();
  });

  it("ningún otro grupo enlaza a una ruta de la tienda (Inventario y Compras salieron de «Flota»)", () => {
    for (const g of NAV_GROUPS) {
      if (g.label === NOMBRE_TIENDA) continue;
      for (const i of g.items) expect(esRutaDeTienda(i.href), `${g.label} → ${i.label}`).toBe(false);
    }
  });

  it("por rol: seis para ADMIN, COORDINADOR y DIRECCION; dos para MECANICO y SOCIO; el grupo no existe para los demás", () => {
    const seis = SECCIONES_TIENDA.map((s) => s.href);
    for (const rol of ["ADMIN", "COORDINADOR", "DIRECCION"] as Rol[]) expect(hrefsDe(rol), rol).toEqual(seis);
    for (const rol of ["MECANICO", "SOCIO"] as Rol[]) {
      expect(hrefsDe(rol), rol).toEqual(["/admin/inventory", "/admin/inventory/compras"]);
    }
    for (const rol of ["FACTURACION", "ANALISTA", "PILOTO"] as Rol[]) {
      expect(
        filterNavGroupsForRole(rol).some((g) => g.label === NOMBRE_TIENDA),
        rol,
      ).toBe(false);
    }
    expect(filterNavGroupsForRole(undefined).some((g) => g.label === NOMBRE_TIENDA)).toBe(false);
  });

  it("todas cuelgan de /admin/inventory y aun así se enciende UNA sola (la más específica)", () => {
    const activos = (pathname: string) => grupo!.items.filter((i) => itemNavActivo(pathname, i.href)).map((i) => i.label);
    expect(activos("/admin/inventory")).toEqual(["Inventario"]);
    expect(activos("/admin/inventory/7b0e0e6c-0000-4000-8000-000000000001")).toEqual(["Inventario"]);
    expect(activos("/admin/inventory/compras")).toEqual(["Compras"]);
    expect(activos("/admin/inventory/compras/7b0e0e6c-0000-4000-8000-000000000001")).toEqual(["Compras"]);
    expect(activos("/admin/inventory/balance")).toEqual(["Balance"]);
    expect(activos("/admin/inventory/ventas")).toEqual(["Ventas"]);
    expect(activos("/admin/inventory/gastos")).toEqual(["Gastos"]);
    expect(activos("/admin/inventory/bancos")).toEqual(["Bancos"]);
    // Y el «Gastos» de VuelaTour no se enciende dentro de la tienda (ni al revés).
    expect(itemNavActivo("/admin/inventory/gastos", "/admin/expenses")).toBe(false);
    expect(itemNavActivo("/admin/expenses", "/admin/inventory/gastos")).toBe(false);
  });

  it("`rolVeRuta`: Conciliación la abren Administración, Facturación y Dirección; Coordinación no (Bancos solo le explica)", () => {
    const conciliacion = "/admin/conciliacion";
    for (const rol of ["ADMIN", "FACTURACION", "DIRECCION"] as Rol[]) expect(rolVeRuta(rol, conciliacion), rol).toBe(true);
    for (const rol of ["COORDINADOR", "MECANICO", "SOCIO"] as Rol[]) expect(rolVeRuta(rol, conciliacion), rol).toBe(false);
    expect(rolVeRuta(undefined, conciliacion)).toBe(false);
    expect(rolVeRuta("MECANICO", "/admin/inventory/balance")).toBe(false);
    expect(rolVeRuta("MECANICO", "/admin/inventory")).toBe(true);
  });
});

describe("títulos", () => {
  it("la barra superior dentro del módulo lleva el nombre delante; fuera, nada cambia", () => {
    expect(getPageTitleFromPathname("/admin/inventory")).toBe("Air Shop · Inventario");
    expect(getPageTitleFromPathname("/admin/inventory/7b0e0e6c-0000-4000-8000-000000000001")).toBe("Air Shop · Inventario");
    expect(getPageTitleFromPathname("/admin/inventory/compras/abc")).toBe("Air Shop · Compras");
    expect(getPageTitleFromPathname("/admin/inventory/gastos")).toBe("Air Shop · Gastos");
    expect(getPageTitleFromPathname("/admin/inventory/balance")).toBe("Air Shop · Balance");
    expect(getPageTitleFromPathname("/admin/inventory/ventas")).toBe("Air Shop · Ventas");
    expect(getPageTitleFromPathname("/admin/inventory/bancos")).toBe("Air Shop · Bancos");
    // El «Gastos» de VuelaTour sigue llamándose «Gastos».
    expect(getPageTitleFromPathname("/admin/expenses")).toBe("Gastos");
    expect(getPageTitleFromPathname("/admin")).toBe("Inicio");
  });

  it("la pestaña del navegador lleva el nombre DETRÁS: «Gastos · Air Shop»", () => {
    expect(TITULOS_TIENDA).toEqual({
      balance: "Balance · Air Shop",
      inventario: "Inventario · Air Shop",
      ventas: "Ventas · Air Shop",
      gastos: "Gastos · Air Shop",
      bancos: "Bancos · Air Shop",
    });
    expect(tituloCompras()).toBe("Compras · Air Shop");
    expect(tituloCompras("por-recibir")).toBe("Compras · Por recibir · Air Shop");
  });
});

describe("cableado del marco y de las cuatro pantallas de dinero (leído del fuente)", () => {
  const marco = leer("src/app/admin/inventory/layout.tsx");
  const banda = leer("src/components/admin/tienda/banda-tienda.tsx");
  const ambito = leer("src/components/admin/tienda/ambito-tienda.tsx");

  it("el marco envuelve TODO /admin/inventory con el ámbito de color, la marca de <html> y la banda con el rol", () => {
    expect(marco).toContain("className={`${CLASE_MODULO_TIENDA} space-y-3`} data-marco-tienda");
    expect(marco).toContain("<AmbitoTienda />");
    expect(marco).toContain("<BandaTienda rol={me.rol} />");
    expect(marco).toContain("{children}");
    // El marco no titula la pestaña (cada página pone el suyo) ni llama al API por su cuenta.
    expect(marco).not.toContain("metadata");
    expect(marco).not.toContain("apiServer");
  });

  it("la marca de <html> se pone al entrar y se quita al salir, con los nombres de la identidad", () => {
    expect(ambito).toContain('"use client"');
    expect(ambito).toContain("html.setAttribute(ATRIBUTO_MODULO, VALOR_MODULO_TIENDA);");
    expect(ambito).toContain("html.removeAttribute(ATRIBUTO_MODULO);");
    expect(ambito).not.toContain('"data-modulo"');
  });

  it("la banda: nombre y lema de la identidad, pestañas filtradas por rol y la activa por la URL; solo clases `brand-*`", () => {
    expect(banda).toContain("{NOMBRE_TIENDA}");
    // Banda de UN renglón (10-dic-2026): el lema es la ayuda al pasar el cursor, no un renglón más.
    expect(banda).toContain("title={LEMA_TIENDA}");
    expect(banda).not.toContain("{LEMA_TIENDA}</p>");
    expect(banda).toContain("seccionesTiendaParaRol(rol)");
    expect(banda).toContain("seccionTiendaActiva(pathname)");
    expect(banda).toContain("aria-label={ETIQUETA_NAVEGACION_TIENDA}");
    expect(banda).toContain('aria-current={esActiva ? "page" : undefined}');
    // Ninguna utilidad de color fija (el violeta lo pone el ámbito).
    expect(banda).not.toMatch(/violet-|purple-|#[0-9a-fA-F]{6}\b/);
  });

  const PANTALLAS: Array<{ clave: "balance" | "ventas" | "gastos" | "bancos"; llamada: string }> = [
    { clave: "balance", llamada: "principal(getTiendaBalance(rango ?? {}))" },
    { clave: "ventas", llamada: "principal(getTiendaVentas(rango ?? {}))" },
    { clave: "gastos", llamada: "principal(listGastosAll({ unidad: UNIDAD_TIENDA, ...(rango ?? {}) }))" },
    { clave: "bancos", llamada: "principal(listGastosAll({ unidad: UNIDAD_TIENDA, ...(rango ?? {}) }))" },
  ];

  for (const { clave, llamada } of PANTALLAS) {
    it(`${clave}: candado por rol ANTES de llamar al API, UNA sola consulta principal y su título`, () => {
      const src = leer(`src/app/admin/inventory/${clave}/page.tsx`);
      expect(src).toContain('export const dynamic = "force-dynamic";');
      expect(src).toContain(`export const metadata: Metadata = { title: TITULOS_TIENDA.${clave} };`);
      expect(src).toContain(`data-pantalla-tienda="${clave}"`);
      // El candado: sin permiso se DICE y no sale ninguna llamada de dinero.
      const candado = src.indexOf("if (!puedeVerDineroTienda(me.rol)) {");
      const consulta = src.indexOf(llamada);
      expect(candado, "candado").toBeGreaterThan(-1);
      expect(consulta, llamada).toBeGreaterThan(candado);
      expect(src.slice(candado, consulta)).toContain("return <DineroTiendaSinPermiso ");
      // UNA consulta por pantalla (la base es chica): una sola `principal(` y ninguna otra lectura.
      expect(src.split("principal(").length - 1).toBe(1);
      expect(src).not.toContain("degradado.opcional(");
      expect(src).not.toContain("apiServer");
      // Si la carga falla se dice (nunca «sin datos»).
      expect(src).toContain("<TarjetaErrorCarga");
    });
  }

  it("Gastos y Bancos piden SOLO lo de la tienda (`unidad: UNIDAD_TIENDA`); nunca la lista de VuelaTour", () => {
    for (const clave of ["gastos", "bancos"]) {
      const src = leer(`src/app/admin/inventory/${clave}/page.tsx`);
      expect(src, clave).toContain("unidad: UNIDAD_TIENDA");
      expect(src, clave).not.toContain("UNIDAD_VUELATOUR");
      expect(src, clave).not.toContain("queryBaseGastos");
    }
  });

  it("el menú y la página de Inicio pintan el grupo con tono con la clase del ámbito (sin color a mano)", () => {
    for (const rel of ["src/components/admin/sidebar-nav.tsx", "src/app/admin/page.tsx"]) {
      const src = leer(rel);
      expect(src, rel).toContain("CLASE_MODULO_TIENDA");
      expect(src, rel).toContain("TONO_TIENDA");
      expect(src, rel).toMatch(/data-tono=\{g(roup)?\.tono\}/);
      expect(src, rel).not.toMatch(/violet-|purple-/);
    }
  });
});
