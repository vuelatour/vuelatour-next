"use server";

import { revalidatePath } from "next/cache";
import { CODIGO_MES_CERRADO } from "@/lib/admin/mes-cerrado";
import { apiServer } from "@/lib/api/server";
import { isApiError } from "@/lib/api/errors";
import { esUuid } from "@/lib/admin/url-params";
import { FondoFormSchema, FondoUpdateSchema, MovimientoFormSchema } from "./schema";
import type {
  CajaFondo,
  CajaMovimiento,
  CambioMontoFondo,
  DatosCierreCaja,
  ResumenCierreCaja,
} from "@/types/caja-chica";

export interface ActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  /** ADITIVOS (16-oct-2026, API 0.0.88): solo en el 409 `MES_CERRADO`. */
  code?: string;
  details?: unknown;
}

function fail<T>(err: unknown): ActionResult<T> {
  if (isApiError(err)) {
    return {
      ok: false,
      error: err.message,
      ...(err.code === CODIGO_MES_CERRADO ? { code: err.code, details: err.details } : {}),
    };
  }
  return { ok: false, error: err instanceof Error ? err.message : "Error desconocido" };
}

/**
 * Como `fail`, pero SIEMPRE reenvía `code` y `details` del API: los diálogos
 * de cerrar / reabrir / cambiar el monto deciden por CÓDIGO (409
 * `CAJA_CON_EFECTIVO`, `CAJA_FONDEA_OTRAS`, `USUARIO_DADO_DE_BAJA`…), nunca
 * por el texto.
 */
function failConCodigo<T>(err: unknown): ActionResult<T> {
  if (isApiError(err)) {
    return { ok: false, error: err.message, code: err.code, details: err.details };
  }
  return { ok: false, error: err instanceof Error ? err.message : "Error desconocido" };
}

function stripEmpty<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === "" || v === undefined) continue;
    out[k as keyof T] = v as T[keyof T];
  }
  return out;
}

export async function createFondoAction(raw: unknown): Promise<ActionResult<CajaFondo>> {
  const parsed = FondoFormSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: parsed.error.flatten().fieldErrors };
  try {
    const created = await apiServer<CajaFondo>("/v1/caja-chica/fondos", {
      method: "POST",
      body: stripEmpty(parsed.data),
    });
    revalidatePath("/admin/caja-chica");
    return { ok: true, data: created };
  } catch (err) {
    return fail(err);
  }
}

export async function updateFondoAction(id: string, raw: unknown): Promise<ActionResult<CajaFondo>> {
  const parsed = FondoUpdateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: parsed.error.flatten().fieldErrors };
  try {
    const updated = await apiServer<CajaFondo>(`/v1/caja-chica/fondos/${id}`, {
      method: "PATCH",
      body: stripEmpty(parsed.data),
    });
    revalidatePath("/admin/caja-chica");
    revalidatePath(`/admin/caja-chica/${id}`);
    return { ok: true, data: updated };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Registra un movimiento en `fondoId`. Desde una caja MADRE (15-oct-2026)
 * se llama con el id de la caja HIJA y `opciones.fondoMadreId`: el API
 * escribe solo el reintegro espejo en la madre (`insertarEspejo`), y aquí se
 * recarga también la pantalla de la madre para que se vea el espejo nuevo y
 * el por reponer actualizado de esa hija.
 */
export async function createCajaMovimientoAction(
  fondoId: string,
  raw: unknown,
  opciones?: { fondoMadreId?: string },
): Promise<ActionResult<CajaMovimiento>> {
  const parsed = MovimientoFormSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: parsed.error.flatten().fieldErrors };
  try {
    const created = await apiServer<CajaMovimiento>(
      `/v1/caja-chica/fondos/${fondoId}/movimientos`,
      { method: "POST", body: stripEmpty(parsed.data) },
    );
    revalidatePath("/admin/caja-chica");
    revalidatePath(`/admin/caja-chica/${fondoId}`);
    const madre = opciones?.fondoMadreId;
    if (madre && madre !== fondoId && esUuid(madre)) revalidatePath(`/admin/caja-chica/${madre}`);
    return { ok: true, data: created };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Corrige un movimiento ya registrado (caso Mari, 18-ago: el ingreso quedó
 * sin la fecha real y no había forma de arreglarlo). El saldo es derivado:
 * recalcula solo.
 */
export async function updateCajaMovimientoAction(
  id: string,
  fondoId: string,
  raw: unknown,
): Promise<ActionResult<CajaMovimiento>> {
  const parsed = MovimientoFormSchema.safeParse(raw);
  if (!parsed.success)
    return { ok: false, fieldErrors: parsed.error.flatten().fieldErrors };
  try {
    const updated = await apiServer<CajaMovimiento>(
      `/v1/caja-chica/movimientos/${id}`,
      { method: "PATCH", body: stripEmpty(parsed.data) },
    );
    revalidatePath("/admin/caja-chica");
    revalidatePath(`/admin/caja-chica/${fondoId}`);
    return { ok: true, data: updated };
  } catch (err) {
    return fail(err);
  }
}

/** Elimina un movimiento de caja (la UI confirma antes — regla permanente). */
export async function deleteCajaMovimientoAction(
  id: string,
  fondoId: string,
): Promise<ActionResult> {
  try {
    await apiServer(`/v1/caja-chica/movimientos/${id}`, { method: "DELETE" });
    revalidatePath("/admin/caja-chica");
    revalidatePath(`/admin/caja-chica/${fondoId}`);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

// =============================================================================
// Cerrar / reabrir una caja y cambiar el monto del fondo (23-dic-2026, API
// 0.0.162). Textos y decisiones: `lib/admin/caja-chica-fondo.ts`.
// =============================================================================

/** Respuesta de `POST fondos/:id/cerrar`: la fila del fondo + lo que quedó registrado. */
export type CierreCajaRespuesta = CajaFondo & {
  resumen_cierre?: ResumenCierreCaja | null;
  movimiento_id?: string | null;
};

/** Respuesta de `POST fondos/:id/monto`: la fila del fondo + el cambio registrado. */
export type CambioMontoRespuesta = CajaFondo & {
  cambio?: CambioMontoFondo | null;
  movimiento_id?: string | null;
};

/**
 * Lo que el diálogo «Cerrar caja» enseña ANTES de confirmar. Solo lee: no
 * revalida nada (el diálogo debe seguir montado).
 */
export async function previewCierreCajaAction(id: string): Promise<ActionResult<DatosCierreCaja>> {
  if (!esUuid(id)) return { ok: false, error: "Caja no válida" };
  try {
    const data = await apiServer<DatosCierreCaja>(`/v1/caja-chica/fondos/${id}/cierre`);
    return { ok: true, data };
  } catch (err) {
    return failConCodigo(err);
  }
}

/**
 * Cierra la caja. `efectivo_devuelto` viaja SOLO cuando el libro dice que la
 * persona conserva efectivo (el API lo exige ahí: 409 `CAJA_CON_EFECTIVO`).
 * Recarga también la pantalla de la caja que la fondeaba: su «Para solicitar
 * a la empresa» cambia.
 */
export async function cerrarFondoAction(
  id: string,
  cuerpo: { efectivo_devuelto?: boolean; notas?: string },
): Promise<ActionResult<CierreCajaRespuesta>> {
  if (!esUuid(id)) return { ok: false, error: "Caja no válida" };
  const body: { efectivo_devuelto?: boolean; notas?: string } = {};
  if (typeof cuerpo?.efectivo_devuelto === "boolean") body.efectivo_devuelto = cuerpo.efectivo_devuelto;
  const notas = typeof cuerpo?.notas === "string" ? cuerpo.notas.trim() : "";
  if (notas) body.notas = notas;
  try {
    const data = await apiServer<CierreCajaRespuesta>(`/v1/caja-chica/fondos/${id}/cerrar`, {
      method: "POST",
      body,
    });
    revalidatePath("/admin/caja-chica");
    revalidatePath(`/admin/caja-chica/${id}`);
    const madre = data?.resumen_cierre?.caja_madre?.fondo_id ?? data?.fondo_origen_id;
    if (madre && madre !== id && esUuid(madre)) revalidatePath(`/admin/caja-chica/${madre}`);
    return { ok: true, data };
  } catch (err) {
    return failConCodigo(err);
  }
}

/** Reabre una caja cerrada (la UI confirma antes). */
export async function reabrirFondoAction(id: string): Promise<ActionResult<CajaFondo>> {
  if (!esUuid(id)) return { ok: false, error: "Caja no válida" };
  try {
    const data = await apiServer<CajaFondo>(`/v1/caja-chica/fondos/${id}/reabrir`, {
      method: "POST",
      body: {},
    });
    revalidatePath("/admin/caja-chica");
    revalidatePath(`/admin/caja-chica/${id}`);
    const madre = data?.fondo_origen_id;
    if (madre && madre !== id && esUuid(madre)) revalidatePath(`/admin/caja-chica/${madre}`);
    return { ok: true, data };
  } catch (err) {
    return failConCodigo(err);
  }
}

/**
 * Cambia el monto del fondo. `entregado` viaja SOLO cuando el diálogo lo
 * preguntó (fondo fijo que ya tenía monto y cambia): con `true` el API
 * registra la diferencia aparte como «Aumento de fondo» / «Reducción de
 * fondo» (y su espejo en la caja que la fondea).
 */
export async function cambiarMontoFondoAction(
  id: string,
  cuerpo: { monto_fondo: number; entregado?: boolean },
): Promise<ActionResult<CambioMontoRespuesta>> {
  if (!esUuid(id)) return { ok: false, error: "Caja no válida" };
  const monto = Number(cuerpo?.monto_fondo);
  if (!Number.isFinite(monto) || !(monto > 0)) return { ok: false, error: "Monto inválido" };
  const body: { monto_fondo: number; entregado?: boolean } = { monto_fondo: monto };
  if (typeof cuerpo?.entregado === "boolean") body.entregado = cuerpo.entregado;
  try {
    const data = await apiServer<CambioMontoRespuesta>(`/v1/caja-chica/fondos/${id}/monto`, {
      method: "POST",
      body,
    });
    revalidatePath("/admin/caja-chica");
    revalidatePath(`/admin/caja-chica/${id}`);
    const madre = data?.fondo_origen_id;
    if (madre && madre !== id && esUuid(madre)) revalidatePath(`/admin/caja-chica/${madre}`);
    return { ok: true, data };
  } catch (err) {
    return failConCodigo(err);
  }
}
