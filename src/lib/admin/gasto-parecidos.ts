/**
 * «¿Duplicado?»: CON CUÁL GASTO SE PARECE (3-dic-2026, API 0.0.157,
 * invariante 151 del API).
 *
 * Pedido de la oficina resolviendo el pre-cierre: «¿hay manera de que nos
 * salga con cuál gasto lo está relacionando? Así es más fácil compararlos y,
 * si sí está duplicado, ver cuál es el correcto». El API manda en cada fila
 * marcada `parecidos` (hasta 5 fichas) y `parecidos_total`; aquí solo se
 * REDACTA lo que se pinta bajo el concepto. El panel no decide quién se
 * parece a quién: esa regla es del API (la misma que marca al capturar).
 *
 * PURO (sin React): lo usan `components/admin/expenses/parecidos-de-gasto.tsx`
 * y la página de Gastos (para firmar las fotos de los parecidos).
 */
import { fmtDateOnly, fmtDateTime24 } from "@/lib/datetime";
import { fmtMonto } from "@/lib/format";
import { categoriaGastoLabel } from "@/lib/admin/categorias-gasto";
import { hayComprobante } from "@/lib/admin/comprobante-badge";
import { hrefGastoEnfocado } from "@/lib/admin/gasto-enfocado";
import { origenCapturaLabel } from "@/lib/admin/gastos-captura";
import { textoPagoCorto } from "@/lib/admin/medios-pago";
import type { Gasto, GastoParecido } from "@/types/expenses";

export const ETIQUETA_ABRIR_PARECIDO = "Abrir este gasto en otra pestaña";
export const TITULO_ABRIR_PARECIDO =
  "Abre Gastos en otra pestaña con ese gasto arriba, para verlo completo, corregirlo o borrarlo.";
export const TEXTO_SIN_PARECIDOS =
  "Ya no hay otro gasto igual a este (pudo borrarse o corregirse). Si no es duplicado, márcalo con «No es duplicado» en el menú ⋯.";
export const MARCA_PARECIDO_CONCILIADO = "Conciliado con el banco";
export const MARCA_PARECIDO_TAMBIEN_MARCADO = "También está marcado ¿Duplicado?";
export const MARCA_PARECIDO_SIN_COMPROBANTE = "Sin comprobante";
export const ALT_FOTO_PARECIDO = "Comprobante del gasto parecido";
/** Cuántos parecidos van a la vista; el resto se pliega («Ver los otros N»). */
export const PARECIDOS_A_LA_VISTA = 2;

/** El texto que despliega los parecidos que no caben a la vista. */
export function textoVerMasParecidos(n: number): string {
  return n === 1 ? "Ver el otro gasto parecido" : `Ver los otros ${n} gastos parecidos`;
}

/** «el mismo día» · «1 día antes» · «3 días después» (respecto al gasto marcado). */
export function textoDiasParecido(dias: number | null | undefined): string {
  const d = Number.isFinite(Number(dias)) ? Math.trunc(Number(dias)) : 0;
  if (d === 0) return "el mismo día";
  const n = Math.abs(d);
  return `${n} ${n === 1 ? "día" : "días"} ${d < 0 ? "antes" : "después"}`;
}

/** Por qué el sistema los relaciona, en palabras de la oficina. */
export function textoMotivoParecido(p: Pick<GastoParecido, "motivo" | "dias">): string {
  const base =
    p.motivo === "MISMO_PROVEEDOR"
      ? "Mismo proveedor y mismo monto"
      : p.motivo === "MISMA_CATEGORIA"
        ? "Misma categoría y mismo monto"
        : "Mismo monto";
  return `${base}, ${textoDiasParecido(p.dias)}`;
}

/** El título del cuadro según cuántos hay y cuántos se muestran. */
export function tituloParecidos(mostrados: number, total: number): string {
  if (total <= 0 || mostrados <= 0) return TEXTO_SIN_PARECIDOS;
  if (total === 1) return "Se parece a este gasto:";
  if (total > mostrados) return `Se parece a ${total} gastos (se muestran los ${mostrados} más cercanos):`;
  return `Se parece a estos ${total} gastos:`;
}

export interface VistaParecido {
  id: string;
  /** «25/11/2026 · Gasavión / Turbosina · $100 MXN · Efectivo» (el monto como en la fila). */
  principal: string;
  /** Proveedor · lugar · nota (lo que identifica el ticket); null si no hay. */
  concepto: string | null;
  /** «XB-PEV · Vuelo #489 · Capturó Gregorio Jurado (app) el 26/11/2026 11:34». */
  detalle: string | null;
  /** «Misma categoría y mismo monto, el mismo día». */
  porQue: string;
  /** Lo que ayuda a decidir cuál es el correcto. */
  marcas: string[];
  href: string;
  /** Ruta de la foto del comprobante (se pinta solo si llegó firmada). */
  fotoPath: string | null;
}

export interface VistaParecidos {
  titulo: string;
  items: VistaParecido[];
}

const limpio = (v: string | null | undefined): string => (typeof v === "string" ? v.trim() : "");

function vistaDe(p: GastoParecido): VistaParecido {
  const pago = textoPagoCorto(p.medio_pago, p.tarjeta_terminacion);
  const principal = [
    fmtDateOnly(p.fecha_gasto),
    p.categoria ? categoriaGastoLabel(p.categoria) : "",
    fmtMonto(p.monto, p.moneda),
    pago?.texto ?? "",
  ]
    .filter(Boolean)
    .join(" · ");
  // Proveedor, lugar y nota sin repetir (la app suele copiar el lugar a la nota).
  const piezas: string[] = [];
  for (const t of [limpio(p.proveedor), limpio(p.lugar), limpio(p.nota), p.folio_ticket ? `Folio ${p.folio_ticket}` : ""]) {
    if (t && !piezas.some((x) => x.toLowerCase() === t.toLowerCase())) piezas.push(t);
  }
  const origen = origenCapturaLabel(p.origen);
  const quien = limpio(p.capturado_por);
  const cuando = p.capturado_en ? fmtDateTime24(p.capturado_en) : "";
  const captura =
    quien || (cuando && cuando !== "—")
      ? `Capturó ${quien || "alguien"}${origen ? ` (${origen})` : ""}${cuando && cuando !== "—" ? ` el ${cuando}` : ""}`
      : "";
  const detalle = [limpio(p.matricula), p.vuelo_folio ? `Vuelo #${p.vuelo_folio}` : "", captura]
    .filter(Boolean)
    .join(" · ");
  const marcas: string[] = [];
  if (p.conciliado) marcas.push(MARCA_PARECIDO_CONCILIADO);
  if (p.duplicado_sospechado) marcas.push(MARCA_PARECIDO_TAMBIEN_MARCADO);
  if (!hayComprobante(p.estatus_comprobante)) marcas.push(MARCA_PARECIDO_SIN_COMPROBANTE);
  return {
    id: p.id,
    principal,
    concepto: piezas.length > 0 ? piezas.join(" · ") : null,
    detalle: detalle || null,
    porQue: textoMotivoParecido(p),
    marcas,
    href: hrefGastoEnfocado({ id: p.id, fecha_gasto: p.fecha_gasto }),
    fotoPath: limpio(p.foto_url) || null,
  };
}

const esParecido = (p: unknown): p is GastoParecido =>
  !!p && typeof p === "object" && typeof (p as { id?: unknown }).id === "string";

/**
 * Lo que se pinta bajo el concepto de un «¿Duplicado?». `null` cuando el
 * gasto no está marcado o el API no mandó `parecidos` (API previo o lectura
 * fallida): ahí no se afirma nada y la fila queda como siempre.
 */
export function vistaParecidos(
  g: Pick<Gasto, "duplicado_sospechado" | "parecidos" | "parecidos_total">,
): VistaParecidos | null {
  if (g.duplicado_sospechado !== true || !Array.isArray(g.parecidos)) return null;
  const items = g.parecidos.filter(esParecido).map(vistaDe);
  const totalApi = Number(g.parecidos_total);
  const total = Number.isFinite(totalApi) && totalApi > items.length ? Math.trunc(totalApi) : items.length;
  return { titulo: tituloParecidos(items.length, total), items };
}

/** Las fotos de los parecidos que la página debe firmar (sin repetir). */
export function rutasFotoDeParecidos(
  gastos: ReadonlyArray<Pick<Gasto, "duplicado_sospechado" | "parecidos">>,
): string[] {
  const rutas = new Set<string>();
  for (const g of gastos) {
    if (g.duplicado_sospechado !== true || !Array.isArray(g.parecidos)) continue;
    for (const p of g.parecidos) {
      const ruta = esParecido(p) ? limpio(p.foto_url) : "";
      if (ruta) rutas.add(ruta);
    }
  }
  return [...rutas];
}
