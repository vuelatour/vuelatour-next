/**
 * «Vender a un avión» en dos pasos (10-dic-2026). Reporte del cliente con la
 * captura de Air Shop → Inventario: «la parte de la venta a uno o varios
 * aviones no está clara, porque me manda aquí y no sé qué hacer, debe ser más
 * sencilla». Aquí: qué productos se ofrecen, los textos y el CABLEADO (un
 * solo camino al API: la salida de bodega de siempre).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AYUDA_AVION,
  BOTON_REGISTRAR_VENTA,
  ETIQUETA_VENDER_FILA,
  MENSAJE_FALTA_AVION,
  PREGUNTA_AVION,
  PREGUNTA_PRODUCTO,
  ROLES_VENDEN_TIENDA,
  TITULO_VENDER,
  filtrarProductosVendibles,
  productoParaVenta,
  productosVendibles,
  puedeVenderTienda,
  resumenDestinoVenta,
  textoExistencia,
  textoVentaRegistrada,
} from "@/lib/admin/tienda-venta";
import { ETIQUETA_VENDER_A_AVION } from "@/lib/admin/tienda-dinero";
import { destinoDeReparto } from "@/lib/admin/inventario-cantidad";
import type { InventarioItemWithStock } from "@/types/inventory";

const leer = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");

const BODEGA = [
  { id: "p1", nombre: "Filtro de aceite CH48110", marca: "Champion", numero_parte: "CH48110-1", codigo: "750100", unidad: "pza", stock: 3 },
  { id: "p2", nombre: "Aceite 15W-50", marca: "AeroShell", numero_parte: "AS15W50", codigo: null, unidad: "qt", stock: "66" },
  { id: "p3", nombre: "Bujía REM38E", marca: null, numero_parte: null, codigo: null, unidad: null, stock: 0 },
  { id: "p4", nombre: "Álabe viejo", activo: false, stock: 5 },
  { id: "p5", nombre: "Aspiradora", stock: null },
];

describe("quién puede vender", () => {
  it("los roles que registran salidas en el API (ADMIN, MECANICO) y Dirección; nadie más", () => {
    expect(ROLES_VENDEN_TIENDA).toEqual(["ADMIN", "MECANICO"]);
    expect(puedeVenderTienda("ADMIN")).toBe(true);
    expect(puedeVenderTienda("MECANICO")).toBe(true);
    expect(puedeVenderTienda("DIRECCION")).toBe(true);
    // Coordinación ve Ventas y el socio ve Inventario, pero el API les rechaza la salida.
    for (const rol of ["COORDINADOR", "SOCIO", "FACTURACION", "ANALISTA", "PILOTO"]) {
      expect(puedeVenderTienda(rol), rol).toBe(false);
    }
  });

  it("sin rol (no cargó /me) se ofrece: el candado real es el API", () => {
    expect(puedeVenderTienda(null)).toBe(true);
    expect(puedeVenderTienda(undefined)).toBe(true);
  });

  // El repo hermano puede no estar (deploy del panel): entonces la paridad se salta.
  const rutaApi = path.join(process.cwd(), "..", "vuelatour-api", "src", "modules", "inventory", "inventory.controller.ts");
  const controller = existsSync(rutaApi) ? readFileSync(rutaApi, "utf8") : null;
  it.skipIf(!controller)("paridad con el API: `POST items/:id/movimientos` sigue siendo ADMIN y MECANICO", () => {
    expect(controller!).toMatch(/@Post\('items\/:id\/movimientos'\)\s*@Roles\(Rol\.ADMIN, Rol\.MECANICO\)/);
  });
});

describe("qué productos se ofrecen para vender", () => {
  it("solo ACTIVOS; primero los que tienen existencias (A–Z) y al final los que no", () => {
    const lista = productosVendibles(BODEGA);
    expect(lista.map((p) => p.nombre)).toEqual([
      "Aceite 15W-50",
      "Filtro de aceite CH48110",
      "Aspiradora",
      "Bujía REM38E",
    ]);
    expect(lista.map((p) => p.sinExistencia)).toEqual([false, false, true, true]);
    // El inactivo no se ofrece.
    expect(lista.some((p) => p.id === "p4")).toBe(false);
  });

  it("las existencias llegan como número o como texto; lo desconocido cuenta como cero (no se vende lo que no se sabe)", () => {
    const lista = productosVendibles(BODEGA);
    expect(lista.find((p) => p.id === "p2")?.existencia).toBe(66);
    expect(lista.find((p) => p.id === "p5")?.existencia).toBe(0);
  });

  it("el detalle junta marca, número de parte y código (lo que haya)", () => {
    const lista = productosVendibles(BODEGA);
    expect(lista.find((p) => p.id === "p1")?.detalle).toBe("Champion · CH48110-1 · 750100");
    expect(lista.find((p) => p.id === "p2")?.detalle).toBe("AeroShell · AS15W50");
    expect(lista.find((p) => p.id === "p3")?.detalle).toBe("");
  });

  it("el buscador encuentra por nombre, marca, número de parte o código, sin acentos", () => {
    const lista = productosVendibles(BODEGA);
    expect(filtrarProductosVendibles(lista, "aceite").map((p) => p.id)).toEqual(["p2", "p1"]);
    expect(filtrarProductosVendibles(lista, "champion").map((p) => p.id)).toEqual(["p1"]);
    expect(filtrarProductosVendibles(lista, "AS15W50").map((p) => p.id)).toEqual(["p2"]);
    expect(filtrarProductosVendibles(lista, "750100").map((p) => p.id)).toEqual(["p1"]);
    expect(filtrarProductosVendibles(lista, "bujia").map((p) => p.id)).toEqual(["p3"]);
    expect(filtrarProductosVendibles(lista, "")).toHaveLength(lista.length);
    expect(filtrarProductosVendibles(lista, "tren de aterrizaje")).toEqual([]);
  });
});

describe("los textos de la venta", () => {
  it("un solo nombre para el botón, el título y el menú", () => {
    expect(TITULO_VENDER).toBe("Vender a un avión");
    expect(TITULO_VENDER).toBe(ETIQUETA_VENDER_A_AVION);
    expect(ETIQUETA_VENDER_FILA).toBe("Vender");
    expect(BOTON_REGISTRAR_VENTA).toBe("Registrar venta");
    expect(PREGUNTA_PRODUCTO).toBe("¿Qué pieza vendes?");
    expect(PREGUNTA_AVION).toBe("¿A qué avión se la vendes?");
    expect(MENSAJE_FALTA_AVION).toBe("Elige a qué avión se le vende.");
  });

  it("«Hay 66 qt» · «Hay 3» sin unidad · «Sin existencias»", () => {
    expect(textoExistencia(66, "qt")).toBe("Hay 66 qt");
    expect(textoExistencia(3, null)).toBe("Hay 3");
    expect(textoExistencia(1.5, " lt ")).toBe("Hay 1.5 lt");
    expect(textoExistencia(0, "pza")).toBe("Sin existencias");
    expect(textoExistencia(-2, "pza")).toBe("Sin existencias");
  });

  it("el aviso de éxito usa la palabra del botón y deja intacto lo que redactó la salida", () => {
    expect(textoVentaRegistrada("Salida registrada: se cargó $890.00 MXN a XA-VGV (precio del producto).")).toBe(
      "Venta registrada: se cargó $890.00 MXN a XA-VGV (precio del producto).",
    );
    expect(textoVentaRegistrada("Salida registrada · sin cargo al avión (la pieza no tiene costo capturado).")).toBe(
      "Venta registrada · sin cargo al avión (la pieza no tiene costo capturado).",
    );
    // Solo el arranque: un texto que no empieza así no se toca.
    expect(textoVentaRegistrada("Entrada registrada.")).toBe("Entrada registrada.");
  });

  it("el resumen dice entre cuántos se reparte; la cuenta del dinero NO se hace aquí", () => {
    expect(resumenDestinoVenta([], 7)).toBe(AYUDA_AVION);
    expect(resumenDestinoVenta(["XA-VGV"], 7)).toBe("Se le carga completa a XA-VGV.");
    expect(resumenDestinoVenta(["XA-VGV", "N4142R", "N990GG"], 7)).toBe("Entre 3 aviones: cada uno paga 1/3.");
    expect(resumenDestinoVenta(["A", "B", "C", "D", "E", "F", "G"], 7)).toBe(
      "Toda la flota (7 aviones): cada uno paga 1/7.",
    );
    // Flota de un solo avión: es «a ese avión», no «toda la flota».
    expect(resumenDestinoVenta(["XA-VGV"], 1)).toBe("Se le carga completa a XA-VGV.");
    const fuente = leer("src/lib/admin/tienda-venta.ts");
    expect(fuente).not.toMatch(/\.reduce\(|\bMath\.|\.toFixed\(/);
  });

  it("el resumen y lo que viaja al API cuentan lo MISMO (una ⇒ ese avión; algunas ⇒ lista; todas ⇒ flota)", () => {
    const flota = [{ id: "a1" }, { id: "a2" }, { id: "a3" }];
    expect(destinoDeReparto(flota, ["a2"])).toEqual({ tipo: "UNA", aeronave_id: "a2" });
    expect(destinoDeReparto(flota, ["a1", "a3"])).toEqual({ tipo: "ALGUNAS", aeronave_ids: ["a1", "a3"] });
    expect(destinoDeReparto(flota, ["a1", "a2", "a3"])).toEqual({ tipo: "TODAS" });
    expect(destinoDeReparto(flota, []).tipo).toBe("ERROR");
  });
});

describe("el recorte del producto para el diálogo", () => {
  it("no calcula nada: pasa existencias, precio y empaques tal cual", () => {
    const item = {
      id: "p2",
      nombre: "Aceite 15W-50",
      marca: "AeroShell",
      numero_parte: "AS15W50",
      codigo: null,
      unidad: "qt",
      activo: true,
      stock: "66",
      precio_venta: "12.5",
      precio_venta_moneda: "USD",
      empaques: [],
    } as unknown as InventarioItemWithStock;
    const p = productoParaVenta(item);
    expect(p).toMatchObject({
      id: "p2",
      nombre: "Aceite 15W-50",
      unidad: "qt",
      activo: true,
      stock: 66,
      precio_venta: 12.5,
      precio_venta_moneda: "USD",
      empaques: [],
    });
    const sinPrecio = productoParaVenta({ ...item, precio_venta: null, precio_venta_moneda: null } as InventarioItemWithStock);
    expect(sinPrecio.precio_venta).toBeNull();
    expect(sinPrecio.precio_venta_moneda).toBeNull();
  });
});

describe("cableado (leído del fuente): un solo camino al API", () => {
  const dialogo = leer("src/components/admin/inventory/movimiento-dialog.tsx");
  const vender = leer("src/components/admin/tienda/vender-avion.tsx");
  const acciones = leer("src/app/admin/inventory/actions.ts");
  const fila = leer("src/components/admin/inventory/item-actions.tsx");

  it("el modo venta es el MISMO diálogo de la salida: SALIDA, destino por matrículas y `createMovimientoAction`", () => {
    expect(dialogo).toContain('const esVenta = modo === "venta";');
    expect(dialogo).toMatch(/const tipoInicial[^=]*= esVenta \? "SALIDA" : initialTipo;/);
    expect(dialogo).toContain("para_flota: porMatriculas,");
    expect(dialogo).toContain("const destino = destinoDeReparto(flota, marcadas);");
    // Una sola llamada de alta de movimiento en todo el diálogo.
    expect(dialogo.match(/createMovimientoAction\(/g)).toHaveLength(1);
    // El panel no reparte dinero entre los aviones marcados.
    expect(dialogo).not.toMatch(/monto\s*\/\s*marcadas/);
  });

  it("«Vender a un avión» no tiene camino propio al API: abre ese diálogo y solo LEE la bodega", () => {
    expect(vender).toContain('modo="venta"');
    expect(vender).toContain("datosParaVenderAction()");
    expect(vender).not.toContain("createMovimientoAction");
    expect(vender).not.toContain("apiServer");
    expect(vender).not.toContain("apiBrowser");
    // Tras vender: lo cargado se suelta y la pantalla abierta se vuelve a pedir.
    expect(vender).toMatch(/alRegistrar=\{\(\) => \{[\s\S]*setCargados\(null\);[\s\S]*router\.refresh\(\);/);
  });

  it("la lectura de la bodega para vender nunca lanza ni revalida (se llama con el diálogo abierto)", () => {
    const desde = acciones.indexOf("export async function datosParaVenderAction");
    expect(desde).toBeGreaterThan(-1);
    const cuerpo = acciones.slice(desde, acciones.indexOf("\n}\n", desde));
    expect(cuerpo).toContain("listInventarioTodo({})");
    expect(cuerpo).toContain("productoParaVenta");
    expect(cuerpo).toContain("return fail(err);");
    expect(cuerpo).not.toContain("revalidatePath");
    expect(cuerpo).not.toMatch(/apiServer\([^)]*method:\s*"(POST|PATCH|PUT|DELETE)"/);
  });

  it("la fila del inventario trae «Vender» a la vista y no lo ofrece sin existencias", () => {
    // Ni el botón ni la opción del menú para quien no puede vender.
    expect(fila.match(/\{item\.activo && puedeVender && \(/g)).toHaveLength(2);
    expect(fila).toContain("data-vender-fila");
    expect(fila).toContain("{ETIQUETA_VENDER_FILA}");
    expect(fila).toContain("disabled={sinExistencias}");
    expect(fila).toContain('modo="venta"');
    // Sin el dato de existencias no se bloquea: el API decide, como siempre.
    expect(fila).toContain("const sinExistencias = existencia != null && !(existencia > 0);");
  });

  it("las tres entradas: Ventas (carga al abrir), Inventario (datos ya cargados) y la ficha del producto", () => {
    // Cada entrada pregunta el rol con la MISMA regla.
    const ventas = leer("src/app/admin/inventory/ventas/page.tsx");
    expect(ventas).toContain("const puedeVender = puedeVenderTienda(me.rol);");
    expect(ventas).toContain("{puedeVender && <VenderAvion />}");
    expect(ventas).toContain("puedeVender ? DESCRIPCION_SIN_VENTAS : DESCRIPCION_SIN_VENTAS_SOLO_CONSULTA");
    const inventario = leer("src/app/admin/inventory/page.tsx");
    expect(inventario).toContain("const puedeVender = puedeVenderTienda(me?.rol);");
    expect(inventario).toContain("{bodega.ok && puedeVender && <VenderAvion datos={datosVenta} />}");
    expect(inventario).toContain("puedeVender={puedeVender}");
    const ficha = leer("src/app/admin/inventory/[id]/page.tsx");
    expect(ficha).toContain("puedeVender = puedeVenderTienda(me?.rol);");
    expect(ficha).toContain("{item.activo !== false && puedeVender && (");
    expect(ficha).toContain('modo="venta"');
    expect(ficha).toContain("etiqueta={TITULO_VENDER}");
    expect(ficha).toContain("deshabilitado={sinExistencias}");
  });
});
