"use server";

import { revalidatePath } from "next/cache";
import { listCards } from "@/lib/api/cards-server";
import { apiServer } from "@/lib/api/server";
import { isApiError } from "@/lib/api/errors";
import {
  APODO_API_VIEJO,
  esRechazoPorApodo,
  normalizarApodo,
} from "@/lib/admin/usuario-apodo";
import {
  motivoSoloConsulta,
  type MotivoSoloConsulta,
  type OpcionCajaMadre,
} from "@/lib/admin/caja-chica-fondo";
import { soloCamposEnviados } from "@/lib/admin/pilotos-edicion";
import { SocioRapidoSchema, UserFormSchema, UserInviteSchema } from "./schema";
import type { User } from "@/types/users";

export interface ActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  /** `code` / `details` del API cuando la falla vino de él (ADITIVOS, 19-oct-2026). */
  code?: string;
  details?: unknown;
}

/**
 * Alta rápida de un SOCIO sin acceso (19-oct-2026, invariante 95 del API):
 * `POST /v1/users/socios`. El 409 `SOCIO_YA_EXISTE` llega con su `code` y
 * `details.usuario` para que el selector elija al existente en vez de
 * duplicarlo. No revalida: lo llama un selector dentro de una ventana que
 * sigue montada.
 */
export async function createSocioAction(raw: unknown): Promise<ActionResult<User>> {
  const parsed = SocioRapidoSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: parsed.error.flatten().fieldErrors };
  try {
    const creado = await apiServer<User>("/v1/users/socios", {
      method: "POST",
      body: { nombre: parsed.data.nombre, es_empresa: parsed.data.es_empresa === true },
    });
    return { ok: true, data: creado };
  } catch (err) {
    if (isApiError(err)) {
      return { ok: false, error: err.message, code: err.code ?? undefined, details: err.details };
    }
    return fail(err);
  }
}

function fail<T>(err: unknown): ActionResult<T> {
  if (isApiError(err)) return { ok: false, error: err.message };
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

/**
 * API viejo (todavía sin `apodo` en el DTO): Nest corre con
 * `forbidNonWhitelisted` y responde 400 «property apodo should not exist».
 * Se cambia por un mensaje que la oficina entienda, solo cuando ESTE guardado
 * mandó el campo (tolerancia pedida el 17-sep-2026).
 */
function fallaUsuario<T>(err: unknown, mandoApodo: boolean): ActionResult<T> {
  if (mandoApodo && isApiError(err) && esRechazoPorApodo(err.message)) {
    return { ok: false, error: APODO_API_VIEJO };
  }
  return fail(err);
}

/**
 * Apodo normalizado para el API: sin espacios de sobra (el título del evento
 * pega piezas con un espacio) y `null` explícito cuando se vació — el `""`
 * lo tiraría `stripEmpty` y borrarlo sería un no-op silencioso.
 */
function normalizarApodoPayload<T extends Record<string, unknown>>(
  data: T,
): T & { apodo?: string | null } {
  if (!("apodo" in data)) return data;
  const valor = data.apodo;
  if (typeof valor !== "string") return data; // null explícito o ausente
  const limpio = normalizarApodo(valor);
  return { ...data, apodo: limpio === "" ? null : limpio };
}

export async function createUserAction(raw: unknown): Promise<ActionResult<User>> {
  const parsed = UserInviteSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: parsed.error.flatten().fieldErrors };
  // En el alta no hay valor previo: el apodo solo viaja si se capturó
  // (`stripEmpty` tira el "" y el `null` no llega a armarse aquí).
  const body = stripEmpty(normalizarApodoPayload(parsed.data));
  if (body.apodo === null) delete body.apodo;
  try {
    const created = await apiServer<User>("/v1/users", {
      method: "POST",
      body,
    });
    revalidatePath("/admin/users");
    return { ok: true, data: created };
  } catch (err) {
    return fallaUsuario(err, "apodo" in body);
  }
}

export async function updateUserAction(id: string, raw: unknown): Promise<ActionResult<User>> {
  const parsed = UserFormSchema.partial().safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: parsed.error.flatten().fieldErrors };
  // El diálogo manda `apodo`, la tarjeta y las banderas de piloto SOLO si
  // cambiaron (null = borrar). La validación NO puede reinyectar lo que el
  // diálogo quitó (revisión 2-oct-2026: un `.default(false)` de zod mandaba
  // `es_piloto: false` en cada guardado): solo viajan las llaves enviadas.
  const enviado = soloCamposEnviados(raw, parsed.data) as typeof parsed.data;
  const body = stripEmpty(normalizarApodoPayload(enviado));
  try {
    const updated = await apiServer<User>(`/v1/users/${id}`, {
      method: "PATCH",
      body,
    });
    revalidatePath("/admin/users");
    return { ok: true, data: updated };
  } catch (err) {
    return fallaUsuario(err, "apodo" in body);
  }
}

/**
 * Baja de un usuario. Devuelve la fila que responde el API: desde el 0.0.162
 * (23-dic-2026) trae `caja_abierta` cuando el usuario tiene su caja chica
 * abierta, y quien llama avisa que hay que cerrarla.
 */
export async function deactivateUserAction(id: string): Promise<ActionResult<User | null>> {
  try {
    const fila = await apiServer<User | null>(`/v1/users/${id}`, { method: "DELETE" });
    revalidatePath("/admin/users");
    return { ok: true, data: fila ?? null };
  } catch (err) {
    return fail(err);
  }
}

export interface ResendInvitationResult {
  sent: boolean;
  email: string;
}

export async function resendInvitationAction(
  id: string,
): Promise<ActionResult<ResendInvitationResult>> {
  try {
    const data = await apiServer<ResendInvitationResult>(
      `/v1/users/${id}/resend-invitation`,
      { method: "POST" },
    );
    return { ok: true, data };
  } catch (err) {
    return fail(err);
  }
}

export interface ResetPasswordResult {
  created_auth_user: boolean;
  supabase_auth_id: string;
}

export async function resetUserPasswordAction(
  id: string,
  password: string,
): Promise<ActionResult<ResetPasswordResult>> {
  if (!password || password.length < 6) {
    return { ok: false, error: "La contraseña debe tener al menos 6 caracteres" };
  }
  try {
    const data = await apiServer<{ ok: true } & ResetPasswordResult>(
      `/v1/users/${id}/reset-password`,
      {
        method: "POST",
        body: { password },
      },
    );
    revalidatePath("/admin/users");
    revalidatePath("/admin/pilots");
    return {
      ok: true,
      data: {
        created_auth_user: data.created_auth_user,
        supabase_auth_id: data.supabase_auth_id,
      },
    };
  } catch (err) {
    return fail(err);
  }
}

// ===== Caja chica vinculada (20-ago-2026): configurar desde Usuarios =====

export interface CajaVinculoInfo {
  fondo: {
    id: string;
    moneda: string;
    fondo_origen_id: string | null;
    /**
     * Lo que decidió el API para quien pregunta: true = el vínculo de esta
     * caja no lo cambia esa persona (el PATCH respondería 403). Es SU caja y
     * la fondea otra (0.0.164, invariante 157), o es de otra persona y no es
     * quien la fondea ni Dirección (0.0.165, invariante 158), o es de otra
     * persona y no la fondea ninguna caja (0.0.166, invariante 159: ahí el
     * diálogo todavía puede ofrecer colgarla de la caja de quien pregunta,
     * `planVinculoCaja`). Con un API previo va en false.
     */
    solo_consulta: boolean;
    /** De quién es la caja en solo consulta (elige el texto); null = se puede cambiar. */
    motivo_consulta: MotivoSoloConsulta | null;
  } | null;
  /**
   * Cajas activas que pueden ser madre (con su dueño y moneda) y, por caja,
   * lo que el API dijo de quien pregunta: si la mueve y si la fondea otra.
   */
  opciones: OpcionCajaMadre[];
}

/** Fondo del usuario + cajas candidatas a madre, para el diálogo de vínculo. */
export async function getCajaVinculoAction(
  usuarioId: string,
): Promise<ActionResult<CajaVinculoInfo>> {
  try {
    const res = await apiServer<{
      data: Array<{
        id: string;
        usuario_id: string;
        moneda: string;
        fondo_origen_id?: string | null;
        caja_propia_solo_consulta?: boolean;
        caja_solo_consulta?: boolean;
        usuario?: { nombre?: string } | null;
      }>;
    }>("/v1/caja-chica/fondos?activo=true&limit=200");
    const fondos = res.data ?? [];
    const propio = fondos.find((f) => f.usuario_id === usuarioId) ?? null;
    // Lo decide el API para quien pregunta; aquí solo se lee (sin las llaves,
    // API previo ⇒ null y el diálogo queda como antes).
    const motivoConsulta = propio
      ? motivoSoloConsulta({ meId: null, rol: null, fondo: propio })
      : null;
    return {
      ok: true,
      data: {
        fondo: propio
          ? {
              id: propio.id,
              moneda: propio.moneda,
              fondo_origen_id: propio.fondo_origen_id ?? null,
              solo_consulta: motivoConsulta != null,
              motivo_consulta: motivoConsulta,
            }
          : null,
        opciones: fondos
          .filter((f) => f.usuario_id !== usuarioId)
          .map((f) => ({
            fondoId: f.id,
            nombre: f.usuario?.nombre ?? "—",
            moneda: f.moneda,
            // Lo que decidió el API para quien pregunta; sin la llave (API
            // previo) no se afirma nada y la caja se ofrece como antes.
            ...(typeof f.caja_solo_consulta === "boolean"
              ? { laMueve: !f.caja_solo_consulta }
              : {}),
            tieneMadre: f.fondo_origen_id != null,
          })),
      },
    };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Vincula (o desvincula) la caja del usuario con su caja madre. Con
 * `retroactivo`, las reposiciones YA registradas también generan su espejo
 * (descuenta el fondeo histórico de la madre).
 */
export async function setCajaOrigenAction(
  fondoId: string,
  origenFondoId: string | null,
  retroactivo: boolean,
): Promise<ActionResult> {
  try {
    await apiServer(`/v1/caja-chica/fondos/${fondoId}`, {
      method: "PATCH",
      body: {
        fondo_origen_id: origenFondoId,
        ...(origenFondoId && retroactivo ? { retroactivo: true } : {}),
      },
    });
    revalidatePath("/admin/caja-chica");
    revalidatePath("/admin/users");
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

/** Opción de tarjeta para el selector "Tarjeta corp." de usuarios/pilotos. */
export interface CardOption {
  terminacion: string;
  nombre_titular: string;
  /**
   * Dueño en el catálogo (2-oct-2026, aditivo): «Editar datos» del piloto
   * solo ofrece tarjetas libres o ya suyas (`opcionesTarjetaPiloto`).
   */
  usuario_id?: string | null;
}

/**
 * Tarjetas ACTIVAS del catálogo para el selector del diálogo de usuario
 * (26-ago: la terminación ya no es texto libre — se elige del catálogo y el
 * API vincula la tarjeta real). Los diálogos se autoabastecen al abrir.
 */
export async function listCardsOptionsAction(): Promise<ActionResult<CardOption[]>> {
  try {
    const res = await listCards({ limit: 100 });
    return {
      ok: true,
      data: res.data.map((c) => ({
        terminacion: c.terminacion,
        nombre_titular: c.nombre_titular,
        usuario_id: c.usuario_id ?? null,
      })),
    };
  } catch (err) {
    return fail(err);
  }
}
