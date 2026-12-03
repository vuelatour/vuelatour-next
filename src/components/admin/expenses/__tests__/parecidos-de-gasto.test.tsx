/**
 * «¿Duplicado?»: con cuál gasto se parece (3-dic-2026, API 0.0.157). Pedido
 * de la oficina resolviendo el pre-cierre: «¿hay manera de que nos salga con
 * cuál gasto lo está relacionando? Así es más fácil compararlos y, si sí está
 * duplicado, ver cuál es el correcto».
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// La miniatura real pide las variables de Supabase: aquí basta saber si se pinta.
vi.mock("@/components/admin/comprobante-preview", () => ({
  ComprobantePreview: ({ url, alt }: { url: string; alt: string }) => <span data-foto={url}>{alt}</span>,
}));

import { ParecidosDeGasto } from "@/components/admin/expenses/parecidos-de-gasto";
import {
  ETIQUETA_ABRIR_PARECIDO,
  MARCA_PARECIDO_CONCILIADO,
  MARCA_PARECIDO_SIN_COMPROBANTE,
  MARCA_PARECIDO_TAMBIEN_MARCADO,
  PARECIDOS_A_LA_VISTA,
  TEXTO_SIN_PARECIDOS,
  rutasFotoDeParecidos,
  textoDiasParecido,
  textoMotivoParecido,
  textoVerMasParecidos,
  tituloParecidos,
  vistaParecidos,
} from "@/lib/admin/gasto-parecidos";
import type { GastoParecido } from "@/types/expenses";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";

function parecido(over: Partial<GastoParecido> = {}): GastoParecido {
  return {
    id: ID_A,
    fecha_gasto: "2026-11-25",
    monto: 100,
    moneda: "MXN",
    categoria: "GAS",
    medio_pago: "EFECTIVO",
    tarjeta_terminacion: null,
    proveedor: null,
    lugar: null,
    nota: "propina efectivo combustible",
    matricula: "XB-PEV",
    vuelo_id: "v-489",
    vuelo_folio: 489,
    capturado_por: "Gregorio Jurado",
    // 26-nov 11:34 en Cancún (UTC−5).
    capturado_en: "2026-11-26T16:34:00+00:00",
    origen: "PILOTO",
    conciliado: false,
    duplicado_sospechado: false,
    estatus_comprobante: "SIN_COMPROBANTE",
    foto_url: null,
    folio_ticket: null,
    motivo: "MISMA_CATEGORIA",
    dias: 0,
    ...over,
  };
}

describe("vistaParecidos: lo que se pinta bajo un «¿Duplicado?»", () => {
  it("caso de la captura: la propina de $100 y su pareja, con todo para compararlas", () => {
    const v = vistaParecidos({ duplicado_sospechado: true, parecidos: [parecido()], parecidos_total: 1 });
    expect(v?.titulo).toBe("Se parece a este gasto:");
    expect(v?.items).toHaveLength(1);
    const p = v!.items[0];
    expect(p.principal).toBe("25/11/2026 · Gasavión / Turbosina · $100 MXN · Efectivo");
    expect(p.concepto).toBe("propina efectivo combustible");
    expect(p.detalle).toBe("XB-PEV · Vuelo #489 · Capturó Gregorio Jurado (app) el 26/11/2026 11:34");
    expect(p.porQue).toBe("Misma categoría y mismo monto, el mismo día");
    expect(p.marcas).toEqual([MARCA_PARECIDO_SIN_COMPROBANTE]);
    // Abre Gastos con ESE gasto arriba, filtrado a su día.
    expect(p.href).toBe(`/admin/expenses?desde=2026-11-25&hasta=2026-11-25&gasto=${ID_A}`);
  });

  it("con proveedor, tarjeta, banco y foto: las marcas dicen cuál es el que ya cruzó", () => {
    const v = vistaParecidos({
      duplicado_sospechado: true,
      parecidos: [
        parecido({
          id: ID_B,
          categoria: "OPERACIONES",
          monto: 10828.49,
          medio_pago: "TARJETA_CORP",
          tarjeta_terminacion: "0585",
          proveedor: "UVAVEMEX, S. DE R.L. DE C.V. (Universal Aviation)",
          lugar: "Servicios FBO",
          nota: "Servicios FBO",
          folio_ticket: "A-4471",
          matricula: "N4142R",
          vuelo_folio: 612,
          capturado_por: "Itzi",
          origen: "OFICINA",
          conciliado: true,
          duplicado_sospechado: true,
          estatus_comprobante: "FACTURA",
          foto_url: "gastos/a.jpg",
          motivo: "MISMO_PROVEEDOR",
          dias: -2,
        }),
      ],
      parecidos_total: 1,
    });
    const p = v!.items[0];
    expect(p.principal).toBe("25/11/2026 · Operaciones · $10,828.49 MXN · Tarjeta ****0585");
    // Lugar y nota iguales no se repiten; el folio del ticket ayuda a comparar.
    expect(p.concepto).toBe("UVAVEMEX, S. DE R.L. DE C.V. (Universal Aviation) · Servicios FBO · Folio A-4471");
    expect(p.detalle).toContain("N4142R · Vuelo #612 · Capturó Itzi (panel) el ");
    expect(p.porQue).toBe("Mismo proveedor y mismo monto, 2 días antes");
    expect(p.marcas).toEqual([MARCA_PARECIDO_CONCILIADO, MARCA_PARECIDO_TAMBIEN_MARCADO]);
    expect(p.fotoPath).toBe("gastos/a.jpg");
  });

  it("títulos: uno, varios y más de los que se muestran", () => {
    expect(tituloParecidos(1, 1)).toBe("Se parece a este gasto:");
    expect(tituloParecidos(3, 3)).toBe("Se parece a estos 3 gastos:");
    expect(tituloParecidos(5, 12)).toBe("Se parece a 12 gastos (se muestran los 5 más cercanos):");
    expect(tituloParecidos(0, 0)).toBe(TEXTO_SIN_PARECIDOS);
    const v = vistaParecidos({
      duplicado_sospechado: true,
      parecidos: [parecido(), parecido({ id: ID_B })],
      parecidos_total: 9,
    });
    expect(v?.titulo).toBe("Se parece a 9 gastos (se muestran los 2 más cercanos):");
  });

  it("`parecidos: []` = ya no hay otro igual: se dice, con lo que hay que hacer", () => {
    const v = vistaParecidos({ duplicado_sospechado: true, parecidos: [], parecidos_total: 0 });
    expect(v).toEqual({ titulo: TEXTO_SIN_PARECIDOS, items: [] });
    expect(TEXTO_SIN_PARECIDOS).toContain("«No es duplicado»");
  });

  it("API previo (sin la llave) o gasto sin marcar: null, la fila queda como siempre", () => {
    expect(vistaParecidos({ duplicado_sospechado: true })).toBeNull();
    expect(vistaParecidos({ duplicado_sospechado: true, parecidos: null })).toBeNull();
    expect(vistaParecidos({ duplicado_sospechado: false, parecidos: [parecido()] })).toBeNull();
  });

  it("los días y el motivo, en palabras", () => {
    expect(textoDiasParecido(0)).toBe("el mismo día");
    expect(textoDiasParecido(-1)).toBe("1 día antes");
    expect(textoDiasParecido(3)).toBe("3 días después");
    expect(textoDiasParecido(null)).toBe("el mismo día");
    expect(textoMotivoParecido({ motivo: "OTRO", dias: 1 })).toBe("Mismo monto, 1 día después");
  });

  it("rutasFotoDeParecidos: las fotos a firmar, sin repetir y solo de filas marcadas", () => {
    expect(
      rutasFotoDeParecidos([
        { duplicado_sospechado: true, parecidos: [parecido({ foto_url: "a.jpg" }), parecido({ id: ID_B, foto_url: "b.jpg" })] },
        { duplicado_sospechado: true, parecidos: [parecido({ foto_url: "a.jpg" }), parecido({ foto_url: null })] },
        { duplicado_sospechado: false, parecidos: [parecido({ foto_url: "c.jpg" })] },
        { duplicado_sospechado: true },
      ]),
    ).toEqual(["a.jpg", "b.jpg"]);
  });
});

describe("<ParecidosDeGasto>", () => {
  it("pinta el cuadro con cada parecido y su enlace a otra pestaña", () => {
    const html = renderToStaticMarkup(
      <ParecidosDeGasto
        gasto={{ duplicado_sospechado: true, parecidos: [parecido(), parecido({ id: ID_B, dias: 2 })], parecidos_total: 2 }}
        fotoUrls={{}}
      />,
    );
    expect(html).toContain("data-parecidos");
    expect(html).toContain("Se parece a estos 2 gastos:");
    expect(html).toContain("25/11/2026 · Gasavión / Turbosina · $100 MXN · Efectivo");
    expect(html).toContain("Misma categoría y mismo monto, 2 días después");
    expect(html.match(/target="_blank"/g)).toHaveLength(2);
    expect(html).toContain(ETIQUETA_ABRIR_PARECIDO);
    expect(html).toContain(`gasto=${ID_B}`);
  });

  it("dos a la vista y el resto plegado: un monto que se repite no vuelve la fila una torre", () => {
    const cinco = [1, 2, 3, 4, 5].map((i) => parecido({ id: `3333333${i}-3333-4333-8333-333333333333`, dias: i - 3 }));
    const html = renderToStaticMarkup(
      <ParecidosDeGasto gasto={{ duplicado_sospechado: true, parecidos: cinco, parecidos_total: 12 }} fotoUrls={{}} />,
    );
    expect(PARECIDOS_A_LA_VISTA).toBe(2);
    expect(html).toContain("Se parece a 12 gastos (se muestran los 5 más cercanos):");
    const [vista, plegado] = html.split("<details");
    expect(vista.match(/data-parecido="/g)).toHaveLength(2);
    expect(plegado.match(/data-parecido="/g)).toHaveLength(3);
    expect(plegado).toContain("Ver los otros 3 gastos parecidos");
    expect(textoVerMasParecidos(1)).toBe("Ver el otro gasto parecido");
    // Con dos o menos no hay nada que plegar.
    expect(
      renderToStaticMarkup(
        <ParecidosDeGasto gasto={{ duplicado_sospechado: true, parecidos: cinco.slice(0, 2), parecidos_total: 2 }} fotoUrls={{}} />,
      ),
    ).not.toContain("<details");
  });

  it("no lleva manejadores de eventos: se puede pintar desde un Server Component", () => {
    const src = readFileSync(resolve(__dirname, "../parecidos-de-gasto.tsx"), "utf8");
    expect(src).not.toMatch(/on[A-Z][A-Za-z]+=\{/);
    expect(src).not.toContain('"use client"');
  });

  it("la foto del parecido solo se pinta si llegó FIRMADA", () => {
    const g = { duplicado_sospechado: true, parecidos: [parecido({ foto_url: "gastos/a.jpg" })], parecidos_total: 1 };
    expect(renderToStaticMarkup(<ParecidosDeGasto gasto={g} fotoUrls={{}} />)).not.toContain("data-foto");
    expect(
      renderToStaticMarkup(<ParecidosDeGasto gasto={g} fotoUrls={{ "gastos/a.jpg": "https://firmada.test/a.jpg" }} />),
    ).toContain("https://firmada.test/a.jpg");
  });

  it("sin pareja: solo el aviso; sin la llave del API: nada", () => {
    const sin = renderToStaticMarkup(
      <ParecidosDeGasto gasto={{ duplicado_sospechado: true, parecidos: [], parecidos_total: 0 }} fotoUrls={{}} />,
    );
    expect(sin).toContain("Ya no hay otro gasto igual a este");
    expect(sin).not.toContain("<ul");
    expect(renderToStaticMarkup(<ParecidosDeGasto gasto={{ duplicado_sospechado: true }} fotoUrls={{}} />)).toBe("");
  });

  it("cableado: la tabla lo pinta bajo el concepto y la página firma también esas fotos", () => {
    const leer = (ruta: string) => readFileSync(resolve(__dirname, ruta), "utf8");
    expect(leer("../expenses-table.tsx")).toContain("<ParecidosDeGasto gasto={g} fotoUrls={fotoUrls} />");
    expect(leer("../../../../app/admin/expenses/page.tsx")).toContain("...rutasFotoDeParecidos(gastos),");
  });
});
