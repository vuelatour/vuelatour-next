import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BOTON_CONFIRMAR_MOVER_A_TIENDA,
  CATEGORIAS_NO_MOVIBLES_A_TIENDA,
  CATEGORIA_TIENDA,
  ETIQUETA_MOVER_A_TIENDA,
  ETIQUETA_VER_EN_TIENDA,
  HREF_TIENDA_POR_CONVERTIR,
  ROLES_MUEVEN_A_TIENDA,
  TEXTO_COMO_REGRESAR_DE_TIENDA,
  TEXTO_QUE_PASA_AL_MOVER,
  TITULO_MOVER_A_TIENDA,
  cuerpoMoverATienda,
  puedeMoverATiendaRol,
  puedeMoverseATienda,
  resumenGastoAMover,
  textoDineroAlMover,
} from "@/lib/admin/mover-a-tienda";
import { CATEGORIAS_CAPTURA, CATEGORIAS_EDICION_GASTO } from "@/lib/admin/categorias-gasto";
import { TITULO_REFACCIONES_POR_CONVERTIR } from "@/lib/admin/compras-estado";
import { DESCRIPCION_COMPRAS_FUERA_DE_GASTOS } from "@/lib/admin/gastos-vista";

/**
 * «MOVER A LA TIENDA» (5-dic-2026). Pedido de Diego (Dirección): «¿podemos
 * dejar una opción en gastos que sea para mover algún gasto a los gastos de la
 * tienda? y ellos lo hagan manualmente porque ellos saben cuáles mover».
 * El menú ⋯ del gasto la ofrece, confirma y marca el gasto como de la tienda
 * (categoría REFACCION): sale de Gastos y aparece en Compras de la tienda.
 */
const leer = (rel: string) => readFileSync(path.resolve(__dirname, rel), "utf8");

describe("a qué gasto se le ofrece", () => {
  const base = { categoria: "OTRO", compra_id: null, medio_pago: "TARJETA_CORP" };

  it("los gastos de empresa y del avión que pueden ser una compra", () => {
    for (const categoria of ["OTRO", "INDIRECTO", "OPERACIONES", "PAQUETERIA", "HOTEL", "TAXI", "COMIDA"]) {
      expect(puedeMoverseATienda({ ...base, categoria }), categoria).toBe(true);
    }
  });

  it("no, si ya es de la tienda: categoría Refacción o pago de una compra", () => {
    expect(CATEGORIA_TIENDA).toBe("REFACCION");
    expect(puedeMoverseATienda({ ...base, categoria: "REFACCION" })).toBe(false);
    expect(puedeMoverseATienda({ ...base, compra_id: "c-1" })).toBe(false);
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

  it("roles: oficina; sin rol conocido no se esconde", () => {
    expect([...ROLES_MUEVEN_A_TIENDA]).toEqual(["DIRECCION", "ADMIN", "COORDINADOR", "FACTURACION"]);
    for (const rol of ROLES_MUEVEN_A_TIENDA) expect(puedeMoverATiendaRol(rol)).toBe(true);
    for (const rol of ["SOCIO", "ANALISTA", "PILOTO", "MECANICO", "VISITANTE"]) {
      expect(puedeMoverATiendaRol(rol), rol).toBe(false);
    }
    expect(puedeMoverATiendaRol(null)).toBe(true);
    expect(puedeMoverATiendaRol("")).toBe(true);
  });
});

describe("qué se manda y qué se dice", () => {
  it("el PATCH lleva SOLO la categoría (y el control de versión si lo hay)", () => {
    expect(cuerpoMoverATienda()).toEqual({ categoria: "REFACCION" });
    expect(cuerpoMoverATienda(null)).toEqual({ categoria: "REFACCION" });
    expect(cuerpoMoverATienda("2026-12-05T15:00:00.000Z")).toEqual({
      categoria: "REFACCION",
      if_updated_at: "2026-12-05T15:00:00.000Z",
    });
  });

  it("textos del menú y del diálogo", () => {
    expect(ETIQUETA_MOVER_A_TIENDA).toBe("Mover a la tienda");
    expect(TITULO_MOVER_A_TIENDA).toBe("¿Mover este gasto a la tienda?");
    expect(BOTON_CONFIRMAR_MOVER_A_TIENDA).toBe("Mover a la tienda");
    expect(TEXTO_QUE_PASA_AL_MOVER).toMatch(/^Deja de salir en Gastos y pasa a Inventario → Compras de la tienda/);
    // El diálogo nombra la tarjeta con su título real.
    expect(TEXTO_QUE_PASA_AL_MOVER).toContain(`«${TITULO_REFACCIONES_POR_CONVERTIR}»`);
    expect(TEXTO_COMO_REGRESAR_DE_TIENDA).toMatch(/«Ver \/ editar» y cámbiale la categoría; regresa a Gastos\./);
    expect(ETIQUETA_VER_EN_TIENDA).toBe("Ver en la tienda");
    expect(HREF_TIENDA_POR_CONVERTIR).toBe("/admin/inventory/compras#refacciones-por-convertir");
  });

  it("el dinero: sin avión ni vuelo sigue siendo gasto de la empresa (sin aviso)", () => {
    expect(textoDineroAlMover({ aeronave_id: null, vuelo_id: null })).toEqual({
      texto: "Mientras no lo conviertas en compra sigue contando como gasto de la empresa.",
      aviso: false,
    });
  });

  it("el dinero: con avión o vuelo AVISA que cuenta para ese avión", () => {
    const conAvion = textoDineroAlMover({ aeronave_id: "a-1", aeronave: { matricula: "XA-VGV" }, vuelo_id: null });
    expect(conAvion.aviso).toBe(true);
    expect(conAvion.texto).toBe(
      "Este gasto trae el avión XA-VGV: mientras no lo conviertas en compra cuenta como gasto de ese avión. Si no es de ese avión, quítaselo antes en «Verificar / editar».",
    );
    const conLosDos = textoDineroAlMover({
      aeronave_id: "a-1",
      aeronave: { matricula: "N990GG" },
      vuelo_id: "v-1",
      vuelo: { folio: 606 },
    });
    expect(conLosDos.texto).toMatch(/^Este gasto trae el avión N990GG y el vuelo #606: /);
    // Sin los embebidos no se inventa matrícula ni folio.
    expect(textoDineroAlMover({ aeronave_id: "a-1" }).texto).toMatch(/^Este gasto trae el avión que trae: /);
    expect(textoDineroAlMover({ vuelo_id: "v-1" }).texto).toMatch(/^Este gasto trae el vuelo que trae: /);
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

  it("CONFIRMA antes de mover (regla permanente) y dice qué pasa con el dinero y cómo regresar", () => {
    expect(menu).toMatch(/<AlertDialog open=\{openMoverTienda\} onOpenChange=\{setOpenMoverTienda\}>/);
    expect(menu).toContain("{TITULO_MOVER_A_TIENDA}");
    expect(menu).toContain("{TEXTO_QUE_PASA_AL_MOVER}");
    expect(menu).toContain("{dineroAlMover.texto}");
    expect(menu).toContain("{TEXTO_COMO_REGRESAR_DE_TIENDA}");
    // El clic del menú solo abre el diálogo; mover es del botón de confirmar.
    expect(menu).toMatch(/onClick=\{\(\) => setOpenMoverTienda\(true\)\}/);
    expect(menu.match(/moverATienda\(\)/g)).toHaveLength(1);
  });

  it("manda el control de versión y, al terminar, ofrece «Ver en la tienda»", () => {
    expect(menu).toContain("moverGastoATiendaAction(gasto.id, { if_updated_at: gasto.updated_at })");
    expect(menu).toContain("action: { label: ETIQUETA_VER_EN_TIENDA, onClick: () => router.push(HREF_TIENDA_POR_CONVERTIR) }");
    // Mes cerrado: el aviso de siempre, no un toast rojo genérico.
    expect(menu).toMatch(/moverGastoATiendaAction[\s\S]*?toastMesCerradoSiAplica\(r\)/);
  });

  it("la action hace UN PATCH con el cuerpo exacto y revalida Gastos y Compras de la tienda", () => {
    const cuerpo = acciones.slice(acciones.indexOf("export async function moverGastoATiendaAction"));
    const fin = cuerpo.indexOf("\n}\n");
    const fn = cuerpo.slice(0, fin);
    expect(fn).toContain("apiServer<Gasto>(`/v1/expenses/${id}`");
    expect(fn).toContain('method: "PATCH"');
    expect(fn).toContain("body: cuerpoMoverATienda(input.if_updated_at)");
    expect(fn).toContain("revalidarVerificacion();");
    expect(fn).toContain('revalidatePath("/admin/inventory/compras");');
    expect(fn).toContain("if (!esUuid(id))");
    expect(fn.match(/apiServer</g)).toHaveLength(1);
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
    expect(DESCRIPCION_COMPRAS_FUERA_DE_GASTOS).toMatch(/Muévelo con ⋯ → «Mover a la tienda»\.$/);
  });

  it("el camino de regreso existe: «Verificar / editar» conserva Refacción como valor legado y ofrece las demás", () => {
    expect(CATEGORIAS_EDICION_GASTO).not.toContain("REFACCION");
    expect(CATEGORIAS_EDICION_GASTO).toContain("OTRO");
    const edicion = leer("../../../components/admin/expenses/expense-verify-dialog.tsx");
    expect(edicion).toContain("opcionCategoriaGasto(gasto.categoria)");
    const tarjeta = leer("../../../components/admin/inventory/compras/refacciones-por-convertir.tsx");
    expect(tarjeta).toContain("href={hrefGastoEnfocado(g)}");
  });
});
