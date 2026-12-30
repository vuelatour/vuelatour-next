/**
 * «CAMBIAR FONDO» DESDE LA CAJA MADRE Y LA CAJA PROPIA EN SOLO CONSULTA
 * (28-dic-2026). Pedido de la caja madre: «¿se pudiera hacer el aumento de
 * fondo desde mi perfil nada más? Que yo aquí les coloque su aumento de fondo
 * directo… que en su perfil de caja no puedan ellos mover, solo que vean su
 * fondo y sus totales, pero desde el mío mover nada más».
 *
 * Aquí se cuida (1) que cada fila de «Por colaborador» traiga el MISMO
 * diálogo del monto del fondo, solo para quien gestiona y solo en cajas de
 * fondo fijo, (2) que quien no mueve la caja vea los movimientos sin menú y
 * (3) el cableado de la página y de la lista.
 *
 * 30-dic-2026 (API 0.0.165): una caja fondeada por otra solo la mueven quien
 * la fondea y Dirección. El API lo dice por caja (`caja_solo_consulta`) y
 * aquí se cuida que a quien solo la consulta no se le ofrezca «Cambiar
 * fondo» y que el movimiento sin menú diga quién sí lo corrige.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CajaFondeada, CajaMovimiento, ResumenCajaMadre } from "@/types/caja-chica";
import type { MovimientoFondoRow } from "../fondo-historial-table";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/admin/caja-chica/x",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("sonner", () => ({
  toast: Object.assign(() => {}, { error: () => {}, success: () => {} }),
}));
vi.mock("@/app/admin/expenses/actions", () => ({
  marcarFacturacionAction: async () => ({ ok: true }),
}));
vi.mock("@/app/admin/caja-chica/actions", () => ({
  cambiarMontoFondoAction: vi.fn(),
  createCajaMovimientoAction: vi.fn(),
  updateCajaMovimientoAction: vi.fn(),
}));
vi.mock("@/lib/descargar-archivo", () => ({ descargarArchivoDelPanel: () => {} }));
vi.mock("@/components/admin/expenses/expense-actions", () => ({
  ExpenseActions: () => <span data-menu-gasto="1">⋯</span>,
}));
vi.mock("../movimiento-actions", () => ({
  MovimientoActions: () => <span data-menu="1">⋯</span>,
}));
vi.mock("@/components/ui/dialog", () => {
  const Pasa = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    Dialog: ({ open, children }: { open?: boolean; children?: ReactNode }) => (open ? <div>{children}</div> : null),
    DialogContent: Pasa,
    DialogHeader: Pasa,
    DialogFooter: Pasa,
    DialogTitle: Pasa,
    DialogDescription: Pasa,
  };
});

const { ResumenMadreCard } = await import("../resumen-madre-card");
const { FondoMontoButton } = await import("../fondo-monto-button");
const { FondoHistorialTable } = await import("../fondo-historial-table");
const madre = await import("@/lib/admin/caja-chica-madre");
const fondoLib = await import("@/lib/admin/caja-chica-fondo");

const leer = (rel: string) => readFileSync(path.resolve(__dirname, rel), "utf8");
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cuantas = (html: string, trozo: string) => html.split(trozo).length - 1;

const FIJA_1 = "9a6b0c1d-2e3f-4a5b-8c6d-7e8f9a0b1c2d";
const FIJA_2 = "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e";
const ACUMULADA = "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f";
const API_PREVIO = "4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a";

const caja = (p: Partial<CajaFondeada>): CajaFondeada => ({
  fondo_id: FIJA_1,
  usuario_id: "u-1",
  nombre: "Piloto Uno",
  moneda: "MXN",
  activo: true,
  por_reponer: 4919.7,
  ultima_reposicion: { fecha: "2026-12-21", monto: 4975 },
  monto_fondo: 7000,
  es_acumulada: false,
  saldo_libro: 2080.3,
  gastos_pendientes: { n: 3, total: 4919.7 },
  ...p,
});

const RESUMEN: ResumenCajaMadre = {
  fondo_total: 40000,
  cajas: 4,
  asignado_colaboradores: 12500,
  fondo_propio: 27500,
  efectivo_colaboradores: 6000,
  pendiente_colaboradores: 6500,
  gastos_pendientes_colaboradores: { n: 5, total: 6500 },
  gastos_pendientes: { n: 0, total: 0 },
  entregas_pendientes: { n: 0, total: 0 },
  otros_pendientes: 0,
  salidas_pendientes: 0,
  por_solicitar: 0,
  efectivo_libro: 27500.38,
  efectivo_esperado: 27500,
  diferencia: 0.38,
};

const fondo = {
  moneda: "MXN" as const,
  cajas_fondeadas: [
    caja({}),
    caja({ fondo_id: FIJA_2, usuario_id: "u-2", nombre: "Oficina Dos", monto_fondo: 1500 }),
    caja({ fondo_id: ACUMULADA, usuario_id: "u-3", nombre: "Bolsa Tres", es_acumulada: true, monto_fondo: null }),
    // API previo: sin la llave del monto ⇒ el diálogo no sabría cuánto tiene hoy.
    { ...caja({ fondo_id: API_PREVIO, usuario_id: "u-4", nombre: "Sin Aditivos" }), monto_fondo: undefined },
  ],
};

describe("caja madre · «Cambiar fondo» en cada fila de «Por colaborador»", () => {
  it("sin `cambiarFondos` (quien no gestiona, caja cerrada) la tabla no ofrece nada", () => {
    const html = renderToStaticMarkup(<ResumenMadreCard fondo={fondo} resumen={RESUMEN} />);
    expect(html).not.toContain('data-cambiar-fondo=""');
    expect(html).not.toContain(madre.TEXTO_CAMBIAR_FONDO);
    // La fila sigue igual: el fondo asignado se ve.
    expect(html).toContain("$7,000.00");
  });

  it("con `cambiarFondos`: un control por caja de fondo FIJO, con el nombre de la persona; ni en la acumulada ni con un API previo", () => {
    const html = renderToStaticMarkup(<ResumenMadreCard fondo={fondo} resumen={RESUMEN} cambiarFondos />);
    expect(cuantas(html, 'data-cambiar-fondo=""')).toBe(2);
    expect(cuantas(html, `>${madre.TEXTO_CAMBIAR_FONDO}</button>`)).toBe(2);
    expect(html).toContain(`title="${esc(madre.tituloCambiarFondo("Piloto Uno"))}"`);
    expect(html).toContain(`title="${esc(madre.tituloCambiarFondo("Oficina Dos"))}"`);
    expect(html).not.toContain(esc(madre.tituloCambiarFondo("Bolsa Tres")));
    expect(html).not.toContain(esc(madre.tituloCambiarFondo("Sin Aditivos")));
    // El control va DESPUÉS del monto de su fila, dentro de la tabla.
    const tabla = html.slice(html.indexOf("data-colaboradores"), html.indexOf("</table>"));
    expect(tabla.indexOf("$7,000.00")).toBeLessThan(tabla.indexOf('data-cambiar-fondo=""'));
    // El «Editar» del fondo de la madre no cambia de texto.
    expect(html).not.toContain(">Editar</button>");
  });

  it("a quien solo consulta una caja (no la fondea ni es Dirección) no se le ofrece «Cambiar fondo» en esa fila", () => {
    const visto = {
      moneda: "MXN" as const,
      cajas_fondeadas: [
        caja({ caja_solo_consulta: true }),
        caja({ fondo_id: FIJA_2, usuario_id: "u-2", nombre: "Oficina Dos", monto_fondo: 1500, caja_solo_consulta: true }),
      ],
    };
    const html = renderToStaticMarkup(<ResumenMadreCard fondo={visto} resumen={RESUMEN} cambiarFondos />);
    expect(html).not.toContain('data-cambiar-fondo=""');
    expect(html).not.toContain(madre.TEXTO_CAMBIAR_FONDO);
    // Las filas se siguen viendo completas.
    expect(html).toContain("Piloto Uno");
    expect(html).toContain("$7,000.00");
    // Quien las fondea (el API manda false) conserva el control en las dos.
    const propio = {
      moneda: "MXN" as const,
      cajas_fondeadas: visto.cajas_fondeadas.map((c) => ({ ...c, caja_solo_consulta: false })),
    };
    expect(
      cuantas(renderToStaticMarkup(<ResumenMadreCard fondo={propio} resumen={RESUMEN} cambiarFondos />), 'data-cambiar-fondo=""'),
    ).toBe(2);
  });

  it("es el MISMO diálogo del monto del fondo: la card no trae otro formulario", () => {
    const src = leer("../resumen-madre-card.tsx");
    expect(src).toContain('import { FondoMontoButton } from "./fondo-monto-button";');
    expect(src).toContain("{cambiarFondos && f.cambiaFondo && (");
    expect(src).toContain("montoActual={f.montoFondo}");
    // La entrega deja su espejo en la caja madre: siempre con `tieneMadre`.
    expect(src).toMatch(/moneda=\{f\.moneda\}\s+tieneMadre\s+etiqueta=\{TEXTO_CAMBIAR_FONDO\}/);
  });

  it("el botón del diálogo: «Editar» por defecto, la etiqueta de la fila cuando se pide y «Fijar fondo» sin monto", () => {
    const base = { fondoId: FIJA_1, persona: "Piloto Uno" };
    expect(renderToStaticMarkup(<FondoMontoButton {...base} montoActual={7000} />)).toContain("Editar</button>");
    const fila = renderToStaticMarkup(
      <FondoMontoButton {...base} montoActual={7000} etiqueta="Cambiar fondo" titulo="Aumenta o reduce" />,
    );
    expect(fila).toContain("Cambiar fondo</button>");
    expect(fila).toContain('title="Aumenta o reduce"');
    expect(
      renderToStaticMarkup(<FondoMontoButton {...base} montoActual={null} etiqueta="Cambiar fondo" />),
    ).toContain("Fijar fondo</button>");
  });
});

function movimiento(p: Partial<CajaMovimiento>): CajaMovimiento {
  return {
    id: "m-1",
    fondo_id: "f",
    tipo: "REPOSICION",
    monto: 4975,
    moneda: "MXN",
    fecha: "2026-12-21",
    autorizado_por: null,
    referencia: null,
    notas: null,
    registrado_por: "u",
    created_at: "2026-12-21T12:00:00-05:00",
    ...p,
  };
}

const filaReposicion: MovimientoFondoRow = {
  key: "caja-m-1",
  fechaFmt: "21/12/2026",
  tipoLabel: "Reposición",
  esGasto: false,
  descripcion: "",
  negativo: false,
  montoAbsFmt: "$4,975.00",
  saldoFmt: "$7,000.30",
  vueloId: null,
  vueloFolio: null,
  gasto: null,
  movimiento: movimiento({}),
  repuestoA: null,
};

const historial = (props: { soloConsulta?: boolean; cajaCerrada?: boolean; textoSoloConsulta?: string }) =>
  renderToStaticMarkup(
    <FondoHistorialTable
      movimientos={[filaReposicion]}
      aircraft={[]}
      providers={[]}
      fondoId="f"
      persona="Oficina Dos"
      moneda="MXN"
      usuarios={[]}
      {...props}
    />,
  );

describe("historial · quien no mueve la caja ve los movimientos sin menú", () => {
  it("por defecto el movimiento trae su menú", () => {
    expect(historial({})).toContain('data-menu="1"');
  });

  it("con `soloConsulta` no hay menú y se dice por qué (solo para lector de pantalla)", () => {
    const html = historial({ soloConsulta: true });
    expect(html).not.toContain('data-menu="1"');
    expect(html).toContain(fondoLib.TEXTO_MOVIMIENTO_SOLO_CONSULTA);
    // La fila se sigue viendo completa.
    expect(html).toContain("$4,975.00");
  });

  it("en la caja de otra persona dice quién sí lo corrige, sin «quien te fondea»", () => {
    const html = historial({
      soloConsulta: true,
      textoSoloConsulta: fondoLib.textoMovimientoSoloConsulta("ajena"),
    });
    expect(html).not.toContain('data-menu="1"');
    expect(html).toContain(fondoLib.TEXTO_MOVIMIENTO_AJENA_SOLO_CONSULTA);
    expect(html).not.toContain(fondoLib.TEXTO_MOVIMIENTO_SOLO_CONSULTA);
  });

  it("una caja cerrada sigue diciendo que está cerrada, no «solo consulta»", () => {
    const html = historial({ soloConsulta: true, cajaCerrada: true });
    expect(html).toContain(fondoLib.TEXTO_CAJA_CERRADA_SIN_MOVIMIENTOS);
    expect(html).not.toContain(fondoLib.TEXTO_MOVIMIENTO_SOLO_CONSULTA);
  });
});

describe("cableado · la página y la lista usan UNA sola regla", () => {
  const pagina = leer("../../../../app/admin/caja-chica/[id]/page.tsx");
  const lista = leer("../../../../app/admin/caja-chica/page.tsx");
  const tabla = leer("../fondos-table.tsx");

  it("la página decide con `motivoSoloConsulta` y `muestraControlesDeCaja`, con quien mira y el fondo", () => {
    expect(pagina).toContain("const quienMira = { meId: me?.id, rol: me?.rol, fondo };");
    expect(pagina).toContain("const motivoConsulta = motivoSoloConsulta(quienMira);");
    expect(pagina).toContain("const controlesDeCaja = muestraControlesDeCaja(quienMira);");
  });

  it("«Registrar movimiento», «Editar» del fondo, «Cambiar fondo» y los menús del historial cuelgan de `controlesDeCaja`", () => {
    expect(pagina).toContain("{!cajaCerrada && controlesDeCaja && (\n            <MovimientoButton");
    expect(pagina).toContain("{!cajaCerrada && controlesDeCaja && (\n                <div className=\"mt-1\">\n                  <FondoMontoButton");
    expect(pagina).toContain("cambiarFondos={!cajaCerrada && controlesDeCaja}");
    expect(pagina).toContain("soloConsulta={!controlesDeCaja}");
    expect(pagina).toContain("textoSoloConsulta={textoMovimientoSoloConsulta(motivoConsulta)}");
  });

  it("cerrar y reabrir tampoco se ofrecen en una caja de solo consulta (propia o de otra persona); y la pantalla lo dice", () => {
    expect(pagina).toContain("{!cajaCerrada && puedeGestionar && !motivoConsulta && (\n            <CerrarCajaButton");
    expect(pagina).toContain("{puedeGestionar && !motivoConsulta && (\n            <ReabrirCajaButton");
    expect(pagina).toContain("{motivoConsulta && (");
    expect(pagina).toContain("{textoCajaSoloConsulta(motivoConsulta)}");
  });

  it("la lista manda quién mira y el menú ⋯ de cada fila pasa por la misma regla", () => {
    expect(lista).toContain("meId={me?.id ?? null}");
    expect(lista).toContain("rol={me?.rol ?? null}");
    expect(tabla).toContain("muestraControlesDeCaja({ meId, rol, fondo: f }) ? (");
  });
});
