import { apiServer } from "./server";
import { isApiError } from "./errors";
import type {
  InventarioItemDetail,
  InventarioItemResumen,
  InventarioListResponse,
  InventarioUbicacion,
  MovimientoEliminado,
  MovimientoListResponse,
  TiendaBalance,
  TiendaResumen,
  TiendaVentas,
} from "@/types/inventory";
import type { TiendaBalanceLibroResponse } from "@/types/libro-excel";

export interface ListInventarioQuery {
  q?: string;
  categoria?: string;
  activo?: boolean;
  bajo_stock?: boolean;
  /** Acotan SOLO las ventas/ganancia por ítem (YYYY-MM-DD, día Cancún); sin ellos = acumulado. */
  desde?: string;
  hasta?: string;
  /**
   * Ubicación del catálogo (uuid) o `sin` (sin ubicación nueva). SOLO con el
   * API 0.0.35 y la migración 20260925000001 (un API previo responde 400 por
   * `forbidNonWhitelisted`; sin migración, 503). La LISTA del panel filtra en
   * el navegador sobre la bodega completa y no lo manda: lo usa el Excel.
   */
  ubicacion?: string;
  limit?: number;
  offset?: number;
}

export function listInventario(query: ListInventarioQuery = {}) {
  return apiServer<InventarioListResponse>("/v1/inventory/items", {
    searchParams: query as Record<string, string | number | boolean | undefined>,
    cache: "no-store",
  });
}

/**
 * Inventario COMPLETO, sin cap: el API acepta a lo más 300 por consulta
 * (`@Max(300)` del DTO — pedir 500 era un 400 y la tabla se quedaba sin
 * nada), así que se pagina con offset hasta cubrir `count` (patrón anti-cap
 * de expenses-server). Con la alta masiva la bodega pasa de una página y,
 * pidiendo una sola, la tabla "perdía" ítems. Los totales valorizados del
 * API son POR PÁGINA: aquí se re-suman sobre todo lo leído. `bajo_stock` no
 * se acepta: el API lo filtra DESPUÉS de paginar y descuadraría el offset
 * (la página filtra localmente).
 */
export async function listInventarioTodo(
  query: Omit<ListInventarioQuery, "limit" | "offset" | "bajo_stock"> = {},
): Promise<
  Pick<InventarioListResponse, "data" | "count" | "valor_total_usd" | "valor_total_mxn"> & {
    /** Σ en DÓLARES de lo comprado sin T.C. — JAMÁS se suma con los pesos. */
    valor_total_usd_sin_tc: number;
    ventas_total_mxn: number;
    ganancia_total_mxn: number;
    /**
     * UTILIDAD DE LA TIENDA (25-sep-2026): DOS sumas, una por moneda, sobre
     * lo que manda el API por ítem. null = ningún ítem trae utilidad en esa
     * moneda (nunca se inventa un 0).
     */
    utilidad_total_mxn: number | null;
    utilidad_total_usd: number | null;
    /**
     * API 0.0.36: Σ de la utilidad de las ventas dólar-sobre-dólar EN
     * DÓLARES (dato secundario de la tarjeta; los pesos ya la incluyen
     * convertida). null = ninguna.
     */
    utilidad_total_usd_original: number | null;
    /** Margen vigente (de la 1.ª página). Ausente = API previo. */
    margen_venta_pct?: number;
    /** T.C. oficial de hoy y regla de costo (de la 1.ª página). Ausentes = API previo. */
    tc_hoy?: InventarioListResponse["tc_hoy"];
    regla_costo?: InventarioListResponse["regla_costo"];
  }
> {
  const limit = 300;
  const base = { ...query, limit };
  const first = await listInventario({ ...base, offset: 0 });
  const data = [...first.data];
  while (data.length < first.count) {
    const page = await listInventario({ ...base, offset: data.length });
    if (page.data.length === 0) break; // defensa anti-bucle si count cambió
    data.push(...page.data);
  }
  const round2 = (n: number) => Math.round(n * 100) / 100;
  return {
    data,
    count: first.count,
    valor_total_usd: round2(data.reduce((s, d) => s + (Number(d.valor_usd) || 0), 0)),
    // DOS monedas, DOS sumas: `valor_mxn` trae SOLO pesos reales y lo
    // comprado en dólares sin T.C. se suma APARTE, en dólares (invariante 8
    // del API, 22-sep-2026). Juntarlas aquí reintroduciría el bug que
    // reportó el cliente, esta vez en el panel.
    valor_total_mxn: round2(data.reduce((s, d) => s + (Number(d.valor_mxn) || 0), 0)),
    valor_total_usd_sin_tc: round2(
      data.reduce((s, d) => s + (Number(d.valor_usd_sin_tc) || 0), 0),
    ),
    // Ganancia / pérdida acumulada de la bodega (Σ de lo que manda el API por
    // ítem; null = ese ítem nunca vendió con precio y no suma).
    ventas_total_mxn: round2(data.reduce((s, d) => s + (Number(d.ventas_mxn) || 0), 0)),
    ganancia_total_mxn: round2(data.reduce((s, d) => s + (Number(d.ganancia_mxn) || 0), 0)),
    // Utilidad de la tienda: pesos y dólares en DOS sumas (la misma regla del
    // valorizado de arriba). Con un API previo `utilidad_mxn` no existe y se
    // lee `ganancia_mxn`, que es el mismo número.
    utilidad_total_mxn: sumaONulo(data.map((d) => d.utilidad_mxn ?? d.ganancia_mxn)),
    utilidad_total_usd: sumaONulo(data.map((d) => d.utilidad_usd)),
    utilidad_total_usd_original: sumaONulo(data.map((d) => d.utilidad_usd_original)),
    ...(typeof first.margen_venta_pct === "number"
      ? { margen_venta_pct: first.margen_venta_pct }
      : {}),
    ...(first.tc_hoy !== undefined ? { tc_hoy: first.tc_hoy } : {}),
    ...(first.regla_costo ? { regla_costo: first.regla_costo } : {}),
  };
}

/** Σ de los valores conocidos, a centavos; null si ninguno es número. */
function sumaONulo(valores: Array<number | string | null | undefined>): number | null {
  let hay = false;
  let s = 0;
  for (const v of valores) {
    if (v == null || v === "") continue;
    const n = Number(v);
    if (!Number.isFinite(n)) continue;
    hay = true;
    s += n;
  }
  return hay ? Math.round(s * 100) / 100 : null;
}

// ───────────── Catálogo de ubicaciones y utilidad de la tienda (25-sep-2026) ─────────────

/**
 * Catálogo de ubicaciones de bodega. Tres desenlaces, como
 * `listMovimientosEliminados`, y NUNCA lanza (es accesorio de la lista):
 * - `disponible:false` → el API no conoce la RUTA (404, API previo) o falta
 *   la migración (503 con `code` MIGRACION_PENDIENTE): la lista se pinta
 *   como antes (texto de `ubicacion`) y no se ofrecen filtro ni «Mover a…».
 * - `falla:true` → la lectura falló por otra cosa (502/503 de un deploy de
 *   Railway, red): tampoco se ofrecen las herramientas, y la página lo AVISA.
 *   Un 503 SIN ese código no es «falta la migración» (lección de Facturas
 *   emitidas, 24-sep-2026).
 * - normal → las filas (orden y nombre del API).
 * 401/403 degrada en silencio (no es falla pasajera).
 */
export interface UbicacionesResultado {
  disponible: boolean;
  data: InventarioUbicacion[];
  falla: boolean;
}

export async function listUbicaciones(
  opts: { incluirInactivas?: boolean } = {},
): Promise<UbicacionesResultado> {
  try {
    const data = await apiServer<InventarioUbicacion[]>("/v1/inventory/ubicaciones", {
      searchParams: opts.incluirInactivas ? { incluir_inactivas: true } : undefined,
      cache: "no-store",
    });
    return { disponible: true, data: Array.isArray(data) ? data : [], falla: false };
  } catch (err) {
    if (isApiError(err)) {
      if (err.status === 404) return { disponible: false, data: [], falla: false };
      if (err.status === 503 && err.code === "MIGRACION_PENDIENTE") {
        return { disponible: false, data: [], falla: false };
      }
      if (err.status === 401 || err.status === 403) {
        return { disponible: false, data: [], falla: false };
      }
    }
    console.error("[admin] no se pudo cargar el catálogo de ubicaciones", err);
    return { disponible: false, data: [], falla: true };
  }
}

/**
 * Utilidad de la tienda (`GET /v1/inventory/tienda/resumen`). Nunca lanza:
 * `null` = no se pudo saber (API previo, falla o sin permiso) y la página cae
 * al respaldo con las sumas de la lista (`utilidad_total_mxn/usd`).
 */
export async function getTiendaResumen(
  query: { desde?: string; hasta?: string } = {},
): Promise<TiendaResumen | null> {
  try {
    return await apiServer<TiendaResumen>("/v1/inventory/tienda/resumen", {
      searchParams: query as Record<string, string | undefined>,
      cache: "no-store",
    });
  } catch (err) {
    if (!(isApiError(err) && [401, 403, 404].includes(err.status))) {
      console.error("[admin] no se pudo cargar la utilidad de la tienda", err);
    }
    return null;
  }
}

/**
 * BALANCE DE AIR SHOP (`GET /v1/inventory/tienda/balance`, 10-dic-2026, API
 * 0.0.159): ventas, costo, gastos propios y resultado de la tienda, ya
 * calculados por el API. Sin fechas = todo el historial. LANZA si falla: es
 * la llamada PRINCIPAL de su pantalla (se envuelve con `principal()`); una
 * sola llamada por pantalla.
 */
export function getTiendaBalance(query: { desde?: string; hasta?: string } = {}) {
  return apiServer<TiendaBalance>("/v1/inventory/tienda/balance", {
    searchParams: query as Record<string, string | undefined>,
    cache: "no-store",
  });
}

/** El balance de la tienda como LIBRO (misma ruta de la descarga + `/libro`). */
export const RUTA_LIBRO_BALANCE_TIENDA = "/v1/inventory/tienda/balance/libro";

/**
 * BALANCE DE AIR SHOP COMO LIBRO JSON, para verlo en pantalla como el Excel
 * (11-dic-2026, API 0.0.161, invariante 154 del API). Es el MISMO libro de
 * `tienda/balance.xlsx` (mismo payload en el API, mismo libro en pyservices):
 * mismas hojas, números y colores; mismos parámetros y mismos roles que la
 * descarga. Sin fechas = todo el historial. LANZA si falla: quien la llama
 * lee el error con `errorVistaBalanceTienda`.
 */
export function getTiendaBalanceLibro(query: { desde?: string; hasta?: string } = {}) {
  return apiServer<TiendaBalanceLibroResponse>(RUTA_LIBRO_BALANCE_TIENDA, {
    searchParams: query as Record<string, string | undefined>,
    cache: "no-store",
  });
}

/**
 * VENTAS DE AIR SHOP (`GET /v1/inventory/tienda/ventas`): cada cargo de
 * bodega a un avión, con sus totales. LANZA si falla (llamada principal).
 */
export function getTiendaVentas(query: { desde?: string; hasta?: string } = {}) {
  return apiServer<TiendaVentas>("/v1/inventory/tienda/ventas", {
    searchParams: query as Record<string, string | undefined>,
    cache: "no-store",
  });
}

/**
 * Resumen del producto para el detalle (4-sep-2026; ficha sencilla
 * 25-sep-2026): bloques COMPRAS | VENTAS | RESUMEN por día + totales y
 * «dinero generado», calculados por el API con el mismo costo (último precio
 * de compra) y la misma utilidad del balance. `desde`/`hasta` (YYYY-MM-DD)
 * opcionales.
 */
export function getInventarioItemResumen(
  id: string,
  query: { desde?: string; hasta?: string } = {},
) {
  return apiServer<InventarioItemResumen>(`/v1/inventory/items/${id}/resumen`, {
    searchParams: query as Record<string, string | undefined>,
    cache: "no-store",
  });
}

export function getInventarioItem(id: string) {
  return apiServer<InventarioItemDetail>(`/v1/inventory/items/${id}`, {
    cache: "no-store",
  });
}

/**
 * Historial de movimientos de cardex ELIMINADOS del ítem (21-sep-2026).
 *
 * Tres desenlaces, y se distinguen a propósito:
 * - `disponible:false` → el API contestó 404 a la RUTA (backend sin
 *   desplegar): la acción «Eliminar» no se muestra y no se pinta la sección.
 * - `falla:true` → la lectura falló por otra cosa (502 de un deploy, red):
 *   NO se esconde la acción y la sección lo DICE. Pintar «sin eliminados»
 *   cuando la carga falló sería la mentira que la regla del panel prohíbe.
 * - normal → las filas (el API devuelve [] si falta la migración).
 *
 * Nunca lanza: es una sección ACCESORIA del detalle del ítem y no puede
 * tumbar la pantalla entera.
 */
export interface MovimientosEliminadosResultado {
  disponible: boolean;
  filas: MovimientoEliminado[];
  falla: boolean;
}

export async function listMovimientosEliminados(
  itemId: string,
): Promise<MovimientosEliminadosResultado> {
  try {
    const filas = await apiServer<MovimientoEliminado[]>(
      `/v1/inventory/items/${itemId}/movimientos-eliminados`,
      { cache: "no-store" },
    );
    return { disponible: true, filas: Array.isArray(filas) ? filas : [], falla: false };
  } catch (err) {
    // 404 = la ruta no existe en ese API (el ítem sí: la página ya lo leyó).
    if (isApiError(err) && err.status === 404) {
      return { disponible: false, filas: [], falla: false };
    }
    // 401/403 (rol sin permiso) degrada en silencio: recargar no lo arregla.
    if (isApiError(err) && (err.status === 401 || err.status === 403)) {
      return { disponible: true, filas: [], falla: false };
    }
    return { disponible: true, filas: [], falla: true };
  }
}

export interface ListMovimientosQuery {
  item_id?: string;
  aeronave_id?: string;
  tipo?: string;
  desde?: string;
  hasta?: string;
  /** true = solo movimientos con costo USD en 0 (entradas sin costo real). */
  sin_costo?: boolean;
  limit?: number;
  offset?: number;
}

export function listMovimientos(query: ListMovimientosQuery = {}) {
  return apiServer<MovimientoListResponse>("/v1/inventory/movimientos", {
    searchParams: query as Record<string, string | number | boolean | undefined>,
    cache: "no-store",
  });
}
