/**
 * VENDER A UN AVIÓN, en dos pasos (10-dic-2026). Reporte del cliente con la
 * captura de Air Shop → Inventario: «la parte de la venta a uno o varios
 * aviones no está clara, porque me manda aquí y no sé qué hacer, debe ser más
 * sencilla». La venta vivía en el menú ⋯ de cada producto y «Vender a un
 * avión» de Ventas solo mandaba a Inventario.
 *
 * Ahora hay UN botón «Vender a un avión» (en Ventas, en Inventario y en la
 * ficha del producto) que pregunta dos cosas: ¿qué pieza? y ¿a qué avión?
 * (uno, varios o toda la flota). La venta SIGUE siendo la salida de bodega de
 * siempre (`POST /v1/inventory/items/:id/movimientos`): el precio, el reparto
 * del dinero y el cargo al avión los decide el API. Aquí solo viven los
 * textos y qué productos se ofrecen. Puro: sin React, sin red.
 */
import { filtrarPorBusqueda } from "@/lib/admin/busqueda";
import { tieneCostoVigenteDe } from "@/lib/admin/inventario-entrada-inicial";
import { ETIQUETA_VENDER_A_AVION } from "@/lib/admin/tienda-dinero";
import type { InventarioEmpaque, InventarioItemWithStock } from "@/types/inventory";

/** El botón y el título de los dos pasos: la MISMA palabra del menú ⋯. */
export const TITULO_VENDER = ETIQUETA_VENDER_A_AVION;
/** El botón chico de cada fila de Inventario. */
export const ETIQUETA_VENDER_FILA = "Vender";
export const TITULO_VENDER_FILA = "Vender esta pieza a un avión (o a varios)";
export const TITULO_VENDER_SIN_EXISTENCIAS = "Sin existencias: no hay qué vender";
export const BOTON_REGISTRAR_VENTA = "Registrar venta";
export const BOTON_REGISTRANDO_VENTA = "Registrando…";

// ───────────── Quién vende ─────────────

/**
 * Espejo del `@Roles(ADMIN, MECANICO)` de `POST /v1/inventory/items/:id/
 * movimientos` (Dirección pasa todo el guard). A Coordinación —que sí ve
 * Ventas— y al socio —que sí ve Inventario— NO se les ofrece el botón: les
 * terminaría en un 403.
 */
export const ROLES_VENDEN_TIENDA: readonly string[] = ["ADMIN", "MECANICO"];

/** Sin rol (no cargó `/me`) se ofrece: el candado real es el API. */
export function puedeVenderTienda(rol: string | null | undefined): boolean {
  if (!rol) return true;
  return rol === "DIRECCION" || ROLES_VENDEN_TIENDA.includes(rol);
}

// ───────────── Paso 1: la pieza ─────────────

export const PREGUNTA_PRODUCTO = "¿Qué pieza vendes?";
export const PLACEHOLDER_BUSCAR_PRODUCTO = "Busca por nombre, marca, número de parte o código";
export const TEXTO_SIN_PRODUCTOS = "Ningún producto coincide con la búsqueda.";
export const TEXTO_BODEGA_VACIA = "No hay productos en la bodega. Da de alta el primero en Inventario.";
export const TEXTO_CARGANDO_PRODUCTOS = "Cargando la bodega…";
export const TEXTO_PRODUCTOS_NO_CARGARON = "No se pudo cargar la bodega. Cierra y vuelve a intentar.";
export const ETIQUETA_SIN_EXISTENCIAS = "Sin existencias";
export const ETIQUETA_CAMBIAR_PRODUCTO = "Cambiar pieza";

// ───────────── Paso 2: el avión ─────────────

export const PREGUNTA_AVION = "¿A qué avión se la vendes?";
export const AYUDA_AVION = "Toca uno o varios. Entre varios, el costo se reparte en partes iguales.";
export const BOTON_TODA_LA_FLOTA = "Toda la flota";
export const BOTON_NINGUNO = "Quitar todos";
export const MENSAJE_FALTA_AVION = "Elige a qué avión se le vende.";
export const TEXTO_SIN_FLOTA = "No hay aviones activos a quien venderle.";
export const ETIQUETA_MAS_OPCIONES = "Más opciones (bodega, fecha, referencia, notas)";

/** Lo mínimo de un producto para ofrecerlo y abrir su venta. */
export interface ProductoVendible {
  id: string;
  nombre: string;
  /** «AeroShell · W100 Plus · 7501234» (lo que haya). */
  detalle: string;
  existencia: number;
  unidad: string | null;
  sinExistencia: boolean;
}

interface ProductoFuente {
  id: string;
  nombre: string;
  marca?: string | null;
  numero_parte?: string | null;
  codigo?: string | null;
  categoria?: string | null;
  unidad?: string | null;
  activo?: boolean;
  stock?: number | string | null;
}

const numero = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Los productos que se ofrecen: solo ACTIVOS, primero los que tienen
 * existencias (A–Z) y al final los que no (se ven, atenuados: el operador
 * entiende por qué no puede venderlos en vez de creer que no existen).
 */
export function productosVendibles(items: readonly ProductoFuente[]): ProductoVendible[] {
  return items
    .filter((i) => i.activo !== false)
    .map((i) => {
      const existencia = numero(i.stock);
      return {
        id: i.id,
        nombre: i.nombre,
        detalle: [i.marca, i.numero_parte, i.codigo].map((x) => (x ?? "").trim()).filter(Boolean).join(" · "),
        existencia,
        unidad: i.unidad?.trim() ? i.unidad.trim() : null,
        sinExistencia: !(existencia > 0),
      };
    })
    .sort(
      (a, b) =>
        Number(a.sinExistencia) - Number(b.sinExistencia) ||
        a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
}

/** Búsqueda del paso 1: la MISMA del panel (sin acentos, por palabras, con un error de dedo). */
export function filtrarProductosVendibles(lista: readonly ProductoVendible[], consulta: string): ProductoVendible[] {
  return filtrarPorBusqueda(lista, consulta, (p) => `${p.nombre} ${p.detalle}`);
}

const cantidadTxt = (n: number) => n.toLocaleString("es-MX", { maximumFractionDigits: 3 });

/** «Hay 9 cuarto (qt)» · «Sin existencias». */
export function textoExistencia(existencia: number, unidad: string | null | undefined): string {
  if (!(existencia > 0)) return ETIQUETA_SIN_EXISTENCIAS;
  const u = unidad?.trim();
  return `Hay ${cantidadTxt(existencia)}${u ? ` ${u}` : ""}`;
}

/**
 * Qué va a pasar con lo marcado, en palabras de la oficina. La cuenta del
 * dinero la hace el API: aquí solo se dice entre cuántos se reparte.
 */
export function resumenDestinoVenta(matriculasMarcadas: readonly string[], totalFlota: number): string {
  const n = matriculasMarcadas.length;
  if (n === 0) return AYUDA_AVION;
  if (n === 1) return `Se le carga completa a ${matriculasMarcadas[0]}.`;
  if (totalFlota > 0 && n === totalFlota) return `Toda la flota (${n} aviones): cada uno paga 1/${n}.`;
  return `Entre ${n} aviones: cada uno paga 1/${n}.`;
}

/**
 * El aviso de éxito, con la palabra del botón: «Venta registrada: se cargó
 * $890.00 MXN a XA-VGV (…)». El resto del texto (monto, a quién, de dónde
 * salió el precio) es el de la salida de siempre, que arma el API.
 */
export function textoVentaRegistrada(textoSalida: string): string {
  return textoSalida.replace(/^Salida registrada/, "Venta registrada");
}

// ───────────── Datos que necesita el diálogo ─────────────

/** Lo que el diálogo de venta necesita de UN producto (recorte serializable de la lista). */
export interface ProductoParaVenta {
  id: string;
  nombre: string;
  marca: string | null;
  numero_parte: string | null;
  codigo: string | null;
  unidad: string | null;
  activo: boolean;
  stock: number;
  precio_venta: number | null;
  precio_venta_moneda: "MXN" | "USD" | null;
  empaques: InventarioEmpaque[];
  /** ¿Tiene una compra con costo? `undefined` = el API no lo dijo. */
  tieneCostoVigente: boolean | undefined;
}

/** Todo lo que «Vender a un avión» necesita para abrir sin pasar por Inventario. */
export interface DatosParaVender {
  productos: ProductoParaVenta[];
  aircraft: { id: string; matricula: string; activa?: boolean }[];
  margenVentaPct: number | null;
  tcHoy: number | null;
}

/** Recorta un producto de `GET /v1/inventory/items` a lo que usa la venta. No calcula nada. */
export function productoParaVenta(item: InventarioItemWithStock): ProductoParaVenta {
  return {
    id: item.id,
    nombre: item.nombre,
    marca: item.marca ?? null,
    numero_parte: item.numero_parte ?? null,
    codigo: item.codigo ?? null,
    unidad: item.unidad ?? null,
    activo: item.activo !== false,
    stock: numero(item.stock),
    precio_venta: item.precio_venta != null ? Number(item.precio_venta) : null,
    precio_venta_moneda: item.precio_venta_moneda ?? null,
    empaques: item.empaques ?? [],
    tieneCostoVigente: tieneCostoVigenteDe(item),
  };
}
