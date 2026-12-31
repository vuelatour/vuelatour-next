/**
 * Caja chica: cerrar una caja, reabrirla y cambiar el monto del fondo
 * (23-dic-2026, API 0.0.162). Los dos casos reales de la oficina (Marie):
 *  (1) Alexander E. Saab, dado de baja, con su fondo de 4,000 gastado completo
 *      y la caja de Mary Cruz fondeándolo;
 *  (2) Gregorio Jurado, fondo de 5,000 a 7,000: los 2,000 son AUMENTO DE
 *      FONDO, no reembolso de gastos.
 * Todo PURO: el dinero lo manda el API y aquí solo se redacta y se decide qué
 * falta contestar antes de guardar.
 */
import { describe, expect, it } from "vitest";
import {
  BOTON_REABRIR_CAJA,
  ETIQUETA_CAMBIO_FONDO,
  ETIQUETA_SE_FONDEA_DESDE,
  HREF_CAJAS_ABIERTAS,
  HREF_CAJAS_CERRADAS,
  OPCION_NO_DEVOLVIO,
  OPCION_NO_ENTREGA,
  OPCION_SI_DEVOLVIO,
  TEXTO_CAJA_AJENA_SOLO_CONSULTA,
  TEXTO_CAJA_PROPIA_SOLO_CONSULTA,
  TEXTO_CAJA_SIN_MADRE_SOLO_CONSULTA,
  TEXTO_MADRE_SIN_NOMBRE,
  TEXTO_MENU_CORREGIR,
  TEXTO_MENU_CORREGIR_DE_FONDO,
  TEXTO_MOVIMIENTO_AJENA_SOLO_CONSULTA,
  TEXTO_MOVIMIENTO_SIN_MADRE_SOLO_CONSULTA,
  TEXTO_MOVIMIENTO_SOLO_CONSULTA,
  TEXTO_SIN_CAJA_MADRE,
  TEXTO_VINCULO_AJENA_SOLO_CONSULTA,
  TEXTO_VINCULO_COLGAR,
  TEXTO_VINCULO_SIN_MADRE_SOLO_CONSULTA,
  TEXTO_VINCULO_SOLO_CONSULTA,
  avisoCajaAbiertaAlDarDeBaja,
  cajaAbiertaDe,
  cambioFondoPropioDe,
  cifrasCierre,
  consecuenciasCierre,
  cuerpoCambioMonto,
  cuerpoCierre,
  esCajaPropiaSoloConsulta,
  esCajaSoloConsulta,
  esCambioDeFondo,
  estaDadoDeBaja,
  motivoSoloConsulta,
  muestraControlesDeCaja,
  textoCajaSoloConsulta,
  textoMovimientoSoloConsulta,
  textoVinculoSoloConsulta,
  nombreCajaMadre,
  etiquetaDeEntrada,
  explicacionEfectivo,
  explicacionEntrega,
  mostrarVerCerradas,
  opcionSiEntrega,
  planCambioMonto,
  planVinculoCaja,
  preguntaEfectivo,
  preguntaEfectivoAplica,
  preguntaEntrega,
  puedeConfirmarCierre,
  puedeGestionarCaja,
  puedeGuardarMonto,
  textoCambioFondoPropio,
  textoCierre,
  textoConfirmarReabrir,
  textoConteoCerradas,
  textoDiferenciaFondo,
  textoEtiquetaConCaja,
  textoVerCerradas,
  tituloBloqueoCierre,
  tituloConfirmarReabrir,
  tituloDialogoCerrar,
  toastCambioMonto,
  toastCierre,
  verCerradasDeUrl,
} from "../caja-chica-fondo";
import type { DatosCierreCaja, ResumenCierreCaja } from "@/types/caja-chica";

const MARY = "9c8dfa6b-1647-45bc-b302-74827f45a603";
const SAAB = "122babf2-a8a9-4876-bd08-14cd067537be";

/** La caja de Saab el 23-dic-2026: fondo 4,000, todo gastado, saldo 0. */
function saab(p: Partial<DatosCierreCaja> = {}): DatosCierreCaja {
  return {
    fondo_id: SAAB,
    usuario_id: "u-saab",
    nombre: "Alexander E. Saab",
    moneda: "MXN",
    activo: true,
    es_acumulada: false,
    monto_fondo: 4000,
    saldo_libro: 0,
    efectivo_en_caja: 0,
    se_le_debe: 0,
    por_reponer: 4000,
    gastos_pendientes: { n: 5, total: 4000 },
    usuario_inactivo: true,
    caja_madre: { fondo_id: MARY, nombre: "Mary Cruz" },
    puede_cerrar: true,
    codigo_bloqueo: null,
    motivo_bloqueo: null,
    ...p,
  };
}

describe("quién gestiona cajas", () => {
  it("los MISMOS roles que descargan los Excel (espejo de GESTION del API)", () => {
    for (const rol of ["DIRECCION", "ADMIN", "FACTURACION"]) expect(puedeGestionarCaja(rol)).toBe(true);
    for (const rol of ["SOCIO", "COORDINADOR", "PILOTO", "MECANICO", "", null, undefined]) {
      expect(puedeGestionarCaja(rol)).toBe(false);
    }
  });
});

describe("la caja propia que fondea otra caja: solo consulta (28-dic-2026)", () => {
  const YO = "u-oficina";
  const MADRE = "f-madre";
  const mia = { usuario_id: YO, fondo_origen_id: MADRE };
  const deOtro = { usuario_id: "u-piloto", fondo_origen_id: MADRE };
  const miaSinMadre = { usuario_id: YO, fondo_origen_id: null };

  it("el dueño de una caja fondeada por otra no la mueve, aunque su rol gestione cajas", () => {
    for (const rol of ["ADMIN", "FACTURACION"]) {
      expect(esCajaPropiaSoloConsulta({ meId: YO, rol, fondo: mia })).toBe(true);
      expect(muestraControlesDeCaja({ meId: YO, rol, fondo: mia })).toBe(false);
    }
  });

  it("la caja de OTRA persona sí la mueve: es como hasta hoy", () => {
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "ADMIN", fondo: deOtro })).toBe(false);
    expect(muestraControlesDeCaja({ meId: YO, rol: "ADMIN", fondo: deOtro })).toBe(true);
  });

  it("una caja SIN madre (la caja madre misma) la sigue moviendo su dueña", () => {
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "ADMIN", fondo: miaSinMadre })).toBe(false);
    expect(muestraControlesDeCaja({ meId: YO, rol: "ADMIN", fondo: miaSinMadre })).toBe(true);
    // Sin la llave (API previo) tampoco se veda nada.
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "ADMIN", fondo: { usuario_id: YO } })).toBe(false);
  });

  it("Dirección no tiene esta veda", () => {
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "DIRECCION", fondo: mia })).toBe(false);
    expect(muestraControlesDeCaja({ meId: YO, rol: "DIRECCION", fondo: mia })).toBe(true);
  });

  it("un rol que solo consulta cajas no ve controles en ninguna (el API le respondería 403)", () => {
    for (const rol of ["SOCIO", "COORDINADOR"]) {
      expect(muestraControlesDeCaja({ meId: YO, rol, fondo: deOtro })).toBe(false);
      expect(muestraControlesDeCaja({ meId: YO, rol, fondo: miaSinMadre })).toBe(false);
    }
  });

  it("sin saber quién mira (`/me` no contestó) no se veda nada y los controles siguen: decide el API", () => {
    expect(esCajaPropiaSoloConsulta({ meId: null, rol: null, fondo: mia })).toBe(false);
    expect(esCajaPropiaSoloConsulta({ meId: undefined, rol: "ADMIN", fondo: mia })).toBe(false);
    expect(muestraControlesDeCaja({ meId: null, rol: null, fondo: mia })).toBe(true);
    expect(muestraControlesDeCaja({ meId: undefined, rol: undefined, fondo: deOtro })).toBe(true);
  });

  it("los textos dicen quién registra los movimientos, sin prometer nada más", () => {
    expect(TEXTO_CAJA_PROPIA_SOLO_CONSULTA).toBe(
      "Esta es tu caja: aquí consultas tu fondo, tus gastos y tus totales. Las reposiciones, los aumentos de fondo y las correcciones los registra quien te fondea la caja.",
    );
    expect(TEXTO_MOVIMIENTO_SOLO_CONSULTA).toBe("Este movimiento lo corrige quien te fondea la caja.");
  });
});

describe("la regla es del API (0.0.164): el panel lee `caja_propia_solo_consulta`", () => {
  const YO = "u-oficina";
  const MADRE = "f-madre";
  const mia = { usuario_id: YO, fondo_origen_id: MADRE };
  const deOtro = { usuario_id: "u-piloto", fondo_origen_id: MADRE };

  it("lo que manda el API gana sobre la regla local, en los dos sentidos", () => {
    // El API dice que SÍ es de solo consulta: no hay controles.
    const siApi = { ...mia, caja_propia_solo_consulta: true };
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "ADMIN", fondo: siApi })).toBe(true);
    expect(muestraControlesDeCaja({ meId: YO, rol: "ADMIN", fondo: siApi })).toBe(false);
    // El API dice que NO (aunque la regla local diría que sí): manda el API,
    // que es quien acepta o rechaza la escritura.
    const noApi = { ...mia, caja_propia_solo_consulta: false };
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "ADMIN", fondo: noApi })).toBe(false);
    expect(muestraControlesDeCaja({ meId: YO, rol: "ADMIN", fondo: noApi })).toBe(true);
  });

  it("con la respuesta del API no hace falta saber quién mira (`/me` caído)", () => {
    const siApi = { ...mia, caja_propia_solo_consulta: true };
    expect(esCajaPropiaSoloConsulta({ meId: null, rol: null, fondo: siApi })).toBe(true);
    expect(muestraControlesDeCaja({ meId: null, rol: null, fondo: siApi })).toBe(false);
  });

  it("la caja de otra persona llega en false: se mueve como siempre", () => {
    const fila = { ...deOtro, caja_propia_solo_consulta: false };
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "FACTURACION", fondo: fila })).toBe(false);
    expect(muestraControlesDeCaja({ meId: YO, rol: "FACTURACION", fondo: fila })).toBe(true);
  });

  it("un rol que solo consulta cajas sigue sin controles aunque el API diga false", () => {
    const fila = { ...deOtro, caja_propia_solo_consulta: false };
    expect(muestraControlesDeCaja({ meId: YO, rol: "SOCIO", fondo: fila })).toBe(false);
  });

  it("API previo (sin la llave, o null): respaldo con la regla local, idéntica a la del 28-dic", () => {
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "ADMIN", fondo: mia })).toBe(true);
    expect(
      esCajaPropiaSoloConsulta({
        meId: YO,
        rol: "ADMIN",
        fondo: { ...mia, caja_propia_solo_consulta: null },
      }),
    ).toBe(true);
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "DIRECCION", fondo: mia })).toBe(false);
    expect(esCajaPropiaSoloConsulta({ meId: YO, rol: "ADMIN", fondo: deOtro })).toBe(false);
  });
});

describe("una caja fondeada por otra solo la mueven quien la fondea y Dirección (API 0.0.165): el panel lee `caja_solo_consulta`", () => {
  const YO = "u-oficina";
  const MADRE = "f-madre";
  const mia = { usuario_id: YO, fondo_origen_id: MADRE };
  const deOtro = { usuario_id: "u-piloto", fondo_origen_id: MADRE };

  it("la caja de otra persona que el API marca en solo consulta: sin controles, y se sabe que no es la propia", () => {
    const fila = { ...deOtro, caja_propia_solo_consulta: false, caja_solo_consulta: true };
    for (const rol of ["ADMIN", "FACTURACION"]) {
      const quien = { meId: YO, rol, fondo: fila };
      expect(esCajaPropiaSoloConsulta(quien)).toBe(false);
      expect(motivoSoloConsulta(quien)).toBe("ajena");
      expect(esCajaSoloConsulta(quien)).toBe(true);
      expect(muestraControlesDeCaja(quien)).toBe(false);
    }
  });

  it("quien la fondea y Dirección reciben false: la mueven como siempre", () => {
    const fila = { ...deOtro, caja_propia_solo_consulta: false, caja_solo_consulta: false };
    for (const rol of ["ADMIN", "DIRECCION"]) {
      const quien = { meId: YO, rol, fondo: fila };
      expect(motivoSoloConsulta(quien)).toBeNull();
      expect(esCajaSoloConsulta(quien)).toBe(false);
      expect(muestraControlesDeCaja(quien)).toBe(true);
    }
  });

  it("la caja propia fondeada por otra sigue siendo «propia» (las dos llaves en true)", () => {
    const fila = { ...mia, caja_propia_solo_consulta: true, caja_solo_consulta: true };
    const quien = { meId: YO, rol: "ADMIN", fondo: fila };
    expect(motivoSoloConsulta(quien)).toBe("propia");
    expect(muestraControlesDeCaja(quien)).toBe(false);
  });

  it("con la respuesta del API no hace falta saber quién mira (`/me` caído)", () => {
    const fila = { ...deOtro, caja_propia_solo_consulta: false, caja_solo_consulta: true };
    expect(motivoSoloConsulta({ meId: null, rol: null, fondo: fila })).toBe("ajena");
    expect(muestraControlesDeCaja({ meId: null, rol: null, fondo: fila })).toBe(false);
  });

  it("API previo (sin la llave, o null): el panel NO adivina quién fondea; queda la regla de la caja propia", () => {
    for (const fondo of [deOtro, { ...deOtro, caja_solo_consulta: null }, { ...deOtro, caja_propia_solo_consulta: false }]) {
      const quien = { meId: YO, rol: "ADMIN", fondo };
      expect(motivoSoloConsulta(quien)).toBeNull();
      expect(muestraControlesDeCaja(quien)).toBe(true);
    }
    expect(motivoSoloConsulta({ meId: YO, rol: "ADMIN", fondo: mia })).toBe("propia");
  });

  it("los textos dicen quién sí la mueve, según de quién es la caja", () => {
    expect(TEXTO_CAJA_AJENA_SOLO_CONSULTA).toBe(
      "Esta caja la fondea otra caja: aquí solo la consultas. Las reposiciones, los cambios de fondo y las correcciones los registran quien la fondea y Dirección.",
    );
    expect(textoCajaSoloConsulta("propia")).toBe(TEXTO_CAJA_PROPIA_SOLO_CONSULTA);
    expect(textoCajaSoloConsulta("ajena")).toBe(TEXTO_CAJA_AJENA_SOLO_CONSULTA);
    expect(TEXTO_MOVIMIENTO_AJENA_SOLO_CONSULTA).toBe(
      "Este movimiento lo corrigen quien fondea esta caja y Dirección.",
    );
    expect(textoMovimientoSoloConsulta("ajena")).toBe(TEXTO_MOVIMIENTO_AJENA_SOLO_CONSULTA);
    // Sin motivo (un rol que solo consulta cajas) queda el texto de siempre.
    expect(textoMovimientoSoloConsulta("propia")).toBe(TEXTO_MOVIMIENTO_SOLO_CONSULTA);
    expect(textoMovimientoSoloConsulta(null)).toBe(TEXTO_MOVIMIENTO_SOLO_CONSULTA);
    expect(TEXTO_VINCULO_AJENA_SOLO_CONSULTA).toBe(
      "A esta caja la fondea otra: aquí solo ves de dónde se fondea. El vínculo lo cambian quien la fondea y Dirección.",
    );
    expect(textoVinculoSoloConsulta("ajena")).toBe(TEXTO_VINCULO_AJENA_SOLO_CONSULTA);
    expect(textoVinculoSoloConsulta("propia")).toBe(TEXTO_VINCULO_SOLO_CONSULTA);
    expect(textoVinculoSoloConsulta(undefined)).toBe(TEXTO_VINCULO_SOLO_CONSULTA);
  });
});

describe("una caja que nadie fondea solo la mueven su dueño y Dirección (API 0.0.166): misma llave, otro motivo", () => {
  const YO = "u-oficina";
  const suelta = { usuario_id: "u-madre", fondo_origen_id: null };

  it("la caja de otra persona sin caja que la fondee: «sin_madre», sin controles", () => {
    const fila = { ...suelta, caja_propia_solo_consulta: false, caja_solo_consulta: true };
    for (const rol of ["ADMIN", "FACTURACION"]) {
      const quien = { meId: YO, rol, fondo: fila };
      expect(esCajaPropiaSoloConsulta(quien)).toBe(false);
      expect(motivoSoloConsulta(quien)).toBe("sin_madre");
      expect(esCajaSoloConsulta(quien)).toBe(true);
      expect(muestraControlesDeCaja(quien)).toBe(false);
    }
    // Sin saber quién mira (`/me` caído) basta la respuesta del API.
    expect(motivoSoloConsulta({ meId: null, rol: null, fondo: fila })).toBe("sin_madre");
  });

  it("su dueño y Dirección reciben false: la mueven como siempre", () => {
    const fila = { ...suelta, caja_propia_solo_consulta: false, caja_solo_consulta: false };
    for (const quien of [
      { meId: "u-madre", rol: "ADMIN", fondo: fila },
      { meId: YO, rol: "DIRECCION", fondo: fila },
    ]) {
      expect(motivoSoloConsulta(quien)).toBeNull();
      expect(muestraControlesDeCaja(quien)).toBe(true);
    }
  });

  it("el motivo sale de `fondo_origen_id`: con vínculo es «ajena»; sin el campo no se afirma que nadie la fondea", () => {
    const base = { usuario_id: "u-otro", caja_propia_solo_consulta: false, caja_solo_consulta: true };
    expect(motivoSoloConsulta({ meId: YO, rol: "ADMIN", fondo: { ...base, fondo_origen_id: "f-madre" } })).toBe("ajena");
    expect(motivoSoloConsulta({ meId: YO, rol: "ADMIN", fondo: base })).toBe("ajena");
    expect(motivoSoloConsulta({ meId: YO, rol: "ADMIN", fondo: { ...base, fondo_origen_id: null } })).toBe("sin_madre");
  });

  it("API previo (la llave en false o ausente): la caja madre se sigue ofreciendo como antes", () => {
    for (const fondo of [suelta, { ...suelta, caja_solo_consulta: false }, { ...suelta, caja_solo_consulta: null }]) {
      const quien = { meId: YO, rol: "ADMIN", fondo };
      expect(motivoSoloConsulta(quien)).toBeNull();
      expect(muestraControlesDeCaja(quien)).toBe(true);
    }
  });

  it("los textos dicen quién la mueve y cómo se llega a moverla, sin «tu caja» donde no toca", () => {
    expect(TEXTO_CAJA_SIN_MADRE_SOLO_CONSULTA).toBe(
      "Esta caja es de otra persona y ninguna caja la fondea: aquí solo la consultas. La mueven su dueño y Dirección. Si se fondea desde tu caja, vincúlala en Usuarios (menú ⋯ → «Caja chica: fondear desde…») y la moverás tú.",
    );
    expect(textoCajaSoloConsulta("sin_madre")).toBe(TEXTO_CAJA_SIN_MADRE_SOLO_CONSULTA);
    expect(TEXTO_MOVIMIENTO_SIN_MADRE_SOLO_CONSULTA).toBe(
      "Este movimiento lo corrigen el dueño de esta caja y Dirección.",
    );
    expect(textoMovimientoSoloConsulta("sin_madre")).toBe(TEXTO_MOVIMIENTO_SIN_MADRE_SOLO_CONSULTA);
    expect(TEXTO_VINCULO_SIN_MADRE_SOLO_CONSULTA).toBe(
      "A esta caja no la fondea ninguna otra. Para fondearla desde una caja, el vínculo lo pone quien mueve esa caja, o Dirección.",
    );
    expect(textoVinculoSoloConsulta("sin_madre")).toBe(TEXTO_VINCULO_SIN_MADRE_SOLO_CONSULTA);
    expect(TEXTO_VINCULO_COLGAR).toBe(
      "A esta caja no la fondea ninguna otra: hoy solo la mueven su dueño y Dirección. Si la fondeas desde tu caja, elígela aquí: al guardar, la mueves tú.",
    );
    // Los otros dos motivos conservan los suyos.
    expect(textoCajaSoloConsulta("ajena")).toBe(TEXTO_CAJA_AJENA_SOLO_CONSULTA);
    expect(textoCajaSoloConsulta("propia")).toBe(TEXTO_CAJA_PROPIA_SOLO_CONSULTA);
  });
});

describe("Usuarios → «Caja chica: fondear desde…»: solo se ofrece un vínculo que el API va a aceptar (`planVinculoCaja`)", () => {
  // Lo que ve quien tiene la caja madre: mueve la suya y las que fondea.
  const MI_CAJA = { fondoId: "f-madre", nombre: "Encargada de caja", moneda: "MXN", laMueve: true, tieneMadre: false };
  const LA_QUE_FONDEO = { fondoId: "f-oficina", nombre: "Persona de oficina", moneda: "MXN", laMueve: true, tieneMadre: true };
  const SUELTA_AJENA = { fondoId: "f-piloto", nombre: "Piloto Ejemplo", moneda: "MXN", laMueve: false, tieneMadre: false };
  const FONDEADA_AJENA = { fondoId: "f-otra", nombre: "Otra persona", moneda: "MXN", laMueve: false, tieneMadre: true };
  const MI_CAJA_USD = { fondoId: "f-usd", nombre: "Encargada de caja", moneda: "USD", laMueve: true, tieneMadre: false };
  const todas = [MI_CAJA, LA_QUE_FONDEO, SUELTA_AJENA, FONDEADA_AJENA, MI_CAJA_USD];
  const ids = (p: { opciones: { fondoId: string }[] }) => p.opciones.map((o) => o.fondoId);

  it("la caja suelta de otra persona: quien tiene su caja la cuelga de la SUYA, y solo de esa", () => {
    const plan = planVinculoCaja({ moneda: "MXN", fondo_origen_id: null, motivo_consulta: "sin_madre" }, todas);
    expect(plan.modo).toBe("colgar");
    // Ni las cajas que fondea (dejaría de moverla) ni otra moneda.
    expect(ids(plan)).toEqual(["f-madre"]);
  });

  it("la caja suelta de otra persona, para quien no tiene una caja suya que mover: solo consulta", () => {
    const sinCaja = todas.map((o) => ({ ...o, laMueve: false }));
    for (const opciones of [sinCaja, [LA_QUE_FONDEO, SUELTA_AJENA], [MI_CAJA_USD], []]) {
      expect(planVinculoCaja({ moneda: "MXN", fondo_origen_id: null, motivo_consulta: "sin_madre" }, opciones)).toEqual({
        modo: "consulta",
        opciones: [],
      });
    }
  });

  it("una caja fondeada que no mueve (la suya o la de otra persona): solo consulta, haya lo que haya", () => {
    for (const motivo_consulta of ["propia", "ajena"] as const) {
      expect(planVinculoCaja({ moneda: "MXN", fondo_origen_id: "f-otra", motivo_consulta }, todas)).toEqual({
        modo: "consulta",
        opciones: [],
      });
    }
  });

  it("una caja que mueve: solo hacia cajas que también mueve y de su moneda", () => {
    const plan = planVinculoCaja({ moneda: "MXN", fondo_origen_id: "f-madre", motivo_consulta: null }, todas);
    expect(plan.modo).toBe("editar");
    expect(ids(plan)).toEqual(["f-madre", "f-oficina"]);
  });

  it("la caja madre actual se conserva en la lista aunque quien mira no la mueva (el selector dice la verdad)", () => {
    const plan = planVinculoCaja({ moneda: "MXN", fondo_origen_id: "f-otra", motivo_consulta: null }, todas);
    expect(ids(plan)).toEqual(["f-madre", "f-oficina", "f-otra"]);
  });

  it("Dirección mueve todas: se le ofrecen todas las de la moneda", () => {
    const paraDireccion = todas.map((o) => ({ ...o, laMueve: true }));
    const plan = planVinculoCaja({ moneda: "MXN", fondo_origen_id: null, motivo_consulta: null }, paraDireccion);
    expect(ids(plan)).toEqual(["f-madre", "f-oficina", "f-piloto", "f-otra"]);
  });

  it("API previo (sin `laMueve`): todas las de la moneda, como antes", () => {
    const previo = todas.map(({ fondoId, nombre, moneda }) => ({ fondoId, nombre, moneda }));
    const plan = planVinculoCaja({ moneda: "MXN", fondo_origen_id: null, motivo_consulta: null }, previo);
    expect(plan.modo).toBe("editar");
    expect(ids(plan)).toEqual(["f-madre", "f-oficina", "f-piloto", "f-otra"]);
  });
});

describe("Usuarios: el vínculo de la caja propia fondeada por otra solo se consulta", () => {
  const opciones = [
    { fondoId: "f-madre", nombre: "Encargada de caja" },
    { fondoId: "f-otra", nombre: "Persona de oficina" },
  ];

  it("dice de qué caja se fondea, con el nombre de la opción que coincide", () => {
    expect(nombreCajaMadre("f-madre", opciones)).toBe("Encargada de caja");
  });

  it("si la caja madre no está entre las leídas no se inventa un nombre", () => {
    expect(nombreCajaMadre("f-no-esta", opciones)).toBe(TEXTO_MADRE_SIN_NOMBRE);
    expect(nombreCajaMadre(undefined, opciones)).toBe(TEXTO_MADRE_SIN_NOMBRE);
    // Sin vínculo (null explícito del API) no hay «otra caja»: nadie la fondea.
    expect(nombreCajaMadre(null, opciones)).toBe(TEXTO_SIN_CAJA_MADRE);
    expect(TEXTO_SIN_CAJA_MADRE).toBe("Nadie (caja independiente)");
    expect(nombreCajaMadre("f-x", [{ fondoId: "f-x", nombre: "—" }])).toBe(TEXTO_MADRE_SIN_NOMBRE);
    expect(nombreCajaMadre("f-x", [{ fondoId: "f-x", nombre: "  " }])).toBe(TEXTO_MADRE_SIN_NOMBRE);
    expect(TEXTO_MADRE_SIN_NOMBRE).toBe("otra caja");
  });

  it("los textos del diálogo", () => {
    expect(ETIQUETA_SE_FONDEA_DESDE).toBe("Se fondea desde");
    expect(TEXTO_VINCULO_SOLO_CONSULTA).toBe(
      "Esta es tu caja y la fondea otra: aquí solo ves de dónde se fondea. El vínculo lo cambia quien te fondea la caja.",
    );
  });
});

describe("cerrar caja · el caso de Saab (gastó todo su fondo)", () => {
  it("las cifras salen de la vista previa del API, sin «se le debe» cuando es 0", () => {
    const cifras = cifrasCierre(saab());
    expect(cifras.map((c) => c.clave)).toEqual(["fondo", "efectivo", "gastos"]);
    expect(cifras[0]).toMatchObject({ valor: "$4,000.00", tono: "neutro" });
    expect(cifras[1]).toMatchObject({ valor: "$0.00", tono: "neutro" });
    expect(cifras[2]).toMatchObject({ valor: "5 gastos · $4,000.00", tono: "ambar" });
  });

  it("dice a dónde va cada cosa: gastos, fondo de regreso a Mary y qué pasa con la caja", () => {
    const lineas = consecuenciasCierre(saab());
    expect(lineas).toHaveLength(3);
    expect(lineas[0]).toBe(
      "Sus gastos sin reponer (5 gastos · $4,000.00) ya no se le reponen a Alexander E. Saab: se quedan en su libro como respaldo, con su Excel «Por reponer».",
    );
    expect(lineas[1]).toBe(
      "Su fondo de $4,000.00 regresa a la caja de Mary Cruz: lo que ya gastó se suma a «Para solicitar a la empresa» de esa caja.",
    );
    expect(lineas[2]).toContain("«Ver cajas cerradas»");
  });

  it("sin efectivo no se pregunta nada y el cuerpo NO lleva efectivo_devuelto", () => {
    const d = saab();
    expect(preguntaEfectivoAplica(d)).toBe(false);
    expect(puedeConfirmarCierre(d, null)).toBe(true);
    expect(cuerpoCierre(d, null, "  baja del piloto  ")).toEqual({ notas: "baja del piloto" });
    // Aunque el estado traiga una respuesta vieja, no se manda lo que no se preguntó.
    expect(cuerpoCierre(d, true, "")).toEqual({});
  });

  it("sin gastos pendientes: el fondo solo deja de contarse como asignado", () => {
    const lineas = consecuenciasCierre(saab({ gastos_pendientes: { n: 0, total: 0 }, por_reponer: 0 }));
    expect(lineas).toHaveLength(2);
    expect(lineas[0]).toBe("Su fondo de $4,000.00 regresa a la caja de Mary Cruz: deja de contarse como asignado.");
  });

  it("caja sin madre y sin gastos: solo la línea de qué pasa con la caja", () => {
    const lineas = consecuenciasCierre(
      saab({ caja_madre: null, gastos_pendientes: { n: 0, total: 0 }, por_reponer: 0 }),
    );
    expect(lineas).toHaveLength(1);
  });

  it("acumulada con madre (sin monto fijo): deja de contarse entre las que fondea", () => {
    const lineas = consecuenciasCierre(
      saab({ monto_fondo: null, es_acumulada: true, gastos_pendientes: { n: 0, total: 0 } }),
    );
    expect(lineas[0]).toBe("La caja deja de contarse entre las que fondea Mary Cruz.");
    expect(cifrasCierre(saab({ monto_fondo: null }))[0].valor).toBe("Sin monto fijo");
  });
});

describe("cerrar caja · la persona conserva efectivo", () => {
  const d = saab({ saldo_libro: 1500, efectivo_en_caja: 1500, por_reponer: 2500, gastos_pendientes: { n: 3, total: 2500 } });

  it("pregunta si ya lo devolvió y NO deja cerrar sin respuesta (sin opción por defecto)", () => {
    expect(preguntaEfectivoAplica(d)).toBe(true);
    expect(preguntaEfectivo(d)).toBe(
      "Según el libro, Alexander E. Saab conserva $1,500.00 en efectivo. ¿Ya los devolvió?",
    );
    expect(puedeConfirmarCierre(d, null)).toBe(false);
    expect(puedeConfirmarCierre(d, true)).toBe(true);
    expect(puedeConfirmarCierre(d, false)).toBe(true);
    expect(OPCION_SI_DEVOLVIO).toBe("Sí, ya los devolvió");
    expect(OPCION_NO_DEVOLVIO).toBe("Todavía no");
  });

  it("el cuerpo lleva la respuesta tal cual, también el «todavía no»", () => {
    expect(cuerpoCierre(d, true, "")).toEqual({ efectivo_devuelto: true });
    expect(cuerpoCierre(d, false, "se fue de viaje")).toEqual({
      efectivo_devuelto: false,
      notas: "se fue de viaje",
    });
  });

  it("explica qué pasa con cada respuesta", () => {
    expect(explicacionEfectivo(d, true)).toBe(
      "Se registra sola la devolución de $1,500.00: sale de su caja y entra a la caja de Mary Cruz.",
    );
    expect(explicacionEfectivo({ ...d, caja_madre: null }, true)).toBe(
      "Se registra sola la devolución de $1,500.00 y su caja queda en cero.",
    );
    const no = explicacionEfectivo(d, false);
    expect(no).toContain("$1,500.00");
    expect(no).toContain("«Cajas cerradas»");
    expect(no).toContain("reábrela");
  });

  it("el efectivo que conserva se pinta en ámbar", () => {
    expect(cifrasCierre(d)[1]).toMatchObject({ clave: "efectivo", valor: "$1,500.00", tono: "ambar" });
  });
});

describe("cerrar caja · bloqueos y toast", () => {
  it("si el API dice que no se puede, nunca se habilita el botón", () => {
    const d = saab({
      puede_cerrar: false,
      codigo_bloqueo: "CAJA_CON_SALDO_A_FAVOR",
      se_le_debe: 350,
      saldo_libro: -350,
    });
    expect(puedeConfirmarCierre(d, null)).toBe(false);
    expect(puedeConfirmarCierre(d, true)).toBe(false);
    expect(puedeConfirmarCierre(null, true)).toBe(false);
    const debe = cifrasCierre(d).find((c) => c.clave === "debe");
    expect(debe).toMatchObject({ valor: "$350.00", tono: "rojo" });
  });

  it("título corto por código; el detalle lo redacta el API", () => {
    expect(tituloBloqueoCierre("CAJA_YA_CERRADA")).toBe("Esta caja ya está cerrada");
    expect(tituloBloqueoCierre("CAJA_FONDEA_OTRAS")).toBe("Esta caja fondea otras cajas");
    expect(tituloBloqueoCierre("CAJA_CON_SALDO_A_FAVOR")).toBe("Primero hay que reponerle");
    expect(tituloBloqueoCierre("OTRO")).toBe("Todavía no se puede cerrar");
    expect(tituloBloqueoCierre(null)).toBe("Todavía no se puede cerrar");
  });

  it("títulos del diálogo con y sin nombre", () => {
    expect(tituloDialogoCerrar("Alexander E. Saab")).toBe("Cerrar la caja de Alexander E. Saab");
    expect(tituloDialogoCerrar("  ")).toBe("Cerrar la caja de esta persona");
  });

  const resumen = (p: Partial<ResumenCierreCaja>): ResumenCierreCaja => ({
    fecha: "2026-12-23",
    efectivo_devuelto: 0,
    saldo_pendiente: 0,
    por_reponer: 4000,
    gastos_pendientes: { n: 5, total: 4000 },
    caja_madre: { fondo_id: MARY, nombre: "Mary Cruz" },
    ...p,
  });

  it("toast de Saab: los gastos se piden a la empresa desde la caja de Mary", () => {
    expect(toastCierre("Alexander E. Saab", resumen({}), "MXN")).toEqual({
      titulo: "Caja de Alexander E. Saab cerrada",
      descripcion:
        "Sus gastos sin reponer (5 gastos · $4,000.00) se piden a la empresa desde la caja de Mary Cruz.",
    });
  });

  it("toast con devolución registrada o con saldo sin devolver (nunca los dos)", () => {
    const devolvio = toastCierre("Saab", resumen({ efectivo_devuelto: 1500, gastos_pendientes: { n: 0, total: 0 } }), "MXN");
    expect(devolvio.descripcion).toBe("Se registró la devolución de $1,500.00.");
    const pendiente = toastCierre("Saab", resumen({ saldo_pendiente: 1500, gastos_pendientes: { n: 0, total: 0 } }), "MXN");
    expect(pendiente.descripcion).toBe(
      "Queda un saldo de $1,500.00 sin devolver, a la vista en «Cajas cerradas».",
    );
    expect(toastCierre(null, null, "MXN")).toEqual({ titulo: "Caja de esta persona cerrada", descripcion: null });
  });
});

describe("cajas cerradas y reabrir", () => {
  it("la URL: solo «1» enciende la vista; basura se ignora", () => {
    expect(verCerradasDeUrl("1")).toBe(true);
    expect(verCerradasDeUrl(["1", "0"])).toBe(true);
    for (const v of ["0", "true", "", undefined, null, ["x"]]) expect(verCerradasDeUrl(v)).toBe(false);
    expect(HREF_CAJAS_CERRADAS).toBe("/admin/caja-chica?cerradas=1");
    expect(HREF_CAJAS_ABIERTAS).toBe("/admin/caja-chica");
  });

  it("el enlace sale con conteo; sin conteo (API previo) se ofrece sin afirmar que no hay", () => {
    expect(mostrarVerCerradas(0)).toBe(false);
    expect(mostrarVerCerradas(2)).toBe(true);
    expect(mostrarVerCerradas(undefined)).toBe(true);
    expect(mostrarVerCerradas(null)).toBe(true);
    expect(textoVerCerradas(2)).toBe("Ver cajas cerradas (2)");
    expect(textoVerCerradas(undefined)).toBe("Ver cajas cerradas");
    expect(textoConteoCerradas(1)).toBe("1 caja cerrada");
    expect(textoConteoCerradas(3)).toBe("3 cajas cerradas");
  });

  it("quién y cuándo la cerró, en DD/MM/AAAA; sin bitácora no se inventa fecha", () => {
    expect(textoCierre({ fecha: "2026-12-23", por_nombre: "Mary Cruz", notas: null })).toBe(
      "Cerrada el 23/12/2026 por Mary Cruz",
    );
    expect(textoCierre({ fecha: "2026-12-23", por_nombre: null, notas: null })).toBe("Cerrada el 23/12/2026");
    expect(textoCierre(null)).toBe("Cerrada (sin fecha registrada)");
    expect(textoCierre(undefined)).toBe("Cerrada (sin fecha registrada)");
  });

  it("dado de baja = estado INACTIVO; sin el dato no se afirma", () => {
    expect(estaDadoDeBaja({ estado: "INACTIVO" })).toBe(true);
    expect(estaDadoDeBaja({ estado: "ACTIVO" })).toBe(false);
    expect(estaDadoDeBaja({})).toBe(false);
    expect(estaDadoDeBaja(null)).toBe(false);
  });

  it("la confirmación de reabrir dice con qué fondo vuelve y que la devolución se conserva", () => {
    expect(BOTON_REABRIR_CAJA).toBe("Reabrir caja");
    expect(tituloConfirmarReabrir("Alexander E. Saab")).toBe("¿Reabrir la caja de Alexander E. Saab?");
    const t = textoConfirmarReabrir(4000, "MXN");
    expect(t).toContain("con su fondo de $4,000.00");
    expect(t).toContain("esa devolución se conserva");
    expect(textoConfirmarReabrir("4000.00", "MXN")).toContain("$4,000.00");
    for (const v of [null, undefined, "", 0, "x"]) {
      expect(textoConfirmarReabrir(v, "MXN")).not.toContain("con su fondo de");
    }
  });
});

describe("cambiar el monto del fondo · el caso de Gregorio (5,000 a 7,000)", () => {
  const plan = planCambioMonto({ actual: 5000, texto: "7000" });

  it("es un AUMENTO de 2,000 y hay que contestar si ya se entregó", () => {
    expect(plan).toEqual({ valido: true, nuevo: 7000, diferencia: 2000, tipo: "aumento", pregunta: true });
    expect(textoDiferenciaFondo(plan, 5000, "MXN")).toBe(
      "Aumento de $2,000.00 (de $5,000.00 a $7,000.00)",
    );
    expect(preguntaEntrega(plan, "MXN")).toBe("¿Ya se entregaron los $2,000.00 de diferencia?");
    expect(opcionSiEntrega(plan)).toBe("Sí, ya se entregaron");
    expect(OPCION_NO_ENTREGA).toBe("Todavía no");
  });

  it("no se guarda sin respuesta, y el cuerpo lleva la respuesta tal cual", () => {
    expect(puedeGuardarMonto(plan, null)).toBe(false);
    expect(puedeGuardarMonto(plan, true)).toBe(true);
    expect(puedeGuardarMonto(plan, false)).toBe(true);
    expect(cuerpoCambioMonto(plan, true)).toEqual({ monto_fondo: 7000, entregado: true });
    expect(cuerpoCambioMonto(plan, false)).toEqual({ monto_fondo: 7000, entregado: false });
  });

  it("entregado: va APARTE como «Aumento de fondo», no mezclado con el reembolso", () => {
    expect(explicacionEntrega(plan, true, { moneda: "MXN", tieneMadre: true })).toBe(
      "Se registra aparte como «Aumento de fondo», con su salida en la caja que la fondea: no se mezcla con el reembolso de gastos.",
    );
    expect(explicacionEntrega(plan, true, { moneda: "MXN" })).toBe(
      "Se registra aparte como «Aumento de fondo»: no se mezcla con el reembolso de gastos.",
    );
  });

  it("todavía no: lo por reponer sube y el Excel lo lista aparte de los gastos", () => {
    const t = explicacionEntrega(plan, false, { moneda: "MXN", tieneMadre: true });
    expect(t).toContain("Lo por reponer sube $2,000.00");
    expect(t).toContain("aparte de los gastos");
  });

  it("toast: entrega registrada / queda por reponer / mismo monto / primer monto", () => {
    const cambio = { id: "c", fecha: "2026-12-23", monto_anterior: 5000, monto_nuevo: 7000, diferencia: 2000 };
    expect(toastCambioMonto({ cambio, movimiento_id: "m" }, "MXN")).toEqual({
      titulo: "Fondo actualizado: de $5,000.00 a $7,000.00",
      descripcion: "Se registró la entrega de $2,000.00 como aumento de fondo.",
    });
    expect(toastCambioMonto({ cambio, movimiento_id: null }, "MXN").descripcion).toBe(
      "Los $2,000.00 quedan por reponer.",
    );
    expect(toastCambioMonto({ cambio: null }, "MXN")).toEqual({
      titulo: "El fondo ya tenía ese monto",
      descripcion: null,
    });
    expect(
      toastCambioMonto({ cambio: { ...cambio, monto_anterior: null, diferencia: 0 } }, "MXN"),
    ).toEqual({ titulo: "Fondo fijado en $7,000.00", descripcion: null });
  });
});

describe("cambiar el monto del fondo · los demás casos", () => {
  it("reducción: se pregunta si ya se devolvió la diferencia", () => {
    const plan = planCambioMonto({ actual: 7000, texto: "5000" });
    expect(plan).toMatchObject({ diferencia: -2000, tipo: "reduccion", pregunta: true });
    expect(textoDiferenciaFondo(plan, 7000, "MXN")).toBe(
      "Reducción de $2,000.00 (de $7,000.00 a $5,000.00)",
    );
    expect(preguntaEntrega(plan, "MXN")).toBe("¿Ya se devolvieron los $2,000.00 de diferencia?");
    expect(opcionSiEntrega(plan)).toBe("Sí, ya se devolvieron");
    expect(explicacionEntrega(plan, true, { moneda: "MXN", tieneMadre: true })).toContain(
      "«Reducción de fondo», con su entrada en la caja que la fondea",
    );
    expect(explicacionEntrega(plan, false, { moneda: "MXN" })).toContain("Solo cambia el monto del fondo");
    const cambio = { id: "c", fecha: "2026-12-23", monto_anterior: 7000, monto_nuevo: 5000, diferencia: -2000 };
    expect(toastCambioMonto({ cambio, movimiento_id: "m" }, "MXN").descripcion).toBe(
      "Se registró la devolución de $2,000.00 como reducción de fondo.",
    );
    expect(toastCambioMonto({ cambio }, "MXN").descripcion).toBeNull();
  });

  it("mismo monto: válido, sin pregunta y sin `entregado` en el cuerpo", () => {
    const plan = planCambioMonto({ actual: 5000, texto: " 5000.00 " });
    expect(plan).toMatchObject({ valido: true, diferencia: 0, tipo: null, pregunta: false });
    expect(textoDiferenciaFondo(plan, 5000, "MXN")).toBeNull();
    expect(puedeGuardarMonto(plan, null)).toBe(true);
    expect(cuerpoCambioMonto(plan, true)).toEqual({ monto_fondo: 5000 });
  });

  it("primer monto (sin fondo previo) y caja acumulada: NO se pregunta (el API daría ENTREGA_NO_APLICA)", () => {
    const primero = planCambioMonto({ actual: null, texto: "3000" });
    expect(primero).toMatchObject({ valido: true, nuevo: 3000, diferencia: 0, pregunta: false });
    expect(cuerpoCambioMonto(primero, null)).toEqual({ monto_fondo: 3000 });
    const acumulada = planCambioMonto({ actual: 5000, texto: "7000", esAcumulada: true });
    expect(acumulada).toMatchObject({ tipo: "aumento", pregunta: false });
    expect(cuerpoCambioMonto(acumulada, true)).toEqual({ monto_fondo: 7000 });
  });

  it("monto vacío, texto, cero o negativo: no es válido y no hay cuerpo", () => {
    for (const texto of ["", "   ", "abc", "0", "-5", "1e999"]) {
      const plan = planCambioMonto({ actual: 5000, texto });
      expect(plan.valido).toBe(false);
      expect(puedeGuardarMonto(plan, true)).toBe(false);
      expect(cuerpoCambioMonto(plan, true)).toBeNull();
    }
  });

  it("los centavos se redondean a 2 decimales antes de restar", () => {
    const plan = planCambioMonto({ actual: 1000.1, texto: "1000.3" });
    expect(plan.diferencia).toBe(0.2);
    expect(plan.nuevo).toBe(1000.3);
  });
});

describe("historial: el renglón del cambio de fondo", () => {
  it("el cambio de fondo es `origen: fondo` y no mueve efectivo", () => {
    expect(esCambioDeFondo({ origen: "fondo" })).toBe(true);
    expect(esCambioDeFondo({ origen: "caja" })).toBe(false);
    expect(esCambioDeFondo({ origen: "gasto" })).toBe(false);
  });

  it("manda la etiqueta del API; sin ella el cambio de fondo tiene nombre y lo demás queda como siempre", () => {
    expect(etiquetaDeEntrada({ origen: "fondo", etiqueta: "Aumento de fondo" })).toBe("Aumento de fondo");
    expect(etiquetaDeEntrada({ origen: "caja", etiqueta: " Entrega del aumento de fondo " })).toBe(
      "Entrega del aumento de fondo",
    );
    expect(etiquetaDeEntrada({ origen: "fondo" })).toBe(ETIQUETA_CAMBIO_FONDO);
    expect(etiquetaDeEntrada({ origen: "fondo", etiqueta: "  " })).toBe(ETIQUETA_CAMBIO_FONDO);
    expect(etiquetaDeEntrada({ origen: "caja" })).toBeNull();
    expect(etiquetaDeEntrada({ origen: "gasto", etiqueta: null })).toBeNull();
  });

  it("el espejo en la caja madre dice de qué caja es", () => {
    expect(textoEtiquetaConCaja("Entrega por aumento de fondo", "Gregorio Jurado")).toBe(
      "Entrega por aumento de fondo · caja de Gregorio Jurado",
    );
  });

  it("un movimiento nacido de un cambio de fondo no promete corregir el monto", () => {
    expect(TEXTO_MENU_CORREGIR).toBe("Corregir (fecha, monto, notas)");
    expect(TEXTO_MENU_CORREGIR_DE_FONDO).toBe("Corregir (fecha, notas)");
  });
});

describe("caja madre: lo que cambió «debe estar en mi caja» sin mover efectivo", () => {
  it("solo se pinta cuando el API manda una cifra distinta de cero", () => {
    expect(cambioFondoPropioDe({ cambio_fondo_propio: 4000 })).toBe(4000);
    expect(cambioFondoPropioDe({ cambio_fondo_propio: -2000 })).toBe(-2000);
    expect(cambioFondoPropioDe({ cambio_fondo_propio: 0 })).toBeNull();
    expect(cambioFondoPropioDe({ cambio_fondo_propio: 0.001 })).toBeNull();
    expect(cambioFondoPropioDe({})).toBeNull();
    expect(cambioFondoPropioDe({ cambio_fondo_propio: Number.NaN })).toBeNull();
  });

  it("con signo: cerrar la caja de Saab sube 4,000; el aumento de Gregorio baja 2,000", () => {
    expect(textoCambioFondoPropio(4000, "MXN")).toBe("+$4,000.00");
    expect(textoCambioFondoPropio(-2000, "MXN")).toBe("-$2,000.00");
  });
});

describe("usuarios: dar de baja a alguien con la caja abierta", () => {
  it("lee `caja_abierta` de la respuesta del API; ausente o mal formada ⇒ sin aviso", () => {
    expect(cajaAbiertaDe({ id: "u", caja_abierta: { fondo_id: SAAB } })).toEqual({ fondo_id: SAAB });
    for (const r of [null, undefined, {}, { caja_abierta: null }, { caja_abierta: {} }, { caja_abierta: { fondo_id: "" } }, { caja_abierta: { fondo_id: 7 } }]) {
      expect(cajaAbiertaDe(r)).toBeNull();
    }
  });

  it("el aviso dice qué hacer y lleva a su caja", () => {
    const aviso = avisoCajaAbiertaAlDarDeBaja("Alexander E. Saab", SAAB);
    expect(aviso.titulo).toBe("Alexander E. Saab tiene su caja chica abierta");
    expect(aviso.descripcion).toContain("«Cerrar caja…»");
    expect(aviso.href).toBe(`/admin/caja-chica/${SAAB}`);
    expect(aviso.accion).toBe("Abrir su caja");
    expect(avisoCajaAbiertaAlDarDeBaja(null, SAAB).titulo).toBe("Esta persona tiene su caja chica abierta");
  });
});
