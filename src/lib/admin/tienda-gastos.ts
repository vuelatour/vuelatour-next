/**
 * AIR SHOP — GASTOS Y BANCOS DE LA TIENDA (10-dic-2026, API 0.0.159,
 * invariante 153 del API).
 *
 * Un gasto es de la tienda cuando el API lo marca `unidad_negocio: 'TIENDA'`
 * (los pagos de sus compras y sus gastos propios; nunca lleva avión ni
 * vuelo). Aquí viven: la ETIQUETA POR TIPO de cada gasto (espejo de
 * `claseGastoTienda` del API), el alta «Registrar gasto de la tienda», la
 * acción «Regresar a VuelaTour» y lo que la pantalla Bancos muestra.
 *
 * El panel NO suma dinero: los totales están en Balance (los calcula el API).
 * Aquí solo se CUENTAN renglones. PURO (sin React ni red; prueba
 * `__tests__/tienda-gastos.test.ts`).
 */
import { categoriaGastoLabel } from "@/lib/admin/categorias-gasto";
import { cuentaParaAlta } from "@/lib/admin/cuentas-gasto";
import { estadoBancoGasto, type GastoParaBanco } from "@/lib/admin/conciliacion-estado";
import {
  MSG_FECHA_PAGO_REQUERIDA,
  MSG_MEDIO_REQUERIDO,
  MSG_MONTO_REQUERIDO,
  montoDeTexto,
  validarTcCompra,
  type VeredictoCuerpo,
} from "@/lib/admin/compras-estado";
import { medioPagoLabel } from "@/lib/admin/medios-pago";
import {
  NOMBRE_EMPRESA_AVIONES,
  NOMBRE_TIENDA,
  UNIDAD_TIENDA,
  UNIDAD_VUELATOUR,
  pantallaTienda,
  type UnidadNegocio,
} from "@/lib/admin/tienda";
import { fmtDateOnly } from "@/lib/datetime";
import { fmtMonto } from "@/lib/format";

// ───────────────────────── De quién es el gasto ─────────────────────────

/** ¿El gasto es de la tienda? Sin la llave (API previo) ⇒ no. */
export function esGastoDeTienda(g: { unidad_negocio?: string | null }): boolean {
  return g.unidad_negocio === UNIDAD_TIENDA;
}

// ───────────────────────── Etiqueta por tipo ─────────────────────────

/**
 * Las tres clases de un gasto de la tienda — espejo EXACTO de
 * `claseGastoTienda` del API (`tienda-balance.util.ts`), que es quien decide
 * cuál resta al resultado. Si cambia allá, cambia aquí.
 */
export type ClaseGastoTienda = "COMPRA" | "MERCANCIA_POR_REGISTRAR" | "OPERACION";

export function claseGastoTienda(g: { compra_id?: string | null; categoria?: string | null }): ClaseGastoTienda {
  if (g.compra_id != null && g.compra_id !== "") return "COMPRA";
  if (g.categoria === "REFACCION") return "MERCANCIA_POR_REGISTRAR";
  return "OPERACION";
}

export interface InfoClaseGastoTienda {
  etiqueta: string;
  /** Qué significa para el resultado de la tienda (tooltip y leyenda). */
  ayuda: string;
  /** ¿Resta al resultado? (lo decide el API; aquí solo se dice). */
  resta: boolean;
  /** Clases del badge (variante outline). */
  cls: string;
}

export const CLASES_GASTO_TIENDA: Readonly<Record<ClaseGastoTienda, InfoClaseGastoTienda>> = {
  COMPRA: {
    etiqueta: "Pago de compra",
    ayuda: "Se volvió inventario: no resta al resultado. Su costo se resta cuando la pieza se vende.",
    resta: false,
    cls: "border-sky-500/50 text-sky-600 dark:text-sky-400",
  },
  MERCANCIA_POR_REGISTRAR: {
    etiqueta: "Mercancía por registrar",
    ayuda:
      "Refacción capturada como gasto: falta registrarla como compra para que entre al inventario. No resta al resultado.",
    resta: false,
    cls: "border-amber-500/50 text-amber-600 dark:text-amber-400",
  },
  OPERACION: {
    etiqueta: "Gasto de la tienda",
    ayuda: "Gasto propio de la tienda: sí resta al resultado.",
    resta: true,
    cls: "border-brand-500/50 text-brand-300",
  },
};

/** Orden de la leyenda y de los contadores. */
export const ORDEN_CLASES_GASTO_TIENDA: readonly ClaseGastoTienda[] = ["OPERACION", "COMPRA", "MERCANCIA_POR_REGISTRAR"];

export function etiquetaClaseGastoTienda(g: { compra_id?: string | null; categoria?: string | null }): string {
  return CLASES_GASTO_TIENDA[claseGastoTienda(g)].etiqueta;
}

/** Cuántos gastos hay de cada tipo (se CUENTAN renglones; el dinero no se suma aquí). */
export function conteoPorClase(
  gastos: ReadonlyArray<{ compra_id?: string | null; categoria?: string | null }>,
): Record<ClaseGastoTienda, number> {
  const out: Record<ClaseGastoTienda, number> = { COMPRA: 0, MERCANCIA_POR_REGISTRAR: 0, OPERACION: 0 };
  for (const g of gastos) out[claseGastoTienda(g)] += 1;
  return out;
}

/**
 * Cómo se nombra la categoría DENTRO de la tienda: las etiquetas de Gastos
 * hablan de VuelaTour y del avión («Otros gastos VuelaTour», «Servicios
 * (avión)») y aquí confundirían.
 */
const CATEGORIA_EN_TIENDA: Readonly<Record<string, string>> = {
  REFACCION: "Refacción",
  PAQUETERIA: "Paquetería",
  SERVICIOS: "Servicios",
  OPERACIONES: "Operaciones",
  OTRO: "Otro",
};

export function categoriaTiendaLabel(categoria: string | null | undefined): string {
  const c = (categoria ?? "").trim();
  if (!c) return "—";
  return CATEGORIA_EN_TIENDA[c] ?? categoriaGastoLabel(c);
}

/** Primera línea de las notas, o el lugar, o la categoría: lo que se pagó. */
export function conceptoGastoTienda(g: {
  notas?: string | null;
  lugar?: string | null;
  categoria?: string | null;
}): string {
  const linea = (g.notas ?? "")
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.length > 0);
  return linea ?? (g.lugar?.trim() || categoriaTiendaLabel(g.categoria));
}

// ───────────────────────── Textos de la pantalla Gastos ─────────────────────────

export const TITULO_GASTOS_TIENDA = "Gastos";
export const AYUDA_GASTOS_TIENDA = `Todo el dinero que salió por ${NOMBRE_TIENDA}: los pagos de sus compras y sus gastos propios. No salen en Gastos de ${NOMBRE_EMPRESA_AVIONES}. Los totales están en Balance.`;
export const TITULO_SIN_GASTOS_TIENDA = "Sin gastos de la tienda en el periodo";
export const DESCRIPCION_SIN_GASTOS_TIENDA =
  "Aquí aparecen los pagos de las compras y los gastos propios de la tienda en cuanto se registren.";
export const TITULO_GASTOS_TIENDA_NO_CARGARON = "No se pudieron cargar los gastos de la tienda";
export const ETIQUETA_VER_COMPRA = "Ver su compra";
export const ETIQUETA_REGISTRAR_COMO_COMPRA = "Registrar como compra";
export const TITULO_REGISTRAR_COMO_COMPRA =
  "Crea la compra con este gasto como factura de mercancía y abre su detalle para recibirla en la bodega.";

/** Texto para la búsqueda rápida de la tabla. */
export function textoBusquedaGastoTienda(g: {
  notas?: string | null;
  lugar?: string | null;
  categoria?: string | null;
  compra_id?: string | null;
  fecha_gasto?: string | null;
  medio_pago?: string | null;
  proveedor?: { nombre?: string | null } | null;
  compra?: { folio?: number | string | null } | null;
}): string {
  return [
    conceptoGastoTienda(g),
    etiquetaClaseGastoTienda(g),
    categoriaTiendaLabel(g.categoria),
    g.proveedor?.nombre,
    g.compra?.folio != null ? `#${g.compra.folio}` : null,
    fmtDateOnly(g.fecha_gasto),
    g.medio_pago ? medioPagoLabel(g.medio_pago) : null,
  ]
    .filter(Boolean)
    .join(" ");
}

// ───────────────────────── «Registrar gasto de la tienda» ─────────────────────────

export const ETIQUETA_REGISTRAR_GASTO_TIENDA = "Registrar gasto de la tienda";
export const DESCRIPCION_REGISTRAR_GASTO_TIENDA = `Un gasto propio de ${NOMBRE_TIENDA}: paquetería, un servicio, papelería… No lleva avión ni vuelo y resta al resultado de la tienda. ¿Compraste mercancía para la bodega? Eso va en ${pantallaTienda("compras")}.`;

/** Categorías del alta (espejo de `CATEGORIAS_GASTO_TIENDA` del API sin REFACCION: la mercancía entra por Compras). */
export const CATEGORIAS_ALTA_GASTO_TIENDA: ReadonlyArray<{ value: string; label: string; description: string }> = [
  { value: "PAQUETERIA", label: "Paquetería", description: "Envíos que no son de una compra" },
  { value: "SERVICIOS", label: "Servicios", description: "Un servicio que contrató la tienda" },
  { value: "OPERACIONES", label: "Operaciones", description: "Lo que la tienda necesita para trabajar" },
  { value: "OTRO", label: "Otro", description: "Cualquier otro gasto de la tienda" },
];

export interface FormGastoTienda {
  categoria: string;
  /** Qué se pagó (viaja como `notas`). */
  concepto: string;
  monto: string;
  moneda: "MXN" | "USD";
  /** Solo en dólares; vacío = el API usa el tipo de cambio oficial del día. */
  tc: string;
  fecha: string;
  medio: string;
  tarjeta: string;
  cuenta: string;
  folio: string;
}

export function formGastoTiendaVacio(fecha: string): FormGastoTienda {
  return {
    categoria: "",
    concepto: "",
    monto: "",
    moneda: "MXN",
    tc: "",
    fecha,
    medio: "",
    tarjeta: "",
    cuenta: "",
    folio: "",
  };
}

export const MSG_CATEGORIA_TIENDA_REQUERIDA = "Elige qué tipo de gasto es.";
export const MSG_CONCEPTO_TIENDA_REQUERIDO = "Escribe qué se pagó (por ejemplo: «Envío DHL de muestras»).";
export const HINT_TC_GASTO_TIENDA =
  "Opcional. Si lo dejas vacío se usa el tipo de cambio oficial del día del gasto.";
export const CONCEPTO_TIENDA_MAX = 300;

/** Cuerpo EXACTO de `POST /v1/expenses` para un gasto propio de la tienda. */
export interface CuerpoGastoTienda {
  unidad_negocio: typeof UNIDAD_TIENDA;
  categoria: string;
  monto: number;
  moneda: "MXN" | "USD";
  fecha_gasto: string;
  medio_pago: string;
  notas: string;
  estatus_comprobante: "FACTURA" | "SIN_COMPROBANTE";
  tc_gasto?: number;
  tarjeta_terminacion?: string;
  cuenta_bancaria_id?: string;
  folio_ticket?: string;
  foto_url?: string;
}

/**
 * Valida el formulario y arma el cuerpo. Nunca manda avión, vuelo ni tramo
 * (el API los rechaza con 400 `GASTO_CON_AVION`): un gasto de la tienda no es
 * costo de ningún avión. `fotoPath` = comprobante ya subido (o null).
 */
export function cuerpoGastoTienda(f: FormGastoTienda, fotoPath?: string | null): VeredictoCuerpo<CuerpoGastoTienda> {
  if (!CATEGORIAS_ALTA_GASTO_TIENDA.some((c) => c.value === f.categoria)) {
    return { ok: false, error: MSG_CATEGORIA_TIENDA_REQUERIDA };
  }
  const concepto = f.concepto.trim();
  if (!concepto) return { ok: false, error: MSG_CONCEPTO_TIENDA_REQUERIDO };
  const monto = montoDeTexto(f.monto);
  if (monto == null) return { ok: false, error: MSG_MONTO_REQUERIDO };
  const moneda = f.moneda === "USD" ? "USD" : "MXN";
  let tc: number | undefined;
  if (moneda === "USD" && f.tc.trim() !== "") {
    const v = validarTcCompra(f.tc);
    if (!v.ok) return { ok: false, error: v.error };
    tc = v.tc;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fecha)) return { ok: false, error: MSG_FECHA_PAGO_REQUERIDA };
  if (!f.medio) return { ok: false, error: `${MSG_MEDIO_REQUERIDO}.` };
  const cuenta = cuentaParaAlta(f.medio, f.cuenta);
  return {
    ok: true,
    cuerpo: {
      unidad_negocio: UNIDAD_TIENDA,
      categoria: f.categoria,
      monto,
      moneda,
      fecha_gasto: f.fecha,
      medio_pago: f.medio,
      notas: concepto.slice(0, CONCEPTO_TIENDA_MAX),
      estatus_comprobante: fotoPath ? "FACTURA" : "SIN_COMPROBANTE",
      ...(tc != null ? { tc_gasto: tc } : {}),
      ...(f.medio === "TARJETA_CORP" && f.tarjeta ? { tarjeta_terminacion: f.tarjeta } : {}),
      ...(cuenta ? { cuenta_bancaria_id: cuenta } : {}),
      ...(f.folio.trim() ? { folio_ticket: f.folio.trim().slice(0, 60) } : {}),
      ...(fotoPath ? { foto_url: fotoPath } : {}),
    },
  };
}

/** «¿Registrar el gasto por $1,850.50 MXN?» */
export function tituloConfirmarGastoTienda(c: Pick<CuerpoGastoTienda, "monto" | "moneda">): string {
  return `¿Registrar el gasto por ${fmtMonto(c.monto, c.moneda)}?`;
}

/** Lo que se confirma antes de crear el gasto (dinero ⇒ confirmación). */
export function textoConfirmarGastoTienda(c: CuerpoGastoTienda): string {
  return `${categoriaTiendaLabel(c.categoria)} · «${c.notas}» · ${fmtDateOnly(c.fecha_gasto)} · ${medioPagoLabel(c.medio_pago)}. Queda como gasto de ${NOMBRE_TIENDA} (no de ${NOMBRE_EMPRESA_AVIONES}) y resta al resultado de la tienda.`;
}

export const TOAST_GASTO_TIENDA_REGISTRADO = `Gasto de ${NOMBRE_TIENDA} registrado`;
export const TEXTO_GASTO_TIENDA_FALLO = "No se pudo registrar el gasto. No se guardó nada; intenta de nuevo.";

// ───────────────────────── «Regresar a VuelaTour» ─────────────────────────

/** El nombre de la acción vive en la identidad (`tienda.ts`): aquí solo se reexporta. */
export { ETIQUETA_REGRESAR_A_VUELATOUR } from "@/lib/admin/tienda";
export const TITULO_REGRESAR_A_VUELATOUR = `¿Regresar este gasto a ${NOMBRE_EMPRESA_AVIONES}?`;
export const BOTON_CONFIRMAR_REGRESAR = `Sí, regresarlo a ${NOMBRE_EMPRESA_AVIONES}`;
export const TEXTO_REGRESANDO = "Regresando…";
export const TEXTO_PAGO_DE_COMPRA_NO_REGRESA =
  "Es el pago de una compra: para regresarlo, primero quítalo de su compra.";

/**
 * ¿Se ofrece «Regresar a VuelaTour»? No en el pago de una compra (el API
 * responde 409 `GASTO_DE_COMPRA`: se quita desde la compra).
 */
export function puedeRegresarAVuelatour(g: { compra_id?: string | null; categoria?: string | null }): boolean {
  return claseGastoTienda(g) !== "COMPRA";
}

/** ¿Al regresar hay que abrirlo para cambiarle la categoría? (Gastos no lista «Refacción»). */
export function regresoPideCategoria(g: { compra_id?: string | null; categoria?: string | null }): boolean {
  return claseGastoTienda(g) === "MERCANCIA_POR_REGISTRAR";
}

/** Los párrafos del diálogo de confirmación. */
export function textoRegresarAVuelatour(g: { compra_id?: string | null; categoria?: string | null }): string[] {
  const comun = `Deja de ser de ${NOMBRE_TIENDA} y vuelve a contar en los libros de ${NOMBRE_EMPRESA_AVIONES}. El monto, la fecha, el comprobante y su cruce con el banco no cambian.`;
  return regresoPideCategoria(g)
    ? [
        comun,
        `Como su categoría es «Refacción», en Gastos de ${NOMBRE_EMPRESA_AVIONES} no se ve hasta que se la cambies: al terminar te lo abrimos para que lo hagas con «Verificar / editar».`,
      ]
    : [comun, `Lo vas a encontrar en Gastos de ${NOMBRE_EMPRESA_AVIONES}.`];
}

export const TOAST_REGRESADO_A_VUELATOUR = `Gasto regresado a ${NOMBRE_EMPRESA_AVIONES}`;
export const TOAST_REGRESADO_CAMBIA_CATEGORIA = "Cámbiale la categoría con «Verificar / editar» para que salga en Gastos.";
export const TEXTO_REGRESAR_FALLO = `No se pudo regresar el gasto. Sigue en ${NOMBRE_TIENDA}; intenta de nuevo.`;

/** Cuerpo EXACTO de `PATCH /v1/expenses/:id/unidad`: SOLO la unidad. */
export function cuerpoCambiarUnidad(unidad: UnidadNegocio): { unidad_negocio: UnidadNegocio } {
  return { unidad_negocio: unidad === UNIDAD_TIENDA ? UNIDAD_TIENDA : UNIDAD_VUELATOUR };
}

/**
 * Códigos de error del API alrededor de la unidad de negocio. Su `message`
 * ya viene redactado para el operador: se pinta TAL CUAL. Los códigos solo
 * sirven para decidir (nunca se decide por el texto).
 */
export const CODIGOS_UNIDAD = {
  /** 403 al dar de alta: solo ADMIN/COORDINADOR (Dirección pasa). */
  SOLO_OFICINA: "GASTO_TIENDA_SOLO_OFICINA",
  /** Tiene avión, vuelo o tramo: es de VuelaTour. */
  CON_AVION: "GASTO_CON_AVION",
  /** Es el cargo de una salida de bodega: la venta de la tienda. No se mueve. */
  CARGO_DE_BODEGA: "GASTO_ES_CARGO_DE_BODEGA",
  /** La categoría no se usa en la tienda. */
  CATEGORIA: "CATEGORIA_NO_ES_DE_TIENDA",
  /** Es el pago de una compra: no regresa a VuelaTour. */
  DE_COMPRA: "GASTO_DE_COMPRA",
  /** El PATCH normal no cambia la unidad. */
  POR_SU_RUTA: "UNIDAD_POR_SU_RUTA",
  /** A un gasto de la tienda no se le pone avión ni vuelo. */
  DE_LA_TIENDA: "GASTO_DE_LA_TIENDA",
} as const;

// ───────────────────────── Bancos ─────────────────────────

export const TITULO_BANCOS_TIENDA = "Bancos";
export const AYUDA_BANCOS_TIENDA = `Las cuentas de banco son de ${NOMBRE_EMPRESA_AVIONES}. Aquí ves lo que ${NOMBRE_TIENDA} pagó y si ya cruzó con el estado de cuenta.`;
export const TITULO_SIN_PAGOS_BANCO = "Sin pagos por banco en el periodo";
export const DESCRIPCION_SIN_PAGOS_BANCO =
  "Aquí aparecen los gastos de la tienda pagados con tarjeta, transferencia, Paywise o pago domiciliado.";
export const ETIQUETA_ABRIR_CONCILIACION = "Abrir Conciliación";
export const HREF_CONCILIACION = "/admin/conciliacion";
export const ETIQUETA_BUSCAR_SU_CARGO = "Buscar su cargo";
export const TEXTO_CONCILIACION_OTRO_ROL =
  "El cruce con el estado de cuenta lo hace Administración o Facturación en Conciliación.";

/**
 * ¿El gasto se cruza con el banco? Los pagados por banco (tarjeta,
 * transferencia, Paywise, domiciliado) y cualquiera que ya tenga un cargo
 * ligado — la MISMA regla de la columna «Banco» de Gastos (`estadoBancoGasto`).
 */
export function esPagoPorBanco(g: GastoParaBanco): boolean {
  return estadoBancoGasto(g).value !== "NO_APLICA";
}

export interface ContadoresBanco {
  total: number;
  conciliados: number;
  /** Sin conciliar + parciales: lo que falta por cruzar. */
  porConciliar: number;
  /** De los que faltan, cuántos ya tienen un cargo ligado que no los cubre. */
  parciales: number;
}

/** Cuenta renglones por estado (no suma dinero). */
export function contadoresBanco(gastos: ReadonlyArray<GastoParaBanco>): ContadoresBanco {
  const out: ContadoresBanco = { total: 0, conciliados: 0, porConciliar: 0, parciales: 0 };
  for (const g of gastos) {
    const e = estadoBancoGasto(g).value;
    if (e === "NO_APLICA") continue;
    out.total += 1;
    if (e === "CONCILIADO") out.conciliados += 1;
    else {
      out.porConciliar += 1;
      if (e === "PARCIAL") out.parciales += 1;
    }
  }
  return out;
}

/** «2 con pago parcial» / «1 con pago parcial»; null si no hay. */
export function notaParcialesBanco(c: ContadoresBanco): string | null {
  return c.parciales > 0 ? `${c.parciales} con pago parcial` : null;
}

/** Primero lo que falta por conciliar; dentro de cada grupo, lo más reciente arriba. */
export function ordenarParaBancos<T extends GastoParaBanco & { fecha_gasto?: string | null }>(gastos: readonly T[]): T[] {
  const peso = (g: T) => (estadoBancoGasto(g).value === "CONCILIADO" ? 1 : 0);
  return [...gastos].sort(
    (a, b) => peso(a) - peso(b) || String(b.fecha_gasto ?? "").localeCompare(String(a.fecha_gasto ?? "")),
  );
}
