/**
 * Usuarios → «Caja chica: fondear desde…» sobre la caja PROPIA fondeada por
 * otra (28-dic-2026, API 0.0.164, invariante 157 del API).
 *
 * Quien abre SU caja, y esa caja la fondea otra, solo la consulta: el API
 * rechaza con 403 `CAJA_PROPIA_SOLO_CONSULTA` cualquier escritura, también el
 * cambio del vínculo. El diálogo no ofrece un guardado que respondería 403:
 * dice de dónde se fondea y quién cambia el vínculo.
 *
 * Qué se congela:
 *  1. el bloque de solo consulta, renderizado de verdad con `react-dom/server`
 *     (nombre de la caja madre + texto, sin selector);
 *  2. el CABLEADO (sobre el fuente; el efecto que carga los datos no corre en
 *     SSR): la action lee `caja_propia_solo_consulta` de la fila del API y el
 *     diálogo esconde selector y «Guardar vínculo» con esa respuesta.
 *
 * 30-dic-2026 (API 0.0.165, invariante 158 del API): lo mismo para la caja de
 * OTRA persona cuando quien mira no es quien la fondea ni Dirección
 * (`caja_solo_consulta` del API), con su propio texto.
 *
 * 30-dic-2026 (API 0.0.166/0.0.167, invariante 159 del API): la caja de otra
 * persona que NADIE fondea también es de solo consulta, salvo para quien
 * tiene su propia caja: esa persona puede colgarla de la suya. Qué se pinta
 * lo decide `planVinculoCaja` (puro, con su prueba); aquí se congela el
 * bloque de solo consulta de ese motivo y el cableado del diálogo.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({
  toast: Object.assign(() => {}, { error: () => {}, success: () => {}, info: () => {} }),
}));
// Las server actions (red, sesión) no son parte de este test.
vi.mock("@/app/admin/users/actions", () => ({
  getCajaVinculoAction: vi.fn(),
  setCajaOrigenAction: vi.fn(),
}));

const { VinculoSoloConsulta } = await import("../caja-vinculo-dialog");
const {
  TEXTO_SIN_CAJA_MADRE,
  TEXTO_VINCULO_AJENA_SOLO_CONSULTA,
  TEXTO_VINCULO_SIN_MADRE_SOLO_CONSULTA,
  TEXTO_VINCULO_SOLO_CONSULTA,
} = await import("@/lib/admin/caja-chica-fondo");

const fuente = (rel: string) => readFileSync(path.resolve(__dirname, rel), "utf8");

describe("el bloque de solo consulta del vínculo", () => {
  const opciones = [
    { fondoId: "f-madre", nombre: "Encargada de caja" },
    { fondoId: "f-otra", nombre: "Persona de oficina" },
  ];

  it("dice de qué caja se fondea y quién cambia el vínculo, sin selector", () => {
    const html = renderToStaticMarkup(
      <VinculoSoloConsulta fondoOrigenId="f-madre" opciones={opciones} />,
    );
    expect(html).toContain("data-vinculo-solo-consulta");
    expect(html).toContain("Se fondea desde: ");
    expect(html).toContain("Encargada de caja");
    expect(html).toContain(TEXTO_VINCULO_SOLO_CONSULTA);
    expect(html).not.toContain("Persona de oficina");
    expect(html).not.toMatch(/<(select|input|button)\b/);
  });

  it("si la caja madre no está entre las leídas dice «otra caja», sin inventar nombre", () => {
    const html = renderToStaticMarkup(
      <VinculoSoloConsulta fondoOrigenId="f-no-esta" opciones={opciones} />,
    );
    expect(html).toContain("otra caja");
    expect(html).not.toContain("Encargada de caja");
  });

  it("la caja de otra persona: dice que el vínculo lo cambian quien la fondea y Dirección, sin «tu caja»", () => {
    const html = renderToStaticMarkup(
      <VinculoSoloConsulta fondoOrigenId="f-madre" opciones={opciones} motivo="ajena" />,
    );
    expect(html).toContain("Encargada de caja");
    expect(html).toContain(TEXTO_VINCULO_AJENA_SOLO_CONSULTA);
    expect(html).not.toContain(TEXTO_VINCULO_SOLO_CONSULTA);
    expect(html).not.toContain("tu caja");
    expect(html).not.toMatch(/<(select|input|button)\b/);
    // La propia conserva su texto.
    const propia = renderToStaticMarkup(
      <VinculoSoloConsulta fondoOrigenId="f-madre" opciones={opciones} motivo="propia" />,
    );
    expect(propia).toContain(TEXTO_VINCULO_SOLO_CONSULTA);
  });

  it("la caja de otra persona que nadie fondea: dice «Nadie» y quién pone el vínculo, sin «otra caja»", () => {
    const html = renderToStaticMarkup(
      <VinculoSoloConsulta fondoOrigenId={null} opciones={opciones} motivo="sin_madre" />,
    );
    expect(html).toContain("Se fondea desde: ");
    expect(html).toContain(TEXTO_SIN_CAJA_MADRE);
    expect(html).toContain(TEXTO_VINCULO_SIN_MADRE_SOLO_CONSULTA);
    expect(html).not.toContain("otra caja");
    expect(html).not.toContain("tu caja");
    expect(html).not.toContain("Encargada de caja");
    expect(html).not.toMatch(/<(select|input|button)\b/);
  });
});

describe("cableado: la decisión viene del API", () => {
  it("la action lee las llaves del API de la fila del usuario, sin decidir nada (API previo ⇒ false)", () => {
    const actions = fuente("../../../../app/admin/users/actions.ts");
    expect(actions).toContain("caja_propia_solo_consulta?: boolean;");
    expect(actions).toContain("caja_solo_consulta?: boolean;");
    // Sin persona ni rol: solo cuenta lo que mandó el API.
    expect(actions).toContain("motivoSoloConsulta({ meId: null, rol: null, fondo: propio })");
    expect(actions).toContain("solo_consulta: motivoConsulta != null,");
    expect(actions).toContain("motivo_consulta: motivoConsulta,");
    // Por caja candidata: si quien pregunta la mueve (lo dijo el API) y si la
    // fondea otra. Sin la llave no se afirma nada.
    expect(actions).toContain('...(typeof f.caja_solo_consulta === "boolean"');
    expect(actions).toContain("? { laMueve: !f.caja_solo_consulta }");
    expect(actions).toContain("tieneMadre: f.fondo_origen_id != null,");
  });

  it("«colgarla de tu caja» manda SOLO el vínculo (y el retroactivo): con algo más el API lo rechaza", () => {
    const actions = fuente("../../../../app/admin/users/actions.ts");
    expect(actions).toMatch(
      /body: \{\s*fondo_origen_id: origenFondoId,\s*\.\.\.\(origenFondoId && retroactivo \? \{ retroactivo: true \} : \{\}\),\s*\},/,
    );
  });

  it("el diálogo decide con esa respuesta y no ofrece «Guardar vínculo» en solo consulta", () => {
    const dialogo = fuente("../caja-vinculo-dialog.tsx");
    expect(dialogo).toContain(
      "const plan = fondo ? planVinculoCaja(fondo, info?.opciones ?? []) : null;",
    );
    expect(dialogo).toContain('const soloConsulta = plan?.modo === "consulta";');
    expect(dialogo).toContain('const colgando = plan?.modo === "colgar";');
    // El selector solo ofrece lo que el plan dejó pasar.
    expect(dialogo).toContain("const opciones = plan?.opciones ?? [];");
    expect(dialogo).not.toContain("o.moneda === fondo.moneda");
    // Colgar una caja suelta ajena: se explica antes del selector.
    expect(dialogo).toMatch(/\{colgando && \(\s*<p[^>]*\s+role="status"\s+data-vinculo-colgar=""/);
    expect(dialogo).toContain("{TEXTO_VINCULO_COLGAR}");
    expect(dialogo).toContain(") : soloConsulta ? (");
    expect(dialogo).toContain("motivo={fondo.motivo_consulta}");
    expect(dialogo).toMatch(/\{!soloConsulta && \(\s*<Button onClick=\{guardar\}/);
    expect(dialogo).toContain('{soloConsulta ? "Cerrar" : "Cancelar"}');
  });
});
