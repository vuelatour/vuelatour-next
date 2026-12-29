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
const { TEXTO_VINCULO_SOLO_CONSULTA } = await import("@/lib/admin/caja-chica-fondo");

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
});

describe("cableado: la decisión viene del API", () => {
  it("la action lee `caja_propia_solo_consulta` de la fila del usuario (API previo ⇒ false)", () => {
    const actions = fuente("../../../../app/admin/users/actions.ts");
    expect(actions).toContain("solo_consulta: propio.caja_propia_solo_consulta === true,");
  });

  it("el diálogo decide con esa respuesta y no ofrece «Guardar vínculo» en solo consulta", () => {
    const dialogo = fuente("../caja-vinculo-dialog.tsx");
    expect(dialogo).toContain("const soloConsulta = fondo?.solo_consulta === true;");
    expect(dialogo).toContain(") : soloConsulta ? (");
    expect(dialogo).toMatch(/\{!soloConsulta && \(\s*<Button onClick=\{guardar\}/);
    expect(dialogo).toContain('{soloConsulta ? "Cerrar" : "Cancelar"}');
  });
});
