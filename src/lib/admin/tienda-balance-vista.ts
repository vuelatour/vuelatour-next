/**
 * AIR SHOP → BALANCE: «Resumen» o «Vista Excel» (11-dic-2026, API 0.0.161,
 * invariante 154 del API). FUENTE ÚNICA de las dos vistas de la pantalla, de
 * sus enlaces, de sus textos y de cómo se lee un error del libro. PURO (sin
 * React ni red; prueba `__tests__/tienda-balance-vista.test.ts`).
 *
 * Pedido del cliente con la captura del Balance de la tienda: «falta la vista
 * como en excel como se ve en los otros balances». La «Vista Excel» pinta el
 * MISMO libro que baja «Descargar Excel» (lo arma pyservices del mismo
 * openpyxl): aquí no se calcula ni se formatea un solo número.
 */
import {
  ARCHIVO_EXCEL_BALANCE_TIENDA,
  ETIQUETA_EXCEL_BALANCE_TIENDA,
  RUTA_EXCEL_BALANCE_TIENDA,
  hrefPeriodoTienda,
} from "@/lib/admin/tienda-dinero";
import type { PeriodoTienda } from "@/lib/admin/inventario-utilidad";
import { RUTAS_TIENDA } from "@/lib/admin/tienda";

/** Las dos vistas, en el orden de los botones. */
export const VISTAS_BALANCE_TIENDA = [
  {
    valor: "resumen",
    etiqueta: "Resumen",
    titulo: "El resultado de la tienda en tarjetas: ventas, costo, gastos y lo que queda",
  },
  {
    valor: "excel",
    etiqueta: "Vista Excel",
    titulo: "El mismo libro que se descarga, en pantalla: sus hojas, números y colores",
  },
] as const;
export type VistaBalanceTienda = (typeof VISTAS_BALANCE_TIENDA)[number]["valor"];

/** Default: el resumen (no se escribe en la URL). */
export const VISTA_BALANCE_TIENDA_DEFAULT: VistaBalanceTienda = "resumen";
/** Parámetro de la vista en la URL. */
export const PARAM_VISTA_BALANCE_TIENDA = "vista";
/** Nombre accesible del grupo de botones. */
export const ETIQUETA_GRUPO_VISTA_BALANCE = "Cómo ver el balance";

/** `?vista=` → vista válida; fuera de catálogo o ausente ⇒ «Resumen». */
export function vistaBalanceTiendaDeUrl(
  v: string | readonly string[] | null | undefined,
): VistaBalanceTienda {
  const s = Array.isArray(v) ? v[0] : (v as string | null | undefined);
  return VISTAS_BALANCE_TIENDA.find((x) => x.valor === s)?.valor ?? VISTA_BALANCE_TIENDA_DEFAULT;
}

/**
 * Lo que los chips de PERIODO deben conservar de la URL en esta pantalla: la
 * vista (solo si no es el default). Se pasa a `hrefPeriodoTienda`.
 */
export function parametrosVistaBalanceTienda(vista: VistaBalanceTienda): Record<string, string | undefined> {
  return { [PARAM_VISTA_BALANCE_TIENDA]: vista === VISTA_BALANCE_TIENDA_DEFAULT ? undefined : vista };
}

/** Enlace del Balance de la tienda en un periodo y una vista (los defaults no se escriben). */
export function hrefBalanceTienda(periodo: PeriodoTienda, vista: VistaBalanceTienda): string {
  return hrefPeriodoTienda(RUTAS_TIENDA.balance, periodo, parametrosVistaBalanceTienda(vista));
}

/**
 * La línea chica bajo el título, en la «Vista Excel». CORTA a propósito: en
 * una laptop cabe en un renglón y ese renglón es alto que gana la cuadrícula
 * (los nombres de las hojas ya se leen en las pestañas del libro).
 */
export const AYUDA_VISTA_EXCEL_TIENDA =
  "Es el mismo libro que se descarga. Cambia de hoja abajo, como en Excel.";

/**
 * TIPO de libro para los anchos de columna que ajusta el operador
 * (`claveAnchos` de `LibroExcel`): el libro de la tienda no comparte anchos
 * con los balances de los aviones aunque alguna hoja se llame igual.
 */
export const CLAVE_ANCHOS_BALANCE_TIENDA = "tienda";

export interface DescargaLibroTienda {
  path: string;
  filename: string;
  query: Record<string, string>;
  label: string;
}

/**
 * El botón de descarga de la barra del libro: EXACTAMENTE la ruta, el nombre
 * y el periodo de «Descargar Excel» del resumen (el libro que se ve es el que
 * baja). Sin rango = todo el historial: no viaja ninguna fecha.
 */
export function descargaLibroBalanceTienda(
  rango: { desde: string; hasta: string } | null,
): DescargaLibroTienda {
  return {
    path: RUTA_EXCEL_BALANCE_TIENDA,
    filename: ARCHIVO_EXCEL_BALANCE_TIENDA,
    query: rango ? { desde: rango.desde, hasta: rango.hasta } : {},
    label: ETIQUETA_EXCEL_BALANCE_TIENDA,
  };
}

export type MotivoErrorLibroTienda = "permiso" | "api-viejo" | "periodo" | "fallo";

export interface ErrorLibroTienda {
  motivo: MotivoErrorLibroTienda;
  titulo: string;
  descripcion: string;
}

/** Texto del enlace para salir de la vista Excel cuando el libro no cargó. */
export const ETIQUETA_VER_RESUMEN = "Ver el resumen";

/**
 * Por qué no se pudo pintar el libro, dicho para la oficina. Se decide por el
 * STATUS (nunca por el texto, salvo el «Cannot GET» de una ruta que el API
 * todavía no tiene). Solo `fallo` es pasajero: lleva «Reintentar».
 */
export function errorVistaBalanceTienda(e: { status?: number; message?: string }): ErrorLibroTienda {
  const status = e.status;
  if (status === 401 || status === 403) {
    return {
      motivo: "permiso",
      titulo: "No tienes acceso a este libro",
      descripcion:
        "El dinero de la tienda lo ven Dirección, Administración y Coordinación: es el mismo permiso que la descarga en Excel.",
    };
  }
  if (status === 404 && /^Cannot (GET|POST)/i.test(e.message ?? "")) {
    return {
      motivo: "api-viejo",
      titulo: "Disponible cuando se actualice el servidor",
      descripcion:
        "La vista Excel necesita una versión del sistema que todavía no está desplegada. Mientras tanto, usa el resumen o descarga el Excel.",
    };
  }
  if (status === 400) {
    return {
      motivo: "periodo",
      titulo: "El periodo no es válido",
      descripcion: e.message?.trim() || "Elige otro periodo y vuelve a intentarlo.",
    };
  }
  return {
    motivo: "fallo",
    titulo: "No se pudo armar el libro",
    descripcion:
      "El sistema no respondió. Suele ser momentáneo (por ejemplo, mientras se actualiza); pulsa Reintentar. El resumen y la descarga en Excel siguen disponibles.",
  };
}
