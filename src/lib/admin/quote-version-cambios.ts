/**
 * HISTORIAL DE VERSIONES: TODOS LOS CAMBIOS ENTRE UNA VERSIÓN Y LA ANTERIOR
 * (3-dic-2026).
 *
 * Pedido de la oficina con la cotización #587: el motivo de la v3 decía
 * «[Avión… · Cobrable pactado 5→5.7 hr · Tramo 1… · Tramo 1 NM 284.5→70 ·
 * +13 más] Corrección» — «en los historiales de las modificaciones de las
 * cotizaciones, ¿cómo los veo completos?». El motivo guarda solo los primeros
 * 4 cambios (tope de 500 caracteres del API) y los demás se cuentan.
 *
 * Los cambios no se perdieron: cada versión guarda su cálculo COMPLETO
 * (`calculo_snapshot`, la foto con la que se compuso el dinero). Aquí se
 * comparan dos de esas fotos y se dice TODO lo que cambió, para cualquier
 * versión, también las de antes.
 *
 * PURO y de solo lectura: no recalcula ningún importe (cada número se LEE de
 * la foto guardada) y no escribe nada. Lo pinta
 * `components/admin/quotes/quote-versions-timeline.tsx`.
 */
import { fmtDateTime } from "@/lib/datetime";
import { fmtMxn, fmtTc, fmtUsd } from "@/lib/format";
import { metodoPagoLabel } from "@/lib/admin/metodos-pago";
import { moneyTarifa } from "@/lib/admin/tarifa";
import type { CotizacionVersion } from "@/types/quotes-persisted";

/** Lo que se necesita de cada versión para compararla. */
export type VersionComparable = Pick<
  CotizacionVersion,
  "version" | "pasajeros" | "calculo_snapshot"
> &
  Partial<
    Pick<
      CotizacionVersion,
      | "tarifa_tipo"
      | "tarifa_hora_usd"
      | "tiempo_cobrable_hr"
      | "tc_usd_mxn"
      | "metodo_cobro"
      | "metodo_cobro_detalle"
      | "monto_total_usd"
      | "pase_abordar"
    >
  > & { monto_total_mxn?: string | number | null };

export interface CambiosDeVersion {
  /** Lo que la oficina CAMBIÓ (avión, tarifa, horas, tramos, extras…). */
  cambios: string[];
  /** Cómo quedó el DINERO (servicio aéreo, TUAS, IVA, total). */
  dinero: string[];
}

type Rec = Record<string, unknown>;
const FLECHA = " → ";

const rec = (v: unknown): Rec | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null;
const lista = (v: unknown): Rec[] =>
  Array.isArray(v) ? v.filter((x): x is Rec => !!rec(x)) : [];
const txt = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
const centavos = (v: unknown): number | null => {
  const n = num(v);
  return n === null ? null : Math.round(n * 100);
};
/** «5.7», «284.5», «2.3333»: hasta `dec` decimales, sin ceros de cola. */
const corto = (n: number, dec: number): string => String(Number(n.toFixed(dec)));
const o = (a: string, b: string): string => `${a || "—"}${FLECHA}${b || "—"}`;

/** Dinero que puede no existir en una de las dos versiones. */
function cambioUsd(etiqueta: string, a: unknown, b: unknown): string | null {
  const ca = centavos(a) ?? 0;
  const cb = centavos(b) ?? 0;
  if (ca === cb) return null;
  return `${etiqueta}: ${o(fmtUsd(ca / 100), fmtUsd(cb / 100))}`;
}

const sinAcentos = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// ---------------------------------------------------------------- tramos

interface TramoFoto {
  ruta: string;
  desc: string;
  salida: string | null;
}

/** Los tramos de la foto: el itinerario capturado o, sin él, la tabla costeada. */
function tramosDe(snap: Rec): TramoFoto[] {
  const escalas = lista(rec(snap.ruta)?.escalas);
  const fuente = escalas.length > 0 ? escalas : lista(snap.tramos);
  return fuente.map((t) => {
    const origen = txt(t.origen_iata) || txt(t.origen) || "?";
    const destino = txt(t.destino_iata) || txt(t.destino) || "?";
    const ruta = `${origen} → ${destino}`;
    const millas = num(t.millas_nauticas) ?? num(t.millas);
    const pax = num(t.pasajeros) ?? 0;
    const piezas = [ruta];
    if (millas !== null) piezas.push(`${corto(millas, 2)} NM`);
    piezas.push(t.es_ferry === true ? "ferry" : `${pax} pax`);
    if (t.requiere_pernocta === true) piezas.push("pernocta");
    if (txt(t.tipo_parada) === "SERVICIO") piezas.push("parada de servicio");
    return { ruta, desc: piezas.join(" · "), salida: txt(t.fecha_salida_plan) || null };
  });
}

function cambiosDeTramos(a: Rec, b: Rec): string[] {
  const ta = tramosDe(a);
  const tb = tramosDe(b);
  const out: string[] = [];
  const n = Math.max(ta.length, tb.length);
  for (let i = 0; i < n; i++) {
    const x = ta[i];
    const y = tb[i];
    if (x && y) {
      // «antes … ; ahora …»: la ruta ya lleva su flecha (PVR → QRO) y otra
      // flecha entre las dos mitades no se leería.
      if (x.desc !== y.desc) out.push(`Tramo ${i + 1}: antes ${x.desc}; ahora ${y.desc}`);
      const fx = x.salida ? Date.parse(x.salida) : NaN;
      const fy = y.salida ? Date.parse(y.salida) : NaN;
      const cambioFecha =
        Number.isFinite(fx) || Number.isFinite(fy)
          ? !(Number.isFinite(fx) && Number.isFinite(fy) && fx === fy)
          : false;
      if (cambioFecha) {
        out.push(
          `Tramo ${i + 1} · salida: ${o(
            Number.isFinite(fx) ? fmtDateTime(x.salida) : "sin fecha",
            Number.isFinite(fy) ? fmtDateTime(y.salida) : "sin fecha",
          )}`,
        );
      }
    } else if (y) {
      out.push(`Tramo ${i + 1} (nuevo): ${y.desc}`);
    } else if (x) {
      out.push(`Tramo ${i + 1} (se quitó): ${x.desc}`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- extras

function montoExtra(e: Rec): string {
  const nativo = num(e.monto_nativo);
  if (txt(e.moneda) === "MXN" && nativo !== null) return fmtMxn(nativo);
  return fmtUsd(num(e.monto_usd) ?? nativo ?? 0);
}

function cambiosDeExtras(a: Rec, b: Rec): string[] {
  const agrupa = (snap: Rec) => {
    const m = new Map<string, { concepto: string; montos: string[] }>();
    for (const e of lista(snap.extras)) {
      const concepto = txt(e.concepto) || "Concepto sin nombre";
      const k = sinAcentos(concepto);
      const g = m.get(k) ?? { concepto, montos: [] };
      g.montos.push(montoExtra(e));
      m.set(k, g);
    }
    return m;
  };
  const ea = agrupa(a);
  const eb = agrupa(b);
  const out: string[] = [];
  for (const [k, y] of eb) {
    const x = ea.get(k);
    if (!x) out.push(`Extra nuevo: ${y.concepto} ${y.montos.join(" + ")}`);
    else if (x.montos.join("|") !== y.montos.join("|")) {
      out.push(`Extra ${y.concepto}: ${o(x.montos.join(" + "), y.montos.join(" + "))}`);
    }
  }
  for (const [k, x] of ea) {
    if (!eb.has(k)) out.push(`Extra eliminado: ${x.concepto} ${x.montos.join(" + ")}`);
  }
  return out;
}

// ---------------------------------------------------------------- todo lo demás

function avion(snap: Rec): { id: string; texto: string } {
  const a = rec(snap.aeronave);
  return {
    id: txt(a?.id),
    texto: [txt(a?.matricula), txt(a?.modelo)].filter(Boolean).join(" · "),
  };
}

const pct = (v: unknown): string | null => {
  const n = num(v);
  return n === null ? null : `${corto(n * 100, 2)} %`;
};

/**
 * Todo lo que cambió de `anterior` a `actual`. `null` si a alguna le falta
 * su foto (versión legada): no se puede saber y no se inventa. Dos listas
 * vacías = nada de lo que se cotiza cambió (solo notas o presentación).
 */
export function cambiosEntreVersiones(
  anterior: VersionComparable | null | undefined,
  actual: VersionComparable | null | undefined,
): CambiosDeVersion | null {
  const a = rec(anterior?.calculo_snapshot);
  const b = rec(actual?.calculo_snapshot);
  if (!anterior || !actual || !a || !b) return null;
  const cambios: string[] = [];
  const dinero: string[] = [];

  // Avión cotizado (por id; sin id, por lo que dice la foto).
  const va = avion(a);
  const vb = avion(b);
  if (va.id && vb.id ? va.id !== vb.id : va.texto !== vb.texto) {
    cambios.push(`Avión cotizado: ${o(va.texto, vb.texto)}`);
  }

  // Tarifa.
  const tarA = rec(a.tarifa);
  const tarB = rec(b.tarifa);
  const tipoA = txt(tarA?.tipo) || txt(anterior.tarifa_tipo);
  const tipoB = txt(tarB?.tipo) || txt(actual.tarifa_tipo);
  if (tipoA !== tipoB) cambios.push(`Tipo de tarifa: ${o(tipoA, tipoB)}`);
  const hrA = num(tarA?.usd_por_hora) ?? num(anterior.tarifa_hora_usd);
  const hrB = num(tarB?.usd_por_hora) ?? num(actual.tarifa_hora_usd);
  if (hrA !== null && hrB !== null && Math.round(hrA * 1e6) !== Math.round(hrB * 1e6)) {
    cambios.push(`Tarifa por hora: ${o(moneyTarifa(hrA), moneyTarifa(hrB))}`);
  }

  // Horas.
  const tA = rec(a.tiempos);
  const tB = rec(b.tiempos);
  const cobA = num(tA?.cobrable_hr) ?? num(anterior.tiempo_cobrable_hr);
  const cobB = num(tB?.cobrable_hr) ?? num(actual.tiempo_cobrable_hr);
  if (cobA !== null && cobB !== null && Math.round(cobA * 1e8) !== Math.round(cobB * 1e8)) {
    const nota =
      tB?.cobrable_proviene_de_override === true
        ? " (pactadas)"
        : tA?.cobrable_proviene_de_override === true
          ? " (ahora por regla)"
          : "";
    cambios.push(`Horas cobrables: ${o(`${corto(cobA, 4)} hr`, `${corto(cobB, 4)} hr`)}${nota}`);
  }
  const sobA = num(tA?.sobrevuelo_hr) ?? 0;
  const sobB = num(tB?.sobrevuelo_hr) ?? 0;
  if (Math.round(sobA * 1e8) !== Math.round(sobB * 1e8)) {
    cambios.push(`Sobrevuelo: ${o(`${corto(sobA, 4)} hr`, `${corto(sobB, 4)} hr`)}`);
  }

  // Itinerario.
  cambios.push(...cambiosDeTramos(a, b));

  // Pasajeros del vuelo.
  if (num(anterior.pasajeros) !== num(actual.pasajeros)) {
    cambios.push(`Pasajeros: ${o(String(anterior.pasajeros ?? "—"), String(actual.pasajeros ?? "—"))}`);
  }

  // Extras.
  cambios.push(...cambiosDeExtras(a, b));

  // Descuento / redondeo, IVA, método, T.C., comisión, pase de abordar.
  const totA = rec(a.totales);
  const totB = rec(b.totales);
  const ajuste = cambioUsd("Descuento o redondeo", totA?.ajuste_final_usd, totB?.ajuste_final_usd);
  if (ajuste) cambios.push(ajuste);
  const ivaA = pct(rec(a.iva)?.porcentaje);
  const ivaB = pct(rec(b.iva)?.porcentaje);
  if (ivaA !== null && ivaB !== null && ivaA !== ivaB) cambios.push(`IVA: ${o(ivaA, ivaB)}`);
  const metA = metodoPagoLabel(anterior.metodo_cobro, anterior.metodo_cobro_detalle);
  const metB = metodoPagoLabel(actual.metodo_cobro, actual.metodo_cobro_detalle);
  if (metA !== metB) cambios.push(`Método de pago previsto: ${o(metA, metB)}`);
  const tcA = fmtTc(anterior.tc_usd_mxn);
  const tcB = fmtTc(actual.tc_usd_mxn);
  if (tcA !== tcB) cambios.push(`T.C.: ${o(tcA, tcB)}`);
  const metaA = rec(a.meta);
  const metaB = rec(b.meta);
  const comision = cambioUsd("Comisión del vendedor", metaA?.comision_vendedor_usd, metaB?.comision_vendedor_usd);
  if (comision) {
    const quien = txt(metaB?.comision_vendedor_nombre) || txt(metaA?.comision_vendedor_nombre);
    cambios.push(quien ? `${comision} (${quien})` : comision);
  }
  if (
    typeof anterior.pase_abordar === "boolean" &&
    typeof actual.pase_abordar === "boolean" &&
    anterior.pase_abordar !== actual.pase_abordar
  ) {
    cambios.push(`Pase de abordar: ${o(anterior.pase_abordar ? "sí" : "no", actual.pase_abordar ? "sí" : "no")}`);
  }

  // Cómo quedó el dinero (leído de cada foto, nunca recalculado).
  for (const [etiqueta, x, y] of [
    ["Servicio aéreo", totA?.subtotal_vuelo_usd, totB?.subtotal_vuelo_usd],
    ["TUAS", totA?.tuas_total_usd, totB?.tuas_total_usd],
    ["Extras", totA?.extras_total_usd, totB?.extras_total_usd],
    ["Pernocta", totA?.viaticos_pernocta_usd, totB?.viaticos_pernocta_usd],
    ["IVA (importe)", totA?.iva_usd, totB?.iva_usd],
    ["Total", totA?.total_usd ?? anterior.monto_total_usd, totB?.total_usd ?? actual.monto_total_usd],
  ] as const) {
    const linea = cambioUsd(etiqueta, x, y);
    if (linea) dinero.push(linea);
  }
  const mxnA = centavos(totA?.total_mxn ?? anterior.monto_total_mxn);
  const mxnB = centavos(totB?.total_mxn ?? actual.monto_total_mxn);
  if (mxnA !== mxnB && (mxnA !== null || mxnB !== null)) {
    dinero.push(
      `Total en pesos: ${o(mxnA === null ? "" : fmtMxn(mxnA / 100), mxnB === null ? "" : fmtMxn(mxnB / 100))}`,
    );
  }
  return { cambios, dinero };
}

/** «Ver todos los cambios de la v2 a la v3 (7)». */
export function textoVerCambiosVersion(anterior: number, actual: number, n: number): string {
  return `Ver todos los cambios de la v${anterior} a la v${actual} (${n})`;
}

export const TITULO_DINERO_VERSION = "Cómo quedó el dinero:";
export const TEXTO_VERSION_SIN_CAMBIOS =
  "Sin cambios en precio ni itinerario respecto a la versión anterior (solo notas o presentación).";
export const NOTA_CAMBIOS_VERSION =
  "Se compara lo que quedó guardado en cada versión. El texto entre comillas es el motivo que se escribió al guardar.";

/**
 * Para cada versión, sus cambios contra la INMEDIATA anterior que exista en
 * la lista (por número de versión). La primera no tiene con quién compararse.
 */
export function cambiosPorVersion(
  versiones: ReadonlyArray<VersionComparable & { id: string }>,
): Map<string, { anterior: number; cambios: CambiosDeVersion }> {
  const asc = [...versiones].sort((x, y) => x.version - y.version);
  const out = new Map<string, { anterior: number; cambios: CambiosDeVersion }>();
  for (let i = 1; i < asc.length; i++) {
    const c = cambiosEntreVersiones(asc[i - 1], asc[i]);
    if (c) out.set(asc[i].id, { anterior: asc[i - 1].version, cambios: c });
  }
  return out;
}
