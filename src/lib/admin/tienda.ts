/**
 * AIR SHOP — IDENTIDAD ÚNICA DE LA TIENDA (10-dic-2026, API 0.0.159,
 * invariante 153 del API).
 *
 * Pedido del cliente: «Lo de la tienda debemos aislarlo como si fuera un
 * módulo de otra empresa completamente aparte, pero que sí le pueda vender de
 * forma sencilla las refacciones a un avión… hacer el módulo con otro color
 * para dar a entender que eso de la tienda solo es de la tienda… que esa
 * tienda tenga sus propios gastos, balance, conciliación, ingresos… y ponle
 * otro nombre, como Air Shop.»
 *
 * Aquí vive TODO lo que identifica al módulo: el nombre, la frase de la
 * banda, las rutas, la sub-navegación (la MISMA lista arma el grupo del menú
 * y las pestañas del marco), quién ve cada pantalla y los nombres del ámbito
 * de color (el violeta se declara una sola vez en `app/globals.css`). Nadie
 * más escribe «Air Shop» ni el color a mano: se importa de aquí.
 *
 * PURO (sin React, sin íconos, sin red): lo importan `titulos-pestana.ts`,
 * `nav-items.ts`, el marco del módulo y los textos de otras pantallas.
 */
import type { Rol } from "@/types/me";

/** Nombre visible de la tienda (espejo de `NOMBRE_TIENDA` del API). */
export const NOMBRE_TIENDA = "Air Shop";

/** La frase de la banda del módulo: por qué esto va aparte. */
export const LEMA_TIENDA =
  "La tienda es un negocio aparte: sus compras, ventas y gastos no se mezclan con VuelaTour.";

/** Nombre de la empresa de los aviones, cuando hay que distinguirla de la tienda. */
export const NOMBRE_EMPRESA_AVIONES = "VuelaTour";

// ───────────────────────── Unidad de negocio de un gasto ─────────────────────────

/**
 * De quién es el dinero de un gasto (`gasto.unidad_negocio`, espejo de
 * `unidad-negocio.util.ts` del API). `TIENDA` = salió por Air Shop (los pagos
 * de sus compras y sus gastos propios; nunca lleva avión ni vuelo);
 * `VUELATOUR` = todo lo demás, incluido el cargo de bodega al avión (para el
 * avión es su costo; visto desde la tienda, es su VENTA).
 */
export const UNIDAD_VUELATOUR = "VUELATOUR";
export const UNIDAD_TIENDA = "TIENDA";
export type UnidadNegocio = typeof UNIDAD_VUELATOUR | typeof UNIDAD_TIENDA;
/** Nombre EXACTO del parámetro de `GET /v1/expenses` (`ListGastosQuery.unidad`). */
export const CAMPO_UNIDAD = "unidad";

// ───────────────────────── Ámbito de color ─────────────────────────

/**
 * Clase del contenedor que pinta su contenido con el violeta de la tienda
 * (re-declara la paleta `--brand-*` y los tokens `--primary`/`--ring`; la
 * regla vive en `app/globals.css`). La llevan el marco del módulo y el grupo
 * «Air Shop» del menú.
 */
export const CLASE_MODULO_TIENDA = "modulo-tienda";

/**
 * Atributo que el marco pone en `<html>` mientras se está DENTRO del módulo:
 * los diálogos y menús viven en portales fuera del contenedor y toman el
 * violeta por este atributo (`html[data-modulo="tienda"] [data-base-ui-portal]`).
 */
export const ATRIBUTO_MODULO = "data-modulo";
export const VALOR_MODULO_TIENDA = "tienda";

/** Tono de un grupo del menú. Hoy solo la tienda tiene uno propio. */
export type TonoModulo = "tienda";
export const TONO_TIENDA: TonoModulo = "tienda";

// ───────────────────────── Rutas y secciones ─────────────────────────

/** Raíz del módulo: todo lo que cuelga de aquí es de la tienda. */
export const RUTA_TIENDA = "/admin/inventory";

export type ClaveSeccionTienda = "balance" | "inventario" | "compras" | "ventas" | "gastos" | "bancos";

export const RUTAS_TIENDA: Readonly<Record<ClaveSeccionTienda, string>> = {
  balance: `${RUTA_TIENDA}/balance`,
  inventario: RUTA_TIENDA,
  compras: `${RUTA_TIENDA}/compras`,
  ventas: `${RUTA_TIENDA}/ventas`,
  gastos: `${RUTA_TIENDA}/gastos`,
  bancos: `${RUTA_TIENDA}/bancos`,
};

/**
 * Quién entra a la bodega y a las compras: los MISMOS roles que tenían
 * «Inventario» y «Compras de la tienda» en el menú antes del módulo.
 * Dirección no se nombra: ve todo (`filterNavGroupsForRole`).
 */
export const ROLES_OPERACION_TIENDA: readonly Rol[] = ["ADMIN", "COORDINADOR", "MECANICO", "SOCIO"];

/**
 * Quién ve el DINERO de la tienda (Balance, Ventas, Gastos y Bancos): espejo
 * de `ROLES_DINERO_TIENDA` del API (`@Roles(ADMIN, COORDINADOR)`; Dirección
 * pasa todo el guard).
 */
export const ROLES_DINERO_TIENDA: readonly Rol[] = ["ADMIN", "COORDINADOR"];

export interface SeccionTienda {
  clave: ClaveSeccionTienda;
  /** Etiqueta del menú y de la pestaña del marco. */
  etiqueta: string;
  href: string;
  roles: readonly Rol[];
  /** true = pantalla de dinero (solo `ROLES_DINERO_TIENDA` y Dirección). */
  dinero: boolean;
}

/** Las pantallas del módulo, en el orden del menú y de las pestañas. */
export const SECCIONES_TIENDA: readonly SeccionTienda[] = [
  { clave: "balance", etiqueta: "Balance", href: RUTAS_TIENDA.balance, roles: ROLES_DINERO_TIENDA, dinero: true },
  {
    clave: "inventario",
    etiqueta: "Inventario",
    href: RUTAS_TIENDA.inventario,
    roles: ROLES_OPERACION_TIENDA,
    dinero: false,
  },
  { clave: "compras", etiqueta: "Compras", href: RUTAS_TIENDA.compras, roles: ROLES_OPERACION_TIENDA, dinero: false },
  { clave: "ventas", etiqueta: "Ventas", href: RUTAS_TIENDA.ventas, roles: ROLES_DINERO_TIENDA, dinero: true },
  { clave: "gastos", etiqueta: "Gastos", href: RUTAS_TIENDA.gastos, roles: ROLES_DINERO_TIENDA, dinero: true },
  { clave: "bancos", etiqueta: "Bancos", href: RUTAS_TIENDA.bancos, roles: ROLES_DINERO_TIENDA, dinero: true },
];

export function seccionTienda(clave: ClaveSeccionTienda): SeccionTienda {
  // La lista es exhaustiva sobre `ClaveSeccionTienda` (lo congela su prueba).
  return SECCIONES_TIENDA.find((s) => s.clave === clave) as SeccionTienda;
}

const esDireccion = (rol: string | null | undefined) => rol === "DIRECCION";

/** ¿Este rol ve el dinero de la tienda? Sin rol conocido, no. */
export function puedeVerDineroTienda(rol: string | null | undefined): boolean {
  return esDireccion(rol) || (rol != null && (ROLES_DINERO_TIENDA as readonly string[]).includes(rol));
}

/** ¿Este rol ve esa pantalla del módulo? Dirección, todas. */
export function puedeVerSeccionTienda(clave: ClaveSeccionTienda, rol: string | null | undefined): boolean {
  if (esDireccion(rol)) return true;
  return rol != null && (seccionTienda(clave).roles as readonly string[]).includes(rol);
}

/** Las pestañas del marco para ese rol (mismo filtro que el menú). */
export function seccionesTiendaParaRol(rol: string | null | undefined): SeccionTienda[] {
  return SECCIONES_TIENDA.filter((s) => puedeVerSeccionTienda(s.clave, rol));
}

/** ¿La ruta está dentro del módulo? */
export function esRutaDeTienda(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === RUTA_TIENDA || pathname.startsWith(`${RUTA_TIENDA}/`);
}

/**
 * La pestaña que corresponde a una ruta: gana la sección MÁS específica
 * (`/admin/inventory/compras/<id>` es Compras; `/admin/inventory/<id>`, el
 * detalle de un producto, es Inventario). Fuera del módulo, null.
 */
export function seccionTiendaActiva(pathname: string | null | undefined): ClaveSeccionTienda | null {
  if (!pathname || !esRutaDeTienda(pathname)) return null;
  let mejor: SeccionTienda | null = null;
  for (const s of SECCIONES_TIENDA) {
    const coincide = pathname === s.href || pathname.startsWith(`${s.href}/`);
    if (coincide && (!mejor || s.href.length > mejor.href.length)) mejor = s;
  }
  return mejor?.clave ?? null;
}

// ───────────────────────── Cómo se nombra desde fuera ─────────────────────────

/**
 * Una pantalla del módulo nombrada desde OTRA pantalla del panel: «Air Shop →
 * Compras». Así el operador la encuentra en el menú (grupo → ítem).
 */
export function pantallaTienda(clave: ClaveSeccionTienda): string {
  return `${NOMBRE_TIENDA} → ${seccionTienda(clave).etiqueta}`;
}

/** «Compras de Air Shop»: el nombre corrido de la pantalla de compras. */
export const NOMBRE_COMPRAS_TIENDA = `Compras de ${NOMBRE_TIENDA}`;

/**
 * Los dos pasos ENTRE negocios se llaman igual en todas las pantallas (menú ⋯
 * de Gastos, diálogos, notas y ayudas): «Mover a Air Shop» y «Regresar a
 * VuelaTour». Viven aquí para que nadie los redacte a mano.
 */
export const ETIQUETA_MOVER_A_TIENDA = `Mover a ${NOMBRE_TIENDA}`;
export const ETIQUETA_REGRESAR_A_VUELATOUR = `Regresar a ${NOMBRE_EMPRESA_AVIONES}`;

/** Título de la barra superior dentro del módulo: «Air Shop · Gastos». */
export function tituloBarraTienda(etiqueta: string): string {
  return `${NOMBRE_TIENDA} · ${etiqueta}`;
}

/** Nombre accesible de las pestañas del marco. */
export const ETIQUETA_NAVEGACION_TIENDA = `Secciones de ${NOMBRE_TIENDA}`;

/** Lo que ve quien entra a una pantalla de dinero sin permiso. */
export const TITULO_DINERO_TIENDA_SIN_PERMISO = "Solo Dirección, Administración y Coordinación";
export const TEXTO_DINERO_TIENDA_SIN_PERMISO = `El dinero de ${NOMBRE_TIENDA} (balance, ventas, gastos y bancos) lo ven Dirección, Administración y Coordinación. Tú sí puedes usar Inventario y Compras.`;

/** La línea que VuelaTour pone donde antes mostraba la utilidad de la tienda. */
export const TEXTO_TIENDA_LLEVA_SU_BALANCE = `${NOMBRE_TIENDA} lleva su propio balance`;
export const DETALLE_TIENDA_LLEVA_SU_BALANCE = `La utilidad, las compras y los gastos de la tienda ya no entran en el balance de ${NOMBRE_EMPRESA_AVIONES}.`;
export const ETIQUETA_VER_BALANCE_TIENDA = `Ver el balance de ${NOMBRE_TIENDA}`;
