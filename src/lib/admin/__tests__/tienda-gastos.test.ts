import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AYUDA_BANCOS_TIENDA,
  AYUDA_GASTOS_TIENDA,
  BOTON_CONFIRMAR_REGRESAR,
  CATEGORIAS_ALTA_GASTO_TIENDA,
  CLASES_GASTO_TIENDA,
  CODIGOS_UNIDAD,
  CONCEPTO_TIENDA_MAX,
  DESCRIPCION_REGISTRAR_GASTO_TIENDA,
  ETIQUETA_REGISTRAR_COMO_COMPRA,
  ETIQUETA_REGISTRAR_GASTO_TIENDA,
  ETIQUETA_REGRESAR_A_VUELATOUR,
  ETIQUETA_VER_COMPRA,
  HREF_CONCILIACION,
  MSG_CATEGORIA_TIENDA_REQUERIDA,
  MSG_CONCEPTO_TIENDA_REQUERIDO,
  ORDEN_CLASES_GASTO_TIENDA,
  TEXTO_PAGO_DE_COMPRA_NO_REGRESA,
  TITULO_REGRESAR_A_VUELATOUR,
  TOAST_GASTO_TIENDA_REGISTRADO,
  TOAST_REGRESADO_A_VUELATOUR,
  categoriaTiendaLabel,
  claseGastoTienda,
  conceptoGastoTienda,
  contadoresBanco,
  conteoPorClase,
  cuerpoCambiarUnidad,
  cuerpoGastoTienda,
  esGastoDeTienda,
  esPagoPorBanco,
  etiquetaClaseGastoTienda,
  formGastoTiendaVacio,
  notaParcialesBanco,
  ordenarParaBancos,
  puedeRegresarAVuelatour,
  regresoPideCategoria,
  textoBusquedaGastoTienda,
  textoConfirmarGastoTienda,
  textoRegresarAVuelatour,
  tituloConfirmarGastoTienda,
  type FormGastoTienda,
} from "@/lib/admin/tienda-gastos";
import { categoriaGastoLabel } from "@/lib/admin/categorias-gasto";
import { MSG_FECHA_PAGO_REQUERIDA, MSG_MONTO_REQUERIDO, MSG_TC_REQUERIDO } from "@/lib/admin/compras-estado";
import { medioPagoLabel } from "@/lib/admin/medios-pago";
import * as identidad from "@/lib/admin/tienda";

/**
 * AIR SHOP — GASTOS Y BANCOS DE LA TIENDA (10-dic-2026, API 0.0.159,
 * invariante 153 del API). La etiqueta POR TIPO de cada gasto (espejo de
 * `claseGastoTienda` del API: solo el gasto propio resta al resultado), el
 * alta «Registrar gasto de la tienda» (cuerpo EXACTO de `POST /v1/expenses`),
 * «Regresar a VuelaTour» (`PATCH /v1/expenses/:id/unidad`) y lo que Bancos
 * muestra. Aquí se CUENTAN renglones; el dinero lo suma el API.
 */
const leer = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");
const CUENTA = "3f2b6c1e-0000-4000-8000-00000000c0de";

describe("de quién es el gasto", () => {
  it("lo dice el API con `unidad_negocio`; sin la llave (API previo) NO es de la tienda", () => {
    expect(esGastoDeTienda({ unidad_negocio: "TIENDA" })).toBe(true);
    expect(esGastoDeTienda({ unidad_negocio: "VUELATOUR" })).toBe(false);
    expect(esGastoDeTienda({ unidad_negocio: null })).toBe(false);
    expect(esGastoDeTienda({})).toBe(false);
  });
});

describe("etiqueta por tipo de gasto (espejo de `claseGastoTienda` del API)", () => {
  it("con compra ⇒ «Pago de compra», tenga la categoría que tenga", () => {
    for (const categoria of ["REFACCION", "PAQUETERIA", "OTRO", null]) {
      expect(claseGastoTienda({ compra_id: "c-1", categoria }), String(categoria)).toBe("COMPRA");
      expect(etiquetaClaseGastoTienda({ compra_id: "c-1", categoria })).toBe("Pago de compra");
    }
  });

  it("Refacción sin compra ⇒ «Mercancía por registrar»", () => {
    expect(claseGastoTienda({ compra_id: null, categoria: "REFACCION" })).toBe("MERCANCIA_POR_REGISTRAR");
    expect(etiquetaClaseGastoTienda({ categoria: "REFACCION" })).toBe("Mercancía por registrar");
    // Un `compra_id` vacío no es una compra.
    expect(claseGastoTienda({ compra_id: "", categoria: "REFACCION" })).toBe("MERCANCIA_POR_REGISTRAR");
  });

  it("todo lo demás ⇒ «Gasto de la tienda»", () => {
    for (const categoria of ["PAQUETERIA", "SERVICIOS", "OPERACIONES", "OTRO", null, undefined]) {
      expect(claseGastoTienda({ compra_id: null, categoria }), String(categoria)).toBe("OPERACION");
      expect(etiquetaClaseGastoTienda({ categoria })).toBe("Gasto de la tienda");
    }
  });

  it("SOLO el gasto propio resta al resultado; los otros dos se volvieron (o se volverán) inventario", () => {
    expect(CLASES_GASTO_TIENDA.OPERACION.resta).toBe(true);
    expect(CLASES_GASTO_TIENDA.COMPRA.resta).toBe(false);
    expect(CLASES_GASTO_TIENDA.MERCANCIA_POR_REGISTRAR.resta).toBe(false);
    expect(CLASES_GASTO_TIENDA.OPERACION.ayuda).toBe("Gasto propio de la tienda: sí resta al resultado.");
    expect(CLASES_GASTO_TIENDA.COMPRA.ayuda).toContain("no resta al resultado");
    expect(CLASES_GASTO_TIENDA.MERCANCIA_POR_REGISTRAR.ayuda).toContain("No resta al resultado");
    expect([...ORDEN_CLASES_GASTO_TIENDA]).toEqual(["OPERACION", "COMPRA", "MERCANCIA_POR_REGISTRAR"]);
    expect(Object.keys(CLASES_GASTO_TIENDA).sort()).toEqual([...ORDEN_CLASES_GASTO_TIENDA].sort());
  });

  it("el badge del gasto propio usa `brand-*` (toma el violeta del ámbito); ninguno escribe el violeta a mano", () => {
    expect(CLASES_GASTO_TIENDA.OPERACION.cls).toBe("border-brand-500/50 text-brand-300");
    for (const info of Object.values(CLASES_GASTO_TIENDA)) expect(info.cls).not.toMatch(/violet-|purple-|#/);
  });

  it("se CUENTAN renglones por tipo (el dinero no se suma aquí)", () => {
    expect(conteoPorClase([])).toEqual({ COMPRA: 0, MERCANCIA_POR_REGISTRAR: 0, OPERACION: 0 });
    expect(
      conteoPorClase([
        { compra_id: "c-1", categoria: "REFACCION" },
        { compra_id: "c-1", categoria: "PAQUETERIA" },
        { compra_id: null, categoria: "REFACCION" },
        { compra_id: null, categoria: "OTRO" },
        { compra_id: null, categoria: "SERVICIOS" },
        { compra_id: null, categoria: "OPERACIONES" },
      ]),
    ).toEqual({ COMPRA: 2, MERCANCIA_POR_REGISTRAR: 1, OPERACION: 3 });
  });
});

describe("categoría y concepto dentro de la tienda", () => {
  it("las categorías de la tienda se nombran sin «VuelaTour» ni «(avión)»", () => {
    expect(categoriaTiendaLabel("REFACCION")).toBe("Refacción");
    expect(categoriaTiendaLabel("PAQUETERIA")).toBe("Paquetería");
    expect(categoriaTiendaLabel("SERVICIOS")).toBe("Servicios");
    expect(categoriaTiendaLabel("OPERACIONES")).toBe("Operaciones");
    expect(categoriaTiendaLabel("OTRO")).toBe("Otro");
    expect(categoriaTiendaLabel(null)).toBe("—");
    expect(categoriaTiendaLabel("  ")).toBe("—");
    // Una categoría que no es de la tienda (dato viejo) cae a la etiqueta general.
    expect(categoriaTiendaLabel("HOTEL")).toBe(categoriaGastoLabel("HOTEL"));
  });

  it("el concepto: la primera línea con texto de las notas → el lugar → la categoría", () => {
    expect(conceptoGastoTienda({ notas: "\n  Envío DHL de muestras  \nFactura A-123", lugar: "DHL", categoria: "PAQUETERIA" })).toBe(
      "Envío DHL de muestras",
    );
    expect(conceptoGastoTienda({ notas: "   ", lugar: " Aircraft Spruce ", categoria: "REFACCION" })).toBe("Aircraft Spruce");
    expect(conceptoGastoTienda({ notas: null, lugar: null, categoria: "SERVICIOS" })).toBe("Servicios");
    expect(conceptoGastoTienda({})).toBe("—");
  });

  it("la búsqueda rápida encuentra por concepto, tipo, categoría, proveedor, compra, fecha DD/MM/AAAA y medio", () => {
    const txt = textoBusquedaGastoTienda({
      notas: "Envío DHL",
      categoria: "PAQUETERIA",
      compra_id: "c-1",
      compra: { folio: 22 },
      proveedor: { nombre: "DHL Express" },
      fecha_gasto: "2026-12-09",
      medio_pago: "TRANSFERENCIA",
    });
    for (const parte of ["Envío DHL", "Pago de compra", "Paquetería", "DHL Express", "#22", "09/12/2026", medioPagoLabel("TRANSFERENCIA")]) {
      expect(txt, parte).toContain(parte);
    }
  });

  it("los textos de la pantalla nombran al módulo y a la otra empresa", () => {
    expect(AYUDA_GASTOS_TIENDA).toBe(
      "Todo el dinero que salió por Air Shop: los pagos de sus compras y sus gastos propios. No salen en Gastos de VuelaTour. Los totales están en Balance.",
    );
    expect(ETIQUETA_VER_COMPRA).toBe("Ver su compra");
    expect(ETIQUETA_REGISTRAR_COMO_COMPRA).toBe("Registrar como compra");
  });
});

describe("«Registrar gasto de la tienda»: el cuerpo EXACTO de POST /v1/expenses", () => {
  const lleno = (cambios: Partial<FormGastoTienda> = {}): FormGastoTienda => ({
    ...formGastoTiendaVacio("2026-12-10"),
    categoria: "PAQUETERIA",
    concepto: "  Envío DHL de muestras  ",
    monto: "1,850.50",
    medio: "TRANSFERENCIA",
    cuenta: CUENTA,
    ...cambios,
  });
  const error = (f: FormGastoTienda) => {
    const v = cuerpoGastoTienda(f);
    return v.ok ? null : v.error;
  };

  it("el formulario nace vacío, en pesos y con la fecha que se le pasa", () => {
    expect(formGastoTiendaVacio("2026-12-10")).toEqual({
      categoria: "",
      concepto: "",
      monto: "",
      moneda: "MXN",
      tc: "",
      fecha: "2026-12-10",
      medio: "",
      tarjeta: "",
      cuenta: "",
      folio: "",
    });
  });

  it("el alta ofrece las categorías de la tienda SIN «Refacción» (la mercancía entra por Compras)", () => {
    expect(CATEGORIAS_ALTA_GASTO_TIENDA.map((c) => c.value)).toEqual(["PAQUETERIA", "SERVICIOS", "OPERACIONES", "OTRO"]);
    expect(CATEGORIAS_ALTA_GASTO_TIENDA.map((c) => c.label)).toEqual(["Paquetería", "Servicios", "Operaciones", "Otro"]);
    expect(ETIQUETA_REGISTRAR_GASTO_TIENDA).toBe("Registrar gasto de la tienda");
    expect(DESCRIPCION_REGISTRAR_GASTO_TIENDA).toContain("No lleva avión ni vuelo y resta al resultado de la tienda.");
    expect(DESCRIPCION_REGISTRAR_GASTO_TIENDA).toMatch(/Eso va en Air Shop → Compras\.$/);
  });

  it("valida EN ORDEN: tipo → concepto → monto → tipo de cambio → fecha → medio de pago", () => {
    const vacio = formGastoTiendaVacio("");
    expect(error(vacio)).toBe(MSG_CATEGORIA_TIENDA_REQUERIDA);
    expect(MSG_CATEGORIA_TIENDA_REQUERIDA).toBe("Elige qué tipo de gasto es.");
    // «Refacción» no se da de alta aquí aunque alguien la mande.
    expect(error({ ...vacio, categoria: "REFACCION" })).toBe(MSG_CATEGORIA_TIENDA_REQUERIDA);
    expect(error({ ...vacio, categoria: "OTRO", concepto: "   " })).toBe(MSG_CONCEPTO_TIENDA_REQUERIDO);
    expect(error({ ...vacio, categoria: "OTRO", concepto: "Papelería" })).toBe(MSG_MONTO_REQUERIDO);
    expect(error({ ...vacio, categoria: "OTRO", concepto: "Papelería", monto: "0" })).toBe(MSG_MONTO_REQUERIDO);
    const conMonto = { ...vacio, categoria: "OTRO", concepto: "Papelería", monto: "120" };
    expect(error({ ...conMonto, moneda: "USD", tc: "abc" })).toBe(MSG_TC_REQUERIDO);
    expect(error({ ...conMonto, moneda: "USD", tc: "180" })).toContain("fuera del rango razonable");
    expect(error(conMonto)).toBe(MSG_FECHA_PAGO_REQUERIDA);
    expect(error({ ...conMonto, fecha: "10/12/2026" })).toBe(MSG_FECHA_PAGO_REQUERIDA);
    expect(error({ ...conMonto, fecha: "2026-12-10" })).toBe("Elige el medio de pago.");
  });

  it("el cuerpo: unidad TIENDA siempre, el concepto en `notas`, sin comprobante ⇒ SIN_COMPROBANTE, y JAMÁS avión, vuelo ni tramo", () => {
    const v = cuerpoGastoTienda(lleno());
    expect(v).toEqual({
      ok: true,
      cuerpo: {
        unidad_negocio: "TIENDA",
        categoria: "PAQUETERIA",
        monto: 1850.5,
        moneda: "MXN",
        fecha_gasto: "2026-12-10",
        medio_pago: "TRANSFERENCIA",
        notas: "Envío DHL de muestras",
        estatus_comprobante: "SIN_COMPROBANTE",
        cuenta_bancaria_id: CUENTA,
      },
    });
    if (!v.ok) return;
    for (const prohibido of ["aeronave_id", "vuelo_id", "escala_id", "aeronaves", "proveedor_id"]) {
      expect(v.cuerpo, prohibido).not.toHaveProperty(prohibido);
    }
  });

  it("con comprobante ⇒ FACTURA + `foto_url`; el folio viaja recortado a 60", () => {
    const v = cuerpoGastoTienda(lleno({ folio: `  ${"F".repeat(80)}  ` }), "gastos/2026/12/ticket.jpg");
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.cuerpo.estatus_comprobante).toBe("FACTURA");
    expect(v.cuerpo.foto_url).toBe("gastos/2026/12/ticket.jpg");
    expect(v.cuerpo.folio_ticket).toBe("F".repeat(60));
  });

  it("el tipo de cambio viaja SOLO en dólares y solo si se capturó (vacío = el API usa el oficial del día)", () => {
    const usdSinTc = cuerpoGastoTienda(lleno({ moneda: "USD", monto: "110" }));
    expect(usdSinTc.ok && usdSinTc.cuerpo).toMatchObject({ moneda: "USD", monto: 110 });
    expect(usdSinTc.ok && "tc_gasto" in usdSinTc.cuerpo).toBe(false);
    const usdConTc = cuerpoGastoTienda(lleno({ moneda: "USD", monto: "110", tc: "18,25" }));
    expect(usdConTc.ok && usdConTc.cuerpo.tc_gasto).toBe(18.25);
    // En pesos un T.C. tecleado por error no viaja (ni se valida).
    const mxnConTc = cuerpoGastoTienda(lleno({ moneda: "MXN", tc: "abc" }));
    expect(mxnConTc.ok && "tc_gasto" in mxnConTc.cuerpo).toBe(false);
  });

  it("la terminación solo con tarjeta corporativa; la cuenta solo con un medio que la lleva", () => {
    const tarjeta = cuerpoGastoTienda(lleno({ medio: "TARJETA_CORP", tarjeta: "4321", cuenta: CUENTA }));
    expect(tarjeta.ok && tarjeta.cuerpo.tarjeta_terminacion).toBe("4321");
    expect(tarjeta.ok && "cuenta_bancaria_id" in tarjeta.cuerpo).toBe(false);
    const efectivo = cuerpoGastoTienda(lleno({ medio: "EFECTIVO_EMPRESA", tarjeta: "4321", cuenta: CUENTA }));
    expect(efectivo.ok && "tarjeta_terminacion" in efectivo.cuerpo).toBe(false);
    expect(efectivo.ok && "cuenta_bancaria_id" in efectivo.cuerpo).toBe(false);
    const sinCuenta = cuerpoGastoTienda(lleno({ cuenta: "" }));
    expect(sinCuenta.ok && "cuenta_bancaria_id" in sinCuenta.cuerpo).toBe(false);
  });

  it("el concepto se recorta al tope del campo", () => {
    expect(CONCEPTO_TIENDA_MAX).toBe(300);
    const v = cuerpoGastoTienda(lleno({ concepto: "x".repeat(400) }));
    expect(v.ok && v.cuerpo.notas.length).toBe(300);
  });

  it("es dinero ⇒ se CONFIRMA con el monto, el tipo, el concepto, la fecha y de quién queda", () => {
    const v = cuerpoGastoTienda(lleno());
    if (!v.ok) throw new Error("debía armar el cuerpo");
    expect(tituloConfirmarGastoTienda(v.cuerpo)).toBe("¿Registrar el gasto por $1,850.50 MXN?");
    expect(textoConfirmarGastoTienda(v.cuerpo)).toBe(
      `Paquetería · «Envío DHL de muestras» · 10/12/2026 · ${medioPagoLabel("TRANSFERENCIA")}. Queda como gasto de Air Shop (no de VuelaTour) y resta al resultado de la tienda.`,
    );
    expect(TOAST_GASTO_TIENDA_REGISTRADO).toBe("Gasto de Air Shop registrado");
  });
});

describe("«Regresar a VuelaTour»", () => {
  const compra = { compra_id: "c-1", categoria: "REFACCION" };
  const porRegistrar = { compra_id: null, categoria: "REFACCION" };
  const propio = { compra_id: null, categoria: "PAQUETERIA" };

  it("se ofrece a todo menos al pago de una compra (el API respondería 409 GASTO_DE_COMPRA)", () => {
    expect(puedeRegresarAVuelatour(compra)).toBe(false);
    expect(puedeRegresarAVuelatour(porRegistrar)).toBe(true);
    expect(puedeRegresarAVuelatour(propio)).toBe(true);
    expect(TEXTO_PAGO_DE_COMPRA_NO_REGRESA).toBe("Es el pago de una compra: para regresarlo, primero quítalo de su compra.");
  });

  it("una «Refacción» regresada no se ve en Gastos hasta cambiarle la categoría: se avisa y se abre", () => {
    expect(regresoPideCategoria(porRegistrar)).toBe(true);
    expect(regresoPideCategoria(propio)).toBe(false);
    expect(regresoPideCategoria(compra)).toBe(false);
  });

  it("el diálogo confirma con DOS párrafos: qué cambia (y qué no) y dónde queda", () => {
    const comun =
      "Deja de ser de Air Shop y vuelve a contar en los libros de VuelaTour. El monto, la fecha, el comprobante y su cruce con el banco no cambian.";
    expect(textoRegresarAVuelatour(propio)).toEqual([comun, "Lo vas a encontrar en Gastos de VuelaTour."]);
    const refaccion = textoRegresarAVuelatour(porRegistrar);
    expect(refaccion).toHaveLength(2);
    expect(refaccion[0]).toBe(comun);
    expect(refaccion[1]).toContain("Como su categoría es «Refacción», en Gastos de VuelaTour no se ve hasta que se la cambies");
    expect(refaccion[1]).toContain("«Verificar / editar»");
  });

  it("los nombres salen de la identidad (uno solo en todo el panel)", () => {
    expect(ETIQUETA_REGRESAR_A_VUELATOUR).toBe(identidad.ETIQUETA_REGRESAR_A_VUELATOUR);
    expect(ETIQUETA_REGRESAR_A_VUELATOUR).toBe("Regresar a VuelaTour");
    expect(TITULO_REGRESAR_A_VUELATOUR).toBe("¿Regresar este gasto a VuelaTour?");
    expect(BOTON_CONFIRMAR_REGRESAR).toBe("Sí, regresarlo a VuelaTour");
    expect(TOAST_REGRESADO_A_VUELATOUR).toBe("Gasto regresado a VuelaTour");
  });
});

describe("la unidad se cambia por SU ruta", () => {
  it("el cuerpo de PATCH /v1/expenses/:id/unidad lleva SOLO la unidad", () => {
    expect(cuerpoCambiarUnidad("TIENDA")).toEqual({ unidad_negocio: "TIENDA" });
    expect(cuerpoCambiarUnidad("VUELATOUR")).toEqual({ unidad_negocio: "VUELATOUR" });
    // Cualquier otra cosa cae a VuelaTour: jamás se manda un valor inventado.
    expect(cuerpoCambiarUnidad("OTRA" as never)).toEqual({ unidad_negocio: "VUELATOUR" });
  });

  it("los códigos del API alrededor de la unidad (se decide por código; el mensaje se pinta tal cual)", () => {
    expect(CODIGOS_UNIDAD).toEqual({
      SOLO_OFICINA: "GASTO_TIENDA_SOLO_OFICINA",
      CON_AVION: "GASTO_CON_AVION",
      CARGO_DE_BODEGA: "GASTO_ES_CARGO_DE_BODEGA",
      CATEGORIA: "CATEGORIA_NO_ES_DE_TIENDA",
      DE_COMPRA: "GASTO_DE_COMPRA",
      POR_SU_RUTA: "UNIDAD_POR_SU_RUTA",
      DE_LA_TIENDA: "GASTO_DE_LA_TIENDA",
    });
  });
});

describe("Bancos: lo que la tienda pagó por banco y si ya cruzó", () => {
  const g = (id: string, cambios: Record<string, unknown> = {}) => ({
    id,
    monto: 100,
    moneda: "MXN",
    medio_pago: "TRANSFERENCIA",
    conciliado: false,
    fecha_gasto: "2026-12-01",
    ...cambios,
  });

  it("entra lo pagado por banco y cualquiera que ya tenga un cargo ligado; el efectivo suelto no", () => {
    for (const medio of ["TARJETA_CORP", "TRANSFERENCIA", "PAYWISE", "DOMICILIADO"]) {
      expect(esPagoPorBanco(g("a", { medio_pago: medio })), medio).toBe(true);
    }
    for (const medio of ["EFECTIVO_EMPRESA", "PERSONAL", "BODEGA"]) {
      expect(esPagoPorBanco(g("a", { medio_pago: medio })), medio).toBe(false);
    }
    // Un efectivo que ya se ligó (o se conciliaron con justificación) sí se muestra.
    expect(esPagoPorBanco(g("a", { medio_pago: "EFECTIVO_EMPRESA", conciliado: true }))).toBe(true);
    expect(esPagoPorBanco(g("a", { medio_pago: "EFECTIVO_EMPRESA", monto_vinculado: 40, faltante: 60 }))).toBe(true);
  });

  it("los contadores CUENTAN renglones: conciliados, por conciliar (con los parciales dentro) y el total", () => {
    const lista = [
      g("1", { conciliado: true }),
      g("2"),
      g("3", { monto_vinculado: 40, faltante: 60 }),
      g("4", { medio_pago: "EFECTIVO_EMPRESA" }),
      g("5", { medio_pago: "TARJETA_CORP" }),
    ];
    const c = contadoresBanco(lista);
    expect(c).toEqual({ total: 4, conciliados: 1, porConciliar: 3, parciales: 1 });
    expect(notaParcialesBanco(c)).toBe("1 con pago parcial");
    expect(notaParcialesBanco({ ...c, parciales: 2 })).toBe("2 con pago parcial");
    expect(notaParcialesBanco({ ...c, parciales: 0 })).toBeNull();
    expect(contadoresBanco([])).toEqual({ total: 0, conciliados: 0, porConciliar: 0, parciales: 0 });
  });

  it("el orden: primero lo que falta por conciliar; dentro de cada grupo, lo más reciente arriba (sin tocar la lista original)", () => {
    const lista = [
      g("viejo-ok", { conciliado: true, fecha_gasto: "2026-11-01" }),
      g("viejo-falta", { fecha_gasto: "2026-11-05" }),
      g("nuevo-ok", { conciliado: true, fecha_gasto: "2026-12-08" }),
      g("nuevo-falta", { fecha_gasto: "2026-12-09" }),
      g("parcial", { monto_vinculado: 10, faltante: 90, fecha_gasto: "2026-11-20" }),
    ];
    const copia = [...lista];
    expect(ordenarParaBancos(lista).map((x) => x.id)).toEqual(["nuevo-falta", "parcial", "viejo-falta", "nuevo-ok", "viejo-ok"]);
    expect(lista).toEqual(copia);
  });

  it("los textos dicen de quién son las cuentas y a dónde se va a cruzar", () => {
    expect(AYUDA_BANCOS_TIENDA).toBe(
      "Las cuentas de banco son de VuelaTour. Aquí ves lo que Air Shop pagó y si ya cruzó con el estado de cuenta.",
    );
    expect(HREF_CONCILIACION).toBe("/admin/conciliacion");
  });
});

describe("cableado de las acciones y de la tabla (leído del fuente)", () => {
  const acciones = leer("src/app/admin/inventory/gastos/actions.ts");
  const tabla = leer("src/components/admin/tienda/tienda-gastos-table.tsx");
  const dialogo = leer("src/components/admin/tienda/registrar-gasto-tienda-dialog.tsx");
  const bancos = leer("src/components/admin/tienda/tienda-bancos-table.tsx");

  it("el alta: POST /v1/expenses con lista blanca, la unidad FORZADA a TIENDA y el body como objeto (nunca JSON.stringify)", () => {
    expect(acciones).toContain('"use server"');
    expect(acciones).toContain("const body: Record<string, unknown> = { unidad_negocio: UNIDAD_TIENDA };");
    expect(acciones).toContain('apiServer<Gasto>("/v1/expenses", { method: "POST", body })');
    expect(acciones).not.toContain("JSON.stringify");
    // La lista blanca no deja pasar avión, vuelo ni tramo.
    const blanca = acciones.slice(acciones.indexOf("const CAMPOS_ALTA_TIENDA = ["), acciones.indexOf("] as const satisfies"));
    for (const prohibido of ["aeronave_id", "vuelo_id", "escala_id", "unidad_negocio"]) {
      expect(blanca, prohibido).not.toContain(`"${prohibido}"`);
    }
    for (const campo of ["categoria", "monto", "moneda", "fecha_gasto", "medio_pago", "notas", "estatus_comprobante"]) {
      expect(blanca, campo).toContain(`"${campo}"`);
    }
  });

  it("regresar: PATCH /v1/expenses/:id/unidad con SOLO la unidad, id validado, y repinta la tienda Y Gastos de VuelaTour", () => {
    expect(acciones).toContain("if (!esUuid(id)) return { ok: false,");
    expect(acciones).toContain("apiServer<Gasto>(`/v1/expenses/${id}/unidad`, {");
    expect(acciones).toContain("body: cuerpoCambiarUnidad(UNIDAD_VUELATOUR),");
    expect(acciones).toContain('revalidatePath(RUTA_TIENDA, "layout");');
    expect(acciones).toContain('revalidatePath("/admin/expenses");');
    // El error del API se pinta tal cual y viaja su código.
    expect(acciones).toContain("code: err.code,");
  });

  it("la tabla: la etiqueta por tipo sale del helper, «Regresar a VuelaTour» CONFIRMA y solo se ofrece a quien aplica", () => {
    expect(tabla).toContain("data-clase-gasto={claseGastoTienda(g)}");
    expect(tabla).toContain("{puedeRegresarAVuelatour(g) && (");
    expect(tabla).toContain("<AlertDialogTitle>{TITULO_REGRESAR_A_VUELATOUR}</AlertDialogTitle>");
    expect(tabla).toContain("await regresarGastoAVuelatourAction(g.id)");
    expect(tabla).toContain("toast.error(r.error ?? TEXTO_REGRESAR_FALLO)");
    expect(tabla).toContain("if (regresoPideCategoria(g)) {");
    // El nombre de la acción sale de la identidad (que nadie lo escriba a mano
    // lo vigila `tienda-color.test.ts`, sin contar comentarios).
    expect(tabla).toContain("{ETIQUETA_REGRESAR_A_VUELATOUR}");
  });

  it("el diálogo de alta valida con el helper, CONFIRMA antes de crear y pinta el error del API tal cual", () => {
    expect(dialogo).toContain("cuerpoGastoTienda(form, null)");
    expect(dialogo).toContain("tituloConfirmarGastoTienda(veredicto.cuerpo)");
    expect(dialogo).toContain("textoConfirmarGastoTienda(veredicto.cuerpo)");
    expect(dialogo).toContain("await registrarGastoTiendaAction(final.cuerpo)");
    expect(dialogo).toContain("toast.error(r.error ?? TEXTO_GASTO_TIENDA_FALLO)");
    // No pide avión ni vuelo.
    expect(dialogo).not.toMatch(/aeronave|vuelo_id|escala_id/);
  });

  it("Bancos no concilia aquí: solo mira el estado y enlaza a Conciliación", () => {
    expect(bancos).toContain("ETIQUETA_BUSCAR_SU_CARGO");
    expect(bancos).not.toContain("Action(");
    expect(bancos).not.toContain("apiServer");
  });
});
