/**
 * «MOVER A AIR SHOP» (5-dic-2026, pedido de Dirección; 10-dic-2026 la tienda
 * pasa a ser un negocio aparte, API 0.0.159).
 *
 * Contexto: la tienda (Air Shop: inventario, compras, ventas, gastos) se
 * lleva como OTRO negocio y sus gastos no salen en Gastos de VuelaTour. Diego
 * pidió el 5-dic: «¿podemos dejar una opción en gastos que sea para mover
 * algún gasto a los gastos de la tienda? y ellos lo hagan manualmente porque
 * ellos saben cuáles mover».
 *
 * Qué hace: el menú ⋯ del gasto ofrece «Mover a Air Shop». El diálogo
 * PREGUNTA qué es el gasto (de eso depende si resta al resultado de la
 * tienda) y lo mueve en UNA sola llamada (API 0.0.160):
 *
 *   `PATCH /v1/expenses/:id/unidad { unidad_negocio: 'TIENDA', categoria }`
 *
 *   - «Mercancía para vender» ⇒ categoría `REFACCION`: queda como «Mercancía
 *     por registrar» (no resta) hasta que se registre como compra;
 *   - «Gasto de la tienda» ⇒ conserva su categoría si la tienda la usa
 *     (Paquetería, Operaciones, Otro) o pasa a «Otro»: SÍ resta.
 *
 * Unidad y categoría cambian juntas o no cambia nada: el gasto nunca queda a
 * medias. El API rechaza el gasto con avión, vuelo o tramo (409
 * `GASTO_CON_AVION`) y el repartido entre aviones (409 `GASTO_REPARTIDO`);
 * lo primero se revisa AQUÍ antes de preguntar
 * (`textoDineroAlMover(...).bloquea`) y el diálogo dice cómo quitárselo.
 *
 * El camino de regreso es «Regresar a VuelaTour» en Air Shop → Gastos.
 *
 * PURO (sin React ni red): reglas y textos. El dinero no se calcula aquí.
 */
import { CATEGORIA_SOLO_TIENDA, categoriaGastoLabel } from "@/lib/admin/categorias-gasto";
import {
  ETIQUETA_MOVER_A_TIENDA,
  ETIQUETA_REGRESAR_A_VUELATOUR,
  NOMBRE_EMPRESA_AVIONES,
  NOMBRE_TIENDA,
  RUTAS_TIENDA,
  UNIDAD_TIENDA,
  pantallaTienda,
} from "@/lib/admin/tienda";
import { CLASES_GASTO_TIENDA, ETIQUETA_REGISTRAR_COMO_COMPRA } from "@/lib/admin/tienda-gastos";

/** La categoría de la mercancía que falta registrar como compra. */
export const CATEGORIA_TIENDA = CATEGORIA_SOLO_TIENDA;

// ───────────────────────── Qué es el gasto que se mueve ─────────────────────────

/**
 * Lo que la oficina contesta al mover: de eso depende si el gasto resta al
 * resultado de la tienda (lo decide el API con la categoría: `REFACCION` sin
 * compra = mercancía por registrar, no resta; cualquier otra = gasto propio).
 */
export type DestinoEnTienda = "MERCANCIA" | "GASTO";

export const PREGUNTA_DESTINO_EN_TIENDA = "¿Qué es este gasto?";

export interface OpcionDestinoEnTienda {
  value: DestinoEnTienda;
  titulo: string;
  detalle: string;
}

export const OPCIONES_DESTINO_EN_TIENDA: readonly OpcionDestinoEnTienda[] = [
  {
    value: "MERCANCIA",
    titulo: "Mercancía para vender",
    detalle: `Refacciones o productos para la bodega. Queda como «${CLASES_GASTO_TIENDA.MERCANCIA_POR_REGISTRAR.etiqueta}»: después la conviertes en compra con «${ETIQUETA_REGISTRAR_COMO_COMPRA}» para que entre al inventario. No resta al resultado de la tienda.`,
  },
  {
    value: "GASTO",
    titulo: CLASES_GASTO_TIENDA.OPERACION.etiqueta,
    detalle: "Un envío, un servicio, papelería… algo que la tienda pagó para trabajar. Resta al resultado de la tienda.",
  },
];

export const TEXTO_FALTA_ELEGIR_DESTINO = "Elige una de las dos opciones para poder moverlo.";

/**
 * Categorías que un gasto propio de la tienda CONSERVA al moverse (las usa la
 * tienda y no son mercancía). Cualquier otra (comida, hotel, indirectos…)
 * pasa a «Otro»: sus etiquetas hablan de vuelos y aviones.
 */
const CATEGORIAS_QUE_CONSERVA_EL_GASTO: ReadonlySet<string> = new Set(["PAQUETERIA", "OPERACIONES", "OTRO"]);
const CATEGORIA_GASTO_GENERICO = "OTRO";

/** Con qué categoría queda el gasto en la tienda según lo que se contestó. */
export function categoriaAlMover(destino: DestinoEnTienda, categoriaActual: string | null | undefined): string {
  if (destino === "MERCANCIA") return CATEGORIA_TIENDA;
  const actual = (categoriaActual ?? "").trim();
  return CATEGORIAS_QUE_CONSERVA_EL_GASTO.has(actual) ? actual : CATEGORIA_GASTO_GENERICO;
}

export function esDestinoEnTienda(v: unknown): v is DestinoEnTienda {
  return v === "MERCANCIA" || v === "GASTO";
}

/**
 * Categorías que JAMÁS son una compra de la tienda — espejo de
 * `CATEGORIAS_NO_LIGABLES` del API (`compras.calculo.ts`): combustible,
 * TUAS, permisos, nómina, servicios al avión, comisiones, gasto personal del
 * dueño… Moverlas sacaría del avión o de la empresa dinero que no tiene nada
 * que ver con la tienda, así que a ellas no se les ofrece.
 */
export const CATEGORIAS_NO_MOVIBLES_A_TIENDA: ReadonlySet<string> = new Set([
  "PERSONAL_DUENO",
  "VISITA",
  "GASOLINA",
  "GAS",
  "TUAS",
  "PERMISO",
  "FIJO",
  "NOMINA",
  "SERVICIOS",
  "COMISION_VENDEDOR",
  "COMISION_VENDEDOR_AVION",
  "COMISARIATO",
  "OTROS_DIRECTOS_VUELO",
  "OTROS_MOVIMIENTOS",
]);

/** Lo mínimo del gasto que decide si se ofrece la opción. */
export interface GastoMovible {
  categoria: string | null | undefined;
  compra_id?: string | null;
  medio_pago?: string | null;
  unidad_negocio?: string | null;
}

/**
 * ¿Se le ofrece «Mover a Air Shop»? No, si ya es de la tienda (unidad TIENDA,
 * categoría REFACCION o pago de una compra), si es el cargo contable de una
 * salida de bodega (medio BODEGA: es la VENTA de la tienda y el costo del
 * avión) o si su categoría nunca es una compra.
 */
export function puedeMoverseATienda(g: GastoMovible): boolean {
  const categoria = (g.categoria ?? "").trim();
  if (!categoria) return false;
  if (g.unidad_negocio === UNIDAD_TIENDA) return false;
  if (categoria === CATEGORIA_TIENDA) return false;
  if (g.compra_id) return false;
  if (g.medio_pago === "BODEGA") return false;
  return !CATEGORIAS_NO_MOVIBLES_A_TIENDA.has(categoria);
}

/**
 * Quién puede cambiar un gasto de negocio: espejo del `@Roles` de `PATCH
 * /v1/expenses/:id/unidad` (ADMIN y COORDINADOR; Dirección pasa todo).
 * Facturación ya NO: puede reclasificar un gasto, pero el API le rechaza el
 * cambio de unidad y el gasto se quedaría a medias.
 */
export const ROLES_MUEVEN_A_TIENDA = ["DIRECCION", "ADMIN", "COORDINADOR"] as const;

/** Sin rol conocido NO se esconde (el API sigue siendo el candado). */
export function puedeMoverATiendaRol(rol: string | null | undefined): boolean {
  return rol == null || rol === "" || (ROLES_MUEVEN_A_TIENDA as readonly string[]).includes(rol);
}

export { ETIQUETA_MOVER_A_TIENDA };
export const TITULO_MOVER_A_TIENDA = `¿Mover este gasto a ${NOMBRE_TIENDA}?`;
export const BOTON_CONFIRMAR_MOVER_A_TIENDA = ETIQUETA_MOVER_A_TIENDA;
export const TEXTO_MOVIENDO_A_TIENDA = "Moviendo…";

/** Dónde queda el gasto movido: la pantalla Gastos del módulo. */
export const HREF_GASTOS_DE_TIENDA = RUTAS_TIENDA.gastos;
export const ETIQUETA_VER_EN_TIENDA = `Ver en ${NOMBRE_TIENDA}`;

/** Qué pasa al moverlo (primer párrafo del diálogo). */
export const TEXTO_QUE_PASA_AL_MOVER = `Deja de ser un gasto de ${NOMBRE_EMPRESA_AVIONES}: ya no sale en Gastos ni en sus balances. Pasa a ${pantallaTienda("gastos")}.`;

/** Cómo se regresa (último párrafo del diálogo). */
export const TEXTO_COMO_REGRESAR_DE_TIENDA = `Si te equivocas: en ${pantallaTienda("gastos")} abre ⋯ y elige «${ETIQUETA_REGRESAR_A_VUELATOUR}».`;

/** Botón del diálogo cuando el gasto trae avión o vuelo: abre la edición. */
export const ETIQUETA_ABRIR_VERIFICAR = "Abrir «Verificar / editar»";

/**
 * Qué pasa con el dinero, y si el gasto SE PUEDE mover. Un gasto de la tienda
 * nunca es costo de un avión ni de un vuelo (regla del API: 409
 * `GASTO_CON_AVION`), así que con avión, vuelo o tramo NO se mueve
 * (`bloquea`): se dice qué trae y cómo quitárselo. Sin ellos no hay nada que
 * avisar (`texto` vacío): el diálogo pregunta qué es el gasto.
 */
export function textoDineroAlMover(g: {
  aeronave?: { matricula?: string | null } | null;
  vuelo?: { folio?: number | string | null } | null;
  aeronave_id?: string | null;
  vuelo_id?: string | null;
  escala_id?: string | null;
}): { texto: string; aviso: boolean; bloquea: boolean } {
  const matricula = g.aeronave?.matricula?.trim() || null;
  const folio = g.vuelo?.folio != null && `${g.vuelo.folio}` !== "" ? `#${g.vuelo.folio}` : null;
  const conAvion = !!g.aeronave_id || !!matricula;
  const conVuelo = !!g.vuelo_id || !!g.escala_id || !!folio;
  if (!conAvion && !conVuelo) {
    return { texto: "", aviso: false, bloquea: false };
  }
  const de = [
    conAvion ? `el avión ${matricula ?? "que trae"}` : null,
    conVuelo ? `el vuelo ${folio ?? "que trae"}` : null,
  ]
    .filter(Boolean)
    .join(" y ");
  return {
    texto: `Este gasto trae ${de} y ${NOMBRE_TIENDA} no lleva gastos de avión ni de vuelo: así no se puede mover. Si de verdad es de la tienda, quítaselo en «Verificar / editar» y vuelve a moverlo.`,
    aviso: true,
    bloquea: true,
  };
}

/** «Gasto de $1,250.00 MXN · Otros gastos VuelaTour» (renglón del diálogo). */
export function resumenGastoAMover(g: { categoria: string | null | undefined }, monto: string): string {
  const categoria = g.categoria ? categoriaGastoLabel(g.categoria) : "";
  return [monto && monto !== "—" ? `Gasto de ${monto}` : "Gasto", categoria].filter(Boolean).join(" · ");
}

export const TOAST_MOVIDO_A_TIENDA = `Gasto movido a ${NOMBRE_TIENDA}`;
export const TEXTO_MOVER_A_TIENDA_FALLO = "No se pudo mover el gasto. Sigue en Gastos; intenta de nuevo.";

/** Toast según lo que se contestó: dice cómo quedó en la tienda. */
export function detalleMovidoATienda(destino: DestinoEnTienda): string {
  return destino === "MERCANCIA"
    ? `Está en ${pantallaTienda("gastos")} como «${CLASES_GASTO_TIENDA.MERCANCIA_POR_REGISTRAR.etiqueta}»: regístrala como compra para que entre al inventario.`
    : `Está en ${pantallaTienda("gastos")} y resta al resultado de la tienda.`;
}

/**
 * Cuerpo EXACTO de `PATCH /v1/expenses/:id/unidad` al mover: la unidad y la
 * categoría con la que queda, en UNA sola escritura (API 0.0.160).
 */
export function cuerpoMoverATienda(
  destino: DestinoEnTienda,
  categoriaActual: string | null | undefined,
): { unidad_negocio: typeof UNIDAD_TIENDA; categoria: string } {
  return { unidad_negocio: UNIDAD_TIENDA, categoria: categoriaAlMover(destino, categoriaActual) };
}
