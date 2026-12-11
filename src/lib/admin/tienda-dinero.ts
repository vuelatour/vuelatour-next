/**
 * AIR SHOP — EL DINERO DE LA TIENDA EN PANTALLA: Balance y Ventas
 * (10-dic-2026, API 0.0.159, invariante 153 del API).
 *
 * REGLA: el panel NO calcula dinero. Aquí solo se ACOMODA y se REDACTA lo que
 * mandan `GET /v1/inventory/tienda/balance` y `…/tienda/ventas`: ninguna
 * suma, resta ni conversión. `null` = no se pudo saber ⇒ «—» (jamás 0).
 * Pesos y dólares NUNCA se suman: cada cifra lleva su moneda escrita.
 *
 * PURO (sin React ni red; prueba `__tests__/tienda-dinero.test.ts`). Ningún
 * componente redacta estas frases a mano.
 */
import { fmtMonto, fmtMxn, fmtTc } from "@/lib/format";
import { fmtDateOnly } from "@/lib/datetime";
import {
  PERIODO_TIENDA_DEFAULT,
  textoPeriodoTienda,
  tonoDe,
  type PeriodoTienda,
  type Tono,
} from "@/lib/admin/inventario-utilidad";
import { NOMBRE_EMPRESA_AVIONES, NOMBRE_TIENDA, pantallaTienda } from "@/lib/admin/tienda";
import type { SumaPorMonedaTienda, TiendaBalance, TiendaVentaFila, TiendaVentas } from "@/types/inventory";

// ───────────────────────── Lo común a las cuatro pantallas ─────────────────────────

/** El renglón chico sobre el título de Balance, Ventas, Gastos y Bancos. */
export const KICKER_DINERO_TIENDA = "Dinero de la tienda";

/** Lo que se pinta cuando el API manda `null`: no se sabe (nunca un 0). */
export const SIN_DATO = "—";

/** Parámetro del periodo en la URL (el mismo de Inventario). */
export const PARAM_PERIODO_TIENDA = "periodo";

/**
 * Enlace de un chip de periodo: el default («Todo») no se escribe en la URL.
 * `conservar` (11-dic-2026) son los OTROS parámetros de la pantalla que el
 * chip no debe perder (la vista del Balance: `{ vista: "excel" }`); van
 * después del periodo y los vacíos no se escriben. Sin él, la URL de siempre.
 */
export function hrefPeriodoTienda(
  base: string,
  periodo: PeriodoTienda,
  conservar?: Readonly<Record<string, string | null | undefined>>,
): string {
  const q = new URLSearchParams();
  if (periodo !== PERIODO_TIENDA_DEFAULT) q.set(PARAM_PERIODO_TIENDA, periodo);
  for (const [k, v] of Object.entries(conservar ?? {})) {
    if (v && k !== PARAM_PERIODO_TIENDA) q.set(k, v);
  }
  const txt = q.toString();
  return txt ? `${base}?${txt}` : base;
}

/** «este mes (hasta hoy) · 01/12/2026 – 10/12/2026» / «todo el historial». */
export function textoRangoPeriodoTienda(
  periodo: PeriodoTienda,
  rango: { desde: string; hasta: string } | null,
): string {
  const nombre = textoPeriodoTienda(periodo);
  return rango ? `${nombre} · ${fmtDateOnly(rango.desde)} – ${fmtDateOnly(rango.hasta)}` : nombre;
}

/** Pesos del API: `null` ⇒ «—». */
export function pesosONada(v: number | null | undefined): string {
  return v == null ? SIN_DATO : fmtMxn(v);
}

/** Dólares del API, con la moneda escrita: `null` ⇒ «—». */
export function dolaresONada(v: number | null | undefined): string {
  return v == null ? SIN_DATO : fmtMonto(v, "USD");
}

/**
 * Una suma por moneda del API, cada moneda en SU cifra: los pesos siempre y
 * los dólares solo cuando los hay. Jamás se juntan en un número.
 */
export function partesSumaTienda(s: Pick<SumaPorMonedaTienda, "mxn" | "usd">): string[] {
  return s.usd !== 0 ? [fmtMxn(s.mxn), fmtMonto(s.usd, "USD")] : [fmtMxn(s.mxn)];
}

const plural = (n: number, uno: string, varios: string) => `${n.toLocaleString("es-MX")} ${n === 1 ? uno : varios}`;

const cantidadTxt = (n: number) => n.toLocaleString("es-MX", { maximumFractionDigits: 3 });

// ───────────────────────── Balance: la cascada ─────────────────────────

export const TITULO_BALANCE_TIENDA = "Balance";
export const AYUDA_BALANCE_TIENDA = `Lo que ${NOMBRE_TIENDA} vendió, lo que le costó y lo que gastó. Todo lo calcula el sistema con las ventas y los gastos registrados.`;
export const TITULO_CASCADA_TIENDA = "Resultado de la tienda";
export const ETIQUETA_EXCEL_BALANCE_TIENDA = "Descargar Excel";
export const RUTA_EXCEL_BALANCE_TIENDA = "/v1/inventory/tienda/balance.xlsx";
export const ARCHIVO_EXCEL_BALANCE_TIENDA = "balance-air-shop.xlsx";

export type ClaveCascada = "ventas" | "costo" | "utilidad" | "gastos" | "resultado";

export interface RenglonCascada {
  clave: ClaveCascada;
  /** «», «−» o «=»: cómo entra el renglón a la cuenta. */
  signo: "" | "−" | "=";
  etiqueta: string;
  /** La cifra en pesos que manda el API, o «—». */
  pesos: string;
  detalle: string | null;
  /** Subtotales: se pintan con más peso. */
  fuerte: boolean;
  /** Color de la cifra (solo los subtotales lo llevan). */
  tono: Tono;
}

function detalleGastosOperacion(g: TiendaBalance["gastos_operacion"]): string {
  if (g.n === 0) return "Sin gastos propios en el periodo.";
  const cuantos = plural(g.n, "gasto", "gastos");
  if (g.usd === 0) return `${cuantos}.`;
  if (g.total_mxn == null) {
    return `${cuantos}: ${fmtMxn(g.mxn)} y ${fmtMonto(g.usd, "USD")}. ${plural(g.sin_tc_n, "gasto", "gastos")} en dólares no ${g.sin_tc_n === 1 ? "tiene" : "tienen"} tipo de cambio.`;
  }
  return `${cuantos}: ${fmtMxn(g.mxn)} y ${fmtMonto(g.usd, "USD")}${g.usd_en_mxn != null ? ` (en pesos: ${fmtMxn(g.usd_en_mxn)})` : ""}.`;
}

/**
 * Los cinco renglones del balance, EN ORDEN, con las cifras del API tal cual:
 * Ventas a los aviones → (−) Costo de lo vendido → (=) Utilidad de ventas →
 * (−) Gastos de la tienda → (=) Resultado.
 */
export function cascadaBalanceTienda(b: TiendaBalance): RenglonCascada[] {
  const v = b.ventas;
  const r = b.resultado;
  return [
    {
      clave: "ventas",
      signo: "",
      etiqueta: "Ventas a los aviones",
      pesos: pesosONada(v.mxn),
      detalle: `${cantidadTxt(v.unidades)} ${v.unidades === 1 ? "unidad vendida" : "unidades vendidas"} · ${plural(v.productos, "producto", "productos")}.`,
      fuerte: false,
      tono: "neutro",
    },
    {
      clave: "costo",
      signo: "−",
      etiqueta: "Costo de lo vendido",
      pesos: pesosONada(v.costo_mxn),
      detalle: "Lo que le costó a la tienda esa mercancía.",
      fuerte: false,
      tono: "neutro",
    },
    {
      clave: "utilidad",
      signo: "=",
      etiqueta: "Utilidad de ventas",
      pesos: pesosONada(v.utilidad_mxn),
      detalle: null,
      fuerte: true,
      tono: tonoDe(v.utilidad_mxn),
    },
    {
      clave: "gastos",
      signo: "−",
      etiqueta: "Gastos de la tienda",
      pesos: pesosONada(b.gastos_operacion.total_mxn),
      detalle: detalleGastosOperacion(b.gastos_operacion),
      fuerte: false,
      tono: "neutro",
    },
    {
      clave: "resultado",
      signo: "=",
      etiqueta: "Resultado",
      pesos: pesosONada(r.mxn),
      detalle:
        r.mxn == null
          ? "No se pudo calcular: revisa los avisos de abajo."
          : r.exacto
            ? null
            : "No está completo: hay dinero en dólares sin tipo de cambio que no entró. Revisa los avisos de abajo.",
      fuerte: true,
      tono: tonoDe(r.mxn),
    },
  ];
}

// ───────────────────────── Balance: los dólares, aparte ─────────────────────────

export const TITULO_VENTAS_EN_DOLARES = "Ventas en dólares sin tipo de cambio";
export const AYUDA_VENTAS_EN_DOLARES =
  "Van aparte: no entran al resultado en pesos. Para que entren, hay que ponerle tipo de cambio a esas ventas.";

export interface RenglonDolares {
  clave: "ventas" | "costo" | "utilidad";
  etiqueta: string;
  dolares: string;
}

/**
 * El respaldo en dólares (ventas SIN tipo de cambio). `null` en los tres =
 * no hay nada en dólares y el bloque no se pinta (devuelve `[]`).
 */
export function dolaresApartadosTienda(b: TiendaBalance): RenglonDolares[] {
  const v = b.ventas;
  if (v.usd == null && v.costo_usd == null && v.utilidad_usd == null) return [];
  return [
    { clave: "ventas", etiqueta: "Ventas", dolares: dolaresONada(v.usd) },
    { clave: "costo", etiqueta: "Costo de lo vendido", dolares: dolaresONada(v.costo_usd) },
    { clave: "utilidad", etiqueta: "Utilidad de ventas", dolares: dolaresONada(v.utilidad_usd) },
  ];
}

// ───────────────────────── Balance: lo que NO resta ─────────────────────────

export const TITULO_NO_RESTAN = "No restan: se volvieron inventario";
export const AYUDA_NO_RESTAN =
  "Este dinero se convirtió en mercancía de la bodega. Su costo se resta cuando la pieza se vende («Costo de lo vendido»); por eso aquí no se resta otra vez.";

export interface RenglonSuma {
  clave: string;
  etiqueta: string;
  /** «3 pagos», «Ninguno en el periodo»… */
  cuantos: string;
  /** Cada moneda en su cifra (vacío si no hay nada que mostrar). */
  montos: string[];
  /** Renglón chico bajo las cifras («Todo en pesos: …»); null = no hay. */
  nota: string | null;
  ayuda: string;
}

function renglonSuma(
  clave: string,
  etiqueta: string,
  s: SumaPorMonedaTienda,
  uno: string,
  varios: string,
  ayuda: string,
): RenglonSuma {
  return {
    clave,
    etiqueta,
    cuantos: s.n === 0 ? "Nada en el periodo" : plural(s.n, uno, varios),
    montos: s.n === 0 ? [] : partesSumaTienda(s),
    nota: null,
    ayuda,
  };
}

export const ETIQUETA_PAGOS_DE_COMPRAS = "Pagos de compras";
export const ETIQUETA_MERCANCIA_POR_REGISTRAR = "Mercancía por registrar";

export function noRestanTienda(b: TiendaBalance): RenglonSuma[] {
  return [
    renglonSuma(
      "compras",
      ETIQUETA_PAGOS_DE_COMPRAS,
      b.compras_pagadas,
      "pago",
      "pagos",
      "Mercancía, envío, impuestos y otros cargos de las compras.",
    ),
    renglonSuma(
      "por_registrar",
      ETIQUETA_MERCANCIA_POR_REGISTRAR,
      b.mercancia_por_registrar,
      "gasto",
      "gastos",
      `Refacciones capturadas como gasto: falta registrarlas como compra en ${pantallaTienda("gastos")} para que entren al inventario.`,
    ),
  ];
}

// ───────────────────────── Balance: inventario a costo hoy ─────────────────────────

export const TITULO_INVENTARIO_A_COSTO = "Inventario a costo hoy";
export const AYUDA_INVENTARIO_A_COSTO = "Lo que hay en la bodega en este momento. No depende del periodo elegido.";

export interface InventarioACosto {
  /** «66 productos · 1,240 piezas». */
  existencia: string;
  pesos: string;
  /** Lo comprado en dólares sin tipo de cambio, aparte; null = no hay. */
  dolaresSinTc: string | null;
  /** «Dólares pasados a pesos al tipo de cambio de hoy: 18.25»; null = sin dato. */
  notaTc: string | null;
}

export function inventarioACostoTienda(b: TiendaBalance): InventarioACosto {
  const i = b.inventario;
  const tc = fmtTc(i.tc_hoy);
  return {
    existencia: `${plural(i.productos, "producto", "productos")} · ${cantidadTxt(i.piezas)} ${i.piezas === 1 ? "pieza" : "piezas"}`,
    pesos: fmtMxn(i.valor_mxn),
    dolaresSinTc:
      i.valor_usd_sin_tc != null && i.valor_usd_sin_tc !== 0
        ? `Aparte, comprado en dólares sin tipo de cambio: ${fmtMonto(i.valor_usd_sin_tc, "USD")}`
        : null,
    notaTc: tc ? `Lo comprado en dólares va en pesos al tipo de cambio de hoy: ${tc}.` : null,
  };
}

// ───────────────────────── Balance: cuenta con VuelaTour ─────────────────────────

export const TITULO_CUENTA_CON_VUELATOUR = `Cuenta con ${NOMBRE_EMPRESA_AVIONES}`;
export const AYUDA_CUENTA_CON_VUELATOUR = `Solo para comparar: las cuentas de banco son de ${NOMBRE_EMPRESA_AVIONES}. Aquí no se resta una cifra de la otra.`;

/**
 * Los dos datos informativos: lo que salió del dinero de VuelaTour por la
 * tienda y lo que la tienda le cargó a los aviones. El panel NO los resta.
 */
export function cuentaConVuelatour(b: TiendaBalance): RenglonSuma[] {
  const c = b.cargos_a_aviones;
  const cargos = renglonSuma(
    "cargos",
    `Lo que ${NOMBRE_TIENDA} le cargó a los aviones`,
    c,
    "cargo",
    "cargos",
    "Cada venta de la tienda es un costo para el avión que la recibió.",
  );
  if (c.n > 0 && c.usd !== 0) {
    cargos.nota =
      c.mxn_total != null
        ? `Todo en pesos: ${fmtMxn(c.mxn_total)}`
        : `Todo en pesos: ${SIN_DATO} (${plural(c.sin_tc_n, "cargo", "cargos")} en dólares sin tipo de cambio)`;
  }
  return [
    renglonSuma(
      "pagado",
      `Lo que pagó ${NOMBRE_EMPRESA_AVIONES} por la tienda`,
      b.pagado_total,
      "pago",
      "pagos",
      "Compras, mercancía por registrar y gastos propios de la tienda.",
    ),
    cargos,
  ];
}

// ───────────────────────── Ventas ─────────────────────────

export const TITULO_VENTAS_TIENDA = "Ventas";
export const AYUDA_VENTAS_TIENDA = `Cada pieza que ${NOMBRE_TIENDA} le vendió a un avión. Para el avión es su costo; para la tienda, su venta.`;

/** Cómo se llama, dentro del módulo, sacar una pieza de la bodega para un avión. */
export const ETIQUETA_VENDER_A_AVION = "Vender a un avión";
/** La opción del menú ⋯ de cada producto en Inventario. */
export const ETIQUETA_VENDER_A_AVION_MENU = `${ETIQUETA_VENDER_A_AVION} (salida de bodega)`;

export const TITULO_SIN_VENTAS = "Sin ventas en el periodo";
export const DESCRIPCION_SIN_VENTAS = `Pulsa «${ETIQUETA_VENDER_A_AVION}», elige la pieza y el avión: la venta aparece aquí.`;
/** Para quien ve Ventas pero no vende (Coordinación): sin invitarlo a un botón que no tiene. */
export const DESCRIPCION_SIN_VENTAS_SOLO_CONSULTA = "Cuando se le venda una pieza a un avión, aparece aquí.";
export const TITULO_VENTAS_NO_CARGARON = "No se pudieron cargar las ventas";
export const TITULO_BALANCE_NO_CARGO = "No se pudo cargar el balance";

/** «2» o «2 · repartida entre 3 aviones» (la cantidad es la de TODA la salida). */
export function textoCantidadVenta(v: Pick<TiendaVentaFila, "cantidad" | "repartido_entre">): {
  cantidad: string;
  reparto: string | null;
} {
  return {
    cantidad: v.cantidad == null ? SIN_DATO : cantidadTxt(v.cantidad),
    reparto: v.repartido_entre > 1 ? `repartida entre ${v.repartido_entre} aviones` : null,
  };
}

/** El monto de la venta en SU moneda: «$350.00 MXN» / «$110 USD». */
export function montoVenta(v: Pick<TiendaVentaFila, "monto" | "moneda">): string {
  return v.moneda === "USD" ? fmtMonto(v.monto, "USD") : fmtMxn(v.monto);
}

/** La venta en pesos y, si fue en dólares, con qué tipo de cambio. */
export function enPesosVenta(v: Pick<TiendaVentaFila, "moneda" | "tc" | "monto_mxn">): {
  pesos: string;
  nota: string | null;
} {
  if (v.monto_mxn == null) return { pesos: SIN_DATO, nota: v.moneda === "USD" ? "sin tipo de cambio" : null };
  const tc = v.moneda === "USD" ? fmtTc(v.tc) : "";
  return { pesos: fmtMxn(v.monto_mxn), nota: tc ? `T.C. ${tc}` : null };
}

export interface TotalVentas {
  clave: "n" | "mxn" | "usd" | "total";
  etiqueta: string;
  valor: string;
  nota: string | null;
}

/** Los totales de la pantalla, tal como los manda el API (nada se suma aquí). */
export function totalesVentasTienda(t: TiendaVentas["totales"]): TotalVentas[] {
  const out: TotalVentas[] = [
    { clave: "n", etiqueta: "Ventas", valor: t.n.toLocaleString("es-MX"), nota: null },
    { clave: "mxn", etiqueta: "Vendido en pesos", valor: fmtMxn(t.mxn), nota: null },
  ];
  if (t.usd !== 0) {
    out.push({ clave: "usd", etiqueta: "Vendido en dólares", valor: fmtMonto(t.usd, "USD"), nota: null });
    out.push({
      clave: "total",
      etiqueta: "Todo en pesos",
      valor: pesosONada(t.mxn_total),
      nota:
        t.mxn_total == null
          ? `${plural(t.sin_tc_n, "venta", "ventas")} en dólares sin tipo de cambio: no se ${t.sin_tc_n === 1 ? "puede" : "pueden"} pasar a pesos.`
          : "Los dólares, al tipo de cambio de cada venta.",
    });
  }
  return out;
}

/** Texto para la búsqueda rápida de la tabla de ventas. */
export function textoBusquedaVenta(v: TiendaVentaFila): string {
  return [v.producto, v.numero_parte, v.matricula, fmtDateOnly(v.fecha)].filter(Boolean).join(" ");
}
