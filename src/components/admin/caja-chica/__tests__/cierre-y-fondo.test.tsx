/**
 * Caja chica: «Cerrar caja» guiado, cajas cerradas y «Aumento de fondo» como
 * movimiento propio (23-dic-2026, API 0.0.162). Pedido de la caja madre
 * (Marie): un piloto dado de baja con el fondo gastado, y un aumento de fondo
 * que se mezcló con la reposición. Sin DOM (`renderToStaticMarkup`) + regex
 * sobre los fuentes para el cableado:
 *  1. el historial pinta el cambio de fondo SIN efectivo y su entrega aparte;
 *  2. la tabla de cajas cerradas: saldo pendiente, quién cerró y «Reabrir»;
 *  3. la pregunta de dos respuestas no trae ninguna elegida;
 *  4. la caja madre dice cuánto cambió «debe estar en mi caja» sin efectivo;
 *  5. el cableado: nada destructivo sin vista previa ni respuesta.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CajaFondo, CajaMovimiento, ResumenCajaMadre } from "@/types/caja-chica";
import type { MovimientoFondoRow } from "../fondo-historial-table";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/admin/caja-chica",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("sonner", () => ({
  toast: Object.assign(() => {}, { error: () => {}, success: () => {}, warning: () => {} }),
}));
vi.mock("@/app/admin/expenses/actions", () => ({
  marcarFacturacionAction: async () => ({ ok: true }),
}));
vi.mock("@/app/admin/caja-chica/actions", () => ({
  createCajaMovimientoAction: vi.fn(),
  updateCajaMovimientoAction: vi.fn(),
  reabrirFondoAction: vi.fn(),
  cerrarFondoAction: vi.fn(),
  previewCierreCajaAction: vi.fn(),
  cambiarMontoFondoAction: vi.fn(),
}));
vi.mock("@/lib/descargar-archivo", () => ({ descargarArchivoDelPanel: () => {} }));
vi.mock("@/components/admin/expenses/expense-actions", () => ({ ExpenseActions: () => null }));
vi.mock("../movimiento-actions", () => ({
  MovimientoActions: () => <span data-menu="1">⋯</span>,
}));
vi.mock("@/components/ui/alert-dialog", () => {
  const Pasa = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    AlertDialog: ({ open, children }: { open?: boolean; children?: ReactNode }) =>
      open ? <div>{children}</div> : null,
    AlertDialogContent: Pasa,
    AlertDialogHeader: Pasa,
    AlertDialogFooter: Pasa,
    AlertDialogTitle: Pasa,
    AlertDialogDescription: Pasa,
    AlertDialogAction: Pasa,
    AlertDialogCancel: Pasa,
  };
});

const { FondoHistorialTable } = await import("../fondo-historial-table");
const { CajasCerradasTable } = await import("../cajas-cerradas-table");
const { PreguntaSiNo } = await import("../pregunta-si-no");
const { ResumenMadreCard } = await import("../resumen-madre-card");
const fondoLib = await import("@/lib/admin/caja-chica-fondo");

const leer = (rel: string) => readFileSync(path.resolve(__dirname, rel), "utf8");

const MARY = "9c8dfa6b-1647-45bc-b302-74827f45a603";
const GREGORIO = "a1eaf46d-b04c-4591-a2fb-11547603efd1";
const SAAB = "122babf2-a8a9-4876-bd08-14cd067537be";

function mov(p: Partial<CajaMovimiento>): CajaMovimiento {
  return {
    id: "m",
    fondo_id: GREGORIO,
    tipo: "AJUSTE",
    monto: 2000,
    moneda: "MXN",
    fecha: "2026-12-23",
    autorizado_por: null,
    referencia: null,
    notas: null,
    registrado_por: "u",
    created_at: "2026-12-23T10:00:00-05:00",
    espejo_de_id: null,
    ...p,
  };
}

function fila(p: Partial<MovimientoFondoRow>): MovimientoFondoRow {
  return {
    key: "k",
    fechaFmt: "23/12/2026",
    tipoLabel: "Ajuste",
    esGasto: false,
    descripcion: null,
    negativo: false,
    montoAbsFmt: "$2,000.00",
    saldoFmt: "$7,000.00",
    vueloId: null,
    vueloFolio: null,
    gasto: null,
    movimiento: null,
    ...p,
  };
}

const tabla = (filas: MovimientoFondoRow[], cajaCerrada = false) =>
  renderToStaticMarkup(
    <FondoHistorialTable
      movimientos={filas}
      aircraft={[]}
      providers={[]}
      fondoId={GREGORIO}
      persona="Gregorio Jurado"
      moneda="MXN"
      usuarios={[]}
      cajaCerrada={cajaCerrada}
    />,
  );

describe("historial · el aumento de fondo es un renglón propio", () => {
  it("el cambio del monto dice «Aumento de fondo», lleva «sin efectivo» y su monto es «—» (ni + ni −)", () => {
    const html = tabla([
      fila({
        key: "fondo-1",
        tipoLabel: "Aumento de fondo",
        etiqueta: "Aumento de fondo",
        sinEfectivo: true,
        descripcion: "De $5,000.00 a $7,000.00",
        montoAbsFmt: "$0.00",
      }),
    ]);
    expect(html).toContain("Aumento de fondo");
    expect(html).toContain(fondoLib.TEXTO_SIN_EFECTIVO);
    expect(html).toContain(`>${fondoLib.MONTO_SIN_EFECTIVO}</span>`);
    expect(html).not.toContain("+$0.00");
    expect(html).not.toContain("−$0.00");
    // No es un movimiento de caja: no trae menú de corregir/eliminar.
    expect(html).not.toContain('data-menu="1"');
  });

  it("la entrega del aumento es un movimiento aparte, con su monto y su menú", () => {
    const html = tabla([
      fila({
        key: "caja-entrega",
        tipoLabel: "Entrega del aumento de fondo",
        etiqueta: "Entrega del aumento de fondo",
        movimiento: mov({ cambio_fondo_id: "cf-1" }),
      }),
    ]);
    expect(html).toContain("Entrega del aumento de fondo");
    expect(html).toContain("+$2,000.00");
    expect(html).not.toContain(fondoLib.TEXTO_SIN_EFECTIVO);
    expect(html).toContain('data-menu="1"');
  });

  it("en la caja madre el espejo dice «Entrega por aumento de fondo · caja de X» (no «Reposición a la caja de»)", () => {
    const html = tabla([
      fila({
        key: "espejo",
        tipoLabel: "Entrega por aumento de fondo",
        etiqueta: "Entrega por aumento de fondo",
        negativo: true,
        movimiento: mov({ fondo_id: MARY, espejo_de_id: "m", cambio_fondo_id: "cf-1", monto: -2000 }),
        repuestoA: { nombre: "Gregorio Jurado", fondoId: GREGORIO },
      }),
    ]);
    expect(html).toContain(`Entrega por aumento de fondo ${fondoLib.CONECTOR_CAJA_DE}`);
    expect(html).toContain(`href="/admin/caja-chica/${GREGORIO}"`);
    expect(html).toContain(">Gregorio Jurado</a>");
    expect(html).not.toContain("Reposición a la caja de");
    expect(html).toContain("−$2,000.00");
    // El espejo se corrige desde la caja vinculada, como siempre.
    expect(html).toContain(">espejo</span>");
  });

  it("caja CERRADA: sus movimientos no ofrecen corregir ni eliminar", () => {
    const filas = [fila({ key: "rep", tipoLabel: "Reposición", movimiento: mov({ tipo: "REPOSICION" }) })];
    expect(tabla(filas)).toContain('data-menu="1"');
    const cerrada = tabla(filas, true);
    expect(cerrada).not.toContain('data-menu="1"');
    expect(cerrada).toContain(fondoLib.TEXTO_CAJA_CERRADA_SIN_MOVIMIENTOS);
  });

  it("la búsqueda rápida encuentra la entrega por el nombre de la caja", () => {
    const src = leer("../fondo-historial-table.tsx");
    expect(src).toMatch(/m\.repuestoA && m\.etiqueta \? textoEtiquetaConCaja\(m\.etiqueta, m\.repuestoA\.nombre\) : ""/);
  });
});

function caja(p: Partial<CajaFondo>): CajaFondo {
  return {
    id: SAAB,
    usuario_id: "u-saab",
    moneda: "MXN",
    activo: false,
    notas: null,
    created_at: "2026-09-01T00:00:00Z",
    updated_at: "2026-12-23T00:00:00Z",
    usuario: { nombre: "Alexander E. Saab", email: "saab@example.com", rol: "PILOTO", estado: "INACTIVO" },
    saldo: 0,
    monto_fondo: 4000,
    cierre: { fecha: "2026-12-23", por_nombre: "Mary Cruz", notas: "baja del piloto" },
    ...p,
  };
}

describe("cajas cerradas", () => {
  it("dice con qué fondo, quién y cuándo la cerró, y la fila abre su detalle", () => {
    const html = renderToStaticMarkup(<CajasCerradasTable fondos={[caja({})]} puedeGestionar />);
    expect(html).toContain("Alexander E. Saab");
    expect(html).toContain("$4,000.00");
    expect(html).toContain("Cerrada el 23/12/2026 por Mary Cruz");
    expect(html).toContain("baja del piloto");
    expect(html).toContain(`/admin/caja-chica/${SAAB}`);
  });

  it("dueño dado de baja: no se ofrece «Reabrir caja», se dice por qué", () => {
    const html = renderToStaticMarkup(<CajasCerradasTable fondos={[caja({})]} puedeGestionar />);
    expect(html).not.toContain(fondoLib.BOTON_REABRIR_CAJA);
    expect(html).toContain(fondoLib.ETIQUETA_USUARIO_BAJA);
    expect(html).toContain(fondoLib.TITULO_BAJA_NO_REABRE);
  });

  it("dueño activo: «Reabrir caja» solo para quien gestiona", () => {
    const activa = caja({
      usuario: { nombre: "Gregorio Jurado", email: "g@example.com", rol: "PILOTO", estado: "ACTIVO" },
    });
    expect(renderToStaticMarkup(<CajasCerradasTable fondos={[activa]} puedeGestionar />)).toContain(
      fondoLib.BOTON_REABRIR_CAJA,
    );
    expect(
      renderToStaticMarkup(<CajasCerradasTable fondos={[activa]} puedeGestionar={false} />),
    ).not.toContain(fondoLib.BOTON_REABRIR_CAJA);
  });

  it("reabrir es mover la caja: no se ofrece en la que quien mira solo consulta (lo dice el API)", () => {
    const usuario = { nombre: "Piloto Ejemplo", email: "p@example.com", rol: "PILOTO", estado: "ACTIVO" };
    const soloConsulta = caja({ usuario, caja_solo_consulta: true });
    const laMueve = caja({ usuario, caja_solo_consulta: false });
    const html = renderToStaticMarkup(<CajasCerradasTable fondos={[soloConsulta]} puedeGestionar />);
    expect(html).toContain("Piloto Ejemplo");
    expect(html).not.toContain(fondoLib.BOTON_REABRIR_CAJA);
    expect(renderToStaticMarkup(<CajasCerradasTable fondos={[laMueve]} puedeGestionar />)).toContain(
      fondoLib.BOTON_REABRIR_CAJA,
    );
  });

  it("cerrada con efectivo sin devolver: el saldo queda a la vista; sin bitácora no se inventa fecha", () => {
    const html = renderToStaticMarkup(
      <CajasCerradasTable fondos={[caja({ saldo: 1500, cierre: null })]} puedeGestionar />,
    );
    expect(html).toContain("$1,500.00");
    expect(html).toContain("sin devolver");
    expect(html).toContain("Cerrada (sin fecha registrada)");
    const acumulada = renderToStaticMarkup(
      <CajasCerradasTable fondos={[caja({ saldo: 800, es_acumulada: true })]} puedeGestionar />,
    );
    expect(acumulada).toContain("por reponer");
    expect(acumulada).not.toContain("sin devolver");
  });

  it("sin cajas cerradas lo dice", () => {
    expect(renderToStaticMarkup(<CajasCerradasTable fondos={[]} puedeGestionar />)).toContain(
      fondoLib.TEXTO_SIN_CERRADAS,
    );
  });
});

describe("pregunta de dos respuestas", () => {
  const render = (valor: boolean | null) =>
    renderToStaticMarkup(
      <PreguntaSiNo
        pregunta="¿Ya los devolvió?"
        si={fondoLib.OPCION_SI_DEVOLVIO}
        no={fondoLib.OPCION_NO_DEVOLVIO}
        valor={valor}
        onCambiar={() => {}}
        explicacion="Se registra sola la devolución."
      />,
    );

  it("arranca SIN respuesta elegida y sin explicación", () => {
    const html = render(null);
    expect(html.match(/aria-checked="false"/g)).toHaveLength(2);
    expect(html).not.toContain('aria-checked="true"');
    expect(html).not.toContain("Se registra sola la devolución.");
  });

  it("con respuesta marca UNA y explica qué va a pasar", () => {
    const html = render(false);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toContain("Se registra sola la devolución.");
  });
});

describe("caja madre · «debe estar en mi caja» cambió sin mover efectivo", () => {
  const resumen: ResumenCajaMadre = {
    fondo_total: 40000,
    cajas: 5,
    asignado_colaboradores: 18500,
    fondo_propio: 21500,
    efectivo_colaboradores: 14287.1,
    pendiente_colaboradores: 4212.9,
    gastos_pendientes_colaboradores: { n: 8, total: 4212.9 },
    gastos_pendientes: { n: 11, total: 7127.5 },
    entregas_pendientes: { n: 2, total: 6100 },
    otros_pendientes: 0,
    salidas_pendientes: 13227.5,
    por_solicitar: 19665.12,
    efectivo_libro: 1834.88,
    efectivo_esperado: 4272.5,
    diferencia: -2437.62,
  };
  const fondo = { moneda: "MXN" as const, cajas_fondeadas: [] };

  it("tras cerrar la caja de Saab: una línea con +$4,000.00", () => {
    const html = renderToStaticMarkup(
      <ResumenMadreCard fondo={fondo} resumen={{ ...resumen, cambio_fondo_propio: 4000 }} />,
    );
    expect(html).toContain(fondoLib.ETIQUETA_CAMBIO_FONDO_PROPIO);
    expect(html).toContain("+$4,000.00");
  });

  it("sin cambios (0 o API previo) la card queda como siempre", () => {
    for (const r of [resumen, { ...resumen, cambio_fondo_propio: 0 }]) {
      const html = renderToStaticMarkup(<ResumenMadreCard fondo={fondo} resumen={r} />);
      expect(html).not.toContain(fondoLib.ETIQUETA_CAMBIO_FONDO_PROPIO);
    }
  });
});

describe("cableado · nada destructivo sin vista previa ni respuesta", () => {
  it("el menú de la lista ya no desactiva un fondo sin confirmar: abre el cierre guiado", () => {
    const src = leer("../fondo-actions.tsx");
    expect(src).not.toMatch(/updateFondoAction/);
    expect(src).not.toMatch(/Reactivar fondo/);
    expect(src).toMatch(/\{puedeCerrar && fondo\.activo && \(/);
    expect(src).toMatch(/<CerrarCajaDialog/);
  });

  it("el diálogo pide la vista previa al abrir y «Cerrar caja» sigue apagado hasta poder confirmar", () => {
    const src = leer("../cerrar-caja-dialog.tsx");
    expect(src).toMatch(/void previewCierreCajaAction\(fondoId\)/);
    expect(src).toMatch(/disabled=\{pending \|\| !puedeConfirmarCierre\(datos, devolvio\)\}/);
    expect(src).toMatch(/if \(!datos \|\| !puedeConfirmarCierre\(datos, devolvio\)\) return;/);
    expect(src).toMatch(/cerrarFondoAction\(fondoId, cuerpoCierre\(datos, devolvio, notas\)\)/);
    // Bloqueada o sin vista previa: solo «Entendido», nunca el botón destructivo.
    expect(src).toMatch(/\{bloqueada \|\| errorCarga \? \(/);
  });

  it("el monto del fondo se guarda por su ruta propia y solo con la pregunta contestada", () => {
    const src = leer("../fondo-monto-button.tsx");
    expect(src).not.toMatch(/updateFondoAction/);
    expect(src).toMatch(/cambiarMontoFondoAction\(fondoId, cuerpo\)/);
    expect(src).toMatch(/disabled=\{pending \|\| !puedeGuardarMonto\(plan, entregado\)\}/);
  });

  it("un movimiento nacido de un cambio de fondo no deja tocar tipo ni monto", () => {
    const dialogo = leer("../movimiento-dialog.tsx");
    expect(dialogo).toMatch(/const deFondo = movimiento\?\.cambio_fondo_id != null;/);
    expect(dialogo).toMatch(/NOTA_MOVIMIENTO_DE_FONDO/);
    const acciones = leer("../movimiento-actions.tsx");
    expect(acciones).toMatch(/TEXTO_MENU_CORREGIR_DE_FONDO/);
    expect(acciones).toMatch(/TEXTO_ELIMINAR_MOVIMIENTO_DE_FONDO/);
  });

  it("la lista: `?cerradas=1` pide las cerradas al API y el enlace sale del conteo", () => {
    const src = leer("../../../../app/admin/caja-chica/page.tsx");
    expect(src).toMatch(/verCerradasDeUrl\(sp\[PARAM_CERRADAS\]\)/);
    expect(src).toMatch(/listFondos\(\{ activo: false, limit: 200 \}\)/);
    expect(src).toMatch(/mostrarVerCerradas\(cerradas\)/);
    expect(src).toMatch(/<CajasCerradasTable fondos=\{cerradas\} puedeGestionar=\{puedeGestionar\} \/>/);
  });

  it("el detalle de una caja cerrada no registra movimientos y ofrece reabrir", () => {
    const src = leer("../../../../app/admin/caja-chica/[id]/page.tsx");
    expect(src).toMatch(/const cajaCerrada = !fondo\.activo;/);
    // 28-dic-2026: además, solo para quien mueve esa caja (ver
    // `cambiar-fondo-desde-madre.test.tsx`).
    expect(src).toMatch(/\{!cajaCerrada && controlesDeCaja && \(\s*<MovimientoButton/);
    expect(src).toMatch(/\{!cajaCerrada && puedeGestionar && !motivoConsulta && \(\s*<CerrarCajaButton/);
    expect(src).toMatch(/<ReabrirCajaButton/);
    expect(src).toMatch(/cajaCerrada=\{cajaCerrada\}/);
    expect(src).toMatch(/sinEfectivo: esCambioDeFondo\(e\)/);
  });

  it("dar de baja a un usuario avisa si su caja sigue abierta (Usuarios y Pilotos)", () => {
    expect(leer("../../users/user-actions.tsx")).toMatch(
      /avisarCajaAbiertaSiAplica\(user\.nombre, result\.data\)/,
    );
    expect(leer("../../users/user-form-dialog.tsx")).toMatch(
      /avisarCajaAbiertaSiAplica\(user\.nombre, result\.data\)/,
    );
    expect(leer("../../pilots/access-toggle.tsx")).toMatch(
      /if \(next === "INACTIVO"\) avisarCajaAbiertaSiAplica\(null, res\.data\);/,
    );
    // El aviso no se va solo y lleva a la caja.
    const aviso = leer("../../users/aviso-caja-abierta.ts");
    expect(aviso).toMatch(/duration: Infinity/);
    expect(aviso).toMatch(/window\.location\.assign\(aviso\.href\)/);
  });
});
