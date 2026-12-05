/**
 * «MOVER A LA TIENDA» (5-dic-2026, pedido de Dirección).
 *
 * Contexto: la tienda (inventario + compras) se lleva como un negocio aparte y
 * sus gastos ya no salen en Gastos. El mismo día se quitó «Refacción» de
 * «Verificar / editar» porque reclasificar ahí sacaba el gasto de Gastos SIN
 * avisar. Diego pidió entonces: «¿podemos dejar una opción en gastos que sea
 * para mover algún gasto a los gastos de la tienda? y ellos lo hagan
 * manualmente porque ellos saben cuáles mover».
 *
 * Qué hace: el menú ⋯ del gasto ofrece «Mover a la tienda», que CONFIRMA y
 * marca el gasto como de la tienda — categoría `REFACCION`, el MISMO marcador
 * que ya usa todo el sistema (Gastos la excluye con `sin_refacciones`; Compras
 * de la tienda la lista en «Gastos de la tienda por convertir en compra» con
 * «Convertir en compra»). No hay mecanismo nuevo ni cambio en el API: es la
 * reclasificación de siempre (`PATCH /v1/expenses/:id`), ahora con nombre,
 * aviso y camino de regreso («Ver / editar» desde la tienda y cambiarle la
 * categoría).
 *
 * PURO (sin React ni red): reglas y textos. El dinero no se calcula aquí.
 */
import { CATEGORIA_SOLO_TIENDA, categoriaGastoLabel } from "@/lib/admin/categorias-gasto";

/** La categoría que marca a un gasto como «de la tienda». */
export const CATEGORIA_TIENDA = CATEGORIA_SOLO_TIENDA;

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
}

/**
 * ¿Se le ofrece «Mover a la tienda»? No, si ya es de la tienda (categoría
 * REFACCION o pago de una compra), si es el cargo contable de una salida de
 * bodega (medio BODEGA) o si su categoría nunca es una compra.
 */
export function puedeMoverseATienda(g: GastoMovible): boolean {
  const categoria = (g.categoria ?? "").trim();
  if (!categoria) return false;
  if (categoria === CATEGORIA_TIENDA) return false;
  if (g.compra_id) return false;
  if (g.medio_pago === "BODEGA") return false;
  return !CATEGORIAS_NO_MOVIBLES_A_TIENDA.has(categoria);
}

/**
 * Roles de OFICINA que pueden reclasificar un gasto en el API (`PATCH
 * /v1/expenses/:id`). Piloto, mecánico y visitante no usan el panel.
 */
export const ROLES_MUEVEN_A_TIENDA = ["DIRECCION", "ADMIN", "COORDINADOR", "FACTURACION"] as const;

/** Sin rol conocido NO se esconde (el API sigue siendo el candado). */
export function puedeMoverATiendaRol(rol: string | null | undefined): boolean {
  return rol == null || rol === "" || (ROLES_MUEVEN_A_TIENDA as readonly string[]).includes(rol);
}

export const ETIQUETA_MOVER_A_TIENDA = "Mover a la tienda";
export const TITULO_MOVER_A_TIENDA = "¿Mover este gasto a la tienda?";
export const BOTON_CONFIRMAR_MOVER_A_TIENDA = "Mover a la tienda";
export const TEXTO_MOVIENDO_A_TIENDA = "Moviendo…";

/** Dónde queda el gasto movido (ancla de la tarjeta en Compras de la tienda). */
export const HREF_TIENDA_POR_CONVERTIR = "/admin/inventory/compras#refacciones-por-convertir";
export const ETIQUETA_VER_EN_TIENDA = "Ver en la tienda";

/** Qué pasa al moverlo (primer párrafo del diálogo). */
export const TEXTO_QUE_PASA_AL_MOVER =
  "Deja de salir en Gastos y pasa a Inventario → Compras de la tienda, en «Gastos de la tienda por convertir en compra». Ahí lo conviertes en compra para meter los artículos al inventario y venderlos a los aviones.";

/** Cómo se regresa (último párrafo del diálogo). */
export const TEXTO_COMO_REGRESAR_DE_TIENDA =
  "Si te equivocas: en la tienda ábrelo con «Ver / editar» y cámbiale la categoría; regresa a Gastos.";

/**
 * Qué pasa con el dinero mientras no se convierta en compra. Con avión o
 * vuelo se AVISA: como gasto de la tienda cuenta para ese avión (también si
 * antes era un gasto de la empresa), así que si no es de ese avión hay que
 * quitárselo antes. Sin avión ni vuelo sigue siendo gasto de la empresa.
 */
export function textoDineroAlMover(g: {
  aeronave?: { matricula?: string | null } | null;
  vuelo?: { folio?: number | string | null } | null;
  aeronave_id?: string | null;
  vuelo_id?: string | null;
}): { texto: string; aviso: boolean } {
  const matricula = g.aeronave?.matricula?.trim() || null;
  const folio = g.vuelo?.folio != null && `${g.vuelo.folio}` !== "" ? `#${g.vuelo.folio}` : null;
  const conAvion = !!g.aeronave_id || !!matricula;
  const conVuelo = !!g.vuelo_id || !!folio;
  if (!conAvion && !conVuelo) {
    return {
      texto: "Mientras no lo conviertas en compra sigue contando como gasto de la empresa.",
      aviso: false,
    };
  }
  const de = [
    conAvion ? `el avión ${matricula ?? "que trae"}` : null,
    conVuelo ? `el vuelo ${folio ?? "que trae"}` : null,
  ]
    .filter(Boolean)
    .join(" y ");
  return {
    texto: `Este gasto trae ${de}: mientras no lo conviertas en compra cuenta como gasto de ese avión. Si no es de ese avión, quítaselo antes en «Verificar / editar».`,
    aviso: true,
  };
}

/** «Gasto de $1,250.00 MXN · Otros gastos VuelaTour» (renglón del diálogo). */
export function resumenGastoAMover(g: { categoria: string | null | undefined }, monto: string): string {
  const categoria = g.categoria ? categoriaGastoLabel(g.categoria) : "";
  return [monto && monto !== "—" ? `Gasto de ${monto}` : "Gasto", categoria].filter(Boolean).join(" · ");
}

export const TOAST_MOVIDO_A_TIENDA = "Gasto movido a la tienda";
export const TOAST_MOVIDO_A_TIENDA_DETALLE = "Ya no sale en Gastos: está en Compras de la tienda.";
export const TEXTO_MOVER_A_TIENDA_FALLO = "No se pudo mover el gasto. Sigue en Gastos; intenta de nuevo.";

/** Cuerpo EXACTO del PATCH: solo la categoría (y el control de versión). */
export function cuerpoMoverATienda(ifUpdatedAt?: string | null): { categoria: string; if_updated_at?: string } {
  return ifUpdatedAt ? { categoria: CATEGORIA_TIENDA, if_updated_at: ifUpdatedAt } : { categoria: CATEGORIA_TIENDA };
}
