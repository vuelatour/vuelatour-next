import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BOTON_CONFIRMAR_MOVER_A_TIENDA,
  CATEGORIAS_NO_MOVIBLES_A_TIENDA,
  CATEGORIA_TIENDA,
  ETIQUETA_ABRIR_VERIFICAR,
  ETIQUETA_MOVER_A_TIENDA,
  ETIQUETA_VER_EN_TIENDA,
  HREF_GASTOS_DE_TIENDA,
  OPCIONES_DESTINO_EN_TIENDA,
  PREGUNTA_DESTINO_EN_TIENDA,
  ROLES_MUEVEN_A_TIENDA,
  TEXTO_COMO_REGRESAR_DE_TIENDA,
  TEXTO_FALTA_ELEGIR_DESTINO,
  TEXTO_QUE_PASA_AL_MOVER,
  TITULO_MOVER_A_TIENDA,
  TOAST_MOVIDO_A_TIENDA,
  categoriaAlMover,
  cuerpoMoverATienda,
  detalleMovidoATienda,
  esDestinoEnTienda,
  puedeMoverATiendaRol,
  puedeMoverseATienda,
  resumenGastoAMover,
  textoDineroAlMover,
} from "@/lib/admin/mover-a-tienda";
import { CATEGORIAS_CAPTURA, CATEGORIAS_EDICION_GASTO } from "@/lib/admin/categorias-gasto";
import { DESCRIPCION_COMPRAS_FUERA_DE_GASTOS } from "@/lib/admin/gastos-vista";
import { CATEGORIAS_ALTA_GASTO_TIENDA, claseGastoTienda } from "@/lib/admin/tienda-gastos";

/**
 * «MOVER A AIR SHOP» (5-dic-2026; antes «Mover a la tienda»). Pedido de Diego
 * (Dirección): «¿podemos dejar una opción en gastos que sea para mover algún
 * gasto a los gastos de la tienda? y ellos lo hagan manualmente porque ellos
 * saben cuáles mover». El menú ⋯ del gasto la ofrece y confirma. Desde el
 * 10-dic-2026 la tienda es OTRO negocio y (API 0.0.160) el diálogo PREGUNTA
 * qué es el gasto: mercancía para vender (queda como «Mercancía por
 * registrar», no resta) o gasto de la tienda (sí resta). Unidad y categoría
 * viajan en UNA sola llamada a `PATCH /v1/expenses/:id/unidad`.
 */
const leer = (rel: string) => readFileSync(path.resolve(__dirname, rel), "utf8");

describe("a qué gasto se le ofrece", () => {
  const base = { categoria: "OTRO", compra_id: null, medio_pago: "TARJETA_CORP" };

  it("los gastos de empresa y del avión que pueden ser una compra", () => {
    for (const categoria of ["OTRO", "INDIRECTO", "OPERACIONES", "PAQUETERIA", "HOTEL", "TAXI", "COMIDA"]) {
      expect(puedeMoverseATienda({ ...base, categoria }), categoria).toBe(true);
    }
  });

  it("no, si ya es de la tienda: unidad TIENDA, categoría Refacción o pago de una compra", () => {
    expect(CATEGORIA_TIENDA).toBe("REFACCION");
    expect(puedeMoverseATienda({ ...base, categoria: "REFACCION" })).toBe(false);
    expect(puedeMoverseATienda({ ...base, compra_id: "c-1" })).toBe(false);
    // 10-dic-2026: el API dice de quién es cada gasto.
    expect(puedeMoverseATienda({ ...base, unidad_negocio: "TIENDA" })).toBe(false);
    expect(puedeMoverseATienda({ ...base, unidad_negocio: "VUELATOUR" })).toBe(true);
    // Sin la llave (API previo) se ofrece como antes.
    expect(puedeMoverseATienda({ ...base, unidad_negocio: null })).toBe(true);
  });

  it("no, si es el cargo de una salida de bodega", () => {
    expect(puedeMoverseATienda({ ...base, medio_pago: "BODEGA" })).toBe(false);
  });

  it("no, las categorías que jamás son una compra (espejo de CATEGORIAS_NO_LIGABLES del API)", () => {
    expect([...CATEGORIAS_NO_MOVIBLES_A_TIENDA].sort()).toEqual(
      [
        "COMISARIATO",
        "COMISION_VENDEDOR",
        "COMISION_VENDEDOR_AVION",
        "FIJO",
        "GAS",
        "GASOLINA",
        "NOMINA",
        "OTROS_DIRECTOS_VUELO",
        "OTROS_MOVIMIENTOS",
        "PERMISO",
        "PERSONAL_DUENO",
        "SERVICIOS",
        "TUAS",
        "VISITA",
      ].sort(),
    );
    for (const categoria of CATEGORIAS_NO_MOVIBLES_A_TIENDA) {
      expect(puedeMoverseATienda({ ...base, categoria }), categoria).toBe(false);
    }
    // Toda la lista es de categorías que existen (o existieron) en el catálogo.
    const conocidas = new Set([...CATEGORIAS_CAPTURA, "FIJO", "VISITA", "ATERRIZAJE"]);
    for (const categoria of CATEGORIAS_NO_MOVIBLES_A_TIENDA) expect(conocidas.has(categoria), categoria).toBe(true);
  });

  it("sin categoría no se ofrece", () => {
    expect(puedeMoverseATienda({ ...base, categoria: null })).toBe(false);
    expect(puedeMoverseATienda({ ...base, categoria: "  " })).toBe(false);
  });

  it("roles: los del cambio de unidad en el API (Facturación ya no); sin rol conocido no se esconde", () => {
    // Espejo del `@Roles(ADMIN, COORDINADOR)` de `PATCH /v1/expenses/:id/unidad`
    // (Dirección pasa todo). Facturación puede reclasificar un gasto, pero el
    // API le rechaza el cambio de negocio.
    expect([...ROLES_MUEVEN_A_TIENDA]).toEqual(["DIRECCION", "ADMIN", "COORDINADOR"]);
    for (const rol of ROLES_MUEVEN_A_TIENDA) expect(puedeMoverATiendaRol(rol)).toBe(true);
    for (const rol of ["FACTURACION", "SOCIO", "ANALISTA", "PILOTO", "MECANICO", "VISITANTE"]) {
      expect(puedeMoverATiendaRol(rol), rol).toBe(false);
    }
    expect(puedeMoverATiendaRol(null)).toBe(true);
    expect(puedeMoverATiendaRol("")).toBe(true);
  });
});

describe("qué se manda y qué se dice", () => {
  it("la pregunta tiene DOS respuestas y cada una dice si resta en la tienda", () => {
    expect(PREGUNTA_DESTINO_EN_TIENDA).toBe("¿Qué es este gasto?");
    expect(OPCIONES_DESTINO_EN_TIENDA.map((o) => [o.value, o.titulo])).toEqual([
      ["MERCANCIA", "Mercancía para vender"],
      ["GASTO", "Gasto de la tienda"],
    ]);
    const [mercancia, gasto] = OPCIONES_DESTINO_EN_TIENDA;
    expect(mercancia.detalle).toBe(
      "Refacciones o productos para la bodega. Queda como «Mercancía por registrar»: después la conviertes en compra con «Registrar como compra» para que entre al inventario. No resta al resultado de la tienda.",
    );
    expect(gasto.detalle).toBe(
      "Un envío, un servicio, papelería… algo que la tienda pagó para trabajar. Resta al resultado de la tienda.",
    );
    expect(TEXTO_FALTA_ELEGIR_DESTINO).toBe("Elige una de las dos opciones para poder moverlo.");
    expect(esDestinoEnTienda("MERCANCIA")).toBe(true);
    expect(esDestinoEnTienda("GASTO")).toBe(true);
    for (const v of [null, undefined, "", "REFACCION", "mercancia", 1]) expect(esDestinoEnTienda(v)).toBe(false);
  });

  it("mercancía ⇒ REFACCION, venga de la categoría que venga", () => {
    expect(CATEGORIA_TIENDA).toBe("REFACCION");
    for (const actual of ["OTRO", "INDIRECTO", "HOTEL", "PAQUETERIA", "OPERACIONES", null, undefined, ""]) {
      expect(categoriaAlMover("MERCANCIA", actual), `${actual}`).toBe("REFACCION");
    }
  });

  it("gasto de la tienda ⇒ conserva la categoría que la tienda usa; cualquier otra pasa a «Otro»", () => {
    for (const actual of ["PAQUETERIA", "OPERACIONES", "OTRO"]) {
      expect(categoriaAlMover("GASTO", actual), actual).toBe(actual);
    }
    for (const actual of ["INDIRECTO", "HOTEL", "TAXI", "COMIDA", "ATERRIZAJE", "FBO", "  ", null, undefined]) {
      expect(categoriaAlMover("GASTO", actual), `${actual}`).toBe("OTRO");
    }
    expect(categoriaAlMover("GASTO", " PAQUETERIA ")).toBe("PAQUETERIA");
  });

  it("lo que resulta SIEMPRE es una categoría de la tienda, y la respuesta decide si resta", () => {
    // El API rechaza (400 `CATEGORIA_NO_ES_DE_TIENDA`) lo que no sea de la tienda.
    const deLaTienda = new Set<string>([CATEGORIA_TIENDA, ...CATEGORIAS_ALTA_GASTO_TIENDA.map((c) => c.value)]);
    for (const actual of [...CATEGORIAS_CAPTURA, "FIJO", "VISITA", "ATERRIZAJE", null]) {
      for (const destino of ["MERCANCIA", "GASTO"] as const) {
        const categoria = categoriaAlMover(destino, actual);
        expect(deLaTienda.has(categoria), `${destino} · ${actual} ⇒ ${categoria}`).toBe(true);
        // Misma regla que el Balance de la tienda (`claseGastoTienda`).
        expect(claseGastoTienda({ categoria, compra_id: null })).toBe(
          destino === "MERCANCIA" ? "MERCANCIA_POR_REGISTRAR" : "OPERACION",
        );
      }
    }
  });

  it("el cuerpo lleva la unidad Y la categoría: una sola escritura", () => {
    expect(cuerpoMoverATienda("MERCANCIA", "OTRO")).toEqual({ unidad_negocio: "TIENDA", categoria: "REFACCION" });
    expect(cuerpoMoverATienda("GASTO", "PAQUETERIA")).toEqual({ unidad_negocio: "TIENDA", categoria: "PAQUETERIA" });
    expect(cuerpoMoverATienda("GASTO", "HOTEL")).toEqual({ unidad_negocio: "TIENDA", categoria: "OTRO" });
    // Nada más viaja: el DTO del API rechaza llaves que no conoce.
    expect(Object.keys(cuerpoMoverATienda("GASTO", "OTRO")).sort()).toEqual(["categoria", "unidad_negocio"]);
  });

  it("textos del menú y del diálogo", () => {
    expect(ETIQUETA_MOVER_A_TIENDA).toBe("Mover a Air Shop");
    expect(TITULO_MOVER_A_TIENDA).toBe("¿Mover este gasto a Air Shop?");
    expect(BOTON_CONFIRMAR_MOVER_A_TIENDA).toBe("Mover a Air Shop");
    expect(TEXTO_QUE_PASA_AL_MOVER).toBe(
      "Deja de ser un gasto de VuelaTour: ya no sale en Gastos ni en sus balances. Pasa a Air Shop → Gastos.",
    );
    expect(TEXTO_COMO_REGRESAR_DE_TIENDA).toBe(
      "Si te equivocas: en Air Shop → Gastos abre ⋯ y elige «Regresar a VuelaTour».",
    );
    expect(ETIQUETA_VER_EN_TIENDA).toBe("Ver en Air Shop");
    expect(HREF_GASTOS_DE_TIENDA).toBe("/admin/inventory/gastos");
    expect(TOAST_MOVIDO_A_TIENDA).toBe("Gasto movido a Air Shop");
    expect(detalleMovidoATienda("MERCANCIA")).toBe(
      "Está en Air Shop → Gastos como «Mercancía por registrar»: regístrala como compra para que entre al inventario.",
    );
    expect(detalleMovidoATienda("GASTO")).toBe("Está en Air Shop → Gastos y resta al resultado de la tienda.");
    expect(ETIQUETA_ABRIR_VERIFICAR).toBe("Abrir «Verificar / editar»");
  });

  it("sin avión ni vuelo se puede mover y no hay nada que avisar: el diálogo pregunta qué es", () => {
    expect(textoDineroAlMover({ aeronave_id: null, vuelo_id: null })).toEqual({
      texto: "",
      aviso: false,
      bloquea: false,
    });
  });

  it("con avión, vuelo o tramo NO se mueve: lo dice y manda a quitárselo (el API respondería 409)", () => {
    const conAvion = textoDineroAlMover({ aeronave_id: "a-1", aeronave: { matricula: "XA-VGV" }, vuelo_id: null });
    expect(conAvion.aviso).toBe(true);
    expect(conAvion.bloquea).toBe(true);
    expect(conAvion.texto).toBe(
      "Este gasto trae el avión XA-VGV y Air Shop no lleva gastos de avión ni de vuelo: así no se puede mover. Si de verdad es de la tienda, quítaselo en «Verificar / editar» y vuelve a moverlo.",
    );
    const conLosDos = textoDineroAlMover({
      aeronave_id: "a-1",
      aeronave: { matricula: "N990GG" },
      vuelo_id: "v-1",
      vuelo: { folio: 606 },
    });
    expect(conLosDos.texto).toMatch(/^Este gasto trae el avión N990GG y el vuelo #606 y Air Shop no lleva /);
    expect(conLosDos.bloquea).toBe(true);
    // Sin los embebidos no se inventa matrícula ni folio.
    expect(textoDineroAlMover({ aeronave_id: "a-1" }).texto).toMatch(/^Este gasto trae el avión que trae y /);
    expect(textoDineroAlMover({ vuelo_id: "v-1" }).texto).toMatch(/^Este gasto trae el vuelo que trae y /);
    // El tramo solo (sin vuelo en la fila) también es de un vuelo.
    expect(textoDineroAlMover({ escala_id: "e-1" })).toMatchObject({ bloquea: true, aviso: true });
  });

  it("resumen del gasto en el diálogo", () => {
    expect(resumenGastoAMover({ categoria: "OTRO" }, "$1,250.00 MXN")).toBe(
      "Gasto de $1,250.00 MXN · Otros gastos VuelaTour",
    );
    expect(resumenGastoAMover({ categoria: "INDIRECTO" }, "—")).toBe("Gasto · Gastos indirectos de avión");
  });
});

describe("cableado", () => {
  const menu = leer("../../../components/admin/expenses/expense-actions.tsx");
  const acciones = leer("../../../app/admin/expenses/actions.ts");
  const tabla = leer("../../../components/admin/expenses/expenses-table.tsx");

  it("el menú ⋯ la ofrece solo con `conMoverATienda`, el rol y un gasto movible", () => {
    expect(menu).toContain(
      "const movibleATienda = conMoverATienda && puedeMoverATiendaRol(rol) && puedeMoverseATienda(gasto);",
    );
    expect(menu).toMatch(/conMoverATienda = false,/);
    expect(menu).toMatch(/\{movibleATienda && \(\s*<DropdownMenuItem[\s\S]*?\{ETIQUETA_MOVER_A_TIENDA\}/);
  });

  it("CONFIRMA antes de mover (regla permanente), dice qué pasa y cómo regresar", () => {
    expect(menu).toMatch(/<AlertDialog open=\{openMoverTienda\} onOpenChange=\{setOpenMoverTienda\}>/);
    expect(menu).toContain("{TITULO_MOVER_A_TIENDA}");
    expect(menu).toContain("{TEXTO_QUE_PASA_AL_MOVER}");
    expect(menu).toContain("{TEXTO_COMO_REGRESAR_DE_TIENDA}");
    // El clic del menú solo abre el diálogo; mover es del botón de confirmar.
    expect(menu).toMatch(/onClick=\{abrirMoverATienda\}/);
    expect(menu.match(/moverATienda\(\)/g)).toHaveLength(1);
  });

  it("PREGUNTA qué es el gasto y no deja mover sin respuesta; cada apertura empieza sin respuesta", () => {
    const dialogo = menu.slice(menu.indexOf("<AlertDialog open={openMoverTienda}"));
    expect(dialogo).toContain("{PREGUNTA_DESTINO_EN_TIENDA}");
    expect(dialogo).toMatch(/OPCIONES_DESTINO_EN_TIENDA\.map\(\(o\) => \([\s\S]*?type="radio"[\s\S]*?onChange=\{\(\) => setDestinoTienda\(o\.value\)\}/);
    expect(dialogo).toContain("{o.titulo}");
    expect(dialogo).toContain("{o.detalle}");
    expect(dialogo).toContain("{TEXTO_FALTA_ELEGIR_DESTINO}");
    // Sin respuesta, el botón de confirmar está apagado y la función no hace nada.
    expect(dialogo).toMatch(/disabled=\{pending \|\| destinoTienda == null\}/);
    expect(menu).toMatch(/const moverATienda = \(\) => \{\s*const destino = destinoTienda;\s*if \(!destino\) return;/);
    // Nada preseleccionado: ni al montar ni al volver a abrir.
    expect(menu).toContain("useState<DestinoEnTienda | null>(null)");
    expect(menu).toMatch(/const abrirMoverATienda = \(\) => \{\s*setDestinoTienda\(null\);\s*setOpenMoverTienda\(true\);/);
  });

  it("con avión o vuelo el diálogo NO ofrece mover: explica y abre «Verificar / editar»", () => {
    const dialogo = menu.slice(menu.indexOf("<AlertDialog open={openMoverTienda}"));
    // Bloqueado: solo el aviso (ni la pregunta ni «cómo regresar») …
    expect(dialogo).toMatch(/\{dineroAlMover\.bloquea \? \(\s*\/\/[^\n]*\n\s*<p data-aviso-dinero="1"/);
    // … y el botón principal no llama a la action: cierra y abre la edición.
    expect(dialogo).toMatch(
      /\{dineroAlMover\.bloquea \? \(\s*<AlertDialogAction[\s\S]*?setOpenMoverTienda\(false\);\s*setOpenEdit\(true\);[\s\S]*?\{ETIQUETA_ABRIR_VERIFICAR\}/,
    );
  });

  it("manda lo que se contestó y la categoría de hoy; al terminar ofrece «Ver en Air Shop» (su pantalla Gastos)", () => {
    expect(menu).toContain(
      "moverGastoATiendaAction(gasto.id, { destino, categoriaActual: gasto.categoria })",
    );
    expect(menu).toContain("description: detalleMovidoATienda(destino),");
    expect(menu).toContain("action: { label: ETIQUETA_VER_EN_TIENDA, onClick: () => router.push(HREF_GASTOS_DE_TIENDA) }");
    // Mes cerrado: el aviso de siempre, no un toast rojo genérico.
    expect(menu).toMatch(/moverGastoATiendaAction[\s\S]*?toastMesCerradoSiAplica\(r\)/);
    // Un rechazo del API deja el diálogo abierto con su texto (nada cambió).
    expect(menu).toContain("toast.error(r.error ?? TEXTO_MOVER_A_TIENDA_FALLO);");
  });

  it("ya no hay «a medias»: el gasto cambia entero o no cambia", () => {
    for (const viejo of ["moverAMedias", "textoMovidoAMedias", "BOTON_REINTENTAR_MOVER", "soloUnidad", "aMedias"]) {
      expect(menu, viejo).not.toContain(viejo);
    }
  });

  it("la action hace UN solo PATCH (unidad + categoría) y revalida Gastos y el módulo de la tienda", () => {
    const cuerpo = acciones.slice(acciones.indexOf("export async function moverGastoATiendaAction"));
    const fin = cuerpo.indexOf("\n}\n");
    const fn = cuerpo.slice(0, fin);
    expect(fn).toContain("if (!esUuid(id))");
    // Sin respuesta válida no se llama al API.
    expect(fn).toContain("if (!esDestinoEnTienda(input?.destino))");
    expect(fn.indexOf("esDestinoEnTienda(")).toBeLessThan(fn.indexOf("apiServer<"));
    expect(fn.match(/apiServer</g)).toHaveLength(1);
    expect(fn.match(/method: "PATCH"/g)).toHaveLength(1);
    expect(fn).toContain("apiServer<Gasto>(`/v1/expenses/${id}/unidad`, {");
    expect(fn).toContain("body: cuerpoMoverATienda(input.destino, input.categoriaActual),");
    // El PATCH normal del gasto ya no participa (la unidad jamás viaja por ahí: 400 `UNIDAD_POR_SU_RUTA`).
    expect(fn).not.toContain("apiServer<Gasto>(`/v1/expenses/${id}`, {");
    // Solo el éxito revalida; un rechazo conserva código y texto del API y nunca lanza.
    expect(fn.match(/revalidarVerificacion\(\);/g)).toHaveLength(1);
    expect(fn.indexOf("revalidarVerificacion();")).toBeGreaterThan(fn.indexOf("apiServer<"));
    expect(fn).toContain('revalidatePath(RUTA_TIENDA, "layout");');
    expect(fn).toContain("if (isApiError(err)) return failConCodigo<Gasto>(err);");
    expect(fn).not.toContain("aMedias");
    expect(fn).not.toContain("throw ");
  });

  it("solo la tabla de Gastos la enciende", () => {
    expect(tabla).toMatch(/<ExpenseActions[\s\S]*?conMoverATienda\s*\/>/);
    for (const rel of [
      "../../../components/admin/flights/flight-gastos-table.tsx",
      "../../../components/admin/caja-chica/fondo-historial-table.tsx",
      "../../../components/admin/expenses/fuel-loads-table.tsx",
    ]) {
      expect(leer(rel), rel).not.toContain("conMoverATienda");
    }
  });

  it("la tarjeta de la tienda existe con esa ancla y Gastos dice dónde está la opción", () => {
    const compras = leer("../../../app/admin/inventory/compras/page.tsx");
    expect(compras).toContain('id="refacciones-por-convertir"');
    expect(DESCRIPCION_COMPRAS_FUERA_DE_GASTOS).toMatch(/Muévelo con ⋯ → «Mover a Air Shop»\.$/);
  });

  it("el camino de regreso existe: «Regresar a VuelaTour» en Air Shop → Gastos, y «Verificar / editar» para cambiarle la categoría", () => {
    // 10-dic-2026: el regreso es una acción propia (cambia SOLO la unidad)…
    const gastosTienda = leer("../../../components/admin/tienda/tienda-gastos-table.tsx");
    expect(gastosTienda).toContain("regresarGastoAVuelatourAction(");
    expect(gastosTienda).toContain("{ETIQUETA_REGRESAR_A_VUELATOUR}");
    const accionesTienda = leer("../../../app/admin/inventory/gastos/actions.ts");
    expect(accionesTienda).toContain("cuerpoCambiarUnidad(UNIDAD_VUELATOUR)");
    // …y el gasto regresado conserva «Refacción» como valor legado hasta que
    // la oficina le ponga otra categoría en «Verificar / editar».
    expect(CATEGORIAS_EDICION_GASTO).not.toContain("REFACCION");
    expect(CATEGORIAS_EDICION_GASTO).toContain("OTRO");
    const edicion = leer("../../../components/admin/expenses/expense-verify-dialog.tsx");
    expect(edicion).toContain("opcionCategoriaGasto(gasto.categoria)");
    const tarjeta = leer("../../../components/admin/inventory/compras/refacciones-por-convertir.tsx");
    expect(tarjeta).toContain("href={hrefGastoEnfocado(g)}");
  });
});
