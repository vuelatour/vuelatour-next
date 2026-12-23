import type { ListResponse } from "./aircraft";
import type { EstadoUsuario, Rol } from "./me";

export interface User {
  id: string;
  supabase_auth_id: string | null;
  /** Null en pilotos externos sin correo de contacto. */
  email: string | null;
  nombre: string;
  rol: Rol;
  estado: EstadoUsuario;
  tiene_fondo_caja: boolean;
  tarjeta_terminacion: string | null;
  /**
   * También vuela (doble rol): entra a selectores de piloto y horas.
   * Ausente con un API previo al 2-oct-2026 en la lista de PILOTOS (no lo
   * mandaba): el switch «También es piloto» se pinta deshabilitado y el
   * campo nunca viaja — un `false` por omisión le quitaría el doble rol.
   */
  es_piloto?: boolean;
  es_piloto_externo: boolean;
  /**
   * Razón social (Aero Charter) en vez de persona. ADITIVO (API 0.0.97,
   * invariante 95): el selector de propietarios del avión lo rotula «Empresa».
   */
  es_empresa?: boolean;
  telefono: string | null;
  /**
   * Nombre corto con el que la oficina lo conoce, para el título del evento
   * de Google Calendar (`Saab N4142R cun-mid-cun 10:00`). Ausente con API
   * viejo; vacío ⇒ el API usa el primer nombre.
   */
  apodo?: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
  /**
   * Solo en la RESPUESTA de una baja (23-dic-2026, API 0.0.162, ADITIVO): el
   * usuario tiene su caja chica ABIERTA y hay que cerrarla desde Caja chica.
   * Ausente en cualquier otro caso (y en las listas).
   */
  caja_abierta?: { fondo_id: string };
  /**
   * Dispositivos con token push registrados (3-sep-2026). 0 = no recibe
   * avisos (eventos, vuelos): oficina debe avisarle por otro medio. Ausente
   * con API viejo — nunca inventar un 0.
   */
  push_dispositivos?: number;
}

export type UserListResponse = ListResponse<User>;
