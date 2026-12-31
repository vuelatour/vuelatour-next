import type { PorPagarCajaItem } from "@/lib/admin/gasto-por-pagar";
import type { UbicacionBalanceGasto } from "@/types/conciliacion";

export type TipoMovimientoCaja = "REPOSICION" | "REINTEGRO" | "AJUSTE";
export type MonedaCaja = "MXN" | "USD";

export interface CajaUsuario {
  nombre: string;
  email: string;
  rol: string;
  /** ADITIVO (23-dic-2026, API 0.0.162): INACTIVO = dado de baja en Usuarios. */
  estado?: string | null;
}

/** Cuándo y quién cerró una caja (23-dic-2026, API 0.0.162). */
export interface CierreCaja {
  fecha: string;
  por_nombre: string | null;
  notas: string | null;
}

export interface CajaFondo {
  /** Caja al revés: `saldo` = lo POR REPONER (sube al gastar, 0 al reponer). */
  es_acumulada?: boolean;
  id: string;
  usuario_id: string;
  moneda: MonedaCaja;
  activo: boolean;
  notas: string | null;
  created_at: string;
  updated_at: string;
  usuario?: CajaUsuario | null;
  saldo: number;
  /** Monto nominal del fondo (a cuánto se repone). Null = sin fijar. */
  monto_fondo?: number | string | null;
  /** Última REPOSICIÓN registrada; null si nunca ha habido. */
  ultima_reposicion?: { fecha: string; monto: number } | null;
  /** Caja MADRE que fondea a esta (espejos automáticos). Null = sin vínculo. */
  fondo_origen_id?: string | null;
  /**
   * ADITIVO (23-dic-2026, API 0.0.162): en la lista de cajas CERRADAS
   * (`?activo=false`) y en el detalle de una caja cerrada. `null` = se cerró
   * antes de que existiera la bitácora; ausente = caja abierta o API previo.
   */
  cierre?: CierreCaja | null;
  /**
   * ADITIVO (28-dic-2026, API 0.0.164, invariante 157 del API): ¿quien
   * pregunta tiene esta caja en SOLO CONSULTA (es la suya y la fondea otra)?
   * Es la misma regla con la que el API rechaza sus escrituras (403
   * `CAJA_PROPIA_SOLO_CONSULTA`). Ausente = API previo.
   */
  caja_propia_solo_consulta?: boolean;
  /**
   * ADITIVO (30-dic-2026, API 0.0.165, invariante 158 del API): ¿quien
   * pregunta NO mueve esta caja? Su caja propia fondeada por otra, o una
   * caja que fondea otra persona (la mueven quien la fondea y Dirección; al
   * resto el API le responde 403 `CAJA_FONDEADA_SOLO_CONSULTA`). Desde el API
   * 0.0.166 (invariante 159) también una caja que NADIE fondea y es de otra
   * persona (la mueven su dueño y Dirección; 403 `CAJA_AJENA_SOLO_CONSULTA`):
   * se distingue porque `fondo_origen_id` viene en null. Ausente = API previo
   * o lectura caída.
   */
  caja_solo_consulta?: boolean;
}

export interface CajaMovimiento {
  id: string;
  fondo_id: string;
  tipo: TipoMovimientoCaja;
  monto: number;
  moneda: MonedaCaja;
  fecha: string;
  autorizado_por: string | null;
  referencia: string | null;
  notas: string | null;
  registrado_por: string;
  created_at: string;
  autorizado?: { nombre: string } | null;
  registrado?: { nombre: string } | null;
  /** Espejo de un fondeo automático: sigue a su origen, no se edita directo. */
  espejo_de_id?: string | null;
  /**
   * ADITIVO (23-dic-2026, API 0.0.162): el AJUSTE nació de un cambio del
   * monto del fondo o de un cierre de caja. Su monto y su tipo no se corrigen
   * a mano (409 `MOVIMIENTO_DE_CAMBIO_DE_FONDO`); la fecha y las notas sí.
   */
  cambio_fondo_id?: string | null;
}

export interface HistorialEntry {
  id: string;
  fecha: string;
  /**
   * `fondo` (23-dic-2026, API 0.0.162) = cambio del MONTO del fondo: no mueve
   * efectivo (`monto` 0, `tipo` «CAMBIO_FONDO») y solo dice de cuánto a
   * cuánto (`fondo_anterior` → `fondo_nuevo`).
   */
  origen: "caja" | "gasto" | "fondo";
  tipo: string;
  monto: number;
  descripcion: string | null;
  saldo: number;
  /**
   * ADITIVOS (23-dic-2026, API 0.0.162). `etiqueta`: el nombre del renglón
   * tal como lo redacta el API («Aumento de fondo», «Entrega del aumento de
   * fondo», «Devolución por cierre de caja»…); sin ella, el de siempre.
   */
  etiqueta?: string | null;
  fondo_anterior?: number | null;
  fondo_nuevo?: number | null;
  cambio_fondo_id?: string | null;
  /**
   * Lo POR REPONER tras esta entrada (≥ 0), fuente única del API
   * (`porReponerCaja`); ADITIVO desde el 5-sep-2026.
   */
  por_reponer?: number | null;
  /** Vuelo del gasto en efectivo (null en movimientos de caja). */
  vuelo_id?: string | null;
  vuelo_folio?: number | null;
  /**
   * ¿En qué balance, mes y hoja vive el gasto? (15-oct-2026, ADITIVO; solo en
   * las entradas `origen: "gasto"`). Lo decide SOLO el API
   * (`ubicacionBalanceDeGasto`, invariante 72): la misma forma que
   * `GET /v1/conciliacion/movimientos`. Sin la llave (API previo o lectura
   * caída) ⇒ sin línea ni enlaces; `null` ⇒ no vive en ninguna celda con
   * vínculo (sin enlaces).
   */
  balance?: UbicacionBalanceGasto | null;
  /**
   * ¿A QUIÉN se repuso? (15-oct-2026, ADITIVO; invariante 83 del API). Solo
   * en las entradas `origen: "caja"` cuyo movimiento es un ESPEJO de una
   * reposición en una caja hija: la caja de esa reposición y su dueño, con
   * el nombre VIVO (`usuario.nombre`). `null` = la reposición o su caja no
   * volvieron en la lectura. Sin la llave (API previo, lectura caída o
   * entrada que no es espejo) ⇒ el renglón dice lo de siempre (o la
   * referencia «Fondeo a X»; ver `repuestoADeEntrada`).
   */
  repuesto_a?: RepuestoA | null;
}

/** La caja hija (y su dueño) de la reposición que originó un espejo. */
export interface RepuestoA {
  fondo_id: string;
  usuario_id: string;
  nombre: string | null;
}

/**
 * Una caja que ESTA caja fondea (15-oct-2026, invariante 83 del API): las
 * hijas ACTIVAS con `fondo_origen_id` = este fondo, ordenadas por nombre.
 * `por_reponer` (≥ 0) es la última fila del libro de esa caja: la MISMA cifra
 * que su tarjeta «Por reponer» y que su Excel de lo pendiente. El panel no la
 * recalcula.
 */
export interface CajaFondeada {
  fondo_id: string;
  usuario_id: string;
  nombre: string | null;
  moneda: MonedaCaja;
  activo: boolean;
  por_reponer: number;
  ultima_reposicion: { fecha: string; monto: number } | null;
  /**
   * Fondo consolidado de la caja madre (27-oct-2026, ADITIVOS del API
   * 0.0.109; ausentes = API previo): fondo asignado, si es acumulada, el
   * efectivo que conserva (saldo crudo de su libro) y sus gastos pendientes.
   * Se pintan con `lib/admin/caja-chica-madre.ts`; el panel no suma nada.
   */
  monto_fondo?: number | null;
  es_acumulada?: boolean;
  saldo_libro?: number;
  gastos_pendientes?: ConteoMontoCaja;
  /**
   * ADITIVO (30-dic-2026, API 0.0.165): ¿quien pregunta NO mueve esta caja
   * (no es quien la fondea ni Dirección)? Con true no se le ofrece «Cambiar
   * fondo» ni reponerle desde la caja madre. Ausente = API previo.
   */
  caja_solo_consulta?: boolean;
}

/** «N movimientos por $X» (X positivo), tal como lo manda el API. */
export interface ConteoMontoCaja {
  n: number;
  total: number;
}

/**
 * FONDO CONSOLIDADO de una caja MADRE (27-oct-2026, API 0.0.109, ADITIVO):
 * lo que la oficina pidió ver de un vistazo — fondo total, lo asignado a los
 * colaboradores, lo que debe estar en la caja madre, lo que salió desde la
 * última reposición (por solicitar) y si el libro cuadra con el fondo. TODO
 * lo calcula el API (`resumenCajaMadre`) sumando libros que ya existen; aquí
 * solo se formatea.
 */
export interface ResumenCajaMadre {
  fondo_total: number | null;
  cajas: number;
  asignado_colaboradores: number;
  fondo_propio: number | null;
  efectivo_colaboradores: number;
  pendiente_colaboradores: number;
  gastos_pendientes_colaboradores: ConteoMontoCaja;
  gastos_pendientes: ConteoMontoCaja;
  entregas_pendientes: ConteoMontoCaja;
  otros_pendientes: number;
  /**
   * Para solicitar a la empresa. Desde el API 0.0.113 (28-oct-2026, regla de
   * Mary) = lo que debe estar en mi caja − saldo del libro (null sin fondo
   * total); hasta el 0.0.112 era lo que salió de la caja desde la última
   * reposición (y viajaba siempre como número). `salidas_pendientes` dice
   * cuál de las dos es: ver `porSolicitarDe`.
   */
  por_solicitar: number | null;
  /** ADITIVO (28-oct-2026, API 0.0.113): lo que salió de la caja desde la última reposición. */
  salidas_pendientes?: number;
  efectivo_libro: number;
  /**
   * ADITIVO (23-dic-2026, API 0.0.162): cuánto cambió «debe estar en mi caja»
   * desde la última reposición SIN que se moviera efectivo por eso (se cerró
   * o reabrió una caja que fondea, o cambió un monto de fondo). 0 = nada;
   * ausente = API previo.
   */
  cambio_fondo_propio?: number;
  efectivo_esperado: number | null;
  diferencia: number | null;
}

export interface CajaFondoListResponse {
  data: CajaFondo[];
  count: number;
  limit: number;
  offset: number;
  /**
   * ADITIVO (23-dic-2026, API 0.0.162), solo en la lista de cajas ABIERTAS:
   * cuántas cajas cerradas hay. Ausente = API previo o lectura caída (no se
   * afirma que no haya ninguna).
   */
  cerradas?: number;
}

/**
 * Lo que el diálogo «Cerrar caja» enseña ANTES de confirmar (23-dic-2026,
 * `GET /v1/caja-chica/fondos/:id/cierre`). Todo sale del MISMO libro que la
 * tarjeta y el Excel de esa caja; el panel no calcula nada.
 */
export interface DatosCierreCaja {
  fondo_id: string;
  usuario_id: string;
  nombre: string | null;
  moneda: MonedaCaja;
  activo: boolean;
  es_acumulada: boolean;
  monto_fondo: number | null;
  saldo_libro: number;
  /** Efectivo que la persona conserva según el libro (≥ 0). */
  efectivo_en_caja: number;
  /** Lo que la empresa le debe según el libro (≥ 0). */
  se_le_debe: number;
  por_reponer: number;
  gastos_pendientes: ConteoMontoCaja;
  usuario_inactivo: boolean;
  caja_madre: { fondo_id: string; nombre: string | null } | null;
  puede_cerrar: boolean;
  codigo_bloqueo: string | null;
  motivo_bloqueo: string | null;
}

/** Lo que responde `POST …/fondos/:id/cerrar` además de la fila del fondo. */
export interface ResumenCierreCaja {
  fecha: string;
  efectivo_devuelto: number;
  saldo_pendiente: number;
  por_reponer: number;
  gastos_pendientes: ConteoMontoCaja;
  caja_madre: { fondo_id: string; nombre: string | null } | null;
}

/** Lo que responde `POST …/fondos/:id/monto` además de la fila del fondo. */
export interface CambioMontoFondo {
  id: string;
  fecha: string;
  monto_anterior: number | null;
  monto_nuevo: number;
  diferencia: number;
}

export interface CajaFondoDetail extends CajaFondo {
  movimientos: CajaMovimiento[];
  historial: HistorialEntry[];
  /**
   * Cajas que ESTA caja fondea (15-oct-2026, ADITIVO; última llave del
   * detalle). `[]` = no fondea a nadie; `null` = falló una lectura; ausente =
   * API previo. Con `null`/ausente el panel NO ofrece el selector ni dice
   * «no fondea» (ver `cajasParaReponer`).
   */
  cajas_fondeadas?: CajaFondeada[] | null;
  /**
   * Fondo consolidado de la caja MADRE (27-oct-2026, API 0.0.109, ADITIVO):
   * solo cuando fondea a alguien; `null` = la lectura de las hijas cayó;
   * ausente = API previo o caja que no fondea. Ver `resumenMadreDeFondo`.
   */
  resumen_madre?: ResumenCajaMadre | null;
  /**
   * Gastos EFECTIVO «por pagar» vigentes (19-oct-2026, API 0.0.95, ADITIVO):
   * NO son del libro (no tocan saldo ni lo por reponer) hasta marcarlos
   * pagados. Ausente = API previo. Leerlo vía `porPagarDeFondo`.
   */
  por_pagar?: PorPagarCajaItem[] | null;
  /** Σ de `por_pagar` en la moneda del fondo (la calcula el API). */
  por_pagar_total?: number | string | null;
}
