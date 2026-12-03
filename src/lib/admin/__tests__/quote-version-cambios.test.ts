/**
 * HISTORIAL DE VERSIONES: todos los cambios entre una versión y la anterior
 * (3-dic-2026). Caso REAL: cotización #587, cuyo motivo de la v3 decía «…
 * Tramo 1 NM 284.5→70 · +13 más] Corrección» y la oficina preguntó «¿cómo los
 * veo completos?». Las fotos de abajo son las de prod (v2 y v3), recortadas a
 * lo que la comparación lee.
 */
import { describe, expect, it } from "vitest";
import {
  cambiosEntreVersiones,
  cambiosPorVersion,
  textoVerCambiosVersion,
  type VersionComparable,
} from "@/lib/admin/quote-version-cambios";

const escala = (origen: string, destino: string, millas: number, pasajeros: number, extra: object = {}) => ({
  origen_iata: origen,
  destino_iata: destino,
  millas_nauticas: millas,
  pasajeros,
  es_ferry: false,
  requiere_pernocta: false,
  tipo_parada: "NORMAL",
  fecha_salida_plan: null,
  ...extra,
});

const FOTO_V2 = {
  aeronave: { id: "5a82eb4a", matricula: "N4142R", modelo: "PIPER SENECA V" },
  ruta: {
    escalas: [
      escala("PVR", "QRO", 284.5, 2, { fecha_salida_plan: "2026-11-22T00:45:00.000Z" }),
      escala("QRO", "CHM", 283.28, 3),
      escala("CHM", "PVR", 70, 2),
    ],
  },
  tarifa: { tipo: "BROKER", usd_por_hora: 950, proviene_de_override: false },
  tiempos: { cobrable_hr: 5, sobrevuelo_hr: 0, cobrable_proviene_de_override: true },
  extras: [{ concepto: "PISTA CHM", moneda: "USD", monto_usd: 100, monto_nativo: 100 }],
  iva: { porcentaje: 0.16, monto_usd: 796 },
  meta: { comision_vendedor_usd: null, comision_vendedor_nombre: null },
  totales: {
    subtotal_vuelo_usd: 4750,
    tuas_total_usd: 125,
    extras_total_usd: 100,
    viaticos_pernocta_usd: 0,
    ajuste_final_usd: 0,
    iva_usd: 796,
    total_usd: 5771,
    total_mxn: null,
  },
};

const FOTO_V3 = {
  aeronave: { id: "8f37ec37", matricula: "N990GG", modelo: "Seneca V" },
  ruta: {
    escalas: [
      escala("PVR", "CHM", 70, 0, { es_ferry: true }),
      escala("CHM", "QRO", 290, 3),
      escala("QRO", "CHM", 290, 3),
      escala("CHM", "PVR", 70, 0, { es_ferry: true }),
    ],
  },
  tarifa: { tipo: "BROKER", usd_por_hora: 950, proviene_de_override: false },
  tiempos: { cobrable_hr: 5.7, sobrevuelo_hr: 0, cobrable_proviene_de_override: true },
  extras: [{ concepto: "PISTA CHM", moneda: "USD", cantidad: 2, unitario: 100, monto_usd: 200, monto_nativo: 200 }],
  iva: { porcentaje: 0.16, monto_usd: 910.4 },
  meta: { comision_vendedor_usd: null, comision_vendedor_nombre: null },
  totales: {
    subtotal_vuelo_usd: 5415,
    tuas_total_usd: 75,
    extras_total_usd: 200,
    viaticos_pernocta_usd: 0,
    ajuste_final_usd: 0,
    iva_usd: 910.4,
    total_usd: 6600.4,
    total_mxn: null,
  },
};

function v(n: number, foto: unknown, extra: Partial<VersionComparable> = {}): VersionComparable & { id: string } {
  return {
    id: `v${n}`,
    version: n,
    pasajeros: 3,
    tarifa_tipo: "BROKER",
    tarifa_hora_usd: "950",
    tiempo_cobrable_hr: "5",
    tc_usd_mxn: null,
    metodo_cobro: "TRANSFERENCIA",
    monto_total_usd: "5771",
    pase_abordar: false,
    calculo_snapshot: foto as VersionComparable["calculo_snapshot"],
    ...extra,
  };
}

describe("cambiosEntreVersiones · cotización #587, de la v2 a la v3", () => {
  const r = cambiosEntreVersiones(v(2, FOTO_V2), v(3, FOTO_V3))!;

  it("dice TODO lo que cambió, no solo los primeros cuatro", () => {
    expect(r.cambios).toEqual([
      "Avión cotizado: N4142R · PIPER SENECA V → N990GG · Seneca V",
      "Horas cobrables: 5 hr → 5.7 hr (pactadas)",
      "Tramo 1: antes PVR → QRO · 284.5 NM · 2 pax; ahora PVR → CHM · 70 NM · ferry",
      "Tramo 1 · salida: 21/11/2026, 7:45 p.m. → sin fecha",
      "Tramo 2: antes QRO → CHM · 283.28 NM · 3 pax; ahora CHM → QRO · 290 NM · 3 pax",
      "Tramo 3: antes CHM → PVR · 70 NM · 2 pax; ahora QRO → CHM · 290 NM · 3 pax",
      "Tramo 4 (nuevo): CHM → PVR · 70 NM · ferry",
      "Extra PISTA CHM: $100 → $200",
    ]);
  });

  it("y cómo quedó el dinero, leído de cada versión (ningún importe se recalcula)", () => {
    expect(r.dinero).toEqual([
      "Servicio aéreo: $4,750 → $5,415",
      "TUAS: $125 → $75",
      "Extras: $100 → $200",
      "IVA (importe): $796 → $910.40",
      "Total: $5,771 → $6,600.40",
    ]);
  });
});

describe("cambiosEntreVersiones · lo demás que la oficina cambia", () => {
  const base = v(4, FOTO_V3);
  const con = (parche: (f: typeof FOTO_V3) => void, extra: Partial<VersionComparable> = {}) => {
    const foto = JSON.parse(JSON.stringify(FOTO_V3)) as typeof FOTO_V3;
    parche(foto);
    return cambiosEntreVersiones(base, v(5, foto, extra))!;
  };

  it("T.C., IVA manual, método previsto y TUAS que dejan de cobrarse (v4 y v5 de la #587)", () => {
    const r = con(
      (f) => {
        f.iva.porcentaje = 0;
        f.totales.iva_usd = 0;
        f.totales.tuas_total_usd = 0;
        f.totales.total_usd = 5615;
        (f.totales as { total_mxn: number | null }).total_mxn = 105562;
      },
      { tc_usd_mxn: "18.8", metodo_cobro: "EFECTIVO" },
    );
    expect(r.cambios).toEqual(["IVA: 16 % → 0 %", "Método de pago previsto: Transferencia → Efectivo", "T.C.: — → 18.8"]);
    expect(r.dinero).toEqual([
      "TUAS: $75 → $0",
      "IVA (importe): $910.40 → $0",
      "Total: $6,600.40 → $5,615",
      "Total en pesos: — → $105,562.00 MXN",
    ]);
  });

  it("tarifa, sobrevuelo, pasajeros, descuento, comisión del vendedor y pase de abordar", () => {
    const r = con(
      (f) => {
        f.tarifa.usd_por_hora = 989.583333;
        f.tiempos.sobrevuelo_hr = 0.5;
        f.totales.ajuste_final_usd = -200;
        (f.meta as { comision_vendedor_usd: number | null }).comision_vendedor_usd = 150;
        (f.meta as { comision_vendedor_nombre: string | null }).comision_vendedor_nombre = "Juan";
      },
      { pasajeros: 4, pase_abordar: true },
    );
    expect(r.cambios).toEqual([
      "Tarifa por hora: $950.00 → $989.583333",
      "Sobrevuelo: 0 hr → 0.5 hr",
      "Pasajeros: 3 → 4",
      "Descuento o redondeo: $0 → -$200",
      "Comisión del vendedor: $0 → $150 (Juan)",
      "Pase de abordar: no → sí",
    ]);
  });

  it("extras: nuevo, eliminado y en pesos; un tramo que se quita y uno con pernocta", () => {
    const r = con((f) => {
      f.extras = [
        { concepto: "Handler", moneda: "MXN", monto_usd: 79.79, monto_nativo: 1500 } as never,
      ];
      f.ruta.escalas = [
        escala("PVR", "CHM", 70, 0, { es_ferry: true }),
        escala("CHM", "QRO", 290, 3, { requiere_pernocta: true }),
        escala("QRO", "CHM", 290, 3),
      ];
    });
    expect(r.cambios).toEqual([
      "Tramo 2: antes CHM → QRO · 290 NM · 3 pax; ahora CHM → QRO · 290 NM · 3 pax · pernocta",
      "Tramo 4 (se quitó): CHM → PVR · 70 NM · ferry",
      "Extra nuevo: Handler $1,500.00 MXN",
      "Extra eliminado: PISTA CHM $200",
    ]);
  });

  it("el mismo avión con el modelo renombrado NO es un cambio (se compara por id)", () => {
    const r = con((f) => {
      f.aeronave.modelo = "Piper Seneca V";
    });
    expect(r).toEqual({ cambios: [], dinero: [] });
  });

  it("nada cambió en precio ni itinerario: dos listas vacías", () => {
    expect(cambiosEntreVersiones(base, v(5, FOTO_V3))).toEqual({ cambios: [], dinero: [] });
  });

  it("sin la foto de alguna versión (legada): null, no se inventa", () => {
    expect(cambiosEntreVersiones(v(1, null), v(2, FOTO_V2))).toBeNull();
    expect(cambiosEntreVersiones(v(2, FOTO_V2), v(3, null))).toBeNull();
    expect(cambiosEntreVersiones(null, v(3, FOTO_V3))).toBeNull();
  });
});

describe("cambiosPorVersion y textos", () => {
  it("cada versión contra la INMEDIATA anterior, venga la lista en el orden que venga", () => {
    const m = cambiosPorVersion([v(3, FOTO_V3), v(1, FOTO_V2), v(2, FOTO_V2)]);
    expect([...m.keys()].sort()).toEqual(["v2", "v3"]);
    expect(m.get("v2")).toEqual({ anterior: 1, cambios: { cambios: [], dinero: [] } });
    expect(m.get("v3")?.anterior).toBe(2);
    expect(m.get("v3")?.cambios.cambios).toHaveLength(8);
    // La primera no tiene con quién compararse.
    expect(m.has("v1")).toBe(false);
  });

  it("el texto que despliega la lista", () => {
    expect(textoVerCambiosVersion(2, 3, 8)).toBe("Ver todos los cambios de la v2 a la v3 (8)");
  });
});
