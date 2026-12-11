import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARCHIVO_EXCEL_BALANCE_TIENDA,
  AYUDA_BALANCE_TIENDA,
  AYUDA_CUENTA_CON_VUELATOUR,
  AYUDA_NO_RESTAN,
  AYUDA_VENTAS_EN_DOLARES,
  AYUDA_VENTAS_TIENDA,
  DESCRIPCION_SIN_VENTAS,
  ETIQUETA_MERCANCIA_POR_REGISTRAR,
  ETIQUETA_PAGOS_DE_COMPRAS,
  ETIQUETA_VENDER_A_AVION,
  ETIQUETA_VENDER_A_AVION_MENU,
  KICKER_DINERO_TIENDA,
  PARAM_PERIODO_TIENDA,
  RUTA_EXCEL_BALANCE_TIENDA,
  SIN_DATO,
  TITULO_CUENTA_CON_VUELATOUR,
  TITULO_NO_RESTAN,
  cascadaBalanceTienda,
  cuentaConVuelatour,
  dolaresApartadosTienda,
  dolaresONada,
  enPesosVenta,
  hrefPeriodoTienda,
  inventarioACostoTienda,
  montoVenta,
  noRestanTienda,
  partesSumaTienda,
  pesosONada,
  textoBusquedaVenta,
  textoCantidadVenta,
  textoRangoPeriodoTienda,
  totalesVentasTienda,
} from "@/lib/admin/tienda-dinero";
import { CLASES_GASTO_TIENDA } from "@/lib/admin/tienda-gastos";
import type { TiendaBalance, TiendaVentaFila } from "@/types/inventory";

/**
 * AIR SHOP — BALANCE Y VENTAS (10-dic-2026, API 0.0.159, invariante 153 del
 * API). REGLA: el panel NO calcula dinero. Estas pruebas lo congelan con un
 * balance cuyas cifras NO cuadran entre sí A PROPÓSITO: si algún helper
 * restara o sumara por su cuenta, pintaría otro número. También: `null` se
 * pinta «—» (jamás 0) y pesos y dólares nunca se juntan en una cifra.
 */
const leer = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");

/** Cifras que no cuadran a propósito (1000 − 600 ≠ 123.45; 123.45 − 50 ≠ 777.77). */
function balance(cambios: Partial<TiendaBalance> = {}): TiendaBalance {
  return {
    nombre: "Air Shop",
    periodo: { desde: "2026-12-01", hasta: "2026-12-10" },
    margen_venta_pct: 25,
    ventas: {
      mxn: 1000,
      costo_mxn: 600,
      utilidad_mxn: 123.45,
      usd: null,
      costo_usd: null,
      utilidad_usd: null,
      unidades: 12.5,
      productos: 3,
      sin_utilidad: 0,
    },
    gastos_operacion: { n: 2, mxn: 50, usd: 0, usd_en_mxn: null, sin_tc_n: 0, total_mxn: 50 },
    compras_pagadas: { n: 3, mxn: 9000, usd: 503.75 },
    mercancia_por_registrar: { n: 0, mxn: 0, usd: 0 },
    pagado_total: { n: 5, mxn: 9050, usd: 503.75 },
    resultado: { mxn: 777.77, exacto: true },
    avisos: [],
    cargos_a_aviones: { n: 4, mxn: 1000, usd: 0, mxn_total: 1000, sin_tc_n: 0 },
    inventario: { productos: 66, piezas: 1240, valor_mxn: 250000, valor_usd_sin_tc: null, tc_hoy: 18.25 },
    ...cambios,
  };
}

describe("lo común a las cuatro pantallas de dinero", () => {
  it("el periodo vive en la URL (`?periodo=`) y el default «Todo» no se escribe", () => {
    expect(PARAM_PERIODO_TIENDA).toBe("periodo");
    expect(hrefPeriodoTienda("/admin/inventory/balance", "todo")).toBe("/admin/inventory/balance");
    expect(hrefPeriodoTienda("/admin/inventory/balance", "mes")).toBe("/admin/inventory/balance?periodo=mes");
    expect(KICKER_DINERO_TIENDA).toBe("Dinero de la tienda");
  });

  it("el periodo se dice con sus fechas en DD/MM/AAAA", () => {
    expect(textoRangoPeriodoTienda("mes", { desde: "2026-12-01", hasta: "2026-12-10" })).toBe(
      "este mes (hasta hoy) · 01/12/2026 – 10/12/2026",
    );
    expect(textoRangoPeriodoTienda("todo", null)).toBe("todo el historial");
  });

  it("`null` = no se pudo saber ⇒ «—»; un CERO real sí se pinta", () => {
    expect(SIN_DATO).toBe("—");
    expect(pesosONada(null)).toBe("—");
    expect(pesosONada(undefined)).toBe("—");
    expect(pesosONada(0)).toBe("$0.00 MXN");
    expect(pesosONada(1850.5)).toBe("$1,850.50 MXN");
    expect(dolaresONada(null)).toBe("—");
    expect(dolaresONada(110)).toBe("$110 USD");
    expect(dolaresONada(503.75)).toBe("$503.75 USD");
  });

  it("pesos y dólares NUNCA se suman: cada moneda en SU cifra, con la moneda escrita", () => {
    expect(partesSumaTienda({ mxn: 9000, usd: 0 })).toEqual(["$9,000.00 MXN"]);
    expect(partesSumaTienda({ mxn: 9000, usd: 503.75 })).toEqual(["$9,000.00 MXN", "$503.75 USD"]);
    expect(partesSumaTienda({ mxn: 0, usd: 110 })).toEqual(["$0.00 MXN", "$110 USD"]);
  });
});

describe("Balance: la cascada pinta las cifras del API TAL CUAL", () => {
  it("cinco renglones, en orden: ventas → (−) costo → (=) utilidad → (−) gastos → (=) resultado", () => {
    const c = cascadaBalanceTienda(balance());
    expect(c.map((r) => [r.clave, r.signo, r.etiqueta, r.fuerte])).toEqual([
      ["ventas", "", "Ventas a los aviones", false],
      ["costo", "−", "Costo de lo vendido", false],
      ["utilidad", "=", "Utilidad de ventas", true],
      ["gastos", "−", "Gastos de la tienda", false],
      ["resultado", "=", "Resultado", true],
    ]);
  });

  it("NO calcula: con cifras que no cuadran entre sí pinta las del API, no una resta propia", () => {
    const c = cascadaBalanceTienda(balance());
    expect(c.map((r) => r.pesos)).toEqual(["$1,000.00 MXN", "$600.00 MXN", "$123.45 MXN", "$50.00 MXN", "$777.77 MXN"]);
    // 1000 − 600 = 400 y 123.45 − 50 = 73.45: ninguno aparece.
    for (const r of c) {
      expect(r.pesos).not.toContain("400.00");
      expect(r.pesos).not.toContain("73.45");
    }
  });

  it("`null` del API ⇒ «—» en su renglón (jamás 0), y el resultado dice por qué", () => {
    const b = balance({
      ventas: { ...balance().ventas, mxn: null, costo_mxn: null, utilidad_mxn: null },
      gastos_operacion: { n: 1, mxn: 0, usd: 110, usd_en_mxn: null, sin_tc_n: 1, total_mxn: null },
      resultado: { mxn: null, exacto: false },
    });
    const c = cascadaBalanceTienda(b);
    expect(c.map((r) => r.pesos)).toEqual(["—", "—", "—", "—", "—"]);
    expect(c[4].detalle).toBe("No se pudo calcular: revisa los avisos de abajo.");
    expect(c[4].tono).toBe("neutro");
    expect(c[2].tono).toBe("neutro");
  });

  it("el resultado INCOMPLETO se avisa aunque traiga cifra; el exacto no lleva nota", () => {
    expect(cascadaBalanceTienda(balance())[4].detalle).toBeNull();
    const incompleto = cascadaBalanceTienda(balance({ resultado: { mxn: 500, exacto: false } }))[4];
    expect(incompleto.pesos).toBe("$500.00 MXN");
    expect(incompleto.detalle).toBe(
      "No está completo: hay dinero en dólares sin tipo de cambio que no entró. Revisa los avisos de abajo.",
    );
  });

  it("el color solo en los subtotales: verde si gana, rojo si pierde, neutro en cero", () => {
    const tonos = (b: TiendaBalance) => cascadaBalanceTienda(b).map((r) => r.tono);
    expect(tonos(balance())).toEqual(["neutro", "neutro", "positivo", "neutro", "positivo"]);
    expect(
      tonos(balance({ ventas: { ...balance().ventas, utilidad_mxn: -10 }, resultado: { mxn: -60, exacto: true } })),
    ).toEqual(["neutro", "neutro", "negativo", "neutro", "negativo"]);
    expect(tonos(balance({ resultado: { mxn: 0, exacto: true } }))[4]).toBe("neutro");
  });

  it("el detalle de ventas cuenta unidades y productos (singular y plural)", () => {
    expect(cascadaBalanceTienda(balance())[0].detalle).toBe("12.5 unidades vendidas · 3 productos.");
    const una = balance({ ventas: { ...balance().ventas, unidades: 1, productos: 1 } });
    expect(cascadaBalanceTienda(una)[0].detalle).toBe("1 unidad vendida · 1 producto.");
  });

  it("el detalle de los gastos propios: sin gastos, solo pesos, con dólares convertidos y con dólares sin tipo de cambio", () => {
    const detalle = (g: TiendaBalance["gastos_operacion"]) => cascadaBalanceTienda(balance({ gastos_operacion: g }))[3].detalle;
    expect(detalle({ n: 0, mxn: 0, usd: 0, usd_en_mxn: null, sin_tc_n: 0, total_mxn: 0 })).toBe("Sin gastos propios en el periodo.");
    expect(detalle({ n: 1, mxn: 50, usd: 0, usd_en_mxn: null, sin_tc_n: 0, total_mxn: 50 })).toBe("1 gasto.");
    expect(detalle({ n: 3, mxn: 50, usd: 110, usd_en_mxn: 2007.5, sin_tc_n: 0, total_mxn: 2057.5 })).toBe(
      "3 gastos: $50.00 MXN y $110 USD (en pesos: $2,007.50 MXN).",
    );
    expect(detalle({ n: 3, mxn: 50, usd: 110, usd_en_mxn: null, sin_tc_n: 1, total_mxn: null })).toBe(
      "3 gastos: $50.00 MXN y $110 USD. 1 gasto en dólares no tiene tipo de cambio.",
    );
    expect(detalle({ n: 3, mxn: 50, usd: 220, usd_en_mxn: null, sin_tc_n: 2, total_mxn: null })).toBe(
      "3 gastos: $50.00 MXN y $220 USD. 2 gastos en dólares no tienen tipo de cambio.",
    );
  });

  it("los textos del balance y la ruta del Excel", () => {
    expect(AYUDA_BALANCE_TIENDA).toBe(
      "Lo que Air Shop vendió, lo que le costó y lo que gastó. Todo lo calcula el sistema con las ventas y los gastos registrados.",
    );
    expect(RUTA_EXCEL_BALANCE_TIENDA).toBe("/v1/inventory/tienda/balance.xlsx");
    expect(ARCHIVO_EXCEL_BALANCE_TIENDA).toBe("balance-air-shop.xlsx");
  });
});

describe("Balance: los dólares sin tipo de cambio van APARTE", () => {
  it("sin nada en dólares el bloque no se pinta", () => {
    expect(dolaresApartadosTienda(balance())).toEqual([]);
  });

  it("con algo en dólares: tres renglones EN DÓLARES; lo que no se sabe, «—»", () => {
    const b = balance({ ventas: { ...balance().ventas, usd: 330, costo_usd: 220, utilidad_usd: null } });
    expect(dolaresApartadosTienda(b)).toEqual([
      { clave: "ventas", etiqueta: "Ventas", dolares: "$330 USD" },
      { clave: "costo", etiqueta: "Costo de lo vendido", dolares: "$220 USD" },
      { clave: "utilidad", etiqueta: "Utilidad de ventas", dolares: "—" },
    ]);
    expect(AYUDA_VENTAS_EN_DOLARES).toContain("no entran al resultado en pesos");
  });
});

describe("Balance: lo que NO resta (se volvió inventario)", () => {
  it("dos renglones: pagos de compras y mercancía por registrar, cada moneda en su cifra", () => {
    const [compras, porRegistrar] = noRestanTienda(balance());
    expect(compras).toMatchObject({
      clave: "compras",
      etiqueta: "Pagos de compras",
      cuantos: "3 pagos",
      montos: ["$9,000.00 MXN", "$503.75 USD"],
    });
    expect(porRegistrar).toMatchObject({
      clave: "por_registrar",
      etiqueta: "Mercancía por registrar",
      cuantos: "Nada en el periodo",
      montos: [],
    });
    expect(porRegistrar.ayuda).toContain("falta registrarlas como compra en Air Shop → Gastos");
  });

  it("singular, y las etiquetas son las MISMAS de la columna «Tipo» de Gastos", () => {
    const b = balance({ compras_pagadas: { n: 1, mxn: 100, usd: 0 }, mercancia_por_registrar: { n: 1, mxn: 80000, usd: 0 } });
    const [compras, porRegistrar] = noRestanTienda(b);
    expect(compras.cuantos).toBe("1 pago");
    expect(compras.montos).toEqual(["$100.00 MXN"]);
    expect(porRegistrar.cuantos).toBe("1 gasto");
    expect(ETIQUETA_MERCANCIA_POR_REGISTRAR).toBe(CLASES_GASTO_TIENDA.MERCANCIA_POR_REGISTRAR.etiqueta);
    expect(ETIQUETA_PAGOS_DE_COMPRAS).toBe("Pagos de compras");
    expect(TITULO_NO_RESTAN).toBe("No restan: se volvieron inventario");
    expect(AYUDA_NO_RESTAN).toContain("por eso aquí no se resta otra vez");
  });
});

describe("Balance: inventario a costo hoy", () => {
  it("existencia, valor en pesos y con qué tipo de cambio se pasaron los dólares", () => {
    expect(inventarioACostoTienda(balance())).toEqual({
      existencia: "66 productos · 1,240 piezas",
      pesos: "$250,000.00 MXN",
      dolaresSinTc: null,
      notaTc: "Lo comprado en dólares va en pesos al tipo de cambio de hoy: 18.25.",
    });
  });

  it("lo comprado en dólares SIN tipo de cambio va aparte, en dólares; sin T.C. de hoy no se inventa la nota", () => {
    const b = balance({ inventario: { productos: 1, piezas: 1, valor_mxn: 0, valor_usd_sin_tc: 78398.88, tc_hoy: null } });
    expect(inventarioACostoTienda(b)).toEqual({
      existencia: "1 producto · 1 pieza",
      pesos: "$0.00 MXN",
      dolaresSinTc: "Aparte, comprado en dólares sin tipo de cambio: $78,398.88 USD",
      notaTc: null,
    });
    // Un 0 en dólares no es «hay dólares».
    const cero = balance({ inventario: { ...balance().inventario, valor_usd_sin_tc: 0 } });
    expect(inventarioACostoTienda(cero).dolaresSinTc).toBeNull();
  });
});

describe("Balance: cuenta con VuelaTour (solo para comparar)", () => {
  it("dos datos que el panel NO resta: lo que pagó VuelaTour por la tienda y lo que la tienda le cargó a los aviones", () => {
    const [pagado, cargos] = cuentaConVuelatour(balance());
    expect(pagado).toMatchObject({
      clave: "pagado",
      etiqueta: "Lo que pagó VuelaTour por la tienda",
      cuantos: "5 pagos",
      montos: ["$9,050.00 MXN", "$503.75 USD"],
    });
    expect(cargos).toMatchObject({
      clave: "cargos",
      etiqueta: "Lo que Air Shop le cargó a los aviones",
      cuantos: "4 cargos",
      montos: ["$1,000.00 MXN"],
    });
    expect(TITULO_CUENTA_CON_VUELATOUR).toBe("Cuenta con VuelaTour");
    expect(AYUDA_CUENTA_CON_VUELATOUR).toContain("Aquí no se resta una cifra de la otra.");
  });

  it("cargos con dólares: el «todo en pesos» es el del API; si no se pudo, «—» y cuántos faltan", () => {
    const conTotal = cuentaConVuelatour(
      balance({ cargos_a_aviones: { n: 3, mxn: 1000, usd: 110, mxn_total: 3007.5, sin_tc_n: 0 } }),
    )[1];
    // Las cifras, cada una en su moneda; el «todo en pesos» va aparte, en letra chica.
    expect(conTotal.montos).toEqual(["$1,000.00 MXN", "$110 USD"]);
    expect(conTotal.nota).toBe("Todo en pesos: $3,007.50 MXN");
    const sinTotal = cuentaConVuelatour(
      balance({ cargos_a_aviones: { n: 3, mxn: 1000, usd: 110, mxn_total: null, sin_tc_n: 1 } }),
    )[1];
    expect(sinTotal.montos).toEqual(["$1,000.00 MXN", "$110 USD"]);
    expect(sinTotal.nota).toBe("Todo en pesos: — (1 cargo en dólares sin tipo de cambio)");
    // Sin dólares no hay nada que aclarar.
    expect(cuentaConVuelatour(balance())[1].nota).toBeNull();
  });
});

describe("Ventas: cada pieza que la tienda le vendió a un avión", () => {
  const venta = (cambios: Partial<TiendaVentaFila> = {}): TiendaVentaFila => ({
    gasto_id: "g-1",
    fecha: "2026-12-09",
    aeronave_id: "a-1",
    matricula: "XA-VGV",
    movimiento_id: "m-1",
    item_id: "i-1",
    producto: "Aceite 15W-50",
    numero_parte: "AS15W50",
    cantidad: 2,
    repartido_entre: 1,
    monto: 350,
    moneda: "MXN",
    tc: null,
    monto_mxn: 350,
    ...cambios,
  });

  it("la cantidad es la de TODA la salida; si se repartió, se dice entre cuántos aviones", () => {
    expect(textoCantidadVenta(venta())).toEqual({ cantidad: "2", reparto: null });
    expect(textoCantidadVenta(venta({ cantidad: 1.5, repartido_entre: 3 }))).toEqual({
      cantidad: "1.5",
      reparto: "repartida entre 3 aviones",
    });
    expect(textoCantidadVenta(venta({ cantidad: null }))).toEqual({ cantidad: "—", reparto: null });
  });

  it("el monto va en SU moneda y, aparte, en pesos con el tipo de cambio de la venta", () => {
    expect(montoVenta(venta())).toBe("$350.00 MXN");
    expect(montoVenta(venta({ monto: 110, moneda: "USD" }))).toBe("$110 USD");
    expect(enPesosVenta(venta())).toEqual({ pesos: "$350.00 MXN", nota: null });
    expect(enPesosVenta(venta({ moneda: "USD", tc: 18.25, monto_mxn: 2007.5 }))).toEqual({
      pesos: "$2,007.50 MXN",
      nota: "T.C. 18.25",
    });
    // En dólares sin tipo de cambio NO se convierte aquí: «—».
    expect(enPesosVenta(venta({ moneda: "USD", tc: null, monto_mxn: null }))).toEqual({ pesos: "—", nota: "sin tipo de cambio" });
    expect(enPesosVenta(venta({ moneda: "MXN", monto_mxn: null }))).toEqual({ pesos: "—", nota: null });
  });

  it("los totales son los del API (aquí nada se suma): solo pesos, o pesos + dólares + «todo en pesos»", () => {
    expect(totalesVentasTienda({ n: 1240, mxn: 1000, usd: 0, mxn_total: 1000, sin_tc_n: 0 })).toEqual([
      { clave: "n", etiqueta: "Ventas", valor: "1,240", nota: null },
      { clave: "mxn", etiqueta: "Vendido en pesos", valor: "$1,000.00 MXN", nota: null },
    ]);
    // 1000 + 110 × lo que sea ≠ 9999.99: se pinta el `mxn_total` del API.
    expect(totalesVentasTienda({ n: 3, mxn: 1000, usd: 110, mxn_total: 9999.99, sin_tc_n: 0 })).toEqual([
      { clave: "n", etiqueta: "Ventas", valor: "3", nota: null },
      { clave: "mxn", etiqueta: "Vendido en pesos", valor: "$1,000.00 MXN", nota: null },
      { clave: "usd", etiqueta: "Vendido en dólares", valor: "$110 USD", nota: null },
      { clave: "total", etiqueta: "Todo en pesos", valor: "$9,999.99 MXN", nota: "Los dólares, al tipo de cambio de cada venta." },
    ]);
    const sinTc = totalesVentasTienda({ n: 3, mxn: 1000, usd: 110, mxn_total: null, sin_tc_n: 1 });
    expect(sinTc[3]).toEqual({
      clave: "total",
      etiqueta: "Todo en pesos",
      valor: "—",
      nota: "1 venta en dólares sin tipo de cambio: no se puede pasar a pesos.",
    });
    expect(totalesVentasTienda({ n: 3, mxn: 0, usd: 220, mxn_total: null, sin_tc_n: 2 })[3].nota).toBe(
      "2 ventas en dólares sin tipo de cambio: no se pueden pasar a pesos.",
    );
  });

  it("la búsqueda rápida: producto, número de parte, matrícula y fecha DD/MM/AAAA", () => {
    expect(textoBusquedaVenta(venta())).toBe("Aceite 15W-50 AS15W50 XA-VGV 09/12/2026");
    expect(textoBusquedaVenta(venta({ numero_parte: null, matricula: null }))).toBe("Aceite 15W-50 09/12/2026");
  });

  it("«Vender a un avión» ya NO manda a Inventario: es un botón que vende ahí mismo (10-dic-2026)", () => {
    expect(ETIQUETA_VENDER_A_AVION).toBe("Vender a un avión");
    expect(ETIQUETA_VENDER_A_AVION_MENU).toBe("Vender a un avión (salida de bodega)");
    // El enlace a Inventario y su instructivo («abre su menú ⋯ y elige…») se retiraron.
    const dinero = leer("src/lib/admin/tienda-dinero.ts");
    expect(dinero).not.toContain("HREF_VENDER_A_AVION");
    expect(dinero).not.toContain("AYUDA_VENDER_A_AVION");
    expect(DESCRIPCION_SIN_VENTAS).toBe("Pulsa «Vender a un avión», elige la pieza y el avión: la venta aparece aquí.");
    expect(AYUDA_VENTAS_TIENDA).toBe(
      "Cada pieza que Air Shop le vendió a un avión. Para el avión es su costo; para la tienda, su venta.",
    );
    // El menú ⋯ del producto pinta ESA constante (si se renombra uno, se renombra el otro).
    const menu = leer("src/components/admin/inventory/item-actions.tsx");
    expect(menu).toContain("{ETIQUETA_VENDER_A_AVION_MENU}");
    expect(menu).not.toContain("Vender a un avión");
  });
});

describe("el panel NO calcula dinero (leído del fuente)", () => {
  const PANTALLAS = ["balance", "ventas", "gastos", "bancos"].map((p) => `src/app/admin/inventory/${p}/page.tsx`);
  const dirPiezas = "src/components/admin/tienda";
  const PIEZAS = readdirSync(path.join(process.cwd(), dirPiezas))
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => `${dirPiezas}/${f}`);

  it("ninguna pantalla ni pieza del módulo suma, redondea o convierte por su cuenta", () => {
    expect(PIEZAS.length).toBeGreaterThanOrEqual(8);
    for (const rel of [...PANTALLAS, ...PIEZAS]) {
      const src = leer(rel);
      expect(src, rel).not.toMatch(/\.reduce\(/);
      expect(src, rel).not.toMatch(/\bMath\./);
      expect(src, rel).not.toMatch(/\.toFixed\(/);
      expect(src, rel).not.toMatch(/\bparseFloat\(/);
    }
  });

  it("Balance pinta la cascada, lo que no resta, el inventario, la cuenta y los AVISOS del API tal cual", () => {
    const src = leer("src/app/admin/inventory/balance/page.tsx");
    for (const helper of [
      "cascadaBalanceTienda(b)",
      "dolaresApartadosTienda(b)",
      "noRestanTienda(b)",
      "inventarioACostoTienda(b)",
      "cuentaConVuelatour(b)",
    ]) {
      expect(src, helper).toContain(helper);
    }
    expect(src).toContain("b.avisos.map((a, i) => (");
    expect(src).toContain("path={RUTA_EXCEL_BALANCE_TIENDA}");
  });

  it("Ventas pinta los totales del API y la tabla usa los helpers (ningún formato a mano)", () => {
    const pagina = leer("src/app/admin/inventory/ventas/page.tsx");
    expect(pagina).toContain("totalesVentasTienda(datos.totales)");
    // La venta se abre desde la cabecera, sin salir de la pantalla ni pedir la bodega al cargar.
    expect(pagina).toContain("{puedeVender && <VenderAvion />}");
    expect(pagina).not.toContain("listInventarioTodo");
    expect(pagina).not.toContain("listAircraft");
    const tabla = leer("src/components/admin/tienda/tienda-ventas-table.tsx");
    for (const helper of ["textoCantidadVenta(v)", "montoVenta(v)", "enPesosVenta(v)", "searchText={textoBusquedaVenta}"]) {
      expect(tabla, helper).toContain(helper);
    }
  });

  it("los helpers de dinero solo CUENTAN renglones: ninguna suma de montos", () => {
    for (const rel of ["src/lib/admin/tienda-dinero.ts", "src/lib/admin/tienda-gastos.ts"]) {
      const src = leer(rel);
      expect(src, rel).not.toMatch(/\.reduce\(/);
      // El único `+=` permitido es contar de uno en uno.
      expect(src, rel).not.toMatch(/\+=(?!\s*1;)/);
      expect(src, rel).not.toMatch(/\.(mxn|usd|monto|monto_mxn|total_mxn)\s*[-+*/]\s/);
    }
  });
});
