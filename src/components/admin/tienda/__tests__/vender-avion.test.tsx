/**
 * «Vender a un avión» (10-dic-2026): la CARA del diálogo en modo venta y el
 * botón de entrada. El runner no tiene DOM: render estático con el diálogo
 * simulado (mismo arreglo que `inventory/__tests__/cantidad-y-reparto`).
 */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import {
  AYUDA_AVION,
  BOTON_REGISTRAR_VENTA,
  BOTON_TODA_LA_FLOTA,
  ETIQUETA_MAS_OPCIONES,
  PREGUNTA_AVION,
  TEXTO_SIN_FLOTA,
  TITULO_VENDER,
} from "@/lib/admin/tienda-venta";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({
  toast: Object.assign(() => {}, { error: () => {}, success: () => {}, info: () => {}, warning: () => {} }),
}));
vi.mock("@/app/admin/inventory/actions", () => ({
  createMovimientoAction: vi.fn(),
  datosParaVenderAction: vi.fn(),
}));
vi.mock("@/app/admin/inventory/compras/actions", () => ({
  entradaDesdeGastoAction: vi.fn(),
  listGastosCandidatosCompraAction: vi.fn(async () => ({
    ok: true,
    data: { data: [], total: 0, truncado: false, ventana: {} },
  })),
}));
vi.mock("@/components/ui/dialog", () => {
  const Pasa = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    Dialog: ({ open, children }: { open?: boolean; children?: ReactNode }) =>
      open ? <div data-dialogo="abierto">{children}</div> : null,
    DialogContent: Pasa,
    DialogHeader: Pasa,
    DialogFooter: Pasa,
    DialogTitle: Pasa,
    DialogDescription: Pasa,
  };
});

const { MovimientoDialog } = await import("@/components/admin/inventory/movimiento-dialog");
const { VenderAvion } = await import("../vender-avion");

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const base = {
  open: true,
  onOpenChange: () => {},
  itemId: "i1",
  itemNombre: "Aceite 15W-50",
  unidad: "qt",
  aircraft: [
    { id: "a1", matricula: "N4142R", activa: true },
    { id: "a2", matricula: "XB-IJP", activa: false },
    { id: "a3", matricula: "XA-VGV", activa: true },
  ],
  providers: [],
};

describe("MovimientoDialog en modo venta", () => {
  const html = renderToStaticMarkup(<MovimientoDialog {...base} modo="venta" existencia={66} />);

  it("se llama «Vender a un avión», dice la pieza y cuánto hay", () => {
    expect(html).toContain(esc(TITULO_VENDER));
    expect(html).not.toContain("Movimiento de cardex");
    expect(html).toContain("Aceite 15W-50");
    expect(html).toMatch(/data-existencia-venta[^>]*> · Hay 66 qt</);
    expect(html).toContain('data-modo-movimiento="venta"');
  });

  it("lo primero es ¿a qué avión?: un botón por matrícula ACTIVA, ninguna marcada, y «Toda la flota»", () => {
    expect(html).toContain("data-venta-aviones");
    expect(html).toContain(esc(PREGUNTA_AVION));
    expect(html).toContain('data-matricula-venta="N4142R"');
    expect(html).toContain('data-matricula-venta="XA-VGV"');
    // La inactiva no se ofrece (misma flota que el reparto de siempre).
    expect(html).not.toContain('data-matricula-venta="XB-IJP"');
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
    expect(html).not.toContain('aria-pressed="true"');
    expect(html).toContain(esc(AYUDA_AVION));
    expect(html).toContain(esc(BOTON_TODA_LA_FLOTA));
  });

  it("sin lo que confunde: ni «Tipo» de movimiento ni la casilla de repartir; el botón dice «Registrar venta»", () => {
    expect(html).not.toContain("Tipo de movimiento");
    expect(html).not.toContain("Movimiento de cardex");
    expect(html).toMatch(new RegExp(`data-registrar-movimiento="venta"[^>]*>${BOTON_REGISTRAR_VENTA}<`));
    expect(html).not.toContain("Registrar movimiento");
  });

  it("fecha, referencia y notas quedan plegadas en «Más opciones»", () => {
    expect(html).toContain("data-venta-mas-opciones");
    expect(html).toContain(esc(ETIQUETA_MAS_OPCIONES));
  });

  it("sin aviones activos lo dice en vez de pintar una lista vacía", () => {
    const sinFlota = renderToStaticMarkup(
      <MovimientoDialog {...base} aircraft={[{ id: "a2", matricula: "XB-IJP", activa: false }]} modo="venta" />,
    );
    expect(sinFlota).toContain(esc(TEXTO_SIN_FLOTA));
    expect(sinFlota).not.toContain("data-matricula-venta");
  });

  it("el diálogo de siempre NO cambia: «Movimiento de cardex», con su tipo y sin la cara de venta", () => {
    const normal = renderToStaticMarkup(<MovimientoDialog {...base} initialTipo="SALIDA" />);
    expect(normal).toContain("Movimiento de cardex");
    expect(normal).toContain('data-modo-movimiento="movimiento"');
    expect(normal).toContain('data-registrar-movimiento="movimiento"');
    expect(normal).toContain("Registrar movimiento");
    expect(normal).not.toContain("data-venta-aviones");
    expect(normal).not.toContain("data-venta-mas-opciones");
    expect(normal).not.toContain("data-existencia-venta");
  });
});

describe("el botón «Vender a un avión»", () => {
  it("cerrado es solo el botón: no pinta diálogos ni pide la bodega", () => {
    const html = renderToStaticMarkup(<VenderAvion />);
    expect(html).toContain("data-vender-a-avion");
    expect(html).toContain(esc(TITULO_VENDER));
    expect(html).not.toContain("data-dialogo");
  });
});
