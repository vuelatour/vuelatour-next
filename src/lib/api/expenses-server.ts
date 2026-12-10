import { apiServer } from "./server";
import { esCampoDesconocidoParaApi, sinCampos } from "./campo-opcional";
import type { GastoListResponse, OtrosGastosResponse } from "@/types/expenses";
import { CAMPO_UNIDAD, UNIDAD_VUELATOUR, type UnidadNegocio } from "@/lib/admin/tienda";

export interface ListFuelLoadsQuery {
  /** Rango sobre fecha_gasto (DATE), normalmente el mes elegido. */
  desde?: string;
  hasta?: string;
  aeronave_id?: string;
}

/**
 * Cargas de combustible (gastos categoría GAS) del periodo, SIN cap:
 * pagina con offset hasta cubrir `count` (patrón anti-cap-200) para que el
 * resumen mensual por avión nunca sume un mes incompleto.
 */
export async function listFuelLoads(query: ListFuelLoadsQuery = {}) {
  const limit = 200;
  const base = { categoria: "GAS", limit, ...query };
  const first = await apiServer<GastoListResponse>("/v1/expenses", {
    searchParams: { ...base, offset: 0 },
    cache: "no-store",
  });
  const data = [...first.data];
  while (data.length < first.count) {
    const page = await apiServer<GastoListResponse>("/v1/expenses", {
      searchParams: { ...base, offset: data.length },
      cache: "no-store",
    });
    if (page.data.length === 0) break; // defensa anti-bucle si count cambió
    data.push(...page.data);
  }
  return { data, count: first.count };
}

export interface ListGastosQuery {
  /** Categoría que NO se lista (API 0.0.90): Gastos manda «NOMINA» porque la
   *  nómina vive en su módulo. Un API previo responde 400 «property
   *  excluir_categoria should not exist» y `listGastos` relee SIN el campo. */
  excluir_categoria?: string;
  vuelo_id?: string;
  aeronave_id?: string;
  usuario_captura_id?: string;
  categoria?: string;
  estatus_comprobante?: string;
  /** PENDIENTE | SOLICITADA | FACTURADA | NO_FACTURABLE, o el agregado
   *  NO_FACTURADA (pend. o sol. — NO_FACTURABLE queda fuera: no está por
   *  facturar). */
  estatus_facturacion?: string;
  medio_pago?: string;
  /** Pagos de una compra de refacciones concreta. */
  compra_id?: string;
  /** COMPRAS FUERA DE GASTOS (6-nov-2026, API 0.0.122, invariante 118 del
   *  API): true = SIN los gastos ligados a una compra (Gastos lo manda
   *  siempre, salvo en una vista enfocada). Un API previo responde 400
   *  «property sin_compras should not exist» y `listGastos` relee SIN el
   *  campo (la lista de siempre, con compras). */
  sin_compras?: boolean;
  /** LAS REFACCIONES VIVEN EN COMPRAS DE LA TIENDA (6-nov-2026, API 0.0.127,
   *  invariante 123): true = SIN la categoría REFACCION (Gastos lo manda
   *  junto con `sin_compras`). Un API previo responde 400 y se relee SIN el
   *  campo (lista más amplia, válida). */
  sin_refacciones?: boolean;
  /** SOLO los gastos ligados a una compra («Gastos de compras» de
   *  Inventario/Tienda). NO se tolera en un API previo: releer sin él
   *  traería TODOS los gastos como si fueran de compras. */
  solo_compras?: boolean;
  /** UNIDAD DE NEGOCIO (10-dic-2026, API 0.0.159, invariante 153 del API):
   *  `VUELATOUR` = sin lo que salió por la tienda (Gastos lo manda siempre,
   *  salvo en una vista enfocada); `TIENDA` = SOLO lo de Air Shop (sus
   *  pantallas Gastos y Bancos). Sin el campo, las dos. Un API previo
   *  responde 400 «property unidad should not exist»: con `VUELATOUR` se
   *  relee SIN el campo (lista más amplia, válida); con `TIENDA` NO se
   *  tolera (releer sin él traería TODOS los gastos como si fueran de la
   *  tienda). */
  unidad?: UnidadNegocio;
  pendientes?: boolean;
  duplicados?: boolean;
  /** Conciliación con el banco: true = cubiertos por cargos, false = sin
   *  cubrir (incluye parciales). Sin el campo, todos. */
  conciliado?: boolean;
  /** Fecha de CAPTURA (día Cancún): lo subido desde esa fecha, sin importar la fecha del ticket. */
  capturado_desde?: string;
  capturado_hasta?: string;
  /** fecha (default: fecha_gasto desc, luego llegada) | captura (capturado_en
   *  desc: "lo último que capturaron"). El Excel del API respeta el mismo orden. */
  orden?: "fecha" | "captura";
  desde?: string;
  hasta?: string;
  /** «Por pagar» (19-oct-2026, API 0.0.95): true = estado ≠ PAGADO. Solo
   *  con la capacidad (`config.gastos_por_pagar`): un API previo daría 400. */
  por_pagar?: boolean;
  limit?: number;
  offset?: number;
}

function pedirGastos(query: ListGastosQuery) {
  return apiServer<GastoListResponse>("/v1/expenses", {
    searchParams: query as Record<string, string | number | boolean | undefined>,
    cache: "no-store",
  });
}

/**
 * Campos que un API previo puede no conocer y cuya ausencia deja una lista
 * VÁLIDA (solo más amplia): `excluir_categoria` (API ≤ 0.0.89),
 * `sin_compras` (API ≤ 0.0.121) y `unidad` (API ≤ 0.0.158) — este último
 * SOLO cuando vale `VUELATOUR` (`seTolera`). `solo_compras` NO está aquí a
 * propósito.
 */
const CAMPOS_TOLERADOS = ["excluir_categoria", "sin_compras", "sin_refacciones", CAMPO_UNIDAD] as const satisfies readonly (keyof ListGastosQuery)[];

/**
 * ¿Soltar ese campo deja una lista válida? `unidad=TIENDA` NO: sin él
 * vendrían todos los gastos de VuelaTour pintados como de la tienda.
 */
function seTolera(campo: (typeof CAMPOS_TOLERADOS)[number], query: ListGastosQuery): boolean {
  if (query[campo] == null) return false;
  return campo !== CAMPO_UNIDAD || query.unidad === UNIDAD_VUELATOUR;
}

/**
 * Pide una página tolerando un API previo (skew de deploy, 16-oct-2026): si
 * la consulta trae uno de `CAMPOS_TOLERADOS` y el API responde el 400
 * «property <campo> should not exist», RELEE sin ese campo (patrón
 * `esApiSinRangoFechas`), tantas veces como campos tolerados haya. Es un GET
 * deliberado con OTROS parámetros, no el reintento automático de `apiFetch`
 * (prohibido en 4xx). Un 400 de otro campo o un 5xx suben como siempre.
 * Devuelve también la consulta que funcionó, para que las páginas siguientes
 * no repitan el 400.
 */
async function pedirGastosTolerante(
  query: ListGastosQuery,
): Promise<{ res: GastoListResponse; query: ListGastosQuery }> {
  let actual = query;
  for (let intento = 0; intento <= CAMPOS_TOLERADOS.length; intento++) {
    try {
      return { res: await pedirGastos(actual), query: actual };
    } catch (err) {
      const { status, message } = (err ?? {}) as { status?: unknown; message?: unknown };
      const campo = CAMPOS_TOLERADOS.find(
        (c) => seTolera(c, actual) && esCampoDesconocidoParaApi(status, message, c),
      );
      if (!campo) throw err;
      actual = sinCampos(actual as Record<string, unknown>, [campo]) as ListGastosQuery;
    }
  }
  return { res: await pedirGastos(actual), query: actual };
}

/** Bandeja de gastos para verificación en oficina. */
export async function listGastos(query: ListGastosQuery = {}) {
  return (await pedirGastosTolerante(query)).res;
}

/**
 * TODOS los gastos del filtro, SIN cap: pagina con offset hasta cubrir
 * `count` (patrón anti-cap-200, igual que `listFuelLoads`). Prod ya rebasó
 * los 500 gastos y el corte silencioso hacía parecer "no guardado" un gasto
 * que sí existía (auditoría 29-ago).
 */
export async function listGastosAll(
  query: Omit<ListGastosQuery, "limit" | "offset"> = {},
) {
  const limit = 200;
  const { res: first, query: efectiva } = await pedirGastosTolerante({ ...query, limit, offset: 0 });
  const data = [...first.data];
  while (data.length < first.count) {
    const page = await pedirGastos({ ...efectiva, limit, offset: data.length });
    if (page.data.length === 0) break; // defensa anti-bucle si count cambió
    data.push(...page.data);
  }
  return { data, count: first.count };
}

/**
 * Otros gastos del periodo (generales OTRO/FIJO/INDIRECTO sin vuelo) con su
 * reparto entre aviones y el resumen por moneda. Default del API: mes
 * corriente en hora Cancún.
 */
export function listOtrosGastos(query: { desde?: string; hasta?: string } = {}) {
  return apiServer<OtrosGastosResponse>("/v1/expenses/otros-gastos", {
    searchParams: query,
    cache: "no-store",
  });
}

/** Firma las fotos de recibos (bucket privado). */
export function signFuelPhotos(paths: string[]) {
  if (paths.length === 0) return Promise.resolve<Record<string, string>>({});
  return apiServer<Record<string, string>>("/v1/expenses/photo-urls", {
    method: "POST",
    body: { paths },
    cache: "no-store",
  });
}

/**
 * Gastos personales del dueño (categoría PERSONAL_DUENO) del periodo, SIN
 * cap: pagina con offset hasta cubrir `count` (mismo patrón anti-cap que
 * `listFuelLoads`) para que el seguimiento mensual nunca quede incompleto.
 */
export async function listGastosPersonales(
  query: { desde?: string; hasta?: string } = {},
) {
  const limit = 200;
  const base = { categoria: "PERSONAL_DUENO", limit, ...query };
  const first = await apiServer<GastoListResponse>("/v1/expenses", {
    searchParams: { ...base, offset: 0 },
    cache: "no-store",
  });
  const data = [...first.data];
  while (data.length < first.count) {
    const page = await apiServer<GastoListResponse>("/v1/expenses", {
      searchParams: { ...base, offset: data.length },
      cache: "no-store",
    });
    if (page.data.length === 0) break; // defensa anti-bucle si count cambió
    data.push(...page.data);
  }
  return { data, count: first.count };
}
