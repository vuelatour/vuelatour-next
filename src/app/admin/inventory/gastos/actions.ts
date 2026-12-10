"use server";

import { revalidatePath } from "next/cache";
import { apiServer } from "@/lib/api/server";
import { isApiError } from "@/lib/api/errors";
import { mensajeErrorAccionGasto } from "@/lib/admin/gasto-acciones";
import { esUuid } from "@/lib/admin/url-params";
import { RUTA_TIENDA, UNIDAD_TIENDA, UNIDAD_VUELATOUR } from "@/lib/admin/tienda";
import {
  TEXTO_GASTO_TIENDA_FALLO,
  TEXTO_REGRESAR_FALLO,
  cuerpoCambiarUnidad,
  type CuerpoGastoTienda,
} from "@/lib/admin/tienda-gastos";
import type { Gasto } from "@/types/expenses";

/**
 * ACCIONES DEL DINERO DE AIR SHOP (10-dic-2026, API 0.0.159, invariante 153
 * del API). Nunca lanzan: `{ ok, data } | { ok: false, error, code, status }`.
 * El `error` es el `message` del API, que ya viene redactado para el
 * operador (se pinta tal cual); se decide por `code`, nunca por el texto.
 */
export interface ResultadoTienda<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  status?: number;
}

function fallo<T>(err: unknown, respaldo: string): ResultadoTienda<T> {
  if (isApiError(err)) {
    return {
      ok: false,
      error: mensajeErrorAccionGasto(err.status, err.message),
      code: err.code,
      status: err.status,
    };
  }
  return { ok: false, error: respaldo, code: "SIN_CONEXION" };
}

/** Lo que cambia cuando entra o sale dinero de la tienda. */
function revalidarTienda() {
  // Todas las pantallas del módulo (Balance, Ventas, Gastos, Bancos, Compras…).
  revalidatePath(RUTA_TIENDA, "layout");
  // Un pago en efectivo de un fondo mueve la caja chica.
  revalidatePath("/admin/caja-chica", "layout");
}

/** Los campos que el alta de la tienda puede mandar: NUNCA avión, vuelo ni tramo. */
const CAMPOS_ALTA_TIENDA = [
  "categoria",
  "monto",
  "moneda",
  "fecha_gasto",
  "medio_pago",
  "notas",
  "estatus_comprobante",
  "tc_gasto",
  "tarjeta_terminacion",
  "cuenta_bancaria_id",
  "folio_ticket",
  "foto_url",
] as const satisfies readonly (keyof CuerpoGastoTienda)[];

/**
 * «Registrar gasto de la tienda»: `POST /v1/expenses` con `unidad_negocio:
 * 'TIENDA'` (solo ADMIN/COORDINADOR; Dirección pasa). El cuerpo se rearma
 * aquí con la lista blanca: lo que llegue de más no viaja y la unidad se
 * fuerza a TIENDA. Sin `client_request_id` (el alta de gastos no lo tiene):
 * por eso NO se reintenta sola.
 */
export async function registrarGastoTiendaAction(cuerpo: CuerpoGastoTienda): Promise<ResultadoTienda<Gasto>> {
  const body: Record<string, unknown> = { unidad_negocio: UNIDAD_TIENDA };
  for (const campo of CAMPOS_ALTA_TIENDA) {
    const v = (cuerpo as unknown as Record<string, unknown>)?.[campo];
    if (v !== undefined && v !== null && v !== "") body[campo] = v;
  }
  try {
    const data = await apiServer<Gasto>("/v1/expenses", { method: "POST", body });
    revalidarTienda();
    return { ok: true, data };
  } catch (err) {
    return fallo(err, TEXTO_GASTO_TIENDA_FALLO);
  }
}

/**
 * «Regresar a VuelaTour»: `PATCH /v1/expenses/:id/unidad` con SOLO la unidad
 * (monto, fecha, categoría, banco y comprobante no se tocan). Idempotente.
 * 409 `GASTO_DE_COMPRA` si es el pago de una compra (mensaje del API).
 */
export async function regresarGastoAVuelatourAction(id: string): Promise<ResultadoTienda<Gasto>> {
  if (!esUuid(id)) return { ok: false, error: "Gasto inválido.", code: "ENTRADA_INVALIDA", status: 400 };
  try {
    const data = await apiServer<Gasto>(`/v1/expenses/${id}/unidad`, {
      method: "PATCH",
      body: cuerpoCambiarUnidad(UNIDAD_VUELATOUR),
    });
    revalidarTienda();
    // Vuelve a contar en los libros de VuelaTour.
    revalidatePath("/admin/expenses");
    revalidatePath("/admin/otros-gastos");
    return { ok: true, data };
  } catch (err) {
    return fallo(err, TEXTO_REGRESAR_FALLO);
  }
}
