/**
 * CAJA CHICA: cerrar una caja, reabrirla y cambiar el monto del fondo
 * (23-dic-2026, API 0.0.162, invariante 155 del API).
 *
 * Pedido de la oficina (Marie, caja madre):
 *  (1) «ya se dio de baja un piloto, pero este piloto gastó todo su fondo en
 *      efectivo, entonces esos gastos están ahí volando» — no había forma de
 *      cerrar su caja: «Desactivar fondo» la escondía sin decir a dónde iba
 *      cada cosa y sin confirmación;
 *  (2) «para aumento de fondo… le tuve que poner en reposición 2000 más… esos
 *      2000 solo son de aumento de fondo y no de reembolso de gastos» — el
 *      aumento se mezclaba con la reposición.
 *
 * TODO el dinero sale del API: la vista previa del cierre
 * (`GET fondos/:id/cierre`), el renglón «Aumento de fondo» del historial y lo
 * que cambió «debe estar en mi caja». Aquí solo se redacta y se decide qué
 * falta contestar antes de guardar. La única cuenta es la resta VISIBLE del
 * diálogo del monto (nuevo − actual), que el API repite y devuelve.
 *
 * Módulo PURO (sin React ni Next). Prueba en
 * `__tests__/caja-chica-fondo.test.ts`.
 */

import { fmtDateOnly } from "@/lib/datetime";
import { puedeDescargarExcelCaja } from "@/lib/admin/caja-chica-excel";
import { esDireccion } from "@/lib/admin/roles";
import { hrefCajaChica, montoCaja, textoConteoMonto } from "@/lib/admin/caja-chica-madre";
import type {
  CajaUsuario,
  CambioMontoFondo,
  CierreCaja,
  DatosCierreCaja,
  HistorialEntry,
  MonedaCaja,
  ResumenCajaMadre,
  ResumenCierreCaja,
} from "@/types/caja-chica";

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * ¿Este rol puede cerrar y reabrir cajas y cambiar montos de fondo? Espejo de
 * `GESTION` del controlador del API (Dirección, Administración, Facturación):
 * la MISMA lista que los Excel de caja chica, a propósito.
 */
export function puedeGestionarCaja(rol: string | null | undefined): boolean {
  return puedeDescargarExcelCaja(rol);
}

// =============================================================================
// (0) La caja propia que fondea otra caja: solo consulta
// =============================================================================

/** Lo que se mira de un fondo para saber si quien lo abre solo lo consulta. */
export interface FondoParaSoloConsulta {
  usuario_id?: string | null;
  fondo_origen_id?: string | null;
  /** Lo que decidió el API para quien pregunta; ausente = API previo. */
  caja_propia_solo_consulta?: boolean | null;
  /**
   * Lo que decidió el API (0.0.165) para quien pregunta: NO mueve esta caja,
   * sea suya o de otra persona. Ausente = API previo.
   */
  caja_solo_consulta?: boolean | null;
}

/**
 * CAJA PROPIA FONDEADA POR OTRA = SOLO CONSULTA (28-dic-2026, pedido de la
 * caja madre: «que en su perfil de caja no puedan ellos mover, solo que vean
 * su fondo y sus totales, pero desde el mío mover nada más»). Quien abre SU
 * PROPIA caja, y esa caja la fondea otra, no la mueve: ni el monto del fondo,
 * ni movimientos, ni cerrarla. La mueve quien la fondea (u otra persona de
 * gestión). Dirección no tiene esta veda. Una caja sin madre (la caja madre
 * misma, las de Dirección) no cambia.
 *
 * LA REGLA ES DEL API desde el 0.0.164 (invariante 157 del API, confirmada
 * por Dirección el 28-dic-2026): toda escritura sobre esa caja responde 403
 * `CAJA_PROPIA_SOLO_CONSULTA` y el fondo trae `caja_propia_solo_consulta`
 * calculado para quien pregunta. Aquí se LEE esa respuesta; la regla local
 * (dueño + `fondo_origen_id` + no Dirección) queda solo de respaldo para un
 * API previo que no mande la llave.
 */
export function esCajaPropiaSoloConsulta(o: {
  meId: string | null | undefined;
  rol: string | null | undefined;
  fondo: FondoParaSoloConsulta;
}): boolean {
  const delApi = o.fondo.caja_propia_solo_consulta;
  if (typeof delApi === "boolean") return delApi;
  if (!o.meId || !o.fondo.usuario_id) return false;
  if (esDireccion(o.rol)) return false;
  return o.fondo.usuario_id === o.meId && o.fondo.fondo_origen_id != null;
}

/**
 * Por qué quien mira solo consulta la caja: es la suya y la fondea otra
 * (`propia`), es de otra persona y la fondea una caja que no es la de quien
 * mira (`ajena`), o es de otra persona y no la fondea ninguna caja: la caja
 * madre, una caja suelta (`sin_madre`).
 */
export type MotivoSoloConsulta = "propia" | "ajena" | "sin_madre";

/**
 * UNA CAJA FONDEADA POR OTRA SOLO LA MUEVEN QUIEN LA FONDEA Y DIRECCIÓN
 * (30-dic-2026, decisión de Dirección: «restringe para que solo la caja
 * madre y dirección muevan»). LA REGLA ES DEL API (0.0.165, invariante 158
 * del API): toda escritura de otra persona responde 403
 * `CAJA_FONDEADA_SOLO_CONSULTA` y el fondo trae `caja_solo_consulta` calculado
 * para quien pregunta (true también en su caja propia fondeada por otra).
 * Aquí solo se LEE: el panel no sabe quién es el dueño de la caja madre.
 * Sin la llave (API previo) queda la regla de la caja propia.
 *
 * UNA CAJA QUE NADIE FONDEA SOLO LA MUEVEN SU DUEÑO Y DIRECCIÓN (30-dic-2026,
 * decisión de Dirección: «si, restringe también la caja madre y las cajas
 * sin madre»; API 0.0.166, invariante 159 del API, 403
 * `CAJA_AJENA_SOLO_CONSULTA`). Es la MISMA llave `caja_solo_consulta`; el
 * motivo se distingue con `fondo_origen_id`: con vínculo la fondea otra
 * caja (`ajena`), con `null` no la fondea ninguna (`sin_madre`). Sin el campo
 * (no debería pasar: el API lo manda siempre) queda el texto de la fondeada.
 *
 * Devuelve el motivo para elegir el texto, o null si la mueve.
 */
export function motivoSoloConsulta(o: {
  meId: string | null | undefined;
  rol: string | null | undefined;
  fondo: FondoParaSoloConsulta;
}): MotivoSoloConsulta | null {
  if (esCajaPropiaSoloConsulta(o)) return "propia";
  if (o.fondo.caja_solo_consulta !== true) return null;
  return o.fondo.fondo_origen_id === null ? "sin_madre" : "ajena";
}

/** ¿Quien mira solo consulta esta caja (suya o de otra persona)? */
export function esCajaSoloConsulta(o: {
  meId: string | null | undefined;
  rol: string | null | undefined;
  fondo: FondoParaSoloConsulta;
}): boolean {
  return motivoSoloConsulta(o) != null;
}

/**
 * ¿Se pintan los controles que MUEVEN la caja («Registrar movimiento»,
 * «Editar» del fondo, menús de sus movimientos)? Solo a quien el API se lo
 * acepta (`puedeGestionarCaja`) y nunca en una caja de solo consulta (la
 * propia fondeada por otra, o la que fondea otra persona). Sin rol (`/me` no
 * contestó) se siguen ofreciendo, como hasta hoy: decide el API.
 */
export function muestraControlesDeCaja(o: {
  meId: string | null | undefined;
  rol: string | null | undefined;
  fondo: FondoParaSoloConsulta;
}): boolean {
  if (esCajaSoloConsulta(o)) return false;
  return o.rol == null || puedeGestionarCaja(o.rol);
}

export const TEXTO_CAJA_PROPIA_SOLO_CONSULTA =
  "Esta es tu caja: aquí consultas tu fondo, tus gastos y tus totales. Las reposiciones, los aumentos de fondo y las correcciones los registra quien te fondea la caja.";
export const TEXTO_MOVIMIENTO_SOLO_CONSULTA =
  "Este movimiento lo corrige quien te fondea la caja.";
/** Usuarios → «Caja chica: fondear desde…» sobre la caja propia fondeada por otra. */
export const TEXTO_VINCULO_SOLO_CONSULTA =
  "Esta es tu caja y la fondea otra: aquí solo ves de dónde se fondea. El vínculo lo cambia quien te fondea la caja.";
/** La caja de OTRA persona, fondeada por una caja que no es de quien mira. */
export const TEXTO_CAJA_AJENA_SOLO_CONSULTA =
  "Esta caja la fondea otra caja: aquí solo la consultas. Las reposiciones, los cambios de fondo y las correcciones los registran quien la fondea y Dirección.";
export const TEXTO_MOVIMIENTO_AJENA_SOLO_CONSULTA =
  "Este movimiento lo corrigen quien fondea esta caja y Dirección.";
export const TEXTO_VINCULO_AJENA_SOLO_CONSULTA =
  "A esta caja la fondea otra: aquí solo ves de dónde se fondea. El vínculo lo cambian quien la fondea y Dirección.";
/** La caja de OTRA persona que ninguna caja fondea (la caja madre, una caja suelta). */
export const TEXTO_CAJA_SIN_MADRE_SOLO_CONSULTA =
  "Esta caja es de otra persona y ninguna caja la fondea: aquí solo la consultas. La mueven su dueño y Dirección. Si se fondea desde tu caja, vincúlala en Usuarios (menú ⋯ → «Caja chica: fondear desde…») y la moverás tú.";
export const TEXTO_MOVIMIENTO_SIN_MADRE_SOLO_CONSULTA =
  "Este movimiento lo corrigen el dueño de esta caja y Dirección.";
/** Usuarios → vínculo de una caja suelta ajena, para quien no tiene una caja de la cual colgarla. */
export const TEXTO_VINCULO_SIN_MADRE_SOLO_CONSULTA =
  "A esta caja no la fondea ninguna otra. Para fondearla desde una caja, el vínculo lo pone quien mueve esa caja, o Dirección.";
/** Usuarios → vínculo de una caja suelta ajena, para quien SÍ tiene su caja: puede colgarla de la suya. */
export const TEXTO_VINCULO_COLGAR =
  "A esta caja no la fondea ninguna otra: hoy solo la mueven su dueño y Dirección. Si la fondeas desde tu caja, elígela aquí: al guardar, la mueves tú.";

/** Banda de la caja en solo consulta, según de quién es. */
export function textoCajaSoloConsulta(motivo: MotivoSoloConsulta): string {
  if (motivo === "propia") return TEXTO_CAJA_PROPIA_SOLO_CONSULTA;
  return motivo === "sin_madre" ? TEXTO_CAJA_SIN_MADRE_SOLO_CONSULTA : TEXTO_CAJA_AJENA_SOLO_CONSULTA;
}
/** Texto (lector de pantalla) del movimiento sin menú, según de quién es la caja. */
export function textoMovimientoSoloConsulta(motivo: MotivoSoloConsulta | null | undefined): string {
  if (motivo === "sin_madre") return TEXTO_MOVIMIENTO_SIN_MADRE_SOLO_CONSULTA;
  return motivo === "ajena" ? TEXTO_MOVIMIENTO_AJENA_SOLO_CONSULTA : TEXTO_MOVIMIENTO_SOLO_CONSULTA;
}
/** Usuarios → vínculo en solo consulta, según de quién es la caja. */
export function textoVinculoSoloConsulta(motivo: MotivoSoloConsulta | null | undefined): string {
  if (motivo === "sin_madre") return TEXTO_VINCULO_SIN_MADRE_SOLO_CONSULTA;
  return motivo === "ajena" ? TEXTO_VINCULO_AJENA_SOLO_CONSULTA : TEXTO_VINCULO_SOLO_CONSULTA;
}
export const ETIQUETA_SE_FONDEA_DESDE = "Se fondea desde";
export const TEXTO_MADRE_SIN_NOMBRE = "otra caja";
/** Sin caja madre: la opción del selector y lo que se lee en solo consulta. */
export const TEXTO_SIN_CAJA_MADRE = "Nadie (caja independiente)";

/**
 * Nombre de la caja madre para el diálogo del vínculo en solo consulta: el de
 * la opción que coincide con `fondo_origen_id`; si no está entre las cajas
 * abiertas que se leyeron, «otra caja» (no se inventa un nombre).
 */
export function nombreCajaMadre(
  fondoOrigenId: string | null | undefined,
  opciones: ReadonlyArray<{ fondoId: string; nombre: string }>,
): string {
  if (fondoOrigenId === null) return TEXTO_SIN_CAJA_MADRE;
  const madre = fondoOrigenId ? opciones.find((o) => o.fondoId === fondoOrigenId) : null;
  const nombre = madre?.nombre?.trim();
  return nombre && nombre !== "—" ? nombre : TEXTO_MADRE_SIN_NOMBRE;
}

/** Una caja abierta que puede ser caja madre, como la lee Usuarios. */
export interface OpcionCajaMadre {
  fondoId: string;
  nombre: string;
  moneda: string;
  /**
   * ¿Quien pregunta MUEVE esta caja? (`caja_solo_consulta` del API en false).
   * Ausente = API previo: no se sabe y se ofrece como hasta entonces.
   */
  laMueve?: boolean;
  /** ¿La fondea otra caja? Una caja que mueves y nadie fondea es TU caja. */
  tieneMadre?: boolean;
}

/**
 * Qué se pinta en Usuarios → «Caja chica: fondear desde…»:
 *  · `editar`: quien pregunta mueve la caja; elige de dónde se fondea;
 *  · `colgar`: la caja es de otra persona y nadie la fondea; quien pregunta
 *    puede colgarla de SU caja (y nada más);
 *  · `consulta`: solo se dice de dónde se fondea.
 */
export type ModoVinculo = "editar" | "colgar" | "consulta";

export interface PlanVinculoCaja {
  modo: ModoVinculo;
  /** Cajas que se ofrecen como caja madre (vacío en `consulta`). */
  opciones: OpcionCajaMadre[];
}

/**
 * EL VÍNCULO SOLO SE OFRECE HACIA UNA CAJA QUE QUIEN PREGUNTA MUEVE
 * (30-dic-2026, API 0.0.166/0.0.167, invariante 159 del API). El API responde
 * 403 `CAJA_DESTINO_SOLO_CONSULTA` si la caja destino no la mueve quien
 * guarda (colgar una caja de otra le cambia las cuentas a esa otra), así que
 * aquí no se ofrece un guardado que no va a pasar. Todo sale de lo que el
 * API mandó por caja (`laMueve`); aquí no se decide quién mueve qué.
 *  · Solo cajas de la MISMA moneda (el saldo es por moneda).
 *  · Caja en solo consulta por estar fondeada (`propia`, `ajena`): consulta.
 *  · Caja suelta de otra persona (`sin_madre`): se puede «colgar» solo de
 *    la caja de quien pregunta (la que mueve y nadie fondea); si no tiene,
 *    consulta.
 *  · Caja que quien pregunta mueve: las cajas que mueve, más la caja madre
 *    actual aunque no la mueva (para que el selector diga la verdad).
 * Con un API previo (sin `laMueve`) quedan todas las de la moneda, como antes.
 */
export function planVinculoCaja(
  fondo: {
    moneda: string;
    fondo_origen_id: string | null;
    motivo_consulta: MotivoSoloConsulta | null;
  },
  opciones: ReadonlyArray<OpcionCajaMadre>,
): PlanVinculoCaja {
  if (fondo.motivo_consulta === "propia" || fondo.motivo_consulta === "ajena") {
    return { modo: "consulta", opciones: [] };
  }
  const deLaMoneda = opciones.filter((o) => o.moneda === fondo.moneda);
  if (fondo.motivo_consulta === "sin_madre") {
    const suyas = deLaMoneda.filter((o) => o.laMueve === true && o.tieneMadre === false);
    return suyas.length > 0 ? { modo: "colgar", opciones: suyas } : { modo: "consulta", opciones: [] };
  }
  return {
    modo: "editar",
    opciones: deLaMoneda.filter(
      (o) => o.laMueve !== false || o.fondoId === fondo.fondo_origen_id,
    ),
  };
}

// =============================================================================
// (1) Cerrar caja
// =============================================================================

export const TEXTO_MENU_CERRAR_CAJA = "Cerrar caja…";
export const TITULO_MENU_CERRAR_CAJA =
  "Cierra la caja de esta persona: antes te dice cuánto efectivo conserva, qué gastos quedan sin reponer y a dónde va cada cosa.";
export const TEXTO_CARGANDO_CIERRE = "Revisando el libro de la caja…";
export const TEXTO_CIERRE_NO_CARGO =
  "No se pudo revisar el libro de la caja. Cierra esta ventana y vuelve a intentar.";
export const BOTON_CERRAR_CAJA = "Cerrar caja";
export const BOTON_ENTENDIDO = "Entendido";
export const ETIQUETA_NOTAS_CIERRE = "Notas (opcional)";
export const PLACEHOLDER_NOTAS_CIERRE = "Ej. baja del piloto";
export const TITULO_QUE_PASA_AL_CERRAR = "Al cerrar";

/** Nombre del dueño para los textos del cierre. */
export function nombreDeCierre(d: Pick<DatosCierreCaja, "nombre">): string {
  return d.nombre?.trim() || "esta persona";
}

export function tituloDialogoCerrar(nombre: string | null | undefined): string {
  return `Cerrar la caja de ${nombre?.trim() || "esta persona"}`;
}

export interface CifraCierre {
  clave: "fondo" | "efectivo" | "gastos" | "debe";
  etiqueta: string;
  valor: string;
  tono: "neutro" | "ambar" | "rojo";
}

/** Las cifras del libro que se enseñan ANTES de cerrar (tal como las manda el API). */
export function cifrasCierre(d: DatosCierreCaja): CifraCierre[] {
  const out: CifraCierre[] = [
    {
      clave: "fondo",
      etiqueta: "Fondo asignado",
      valor: d.monto_fondo != null ? montoCaja(Number(d.monto_fondo), d.moneda) : "Sin monto fijo",
      tono: "neutro",
    },
    {
      clave: "efectivo",
      etiqueta: "Efectivo que conserva (según el libro)",
      valor: montoCaja(Number(d.efectivo_en_caja) || 0, d.moneda),
      tono: Number(d.efectivo_en_caja) > 0 ? "ambar" : "neutro",
    },
    {
      clave: "gastos",
      etiqueta: "Gastos sin reponer",
      valor: textoConteoMonto(d.gastos_pendientes, d.moneda, "gasto", "gastos"),
      tono: Number(d.gastos_pendientes?.n) > 0 ? "ambar" : "neutro",
    },
  ];
  if (Number(d.se_le_debe) > 0) {
    out.push({
      clave: "debe",
      etiqueta: "Se le debe (según el libro)",
      valor: montoCaja(Number(d.se_le_debe), d.moneda),
      tono: "rojo",
    });
  }
  return out;
}

/**
 * A dónde va cada cosa al cerrar, en palabras de la oficina. No calcula: cita
 * las cifras de la vista previa.
 */
export function consecuenciasCierre(d: DatosCierreCaja): string[] {
  const nombre = nombreDeCierre(d);
  const madre = d.caja_madre ? d.caja_madre.nombre?.trim() || "la caja que la fondea" : null;
  const n = Number(d.gastos_pendientes?.n ?? 0);
  const gastos = n > 0 ? textoConteoMonto(d.gastos_pendientes, d.moneda, "gasto", "gastos") : null;
  const fondo = d.monto_fondo != null ? montoCaja(Number(d.monto_fondo), d.moneda) : null;
  const out: string[] = [];
  if (gastos) {
    out.push(
      `Sus gastos sin reponer (${gastos}) ya no se le reponen a ${nombre}: se quedan en su libro como respaldo, con su Excel «Por reponer».`,
    );
  }
  if (madre && fondo) {
    out.push(
      gastos
        ? `Su fondo de ${fondo} regresa a la caja de ${madre}: lo que ya gastó se suma a «Para solicitar a la empresa» de esa caja.`
        : `Su fondo de ${fondo} regresa a la caja de ${madre}: deja de contarse como asignado.`,
    );
  } else if (madre) {
    out.push(`La caja deja de contarse entre las que fondea ${madre}.`);
  }
  out.push(
    "La caja sale de la lista y ya no admite movimientos. Su historial se conserva y se puede reabrir desde «Ver cajas cerradas».",
  );
  return out;
}

/** ¿Hay que preguntar si devolvió el efectivo? (el API lo exige con efectivo > 0). */
export function preguntaEfectivoAplica(d: Pick<DatosCierreCaja, "efectivo_en_caja">): boolean {
  return Number(d.efectivo_en_caja) > 0;
}

export function preguntaEfectivo(d: DatosCierreCaja): string {
  return `Según el libro, ${nombreDeCierre(d)} conserva ${montoCaja(
    Number(d.efectivo_en_caja),
    d.moneda,
  )} en efectivo. ¿Ya los devolvió?`;
}

export const OPCION_SI_DEVOLVIO = "Sí, ya los devolvió";
export const OPCION_NO_DEVOLVIO = "Todavía no";

/** Qué pasa con cada respuesta (se pinta bajo la opción elegida). */
export function explicacionEfectivo(d: DatosCierreCaja, devolvio: boolean): string {
  const monto = montoCaja(Number(d.efectivo_en_caja), d.moneda);
  if (!devolvio) {
    return `La caja se cierra con ese saldo de ${monto} a la vista en «Cajas cerradas». Cuando lo devuelva, reábrela y vuelve a cerrarla marcando que ya lo devolvió.`;
  }
  const madre = d.caja_madre ? d.caja_madre.nombre?.trim() || "la caja que la fondea" : null;
  return madre
    ? `Se registra sola la devolución de ${monto}: sale de su caja y entra a la caja de ${madre}.`
    : `Se registra sola la devolución de ${monto} y su caja queda en cero.`;
}

/** ¿Ya se puede pulsar «Cerrar caja»? */
export function puedeConfirmarCierre(
  d: DatosCierreCaja | null | undefined,
  devolvio: boolean | null,
): boolean {
  if (!d || !d.puede_cerrar) return false;
  return !preguntaEfectivoAplica(d) || devolvio !== null;
}

/** Cuerpo de `POST fondos/:id/cerrar`: `efectivo_devuelto` SOLO si se preguntó. */
export function cuerpoCierre(
  d: DatosCierreCaja,
  devolvio: boolean | null,
  notas: string,
): { efectivo_devuelto?: boolean; notas?: string } {
  const out: { efectivo_devuelto?: boolean; notas?: string } = {};
  if (preguntaEfectivoAplica(d) && devolvio !== null) out.efectivo_devuelto = devolvio;
  const n = notas.trim();
  if (n) out.notas = n;
  return out;
}

const TITULOS_BLOQUEO_CIERRE: Record<string, string> = {
  CAJA_YA_CERRADA: "Esta caja ya está cerrada",
  CAJA_FONDEA_OTRAS: "Esta caja fondea otras cajas",
  CAJA_CON_SALDO_A_FAVOR: "Primero hay que reponerle",
};

/** Título corto del motivo por el que NO se puede cerrar (el detalle lo redacta el API). */
export function tituloBloqueoCierre(codigo: string | null | undefined): string {
  return (codigo && TITULOS_BLOQUEO_CIERRE[codigo]) || "Todavía no se puede cerrar";
}

/** Toast tras cerrar: qué quedó registrado, con las cifras que devolvió el API. */
export function toastCierre(
  nombre: string | null | undefined,
  resumen: ResumenCierreCaja | null | undefined,
  moneda: MonedaCaja | string,
): { titulo: string; descripcion: string | null } {
  const titulo = `Caja de ${nombre?.trim() || "esta persona"} cerrada`;
  if (!resumen) return { titulo, descripcion: null };
  const partes: string[] = [];
  if (Number(resumen.efectivo_devuelto) > 0) {
    partes.push(`Se registró la devolución de ${montoCaja(Number(resumen.efectivo_devuelto), moneda)}.`);
  } else if (Number(resumen.saldo_pendiente) > 0) {
    partes.push(
      `Queda un saldo de ${montoCaja(Number(resumen.saldo_pendiente), moneda)} sin devolver, a la vista en «Cajas cerradas».`,
    );
  }
  if (Number(resumen.gastos_pendientes?.n) > 0 && resumen.caja_madre) {
    partes.push(
      `Sus gastos sin reponer (${textoConteoMonto(resumen.gastos_pendientes, moneda, "gasto", "gastos")}) se piden a la empresa desde la caja de ${
        resumen.caja_madre.nombre?.trim() || "la caja que la fondeaba"
      }.`,
    );
  }
  return { titulo, descripcion: partes.length > 0 ? partes.join(" ") : null };
}

// =============================================================================
// (2) Cajas cerradas y reabrir
// =============================================================================

/** `?cerradas=1` en la lista de caja chica. */
export const PARAM_CERRADAS = "cerradas";

export function verCerradasDeUrl(v: string | string[] | null | undefined): boolean {
  return (Array.isArray(v) ? v[0] : v) === "1";
}

export const HREF_CAJAS_ABIERTAS = "/admin/caja-chica";
export const HREF_CAJAS_CERRADAS = `/admin/caja-chica?${PARAM_CERRADAS}=1`;
export const TEXTO_VER_ABIERTAS = "Ver cajas abiertas";
export const TEXTO_SIN_CERRADAS = "No hay cajas cerradas.";

/**
 * ¿Se ofrece «Ver cajas cerradas»? Con el conteo del API: solo si hay alguna.
 * Sin el conteo (API previo o lectura caída) se ofrece igual, sin número: no
 * se afirma que no haya ninguna.
 */
export function mostrarVerCerradas(cerradas: number | null | undefined): boolean {
  return cerradas == null || cerradas > 0;
}

export function textoVerCerradas(cerradas: number | null | undefined): string {
  return cerradas == null ? "Ver cajas cerradas" : `Ver cajas cerradas (${cerradas})`;
}

export function textoConteoCerradas(n: number): string {
  return `${n} ${n === 1 ? "caja cerrada" : "cajas cerradas"}`;
}

/** «Cerrada el 23/12/2026 por Mary Cruz». Sin bitácora: no se inventa fecha. */
export function textoCierre(cierre: CierreCaja | null | undefined): string {
  if (!cierre) return "Cerrada (sin fecha registrada)";
  const por = cierre.por_nombre?.trim();
  return `Cerrada el ${fmtDateOnly(cierre.fecha)}${por ? ` por ${por}` : ""}`;
}

/** ¿El dueño de la caja está dado de baja en Usuarios? */
export function estaDadoDeBaja(u: Pick<CajaUsuario, "estado"> | null | undefined): boolean {
  return u?.estado === "INACTIVO";
}

export const ETIQUETA_USUARIO_BAJA = "Usuario dado de baja";
export const TITULO_BAJA_CON_CAJA_ABIERTA =
  "Esta persona ya está dada de baja y su caja sigue abierta: ciérrala con «Cerrar caja…» (menú ⋯).";
export const TITULO_BAJA_NO_REABRE =
  "Está dada de baja: reactívala en Usuarios para poder reabrir su caja.";

export const BOTON_REABRIR_CAJA = "Reabrir caja";
export const BOTON_CONFIRMAR_REABRIR = "Sí, reabrir";

export function tituloConfirmarReabrir(nombre: string | null | undefined): string {
  return `¿Reabrir la caja de ${nombre?.trim() || "esta persona"}?`;
}

export function textoConfirmarReabrir(
  montoFondo: number | string | null | undefined,
  moneda: MonedaCaja | string,
): string {
  const n = montoFondo == null || montoFondo === "" ? null : Number(montoFondo);
  const fondo =
    n != null && Number.isFinite(n) && n > 0 ? ` con su fondo de ${montoCaja(n, moneda)}` : "";
  return `Vuelve a la lista de cajas abiertas${fondo} y su libro tal como quedó. Si al cerrarla se registró la devolución de su efectivo, esa devolución se conserva: para entregarle efectivo de nuevo, registra una reposición.`;
}

// =============================================================================
// (3) Cambiar el monto del fondo: el aumento NO es una reposición
// =============================================================================

export interface PlanCambioMonto {
  /** El monto tecleado es un número > 0. */
  valido: boolean;
  nuevo: number | null;
  /** nuevo − actual (0 sin monto previo o sin cambio). */
  diferencia: number;
  tipo: "aumento" | "reduccion" | null;
  /** Hay que contestar si la diferencia ya se entregó / devolvió. */
  pregunta: boolean;
}

/**
 * Qué va a pasar con el monto tecleado. La pregunta «¿ya se entregó la
 * diferencia?» solo aplica a un fondo FIJO que ya tenía monto y que cambia
 * (misma regla que el 400 `ENTREGA_NO_APLICA` del API).
 */
export function planCambioMonto(p: {
  actual: number | null;
  texto: string;
  esAcumulada?: boolean;
}): PlanCambioMonto {
  const limpio = p.texto.trim();
  const n = limpio === "" ? NaN : Number(limpio);
  if (!Number.isFinite(n) || !(n > 0)) {
    return { valido: false, nuevo: null, diferencia: 0, tipo: null, pregunta: false };
  }
  const nuevo = round2(n);
  const actual = p.actual != null && Number.isFinite(p.actual) && p.actual > 0 ? round2(p.actual) : null;
  const diferencia = actual != null ? round2(nuevo - actual) : 0;
  const tipo = diferencia > 0 ? "aumento" : diferencia < 0 ? "reduccion" : null;
  return {
    valido: true,
    nuevo,
    diferencia,
    tipo,
    pregunta: tipo !== null && p.esAcumulada !== true,
  };
}

/** «Aumento de $2,000.00 (de $5,000.00 a $7,000.00)». */
export function textoDiferenciaFondo(
  plan: PlanCambioMonto,
  actual: number | null,
  moneda: MonedaCaja | string,
): string | null {
  if (!plan.valido || plan.tipo === null || plan.nuevo == null || actual == null) return null;
  const palabra = plan.tipo === "aumento" ? "Aumento" : "Reducción";
  return `${palabra} de ${montoCaja(Math.abs(plan.diferencia), moneda)} (de ${montoCaja(
    actual,
    moneda,
  )} a ${montoCaja(plan.nuevo, moneda)})`;
}

export function preguntaEntrega(plan: PlanCambioMonto, moneda: MonedaCaja | string): string {
  const monto = montoCaja(Math.abs(plan.diferencia), moneda);
  return plan.tipo === "reduccion"
    ? `¿Ya se devolvieron los ${monto} de diferencia?`
    : `¿Ya se entregaron los ${monto} de diferencia?`;
}

export function opcionSiEntrega(plan: PlanCambioMonto): string {
  return plan.tipo === "reduccion" ? "Sí, ya se devolvieron" : "Sí, ya se entregaron";
}
export const OPCION_NO_ENTREGA = "Todavía no";

/** Qué pasa con cada respuesta (se pinta bajo la opción elegida). */
export function explicacionEntrega(
  plan: PlanCambioMonto,
  entregado: boolean,
  opts: { moneda: MonedaCaja | string; tieneMadre?: boolean },
): string {
  const monto = montoCaja(Math.abs(plan.diferencia), opts.moneda);
  if (plan.tipo === "reduccion") {
    return entregado
      ? `Se registra aparte como «Reducción de fondo»${
          opts.tieneMadre ? ", con su entrada en la caja que la fondea" : ""
        }: sale ese efectivo de la caja.`
      : "Solo cambia el monto del fondo: el efectivo de más se queda en la caja hasta que se devuelva o se gaste.";
  }
  return entregado
    ? `Se registra aparte como «Aumento de fondo»${
        opts.tieneMadre ? ", con su salida en la caja que la fondea" : ""
      }: no se mezcla con el reembolso de gastos.`
    : `Solo cambia el monto del fondo. Lo por reponer sube ${monto}: se entregan con la siguiente reposición y el Excel los lista aparte de los gastos.`;
}

/** ¿Ya se puede guardar el monto? */
export function puedeGuardarMonto(plan: PlanCambioMonto, entregado: boolean | null): boolean {
  if (!plan.valido) return false;
  return !plan.pregunta || entregado !== null;
}

/** Cuerpo de `POST fondos/:id/monto`: `entregado` SOLO si se preguntó. */
export function cuerpoCambioMonto(
  plan: PlanCambioMonto,
  entregado: boolean | null,
): { monto_fondo: number; entregado?: boolean } | null {
  if (!plan.valido || plan.nuevo == null) return null;
  return {
    monto_fondo: plan.nuevo,
    ...(plan.pregunta && entregado !== null ? { entregado } : {}),
  };
}

/** Toast tras guardar el monto, con lo que devolvió el API. */
export function toastCambioMonto(
  r: { cambio?: CambioMontoFondo | null; movimiento_id?: string | null } | null | undefined,
  moneda: MonedaCaja | string,
): { titulo: string; descripcion: string | null } {
  const c = r?.cambio ?? null;
  if (!c) return { titulo: "El fondo ya tenía ese monto", descripcion: null };
  const nuevo = montoCaja(Number(c.monto_nuevo), moneda);
  if (c.monto_anterior == null) return { titulo: `Fondo fijado en ${nuevo}`, descripcion: null };
  const titulo = `Fondo actualizado: de ${montoCaja(Number(c.monto_anterior), moneda)} a ${nuevo}`;
  const dif = Number(c.diferencia);
  const monto = montoCaja(Math.abs(dif), moneda);
  if (r?.movimiento_id) {
    return {
      titulo,
      descripcion:
        dif > 0
          ? `Se registró la entrega de ${monto} como aumento de fondo.`
          : `Se registró la devolución de ${monto} como reducción de fondo.`,
    };
  }
  return {
    titulo,
    descripcion: dif > 0 ? `Los ${monto} quedan por reponer.` : null,
  };
}

// =============================================================================
// (4) Historial: el renglón del cambio de fondo y sus entregas
// =============================================================================

/** Nombre del renglón cuando el API no manda `etiqueta` en un cambio de fondo. */
export const ETIQUETA_CAMBIO_FONDO = "Cambio de fondo";
export const TEXTO_SIN_EFECTIVO = "sin efectivo";
export const TITULO_SIN_EFECTIVO =
  "Cambió el monto del fondo: en este renglón no entra ni sale efectivo.";
export const MONTO_SIN_EFECTIVO = "—";

/** ¿El renglón es el cambio del MONTO del fondo (no mueve efectivo)? */
export function esCambioDeFondo(e: Pick<HistorialEntry, "origen">): boolean {
  return e.origen === "fondo";
}

/**
 * Nombre a mostrar del renglón: la `etiqueta` del API cuando viene; el cambio
 * de fondo sin etiqueta dice «Cambio de fondo»; lo demás, `null` (el de
 * siempre).
 */
export function etiquetaDeEntrada(e: Pick<HistorialEntry, "origen" | "etiqueta">): string | null {
  const t = typeof e.etiqueta === "string" ? e.etiqueta.trim() : "";
  if (t) return t;
  return esCambioDeFondo(e) ? ETIQUETA_CAMBIO_FONDO : null;
}

/** «Entrega por aumento de fondo · caja de» (el nombre va aparte: es el enlace). */
export const CONECTOR_CAJA_DE = "· caja de";

export function textoEtiquetaConCaja(etiqueta: string, nombre: string): string {
  return `${etiqueta} ${CONECTOR_CAJA_DE} ${nombre}`;
}

/** El movimiento nació de un cambio de fondo o de un cierre: monto y tipo no se corrigen. */
export const TEXTO_MENU_CORREGIR = "Corregir (fecha, monto, notas)";
export const TEXTO_MENU_CORREGIR_DE_FONDO = "Corregir (fecha, notas)";
export const NOTA_MOVIMIENTO_DE_FONDO =
  "Este movimiento nació de un cambio de fondo o de un cierre de caja: solo se corrigen la fecha y las notas. Si el monto está mal, elimínalo y registra el cambio de nuevo.";
export const TEXTO_ELIMINAR_MOVIMIENTO =
  "El saldo del fondo se recalcula al quitarlo. Esta acción no se puede deshacer.";
export const TEXTO_ELIMINAR_MOVIMIENTO_DE_FONDO =
  "Se quita el efectivo que se registró (y su espejo en la caja que la fondea, si tiene). El cambio del monto del fondo se conserva en el historial. Esta acción no se puede deshacer.";

/** Caja cerrada: sus movimientos no se corrigen ni se eliminan. */
export const TEXTO_CAJA_CERRADA_SIN_MOVIMIENTOS =
  "Esta caja está cerrada: no admite movimientos. Para moverla, reábrela.";

// =============================================================================
// (5) Caja madre: lo que cambió «debe estar en mi caja» sin mover efectivo
// =============================================================================

export const ETIQUETA_CAMBIO_FONDO_PROPIO =
  "Cierres y cambios de fondo desde la última reposición (sin mover efectivo)";

/** La cifra del API, o null si no hay nada que decir (0, ausente o basura). */
export function cambioFondoPropioDe(
  r: Pick<ResumenCajaMadre, "cambio_fondo_propio">,
): number | null {
  const n = r.cambio_fondo_propio;
  return typeof n === "number" && Number.isFinite(n) && round2(n) !== 0 ? round2(n) : null;
}

/** «+$4,000.00» (subió lo que debe estar en mi caja) / «-$2,000.00» (bajó). */
export function textoCambioFondoPropio(n: number, moneda: MonedaCaja | string): string {
  return `${n > 0 ? "+" : ""}${montoCaja(n, moneda)}`;
}

// =============================================================================
// (6) Usuarios: dar de baja a alguien con la caja abierta
// =============================================================================

/** `caja_abierta` de la respuesta de `DELETE/PATCH /v1/users/:id` (ADITIVO). */
export function cajaAbiertaDe(respuesta: unknown): { fondo_id: string } | null {
  const c = (respuesta as { caja_abierta?: { fondo_id?: unknown } | null } | null | undefined)
    ?.caja_abierta;
  return c && typeof c.fondo_id === "string" && c.fondo_id ? { fondo_id: c.fondo_id } : null;
}

export function avisoCajaAbiertaAlDarDeBaja(
  nombre: string | null | undefined,
  fondoId: string,
): { titulo: string; descripcion: string; href: string; accion: string } {
  return {
    titulo: `${nombre?.trim() || "Esta persona"} tiene su caja chica abierta`,
    descripcion:
      "Ciérrala para que su fondo regrese y queden claros sus gastos sin reponer: Caja chica → menú ⋯ → «Cerrar caja…».",
    href: hrefCajaChica(fondoId),
    accion: "Abrir su caja",
  };
}
